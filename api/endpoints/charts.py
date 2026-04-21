import os
import json
import asyncio
import httpx
from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse
from dotenv import load_dotenv

from utils.enrich import enrich_track
from utils.make import make_track
from utils.spotify_token import get_spotify_token

load_dotenv()
LASTFM_API_KEY = os.getenv("LASTFM_API_KEY")

router = APIRouter()

LASTFM = "http://ws.audioscrobbler.com/2.0/"


def _raw_lastfm_track(t: dict) -> dict:
    images = t.get("image", [])
    cover = next((i["#text"] for i in reversed(images) if i.get("#text")), None)
    artist = t.get("artist", {})
    artist_name = artist.get("name") if isinstance(artist, dict) else artist
    return {
        "title": t.get("name", ""),
        "artist": artist_name or "",
        "cover_url": cover,
        "lastfm_url": t.get("url"),
    }


async def _fetch_lastfm_tracks(client: httpx.AsyncClient, chart_type: str, value: str, limit: int, page: int) -> list[dict]:
    if chart_type == "top":
        params = {"method": "chart.gettoptracks", "api_key": LASTFM_API_KEY, "format": "json", "limit": limit, "page": page}
    elif chart_type == "genre":
        params = {"method": "tag.gettoptracks", "tag": value, "api_key": LASTFM_API_KEY, "format": "json", "limit": limit, "page": page}
    else:
        return []
    resp = await client.get(LASTFM, params=params)
    tracks = resp.json().get("tracks", {}).get("track", [])
    return [_raw_lastfm_track(t) for t in tracks]


async def _fetch_apple_country_tracks(client: httpx.AsyncClient, country_code: str, limit: int) -> list[dict]:
    """Apple Music Marketing Tools RSS — current country charts, updated daily, no API key required."""
    url = f"https://rss.marketingtools.apple.com/api/v2/{country_code.lower()}/music/most-played/{limit}/songs.json"
    resp = await client.get(url, timeout=10)
    resp.raise_for_status()
    results = resp.json().get("feed", {}).get("results", [])
    tracks = []
    for e in results:
        cover = e.get("artworkUrl100", "")
        # Upgrade thumbnail resolution
        if cover:
            cover = cover.replace("100x100bb", "400x400bb")
        release = e.get("releaseDate", "")
        year = release[:4] if release and len(release) >= 4 else None
        genres = e.get("genres", [])
        genre_name = genres[0].get("name") if genres else None
        tracks.append({
            "title": e.get("name", ""),
            "artist": e.get("artistName", ""),
            "cover_url": cover or None,
            "apple_url": e.get("url"),
            "year": year,
            "genre": [genre_name] if genre_name and genre_name != "Music" else [],
        })
    return tracks


@router.get("/charts")
async def get_charts(
    request: Request,
    type: str = Query(..., description="top | genre | country"),
    value: str = Query(""),
    limit: int = Query(20, ge=1, le=50),
    page: int = Query(1, ge=1),
):
    async def event_generator():
        try:
            token = await get_spotify_token()
        except Exception:
            yield "data: [DONE]\n\n"
            return

        async with httpx.AsyncClient(timeout=10) as client:
            try:
                if type == "country":
                    # Apple Music RSS gives genuine country-specific charts
                    raw_tracks = await _fetch_apple_country_tracks(client, value, limit)
                else:
                    raw_tracks = await _fetch_lastfm_tracks(client, type, value, limit, page)
            except Exception:
                yield "data: [DONE]\n\n"
                return

            BATCH = 5
            base_rank = (page - 1) * limit + 1
            for i in range(0, len(raw_tracks), BATCH):
                if await request.is_disconnected():
                    return
                batch = raw_tracks[i:i + BATCH]
                processed_batch = await asyncio.gather(
                    *[enrich_track(t, token) for t in batch], return_exceptions=True
                )
                for j, processed in enumerate(processed_batch):
                    if isinstance(processed, Exception):
                        continue
                    track_data = make_track(processed)
                    # Preserve Apple Music URL and year since make_track doesn't know about them
                    if type == "country":
                        raw = batch[j]
                        if not track_data.get("year") and raw.get("year"):
                            track_data["year"] = raw["year"]
                        if not track_data.get("genre") and raw.get("genre"):
                            track_data["genre"] = raw["genre"]
                    track_data["rank"] = base_rank + i + j
                    yield "data: " + json.dumps({"track": track_data}) + "\n\n"

            yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/charts/top-artists")
async def get_top_artists(
    type: str = Query(..., description="top | genre | country"),
    value: str = Query(""),
    limit: int = Query(20, ge=1, le=50),
    page: int = Query(1, ge=1),
):
    async with httpx.AsyncClient(timeout=10) as client:
        if type == "top":
            resp = await client.get(LASTFM, params={"method": "chart.gettopartists", "api_key": LASTFM_API_KEY, "format": "json", "limit": limit, "page": page})
            artists = resp.json().get("artists", {}).get("artist", [])
        elif type == "genre":
            resp = await client.get(LASTFM, params={"method": "tag.gettopartists", "tag": value, "api_key": LASTFM_API_KEY, "format": "json", "limit": limit, "page": page})
            artists = resp.json().get("topartists", {}).get("artist", [])
        elif type == "country":
            resp = await client.get(LASTFM, params={"method": "geo.gettopartists", "country": value, "api_key": LASTFM_API_KEY, "format": "json", "limit": limit, "page": page})
            artists = resp.json().get("topartists", {}).get("artist", [])
        else:
            return {"artists": []}

    def _artist(a: dict) -> dict:
        images = a.get("image", [])
        image = next((i["#text"] for i in reversed(images) if i.get("#text")), None)
        return {"name": a.get("name", ""), "lastfm_url": a.get("url"), "image_url": image, "listeners": a.get("listeners")}

    return {"artists": [_artist(a) for a in artists]}
