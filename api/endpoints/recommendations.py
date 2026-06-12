import json
import os
import asyncio
import random
from datetime import datetime

import httpx
from dotenv import load_dotenv
from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse

from urllib.parse import quote

from utils.normalize import get_all_recommended_artists
from utils.deezer import fetch_deezer_related_tracks, fetch_deezer_tracks
from utils.lastfm import fetch_lastfm_similar_tracks, fetch_lastfm_tracks
from utils.make import make_track
from utils.spotify import extract_artist_info_from_spotify, fetch_spotify_tracks_and_metadata
from utils.enrich import enrich_artist_metadata, enrich_track
from utils.spotify_token import get_spotify_token
from utils import cache
import db

load_dotenv()
LASTFM_API_KEY = os.getenv("LASTFM_API_KEY")


def _apply_boost_sort(tracks: list[dict], boost_scores: dict[str, float]) -> list[dict]:
    """Re-sort tracks by blending original position (60%) with co-occurrence boost (40%)."""
    if not boost_scores or not tracks:
        return tracks
    n = len(tracks)
    def key(item: tuple[int, dict]) -> float:
        idx, t = item
        base = 1.0 - (idx / n)
        boost = boost_scores.get(t.get("artist", ""), 0.0)
        return base * 0.6 + boost * 0.4
    return [t for _, t in sorted(enumerate(tracks), key=key, reverse=True)]

router = APIRouter()


def _year_ok(track: dict, min_year: int | None, max_year: int | None = None) -> bool:
    """Return True if the track passes the year filter (or no filter is set)."""
    if min_year is None:
        return True
    year = track.get("year")
    if not year:
        return False
    try:
        y = int(year)
        if max_year is not None:
            return min_year <= y <= max_year
        return y >= min_year
    except (ValueError, TypeError):
        return False


def _parse_year_filter(new_releases_only: bool, decade: str | None) -> tuple[int | None, int | None]:
    """Return (min_year, max_year) from the filter params. Decade takes precedence."""
    if decade:
        try:
            start = int(decade)
            return start, start + 9
        except ValueError:
            pass
    if new_releases_only:
        return datetime.now().year - 3, None
    return None, None


