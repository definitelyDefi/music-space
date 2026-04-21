import json
import random
from typing import Optional

import httpx
from fastapi import APIRouter, Query, HTTPException
from fastapi.responses import StreamingResponse

from utils.spotify_token import get_spotify_token
from utils.enrich import enrich_track
from utils.make import make_track

router = APIRouter()

# ---------------------------------------------------------------------------
# Language → Spotify market code
# ---------------------------------------------------------------------------
LANGUAGE_TO_MARKET: dict[str, str] = {
    "english":    "US",
    "french":     "FR",
    "spanish":    "ES",
    "german":     "DE",
    "japanese":   "JP",
    "korean":     "KR",
    "portuguese": "BR",
    "italian":    "IT",
    "russian":    "RU",
    "arabic":     "SA",
    "dutch":      "NL",
    "swedish":    "SE",
    "turkish":    "TR",
    "polish":     "PL",
    "hindi":      "IN",
    "chinese":    "CN",
    "ukrainian":  "UA",
    "greek":      "GR",
    "czech":      "CZ",
    "romanian":   "RO",
}

# ---------------------------------------------------------------------------
# Language → native search terms that surface local-language music.
# market alone only filters *availability*, not language — we need native words.
# ---------------------------------------------------------------------------
LANGUAGE_NATIVE_TERMS: dict[str, list[str]] = {
    "russian":    ["русский поп", "российская музыка", "русский рок", "русская музыка", "отечественная"],
    "korean":     ["k-pop", "kpop", "케이팝", "한국 음악"],
    "japanese":   ["j-pop", "jpop", "日本語", "japanese"],
    "french":     ["musique française", "chanson", "variété française", "french pop"],
    "spanish":    ["música española", "latin pop", "reggaeton", "español"],
    "german":     ["deutschpop", "deutsche musik", "schlager", "german pop"],
    "portuguese": ["música brasileira", "sertanejo", "pagode", "funk carioca", "mpb"],
    "italian":    ["musica italiana", "cantautore", "italian pop"],
    "arabic":     ["موسيقى عربية", "arabic pop", "khaleeji"],
    "dutch":      ["nederlandstalig", "hollandse hits", "dutch pop"],
    "swedish":    ["svensk musik", "swedish pop", "nordic pop"],
    "turkish":    ["türkçe pop", "türk müziği", "turkish pop"],
    "polish":     ["polska muzyka", "polskie piosenki", "polish pop"],
    "hindi":      ["bollywood", "hindi pop", "भारतीय"],
    "chinese":    ["华语流行", "mandopop", "c-pop", "chinese pop"],
    "ukrainian":  ["українська музика", "ukrainian pop", "українська"],
    "greek":      ["ελληνική μουσική", "laika", "greek pop"],
    "czech":      ["česká hudba", "czech pop"],
    "romanian":   ["muzică românească", "manele", "pop românesc"],
    "english":    [],  # Spotify defaults to English already
}

# ---------------------------------------------------------------------------
# Mood → real subgenre names that Spotify understands (not keyword matching)
# ---------------------------------------------------------------------------
MOOD_SUBGENRES: dict[str, list[str]] = {
    "happy":     ["feel good", "happy pop", "bubblegum", "sunshine pop", "upbeat pop"],
    "sad":       ["sad pop", "melancholic", "heartbreak", "emo", "sad indie"],
    "chill":     ["lo-fi", "dream pop", "chillout", "mellow", "ambient pop"],
    "energetic": ["electropop", "dance pop", "hyperpop", "banger", "edm"],
    "romantic":  ["romantic", "love songs", "soft pop", "r&b soul", "ballad"],
    "dark":      ["dark pop", "darkwave", "post-punk", "goth", "witch house"],
    "party":     ["party pop", "dance pop", "club music", "rave", "house"],
    "focus":     ["ambient", "lo-fi study", "instrumental", "post-rock", "focus music"],
    "nostalgic": ["retro", "80s", "90s", "throwback", "synthwave"],
    "angry":     ["punk", "metal", "hardcore", "grunge", "rage rap"],
}

