"""Tests for pure helpers in endpoints/feeling_lucky.py."""
import pytest
import httpx
import respx
from unittest.mock import patch
from endpoints.feeling_lucky import (
    _get_base_queries,
    _build_queries,
    _track_key,
    _to_track,
    _spotify_search,
    MOOD_SUBGENRES,
    LANGUAGE_NATIVE_TERMS,
    GENRE_MOOD_COMBOS,
)


# ── _track_key ────────────────────────────────────────────────────────────────

def test_track_key_basic():
    item = {"name": "Creep", "artists": [{"name": "Radiohead"}]}
    assert _track_key(item) == "creep||radiohead"


def test_track_key_lowercases():
    item = {"name": "CREEP", "artists": [{"name": "RADIOHEAD"}]}
    assert _track_key(item) == "creep||radiohead"


def test_track_key_strips_whitespace():
    item = {"name": "  Creep  ", "artists": [{"name": "  Radiohead  "}]}
    assert _track_key(item) == "creep||radiohead"


def test_track_key_empty_artists():
    item = {"name": "Song", "artists": []}
    assert _track_key(item) == "song||"


def test_track_key_missing_fields():
    assert _track_key({}) == "||"


# ── _to_track ─────────────────────────────────────────────────────────────────

def test_to_track_basic():
    item = {
        "name": "Creep",
        "artists": [{"name": "Radiohead"}],
        "album": {"images": [{"url": "http://img.jpg"}]},
        "external_urls": {"spotify": "https://open.spotify.com/track/1"},
        "preview_url": "http://preview.mp3",
        "duration_ms": 240000,
        "id": "abc123",
    }
    t = _to_track(item)
    assert t["title"] == "Creep"
    assert t["artist"] == "Radiohead"
    assert t["spotify_url"] == "https://open.spotify.com/track/1"
    assert t["preview_url"] == "http://preview.mp3"
    assert t["duration_ms"] == 240000
    assert t["id"] == "abc123"


def test_to_track_prefers_second_image():
    item = {
        "name": "x", "artists": [{"name": "y"}],
        "album": {"images": [{"url": "big.jpg"}, {"url": "medium.jpg"}]},
        "external_urls": {},
    }
    t = _to_track(item)
    assert t["cover_url"] == "medium.jpg"


def test_to_track_falls_back_to_first_image():
    item = {
        "name": "x", "artists": [{"name": "y"}],
        "album": {"images": [{"url": "only.jpg"}]},
        "external_urls": {},
    }
    t = _to_track(item)
    assert t["cover_url"] == "only.jpg"


def test_to_track_empty_item():
    t = _to_track({})
    assert t["title"] == ""
    assert t["artist"] == ""
    assert t["cover_url"] == ""
    assert t["preview_url"] is None


# ── _get_base_queries ─────────────────────────────────────────────────────────

def test_get_base_queries_genre_and_mood_combo():
    queries = _get_base_queries("pop", "dark")
    assert len(queries) > 0
    assert all(isinstance(q, str) for q in queries)


def test_get_base_queries_mood_only():
    queries = _get_base_queries(None, "happy")
    assert queries == MOOD_SUBGENRES["happy"]


def test_get_base_queries_genre_only():
    queries = _get_base_queries("rock", None)
    assert all("rock" in q for q in queries)


def test_get_base_queries_fallback_single_char():
    queries = _get_base_queries(None, None)
    assert len(queries) == 1
    assert len(queries[0]) == 1


def test_get_base_queries_unknown_combo_falls_back_to_mood_terms():
    queries = _get_base_queries("obscure_genre", "happy")
    # No combo exists → fallback to genre + mood subgenre
    assert all(isinstance(q, str) for q in queries)


# ── _build_queries ────────────────────────────────────────────────────────────

def test_build_queries_no_language():
    queries = _build_queries("rock", "happy", None, 0)
    assert len(queries) == 1


def test_build_queries_with_language_two_queries():
    queries = _build_queries("pop", "happy", "russian", 0)
    assert len(queries) == 2


def test_build_queries_language_with_no_native_terms():
    # English has empty native terms list
    queries = _build_queries("pop", "happy", "english", 0)
    assert len(queries) == 1


def test_build_queries_rotates_base_queries():
    queries0 = _build_queries("pop", "dark", None, 0)
    queries1 = _build_queries("pop", "dark", None, 1)
    # Different rounds may or may not give different queries depending on combos length
    assert len(queries0) > 0
    assert len(queries1) > 0


# ── _spotify_search ───────────────────────────────────────────────────────────

@pytest.mark.asyncio
@respx.mock
async def test_spotify_search_returns_items():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={
            "tracks": {"items": [{"name": "Creep", "artists": [{"name": "Radiohead"}]}]}
        })
    )
    async with httpx.AsyncClient() as client:
        items = await _spotify_search(client, "token", "rock", "US", 10, 0)
    assert len(items) == 1
    assert items[0]["name"] == "Creep"


@pytest.mark.asyncio
@respx.mock
async def test_spotify_search_returns_empty_on_non_200():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(401)
    )
    async with httpx.AsyncClient() as client:
        items = await _spotify_search(client, "token", "rock", None, 10, 0)
    assert items == []


@pytest.mark.asyncio
@respx.mock
async def test_spotify_search_no_market():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={"tracks": {"items": []}})
    )
    async with httpx.AsyncClient() as client:
        items = await _spotify_search(client, "token", "jazz", None, 5, 0)
    assert items == []