@router.get("/recommendations/by-track")
async def recommendations_by_track_enriched_stream(
    request: Request,
    track: str = Query(...),
    limit: int = Query(20),
    offset: int = Query(0),
    shuffle: bool = Query(False),
    include_original: bool = Query(False),
    depth: int = Query(1, ge=1, le=3),
    new_releases_only: bool = Query(False),
    decade: str | None = Query(None),
    underground_only: bool = Query(False),
    user_id: str | None = Query(None),
):
    min_year, max_year = _parse_year_filter(new_releases_only, decade)

    def _track_ok(t: dict) -> bool:
        if not _year_ok(t, min_year, max_year):
            return False
        if underground_only:
            pop = t.get("popularity")
            if pop is not None and pop > 35:
                return False
        return True

    async def event_generator(track_query: str):
        cache_key = cache.make_key("track", track_query, depth, include_original, offset)
        cached = await cache.get(cache_key)

        if cached:
            yield "data: " + json.dumps({"artist": cached.get("artist")}) + "\n\n"
            tracks_out = cached.get("tracks", [])
            if user_id and not shuffle:
                distinct = list({t.get("artist", "") for t in tracks_out if t.get("artist")})
                try:
                    boost_scores = await db.get_boost(user_id, distinct)
                    tracks_out = _apply_boost_sort(tracks_out, boost_scores)
                except Exception:
                    pass
            if shuffle:
                random.shuffle(tracks_out)
            for t in tracks_out:
                if _track_ok(t):
                    yield "data: " + json.dumps({"track": t}) + "\n\n"
            if cached.get("recommended_artists"):
                yield "data: " + json.dumps({"recommended_artists": cached["recommended_artists"]}) + "\n\n"
            if cached.get("artist_enriched"):
                yield "data: " + json.dumps({"artist_enriched": cached["artist_enriched"]}) + "\n\n"
            yield "data: [DONE]\n\n"
            return

        if " - " in track_query:
            track_title, track_artist = map(str.strip, track_query.split(" - ", 1))
        else:
            track_title, track_artist = track_query, None

        try:
            token = await get_spotify_token()
            headers = {"Authorization": f"Bearer {token}"}
        except Exception:
            yield "data: " + json.dumps({"error": "Spotify token error"}) + "\n\n"
            yield "data: [DONE]\n\n"
            return

        artist_meta = None
        collected_tracks: list = []

        try:
            async with httpx.AsyncClient() as client:
                try:
                    artist_id, artist_name = await asyncio.wait_for(
                        extract_artist_info_from_spotify(client, headers, track_title, track_artist),
                        timeout=10.0,
                    )
                except Exception:
                    yield "data: " + json.dumps({"error": "Could not determine artist"}) + "\n\n"
                    yield "data: [DONE]\n\n"
                    return

                if include_original and track_artist:
                    try:
                        orig_track = {"title": track_title, "artist": track_artist, "source": ["original"]}
                        yield "data: " + json.dumps({"original_track": make_track(orig_track)}) + "\n\n"
                    except Exception:
                        pass

                tasks = [
                    fetch_spotify_tracks_and_metadata(client, headers, artist_id, artist_name, offset=offset, limit=limit),
                    fetch_deezer_tracks(client, artist_name, limit=limit, offset=offset),
                    fetch_deezer_related_tracks(client, artist_name, limit=limit, offset=offset),
                    fetch_lastfm_tracks(client, artist_name, LASTFM_API_KEY, limit=limit, offset=offset),
                    fetch_lastfm_similar_tracks(client, artist_name, track_title, LASTFM_API_KEY, limit=limit),
                ]
                fetch_results = await asyncio.gather(*tasks, return_exceptions=True)
                spotify_data = fetch_results[0] if not isinstance(fetch_results[0], Exception) else {"tracks": [], "artist_metadata": None}

                all_tracks_raw = []
                for r in fetch_results:
                    if isinstance(r, dict) and "tracks" in r:
                        all_tracks_raw += r["tracks"]
                    elif isinstance(r, list):
                        all_tracks_raw += r

                def unique_key(t):
                    return (t["title"].lower(), t["artist"].lower())

                unique = {unique_key(t): t for t in all_tracks_raw}
                all_unique = list(unique.values())

                if not include_original and track_artist:
                    ta = track_artist.lower().strip()
                    all_unique = [t for t in all_unique if not (lambda c: c == ta or ta in c or c in ta)(t.get("artist", "").lower().strip())]

                if user_id and not shuffle:
                    distinct = list({t.get("artist", "") for t in all_unique if t.get("artist")})
                    try:
                        boost_scores = await db.get_boost(user_id, distinct)
                        all_unique = _apply_boost_sort(all_unique, boost_scores)
                    except Exception:
                        pass

                if shuffle:
                    random.shuffle(all_unique)

                sliced = all_unique[:limit]
                artist_meta = spotify_data.get("artist_metadata")
                yield "data: " + json.dumps({"artist": artist_meta}) + "\n\n"

                BATCH = 5
                for i in range(0, len(sliced), BATCH):
                    if await request.is_disconnected():
                        return
                    batch = sliced[i:i + BATCH]
                    enriched_batch = await asyncio.wait_for(
                        asyncio.gather(*[enrich_track(t, token) for t in batch], return_exceptions=True),
                        timeout=20.0,
                    )
                    for enriched in enriched_batch:
                        if isinstance(enriched, Exception):
                            continue
                        t = make_track(enriched)
                        collected_tracks.append(t)
                        if _track_ok(t):
                            yield "data: " + json.dumps({"track": t}) + "\n\n"

                if depth > 1:
                    try:
                        related_tracks = await asyncio.wait_for(
                            _fetch_related_tracks_recursive(artist_name, artist_id, client, headers, depth - 1, limit),
                            timeout=30.0,
                        )
                        seen_keys = set(unique_key(t) for t in sliced)
                        for t in related_tracks:
                            k = unique_key(t)
                            if k in seen_keys:
                                continue
                            seen_keys.add(k)
                            try:
                                enriched = await asyncio.wait_for(enrich_track(t, token), timeout=15.0)
                                dt = make_track(enriched)
                                if _track_ok(dt):
                                    yield "data: " + json.dumps({"depth_track": dt}) + "\n\n"
                            except Exception:
                                pass
                    except Exception:
                        pass

                # Fetch recommended artists and enrich main artist in parallel (8s max)
                basic_artists: list = []
                enriched_main: dict = {}
                try:
                    artist_results = await asyncio.wait_for(
                        asyncio.gather(
                            get_all_recommended_artists(artist_name, artist_id, client, headers, LASTFM_API_KEY),
                            enrich_artist_metadata(artist_name, LASTFM_API_KEY, token),
                            return_exceptions=True,
                        ),
                        timeout=8.0,
                    )
                    if isinstance(artist_results[0], list):
                        basic_artists = artist_results[0]
                    if not isinstance(artist_results[1], Exception):
                        enriched_main = artist_results[1]
                except Exception:
                    pass

                if basic_artists:
                    yield "data: " + json.dumps({"recommended_artists": basic_artists}) + "\n\n"

                if enriched_main:
                    merged_main = {**(artist_meta or {}), **enriched_main}
                    yield "data: " + json.dumps({"artist_enriched": merged_main}) + "\n\n"

                await cache.set(cache_key, {
                    "artist": artist_meta,
                    "tracks": collected_tracks,
                    "recommended_artists": basic_artists,
                    "artist_enriched": {**(artist_meta or {}), **enriched_main},
                })
        except Exception:
            pass

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(track), media_type="text/event-stream")