# ---------------------------------------------------------------------------
# Genre + Mood → specific subgenre combo strings (most targeted)
# ---------------------------------------------------------------------------
GENRE_MOOD_COMBOS: dict[tuple[str, str], list[str]] = {
    ("pop", "dark"):      ["dark pop", "witch pop", "alt pop dark", "pop noir"],
    ("pop", "sad"):       ["sad pop", "emo pop", "indie sad pop", "emotional pop"],
    ("pop", "happy"):     ["dance pop", "happy pop", "bubblegum pop", "feel good pop"],
    ("pop", "energetic"): ["electropop", "hyperpop", "dance pop", "power pop"],
    ("pop", "romantic"):  ["romantic pop", "soft pop", "love pop", "r&b pop"],
    ("pop", "chill"):     ["dream pop", "indie pop chill", "lo-fi pop", "chillpop"],
    ("pop", "party"):     ["party pop", "club pop", "dance pop anthem"],
    ("pop", "nostalgic"): ["retro pop", "80s pop", "synth pop", "new wave pop"],
    ("pop", "angry"):     ["pop punk", "punk pop", "emo pop"],
    ("pop", "focus"):     ["indie pop ambient", "lo-fi pop", "acoustic pop"],
    ("rock", "dark"):     ["dark rock", "post-punk", "goth rock", "gothic"],
    ("rock", "happy"):    ["indie rock", "power pop", "alternative rock upbeat"],
    ("rock", "sad"):      ["emo", "sad rock", "post rock emotional"],
    ("rock", "energetic"):["hard rock", "punk rock", "garage rock"],
    ("rock", "angry"):    ["metal", "punk", "hardcore", "heavy metal"],
    ("rock", "chill"):    ["indie rock mellow", "folk rock", "soft rock"],
    ("rock", "romantic"): ["soft rock", "rock ballad", "acoustic rock"],
    ("rock", "nostalgic"):["classic rock", "80s rock", "retro rock"],
    ("electronic", "dark"):    ["darkwave", "industrial", "dark techno", "ebm"],
    ("electronic", "happy"):   ["happy hardcore", "eurodance", "electropop fun"],
    ("electronic", "energetic"):["techno", "drum and bass", "edm banger"],
    ("electronic", "chill"):   ["ambient electronic", "downtempo", "chillout"],
    ("electronic", "party"):   ["house music", "techno rave", "edm club"],
    ("electronic", "focus"):   ["ambient", "idm", "electronic instrumental"],
    ("hip-hop", "dark"):  ["dark trap", "underground rap", "drill"],
    ("hip-hop", "happy"): ["feel good rap", "happy hip hop", "rap pop"],
    ("hip-hop", "energetic"): ["trap", "drill", "hype rap", "banger rap"],
    ("hip-hop", "chill"): ["lo-fi hip hop", "chill rap", "mellow rap"],
    ("hip-hop", "angry"): ["rage rap", "hardcore rap", "gangsta rap"],
    ("jazz", "dark"):     ["dark jazz", "noir jazz", "jazz noir"],
    ("jazz", "chill"):    ["smooth jazz", "jazz lounge", "chill jazz"],
    ("jazz", "romantic"): ["jazz ballad", "romantic jazz"],
    ("jazz", "focus"):    ["jazz instrumental", "background jazz"],
    ("metal", "dark"):    ["black metal", "doom metal", "gothic metal"],
    ("metal", "angry"):   ["thrash metal", "death metal", "heavy metal"],
    ("metal", "energetic"):["power metal", "speed metal", "metalcore"],
    ("indie", "dark"):    ["dark indie", "indie goth", "sad indie"],
    ("indie", "chill"):   ["indie folk", "indie acoustic", "mellow indie"],
    ("indie", "happy"):   ["indie pop", "bright indie", "indie upbeat"],
    ("indie", "romantic"):["indie love", "indie folk romantic", "bedroom pop"],
    ("classical", "dark"):  ["dark classical", "requiem", "gothic classical"],
    ("classical", "chill"): ["classical relaxing", "piano solo", "ambient classical"],
    ("classical", "focus"): ["classical study", "piano focus", "orchestra instrumental"],
    ("folk", "sad"):      ["sad folk", "folk ballad", "folk heartbreak"],
    ("folk", "chill"):    ["folk acoustic", "mellow folk", "singer songwriter"],
    ("folk", "nostalgic"):["traditional folk", "folk classic", "roots music"],
    ("r-n-b", "romantic"):["romantic r&b", "slow jam", "r&b love"],
    ("r-n-b", "energetic"):["r&b bop", "neo soul", "contemporary r&b"],
    ("r-n-b", "chill"):   ["neo soul", "chill r&b", "smooth r&b"],
}


# ---------------------------------------------------------------------------
# Query strategy builder
# ---------------------------------------------------------------------------

def _get_base_queries(genre: Optional[str], mood: Optional[str]) -> list[str]:
    """
    Return a prioritized list of search query strings for the genre/mood combo.
    Caller rotates through these across rounds.
    """
    if genre and mood:
        key = (genre.lower(), mood.lower())
        combos = GENRE_MOOD_COMBOS.get(key)
        if combos:
            return combos
        # Fallback: join genre + mood subgenre terms
        mood_terms = MOOD_SUBGENRES.get(mood.lower(), [mood])
        return [f"{genre} {t}" for t in mood_terms]

    if mood:
        return MOOD_SUBGENRES.get(mood.lower(), [mood])

    if genre:
        # Genre only: vary with common descriptors
        seeds = ["hits", "best", "top", "classic", "popular", "new", "underground"]
        return [f"{genre} {s}" for s in seeds]

    # Fully random fallback
    return [random.choice("abcdefghijklmnopqrstuvwxyz")]


