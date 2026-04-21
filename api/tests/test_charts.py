"""Tests for charts helpers and endpoint."""
import pytest
import httpx
import respx
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock

from endpoints.charts import _raw_lastfm_track, _fetch_apple_country_tracks
from main import app

client = TestClient(app)


# ── _raw_lastfm_track ─────────────────────────────────────────────────────────

def test_raw_lastfm_track_basic():
    t = {
        "name": "Creep",
        "artist": {"name": "Radiohead"},
        "url": "https://www.last.fm/music/Radiohead/_/Creep",
        "image": [{"#text": "", "size": "small"}, {"#text": "http://img.jpg", "size": "large"}],
    }
    result = _raw_lastfm_track(t)
    assert result["title"] == "Creep"
    assert result["artist"] == "Radiohead"
    assert result["cover_url"] == "http://img.jpg"
    assert result["lastfm_url"] == "https://www.last.fm/music/Radiohead/_/Creep"


def test_raw_lastfm_track_artist_as_string():
    t = {"name": "Song", "artist": "ArtistName", "image": [], "url": None}
    result = _raw_lastfm_track(t)
    assert result["artist"] == "ArtistName"


def test_raw_lastfm_track_no_valid_image():
    t = {"name": "Song", "artist": "Artist", "image": [{"#text": "", "size": "small"}], "url": None}
    result = _raw_lastfm_track(t)
    assert result["cover_url"] is None


def test_raw_lastfm_track_missing_fields():
    result = _raw_lastfm_track({})
    assert result["title"] == ""
    assert result["artist"] == ""


# ── _fetch_apple_country_tracks ───────────────────────────────────────────────

@pytest.mark.asyncio
@respx.mock
async def test_fetch_apple_country_tracks_basic():
    respx.get(url__regex="marketingtools.apple.com").mock(
        return_value=httpx.Response(200, json={
            "feed": {
                "results": [{
                    "name": "Blinding Lights",
                    "artistName": "The Weeknd",
                    "artworkUrl100": "http://img.com/100x100bb.jpg",
                    "url": "https://music.apple.com/track/1",
                    "releaseDate": "2019-11-29",
                    "genres": [{"name": "Pop"}],
                }]
            }
        })
    )
    from endpoints.charts import _fetch_apple_country_tracks
    async with httpx.AsyncClient() as c:
        tracks = await _fetch_apple_country_tracks(c, "us", 1)

    assert len(tracks) == 1
    assert tracks[0]["title"] == "Blinding Lights"
    assert tracks[0]["artist"] == "The Weeknd"
    assert tracks[0]["year"] == "2019"
    assert tracks[0]["genre"] == ["Pop"]
    # Cover URL should be upgraded from 100x100 to 400x400
    assert "400x400bb" in tracks[0]["cover_url"]


@pytest.mark.asyncio
@respx.mock
async def test_fetch_apple_country_tracks_empty_results():
    respx.get(url__regex="marketingtools.apple.com").mock(
        return_value=httpx.Response(200, json={"feed": {"results": []}})
    )
    from endpoints.charts import _fetch_apple_country_tracks
    async with httpx.AsyncClient() as c:
        tracks = await _fetch_apple_country_tracks(c, "gb", 20)
    assert tracks == []


@pytest.mark.asyncio
@respx.mock
async def test_fetch_apple_filters_generic_music_genre():
    respx.get(url__regex="marketingtools.apple.com").mock(
        return_value=httpx.Response(200, json={
            "feed": {
                "results": [{
                    "name": "Song", "artistName": "Artist",
                    "artworkUrl100": "", "url": "",
                    "releaseDate": "2024-01-01",
                    "genres": [{"name": "Music"}],
                }]
            }
        })
    )
    from endpoints.charts import _fetch_apple_country_tracks
    async with httpx.AsyncClient() as c:
        tracks = await _fetch_apple_country_tracks(c, "us", 1)
    assert tracks[0]["genre"] == []


# ── charts endpoint (smoke test) ──────────────────────────────────────────────

def test_charts_endpoint_exists():
    """Verify the /charts route is registered (don't need actual SSE content)."""
    with patch("endpoints.charts.get_spotify_token", new_callable=AsyncMock, return_value="tok"):
        with patch("endpoints.charts._fetch_lastfm_tracks", new_callable=AsyncMock, return_value=[]):
            response = client.get("/charts?type=top")
    # SSE streaming — 200 is the only status we need to verify
    assert response.status_code == 200


def test_charts_top_artists_endpoint():
    mock_resp = httpx.Response(200, json={"artists": {"artist": []}})
    with respx.mock:
        respx.get(url__regex="audioscrobbler.com").mock(return_value=mock_resp)
        response = client.get("/charts/top-artists?type=top")
    assert response.status_code == 200
    data = response.json()
    assert "artists" in data