@router.get("/recommendations/by-artist")
async def recommendations_by_artist_stream(
    request: Request,
    artist: str = Query(...),
    limit: int = Query(20),
    offset: int = Query(0),
    shuffle: bool = Query(False),
    include_original: bool = Query(True),
    depth: int = Query(1, ge=1, le=3),
    new_releases_only: bool = Query(False),
    decade: str | None = Query(None),
    underground_only: bool = Query(False),
    user_id: str | None = Query(None),
):
    min_year, max_year = _parse_year_filter(new_releases_only, decade)

    def _track_ok(t: dict) -> bool:
        if not _year_ok(t, min_year, max_year):
            return False
        if underground_only:
            pop = t.get("popularity")
            if pop is not None and pop > 35:
                return False
        return True

    async def event_generator(artist_query: str):
        cache_key = cache.make_key("artist", artist_query, depth, include_original, offset)
        cached = await cache.get(cache_key)

        if cached:
            yield "data: " + json.dumps({"artist": cached.get("artist")}) + "\n\n"
            tracks_out = cached.get("tracks", [])
            if user_id and not shuffle:
                distinct = list({t.get("artist", "") for t in tracks_out if t.get("artist")})
                try:
                    boost_scores = await db.get_boost(user_id, distinct)
                    tracks_out = _apply_boost_sort(tracks_out, boost_scores)
                except Exception:
                    pass
            if shuffle:
                random.shuffle(tracks_out)
            for t in tracks_out:
                if _track_ok(t):
                    yield "data: " + json.dumps({"track": t}) + "\n\n"
            if cached.get("recommended_artists"):
                yield "data: " + json.dumps({"recommended_artists": cached["recommended_artists"]}) + "\n\n"
            if cached.get("artist_enriched"):
                yield "data: " + json.dumps({"artist_enriched": cached["artist_enriched"]}) + "\n\n"
            yield "data: [DONE]\n\n"
            return

        try:
            token = await get_spotify_token()
            headers = {"Authorization": f"Bearer {token}"}
        except Exception:
            yield "data: " + json.dumps({"error": "Spotify token error"}) + "\n\n"
            yield "data: [DONE]\n\n"
            return

        artist_metadata: dict = {}
        collected_tracks: list = []

        try:
            async with httpx.AsyncClient() as client:
                try:
                    resp = await asyncio.wait_for(
                        client.get("https://api.spotify.com/v1/search", headers=headers,
                                   params={"q": artist_query, "type": "artist", "limit": 1}),
                        timeout=10.0,
                    )
                    items = resp.json().get("artists", {}).get("items", [])
                    if not items:
                        yield "data: " + json.dumps({"error": "Artist not found"}) + "\n\n"
                        yield "data: [DONE]\n\n"
                        return
                    sp_artist = items[0]
                    artist_id = sp_artist["id"]
                    artist_name = sp_artist["name"]
                except Exception:
                    yield "data: " + json.dumps({"error": "Could not look up artist"}) + "\n\n"
                    yield "data: [DONE]\n\n"
                    return

                artist_metadata = {
                    "name": artist_name,
                    "image_url": sp_artist.get("images", [{}])[0].get("url"),
                    "genres": sp_artist.get("genres", []),
                    "spotify_url": sp_artist["external_urls"].get("spotify"),
                    "deezer_url": f"https://www.deezer.com/search/{quote(artist_name)}",
                    "lastfm_url": f"https://www.last.fm/music/{quote(artist_name)}",
                }
                yield "data: " + json.dumps({"artist": artist_metadata}) + "\n\n"

                fetch_results = await asyncio.gather(
                    fetch_spotify_tracks_and_metadata(client, headers, artist_id, artist_name, offset=offset, limit=limit),
                    fetch_deezer_tracks(client, artist_name, limit=limit, offset=offset),
                    fetch_deezer_related_tracks(client, artist_name, limit=limit, offset=offset),
                    fetch_lastfm_tracks(client, artist_name, LASTFM_API_KEY, limit=limit, offset=offset),
                    return_exceptions=True,
                )

                all_tracks_raw = []
                for r in fetch_results:
                    if isinstance(r, dict) and "tracks" in r:
                        all_tracks_raw += r["tracks"]
                    elif isinstance(r, list):
                        all_tracks_raw += r

                def unique_key(t):
                    return (t["title"].lower(), t["artist"].lower())

                unique = {unique_key(t): t for t in all_tracks_raw}
                all_unique = list(unique.values())

                if not include_original:
                    an = artist_name.lower().strip()
                    all_unique = [t for t in all_unique if not (lambda c: c == an or an in c or c in an)(t.get("artist", "").lower().strip())]

                if user_id and not shuffle:
                    distinct = list({t.get("artist", "") for t in all_unique if t.get("artist")})
                    try:
                        boost_scores = await db.get_boost(user_id, distinct)
                        all_unique = _apply_boost_sort(all_unique, boost_scores)
                    except Exception:
                        pass

                if shuffle:
                    random.shuffle(all_unique)

                sliced = all_unique[:limit]

                BATCH = 5
                for i in range(0, len(sliced), BATCH):
                    if await request.is_disconnected():
                        return
                    batch = sliced[i:i + BATCH]
                    enriched_batch = await asyncio.wait_for(
                        asyncio.gather(*[enrich_track(t, token) for t in batch], return_exceptions=True),
                        timeout=20.0,
                    )
                    for enriched in enriched_batch:
                        if isinstance(enriched, Exception):
                            continue
                        t = make_track(enriched)
                        collected_tracks.append(t)
                        if _track_ok(t):
                            yield "data: " + json.dumps({"track": t}) + "\n\n"

                if depth > 1:
                    try:
                        related_tracks = await asyncio.wait_for(
                            _fetch_related_tracks_recursive(artist_name, artist_id, client, headers, depth - 1, limit),
                            timeout=30.0,
                        )
                        seen_keys = set(unique_key(t) for t in sliced)
                        for t in related_tracks:
                            k = unique_key(t)
                            if k in seen_keys:
                                continue
                            seen_keys.add(k)
                            try:
                                enriched = await asyncio.wait_for(enrich_track(t, token), timeout=15.0)
                                dt = make_track(enriched)
                                if _track_ok(dt):
                                    yield "data: " + json.dumps({"track": dt}) + "\n\n"
                            except Exception:
                                pass
                    except Exception:
                        pass

                # Fetch recommended artists and enrich main artist in parallel (8s max)
                basic_artists: list = []
                enriched_main: dict = {}
                try:
                    artist_results = await asyncio.wait_for(
                        asyncio.gather(
                            get_all_recommended_artists(artist_name, artist_id, client, headers, LASTFM_API_KEY),
                            enrich_artist_metadata(artist_name, LASTFM_API_KEY, token),
                            return_exceptions=True,
                        ),
                        timeout=8.0,
                    )
                    if isinstance(artist_results[0], list):
                        basic_artists = artist_results[0]
                    if not isinstance(artist_results[1], Exception):
                        enriched_main = artist_results[1]
                except Exception:
                    pass

                if basic_artists:
                    yield "data: " + json.dumps({"recommended_artists": basic_artists}) + "\n\n"

                if enriched_main:
                    merged_main = {**artist_metadata, **enriched_main}
                    yield "data: " + json.dumps({"artist_enriched": merged_main}) + "\n\n"

                await cache.set(cache_key, {
                    "artist": artist_metadata,
                    "tracks": collected_tracks,
                    "recommended_artists": basic_artists,
                    "artist_enriched": {**artist_metadata, **enriched_main},
                })
        except Exception:
            pass

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(artist), media_type="text/event-stream")