def _build_queries(
    genre: Optional[str],
    mood: Optional[str],
    language: Optional[str],
    round_num: int,
) -> list[str]:
    """
    Returns 1-2 queries to run in a single round.
    Strategy A: subgenre query (± language native term mixed in)
    Strategy B: language-native query (only when language is set)
    """
    base_queries = _get_base_queries(genre, mood)
    base = base_queries[round_num % len(base_queries)]

    queries: list[str] = []

    if language:
        native_terms = LANGUAGE_NATIVE_TERMS.get(language.lower(), [])
        if native_terms:
            native = native_terms[round_num % len(native_terms)]
            # Mix subgenre + native term for the most targeted result
            queries.append(f"{base} {native}")
            # Also run a pure native-language query for variety
            queries.append(native)
        else:
            queries.append(base)
    else:
        queries.append(base)

    return queries


# ---------------------------------------------------------------------------
# Spotify search helper
# ---------------------------------------------------------------------------

async def _spotify_search(
    client: httpx.AsyncClient,
    token: str,
    query: str,
    market: Optional[str],
    limit: int,
    offset: int,
) -> list[dict]:
    params: dict = {
        "q":      query,
        "type":   "track",
        "limit":  str(limit),
        "offset": str(offset),
    }
    if market:
        params["market"] = market

    r = await client.get(
        "https://api.spotify.com/v1/search",
        params=params,
        headers={"Authorization": "Bearer " + token},
    )
    if r.status_code != 200:
        return []
    items = (r.json().get("tracks") or {}).get("items") or []
    return items if isinstance(items, list) else []


# ---------------------------------------------------------------------------
# Track serialiser
# ---------------------------------------------------------------------------

def _track_key(item: dict) -> str:
    name = (item.get("name") or "").strip().lower()
    artists = item.get("artists") or []
    artist_name = ""
    if isinstance(artists, list) and artists and isinstance(artists[0], dict):
        artist_name = (artists[0].get("name") or "").strip().lower()
    return name + "||" + artist_name


def _to_track(item: dict) -> dict:
    artists = item.get("artists") or []
    artist_name = ""
    if isinstance(artists, list) and artists and isinstance(artists[0], dict):
        artist_name = artists[0].get("name") or ""

    album = item.get("album") or {}
    images = album.get("images") or []
    cover_url = ""
    if isinstance(images, list):
        if len(images) > 1 and isinstance(images[1], dict):
            cover_url = images[1].get("url") or ""
        elif images and isinstance(images[0], dict):
            cover_url = images[0].get("url") or ""

    external_urls = item.get("external_urls") or {}

    return {
        "title":       item.get("name") or "",
        "artist":      artist_name,
        "cover_url":   cover_url,
        "spotify_url": external_urls.get("spotify") or "",
        "preview_url": item.get("preview_url") or None,
        "duration_ms": item.get("duration_ms") or None,
        "id":          item.get("id") or "",
    }


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.get("/feeling-lucky")
async def feeling_lucky_stream(
    limit:    int           = Query(10, ge=1, le=50),
    genre:    Optional[str] = Query(None, description="e.g. rock, jazz, hip-hop, electronic"),
    mood:     Optional[str] = Query(None, description="happy | sad | chill | energetic | romantic | dark | party | focus | nostalgic | angry"),
    language: Optional[str] = Query(None, description="english | french | spanish | german | japanese | korean | portuguese | italian | russian | …"),
):
    if mood and mood.lower() not in MOOD_SUBGENRES:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown mood '{mood}'. Valid options: {', '.join(MOOD_SUBGENRES)}"
        )
    if language and language.lower() not in LANGUAGE_TO_MARKET:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown language '{language}'. Valid options: {', '.join(LANGUAGE_TO_MARKET)}"
        )

    market = LANGUAGE_TO_MARKET[language.lower()] if language else None

    async def event_generator():
        try:
            token = await get_spotify_token()
        except Exception:
            yield "data: " + json.dumps({"error": "Spotify token error"}) + "\n\n"
            yield "data: [DONE]\n\n"
            return

        yield "data: " + json.dumps({
            "info": {"limit": limit, "genre": genre, "mood": mood, "language": language, "market": market}
        }) + "\n\n"

        per_request = 20
        seen:   set[str]   = set()
        picked: list[dict] = []

        # Narrower offset range when filtered (shallow catalogues hit empty pages)
        max_offset = 100 if (genre or mood or language) else 950

        async with httpx.AsyncClient(timeout=httpx.Timeout(12.0)) as client:
            rounds = 0
            max_rounds = 20
            while len(picked) < limit and rounds < max_rounds:
                queries = _build_queries(genre, mood, language, rounds)
                rounds += 1

                for query in queries:
                    if len(picked) >= limit:
                        break

                    offset = random.randint(0, max_offset)
                    try:
                        items = await _spotify_search(client, token, query, market, per_request, offset)
                    except Exception:
                        continue

                    if not items:
                        continue

                    random.shuffle(items)

                    for item in items:
                        k = _track_key(item)
                        if not k or k in seen:
                            continue
                        seen.add(k)

                        track_obj = _to_track(item)
                        if not track_obj["title"] or not track_obj["artist"]:
                            continue

                        try:
                            enriched = await enrich_track(track_obj, token)
                            final = make_track(enriched)
                        except Exception:
                            final = make_track(track_obj)

                        picked.append(final)
                        yield "data: " + json.dumps({"track": final}) + "\n\n"

                        if len(picked) >= limit:
                            break

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
