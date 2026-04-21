import asyncio
import os
import httpx
from dotenv import load_dotenv

load_dotenv()

DISCOGS_KEY = os.getenv("DISCOGS_CONSUMER_KEY")
DISCOGS_SECRET = os.getenv("DISCOGS_CONSUMER_SECRET")

# Lazily created so the Semaphore is always bound to the running event loop.
# Discogs authenticated limit = 60 req/min. Cap at 2 concurrent calls so
# even with parallel batch enrichment we stay well under that ceiling.
_discogs_sem: asyncio.Semaphore | None = None


def _get_discogs_sem() -> asyncio.Semaphore:
    global _discogs_sem
    if _discogs_sem is None:
        _discogs_sem = asyncio.Semaphore(2)
    return _discogs_sem


async def _discogs_search(client: httpx.AsyncClient, query: str) -> dict | None:
    """Single Discogs search with rate-limit retry (429 → wait + retry once)."""
    params = {
        "q": query,
        "type": "release",
        "per_page": 1,
        "key": DISCOGS_KEY,
        "secret": DISCOGS_SECRET,
    }
    async with _get_discogs_sem():
        r = await client.get("https://api.discogs.com/database/search", params=params)

        if r.status_code == 429:
            retry_after = int(r.headers.get("Retry-After", "10"))
            print(f"[Discogs] Rate limited for '{query}', waiting {retry_after}s")
            await asyncio.sleep(retry_after)
            r = await client.get("https://api.discogs.com/database/search", params=params)

        if r.status_code == 200:
            results = r.json().get("results")
            if results:
                return results[0]
            print(f"[Discogs] No results for '{query}'")
            return None

        print(f"[Discogs] {r.status_code} for '{query}'")
        return None


async def enrich_track(track: dict, SPOTIFY_TOKEN=None) -> dict:
    """
    Enrich a track with Discogs metadata (genre, style, year, cover),
    then fill any missing URLs from Spotify/Deezer.
    """
    query = f"{track.get('artist', '')} {track.get('title', '')}"

    async with httpx.AsyncClient(timeout=10) as client:

        # --- 1. Discogs ---
        if DISCOGS_KEY and DISCOGS_SECRET:
            try:
                result = await _discogs_search(client, query)
                if result:
                    def merge_list(field, new_values):
                        if new_values:
                            track[field] = list(set(track.get(field, [])).union(new_values))

                    merge_list("genre", result.get("genre"))
                    merge_list("style", result.get("style"))
                    merge_list("label", result.get("label"))
                    merge_list("format", result.get("format"))

                    if not track.get("year"):
                        raw = result.get("year") or (result.get("released") or "").split("-")[0]
                        year_str = str(raw).strip() if raw else ""
                        if year_str.isdigit() and len(year_str) == 4:
                            track["year"] = year_str

                    placeholder = "2a96cbd8b46e442fc41c2b86b821562f"
                    if (not track.get("cover_url") or placeholder in track.get("cover_url", "")) and result.get("cover_image"):
                        track["cover_url"] = result["cover_image"]

                    print(f"[Discogs] OK '{track.get('title')}' → year={track.get('year')} genres={track.get('genre')}")
            except Exception as e:
                print(f"[Discogs] Error for '{track.get('title')}': {e}")
        else:
            print("[Discogs] Skipped — DISCOGS_CONSUMER_KEY / SECRET not set")

        # --- 2. Spotify URL + preview + year fallback ---
        if (not track.get("spotify_url") or not track.get("preview_url")) and SPOTIFY_TOKEN:
            try:
                r = await client.get(
                    "https://api.spotify.com/v1/search",
                    headers={"Authorization": f"Bearer {SPOTIFY_TOKEN}"},
                    params={"q": query, "type": "track", "limit": 1},
                )
                items = r.json().get("tracks", {}).get("items", [])
                if items:
                    item = items[0]
                    if not track.get("spotify_url"):
                        track["spotify_url"] = item["external_urls"]["spotify"]
                    if not track.get("preview_url") and item.get("preview_url"):
                        track["preview_url"] = item["preview_url"]
                    # Year fallback from Spotify album release date
                    if not track.get("year"):
                        release = item.get("album", {}).get("release_date", "")
                        year = release.split("-")[0] if release else ""
                        if year.isdigit() and len(year) == 4:
                            track["year"] = year
            except Exception as e:
                print(f"[Spotify Enrich] Error for '{track.get('title')}': {e}")

        # --- 3. Deezer URL + preview ---
        if not track.get("deezer_url") or not track.get("preview_url"):
            try:
                r = await client.get(f"https://api.deezer.com/search/track?q={query}")
                data = r.json()
                if data.get("data"):
                    item = data["data"][0]
                    if not track.get("deezer_url"):
                        track["deezer_url"] = item.get("link")
                    if not track.get("preview_url") and item.get("preview"):
                        track["preview_url"] = item["preview"]
            except Exception as e:
                print(f"[Deezer Enrich] Error for '{track.get('title')}': {e}")

        # --- 4. Last.fm URL fallback ---
        if not track.get("lastfm_url"):
            from urllib.parse import quote
            artist = quote(track.get("artist", ""), safe="")
            title = quote(track.get("title", ""), safe="")
            track["lastfm_url"] = f"https://www.last.fm/music/{artist}/_/{title}"

    return track