@router.get("/recommendations/by-multi")
async def recommendations_by_multi_stream(
    request: Request,
    q1: str = Query(...),
    q2: str = Query(...),
    type: str = Query("artist"),  # "artist" | "track"
    limit: int = Query(40),
    shuffle: bool = Query(False),
    include_original: bool = Query(True),
    new_releases_only: bool = Query(False),
    decade: str | None = Query(None),
):
    min_year, max_year = _parse_year_filter(new_releases_only, decade)

    async def event_generator():
        try:
            token = await get_spotify_token()
            headers = {"Authorization": f"Bearer {token}"}
        except Exception:
            yield "data: " + json.dumps({"error": "Spotify token error"}) + "\n\n"
            return

        async with httpx.AsyncClient() as client:

            async def resolve_seed(seed: str) -> tuple[str, str] | None:
                """Resolve a seed query to (artist_id, artist_name)."""
                if type == "track":
                    title, artist_hint = (seed.split(" - ", 1) + [None])[:2]  # type: ignore[list-item]
                    title = title.strip()
                    artist_hint = artist_hint.strip() if artist_hint else None
                    try:
                        return await extract_artist_info_from_spotify(client, headers, title, artist_hint)
                    except Exception:
                        return None
                else:
                    try:
                        resp = await client.get(
                            "https://api.spotify.com/v1/search",
                            headers=headers,
                            params={"q": seed, "type": "artist", "limit": 1},
                        )
                        items = resp.json().get("artists", {}).get("items", [])
                        if items:
                            return items[0]["id"], items[0]["name"]
                    except Exception:
                        pass
                    return None

            r1, r2 = await asyncio.gather(resolve_seed(q1), resolve_seed(q2))
            if not r1 or not r2:
                yield "data: " + json.dumps({"error": "Could not resolve one or both seeds"}) + "\n\n"
                return

            id1, name1 = r1
            id2, name2 = r2

            yield "data: " + json.dumps({"seeds": [
                {"name": name1, "query": q1},
                {"name": name2, "query": q2},
            ]}) + "\n\n"

            # Fetch similar-artist pools for both seeds in parallel
            similar1, similar2 = await asyncio.gather(
                get_all_recommended_artists(name1, id1, client, headers, LASTFM_API_KEY),
                get_all_recommended_artists(name2, id2, client, headers, LASTFM_API_KEY),
            )

            # Build score map: artists that appear in both pools score 2
            score_map: dict[str, dict] = {}
            for artist in similar1:
                key = artist["name"].lower()
                score_map[key] = {**artist, "score": 1}
            for artist in similar2:
                key = artist["name"].lower()
                if key in score_map:
                    score_map[key] = {**score_map[key], "score": 2}
                else:
                    score_map[key] = {**artist, "score": 1}

            # Optionally include the seed artists themselves
            if include_original:
                for aid, aname in [(id1, name1), (id2, name2)]:
                    key = aname.lower()
                    if key not in score_map:
                        score_map[key] = {"name": aname, "score": 1}

            scored = sorted(score_map.values(), key=lambda x: x["score"], reverse=True)
            overlap = [a for a in scored if a["score"] >= 2]

            yield "data: " + json.dumps({"overlap_artists": overlap}) + "\n\n"

            # Fetch tracks from top-scored artists (overlap first, then others)
            top = scored[:16]
            fetch_tasks = []
            for a in top:
                aname = a["name"]
                fetch_tasks.append(fetch_deezer_tracks(client, aname, limit=8))
                fetch_tasks.append(fetch_lastfm_tracks(client, aname, LASTFM_API_KEY, limit=8))

            fetch_results = await asyncio.gather(*fetch_tasks, return_exceptions=True)
            all_raw: list[dict] = []
            for r in fetch_results:
                if isinstance(r, Exception):
                    continue
                if isinstance(r, dict) and "tracks" in r:
                    all_raw += r["tracks"]
                elif isinstance(r, list):
                    all_raw += r

            def unique_key(t: dict) -> tuple[str, str]:
                return (t.get("title", "").lower(), t.get("artist", "").lower())

            unique: dict[tuple, dict] = {}
            for t in all_raw:
                k = unique_key(t)
                if k not in unique:
                    unique[k] = t
            all_unique = list(unique.values())

            # Sort: tracks from overlap artists first (score 2 > score 1)
            def artist_score(t: dict) -> int:
                artist_lower = t.get("artist", "").lower()
                for key, v in score_map.items():
                    if key in artist_lower or artist_lower in key:
                        return v["score"]
                return 0

            if shuffle:
                random.shuffle(all_unique)
            else:
                all_unique.sort(key=artist_score, reverse=True)

            sliced = all_unique[:limit]

            BATCH = 5
            for i in range(0, len(sliced), BATCH):
                if await request.is_disconnected():
                    return
                batch = sliced[i:i + BATCH]
                enriched_batch = await asyncio.gather(
                    *[enrich_track(t, token) for t in batch], return_exceptions=True
                )
                for enriched in enriched_batch:
                    if isinstance(enriched, Exception):
                        continue
                    t = make_track(enriched)
                    if _year_ok(t, min_year, max_year):
                        yield "data: " + json.dumps({"track": t}) + "\n\n"

            yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


async def _fetch_related_tracks_recursive(artist_name, artist_id, client, headers, depth, limit):
    collected = []
    if depth <= 0:
        return collected

    related = await get_all_recommended_artists(
        artist_name, artist_id, client, headers, LASTFM_API_KEY
    )

    for rel_artist in related[:5]:
        rel_name = rel_artist["name"]
        try:
            search_resp = await client.get(
                "https://api.spotify.com/v1/search",
                headers=headers,
                params={"q": f'artist:"{rel_name}"', "type": "artist", "limit": 1},
            )
            items = search_resp.json().get("artists", {}).get("items", [])
            if not items:
                continue
            rel_id = items[0]["id"]
            rel_artist_name = items[0]["name"]

            tasks = [
                fetch_spotify_tracks_and_metadata(client, headers, rel_id, rel_artist_name, limit=limit),
                fetch_deezer_tracks(client, rel_artist_name, limit=limit),
                fetch_deezer_related_tracks(client, rel_artist_name, limit=limit),
                fetch_lastfm_tracks(client, rel_artist_name, LASTFM_API_KEY, limit=limit),
                fetch_lastfm_similar_tracks(client, rel_artist_name, "", LASTFM_API_KEY, limit=limit),
            ]
            results = await asyncio.gather(*tasks, return_exceptions=True)
            for r in results:
                if isinstance(r, dict) and "tracks" in r:
                    collected += r["tracks"]
                elif isinstance(r, list):
                    collected += r

            deeper = await _fetch_related_tracks_recursive(rel_artist_name, rel_id, client, headers, depth - 1, limit)
            collected += deeper
        except Exception:
            continue

    return collected