import re as _re


def _strip_html(text: str) -> str:
    """Strip HTML tags and clean up Last.fm bio text."""
    text = _re.sub(r'<a\b[^>]*>.*?</a>', '', text, flags=_re.DOTALL)  # remove links first
    text = _re.sub(r'<[^>]+>', '', text)
    text = _re.sub(r'\s+', ' ', text).strip()
    return text


async def enrich_artist_metadata(artist_name: str, lastfm_key: str, spotify_token: str, deezer_client=None) -> dict:
    """Enrich an artist with Last.fm, Spotify, and Deezer — all requests in parallel."""
    enriched: dict = {"name": artist_name}

    async with httpx.AsyncClient(timeout=10) as client:
        async def fetch_lastfm():
            try:
                res = await client.get(
                    "http://ws.audioscrobbler.com/2.0/",
                    params={"method": "artist.getinfo", "artist": artist_name, "api_key": lastfm_key, "format": "json"},
                )
                if res.status_code == 200:
                    info = res.json().get("artist", {})
                    enriched["lastfm_url"] = info.get("url")
                    enriched["genres"] = [t["name"] for t in info.get("tags", {}).get("tag", [])[:5]]
                    stats = info.get("stats", {})
                    enriched["listeners"] = int(stats["listeners"]) if stats.get("listeners") else None
                    enriched["playcount"] = int(stats["playcount"]) if stats.get("playcount") else None
                    bio_raw = info.get("bio", {}).get("summary", "")
                    if bio_raw:
                        bio = _strip_html(bio_raw)
                        enriched["bio"] = bio[:500] if bio else None
                    # Similar artists from Last.fm
                    similar = info.get("similar", {}).get("artist", [])
                    enriched["similar"] = [a["name"] for a in similar[:5]]
            except Exception:
                pass

        async def fetch_deezer():
            try:
                res = await client.get(f"https://api.deezer.com/search/artist?q={artist_name}")
                if res.status_code == 200 and res.json().get("data"):
                    data = res.json()["data"][0]
                    enriched["deezer_url"] = data.get("link")
                    # Use large picture from Deezer
                    enriched["image_url"] = data.get("picture_xl") or data.get("picture_big") or data.get("picture_medium")
                    enriched["deezer_fans"] = data.get("nb_fan")
            except Exception:
                pass

        async def fetch_spotify():
            try:
                res = await client.get(
                    "https://api.spotify.com/v1/search",
                    params={"q": artist_name, "type": "artist", "limit": 1},
                    headers={"Authorization": f"Bearer {spotify_token}"},
                )
                items = res.json().get("artists", {}).get("items", [])
                if items:
                    item = items[0]
                    enriched["spotify_url"] = item.get("external_urls", {}).get("spotify")
                    enriched["followers"] = item.get("followers", {}).get("total")
                    enriched["popularity"] = item.get("popularity")
                    if not enriched.get("image_url"):
                        imgs = item.get("images", [])
                        enriched["image_url"] = imgs[0].get("url") if imgs else None
                    # Merge Spotify genres with Last.fm genres
                    sp_genres = item.get("genres", [])[:3]
                    if sp_genres and not enriched.get("genres"):
                        enriched["genres"] = sp_genres
            except Exception:
                pass

        await asyncio.gather(fetch_lastfm(), fetch_deezer(), fetch_spotify())

    return enriched
