"""Tests for utils/enrich.py — _strip_html and enrich_track logic."""
import pytest
import httpx
import respx
from unittest.mock import patch, AsyncMock
from utils.enrich import _strip_html, enrich_track


# ── _strip_html ───────────────────────────────────────────────────────────────

def test_strip_html_removes_tags():
    assert _strip_html("<p>Hello</p>") == "Hello"


def test_strip_html_removes_anchor_links():
    html = 'text <a href="http://example.com">click here</a> end'
    result = _strip_html(html)
    assert "click here" not in result
    assert "text" in result
    assert "end" in result


def test_strip_html_collapses_whitespace():
    result = _strip_html("a  \n  b")
    assert result == "a b"


def test_strip_html_plain_text_unchanged():
    assert _strip_html("plain text") == "plain text"


def test_strip_html_empty_string():
    assert _strip_html("") == ""


def test_strip_html_nested_tags():
    assert _strip_html("<div><span>inner</span></div>") == "inner"


# ── enrich_track ─────────────────────────────────────────────────────────────

@pytest.mark.asyncio
@respx.mock
async def test_enrich_track_adds_lastfm_url_fallback():
    """When no external APIs are configured/return data, Last.fm URL is generated."""
    # Silence Discogs (key not set) and make Spotify/Deezer return empty
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={"tracks": {"items": []}})
    )
    respx.get(url__startswith="https://api.deezer.com/search/track").mock(
        return_value=httpx.Response(200, json={"data": []})
    )

    with patch("utils.enrich.DISCOGS_KEY", None), patch("utils.enrich.DISCOGS_SECRET", None):
        track = await enrich_track({"title": "Creep", "artist": "Radiohead"}, SPOTIFY_TOKEN="tok")

    assert "last.fm" in track["lastfm_url"]
    assert "Radiohead" in track["lastfm_url"] or "radiohead" in track["lastfm_url"].lower()


@pytest.mark.asyncio
@respx.mock
async def test_enrich_track_fills_spotify_url():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={
            "tracks": {"items": [{
                "external_urls": {"spotify": "https://open.spotify.com/track/1"},
                "preview_url": "http://preview.mp3",
                "album": {"release_date": "1992-09-21"},
            }]}
        })
    )
    respx.get(url__startswith="https://api.deezer.com/search/track").mock(
        return_value=httpx.Response(200, json={"data": []})
    )

    with patch("utils.enrich.DISCOGS_KEY", None), patch("utils.enrich.DISCOGS_SECRET", None):
        track = await enrich_track({"title": "Creep", "artist": "Radiohead"}, SPOTIFY_TOKEN="tok")

    assert track["spotify_url"] == "https://open.spotify.com/track/1"
    assert track["preview_url"] == "http://preview.mp3"
    assert track["year"] == "1992"


@pytest.mark.asyncio
@respx.mock
async def test_enrich_track_does_not_overwrite_existing_spotify_url():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={
            "tracks": {"items": [{"external_urls": {"spotify": "new-url"}, "album": {}}]}
        })
    )
    respx.get(url__startswith="https://api.deezer.com/search/track").mock(
        return_value=httpx.Response(200, json={"data": []})
    )

    with patch("utils.enrich.DISCOGS_KEY", None), patch("utils.enrich.DISCOGS_SECRET", None):
        track = await enrich_track(
            {"title": "Creep", "artist": "Radiohead", "spotify_url": "original-url"},
            SPOTIFY_TOKEN="tok"
        )

    assert track["spotify_url"] == "original-url"


@pytest.mark.asyncio
@respx.mock
async def test_enrich_track_fills_deezer_url():
    respx.get("https://api.spotify.com/v1/search").mock(
        return_value=httpx.Response(200, json={"tracks": {"items": []}})
    )
    respx.get(url__startswith="https://api.deezer.com/search/track").mock(
        return_value=httpx.Response(200, json={
            "data": [{"link": "https://www.deezer.com/track/123", "preview": "http://prev.mp3"}]
        })
    )

    with patch("utils.enrich.DISCOGS_KEY", None), patch("utils.enrich.DISCOGS_SECRET", None):
        track = await enrich_track({"title": "Creep", "artist": "Radiohead"}, SPOTIFY_TOKEN="tok")

    assert track["deezer_url"] == "https://www.deezer.com/track/123"


@pytest.mark.asyncio
@respx.mock
async def test_enrich_track_handles_spotify_exception():
    respx.get("https://api.spotify.com/v1/search").mock(side_effect=Exception("network error"))
    respx.get(url__startswith="https://api.deezer.com/search/track").mock(
        return_value=httpx.Response(200, json={"data": []})
    )

    with patch("utils.enrich.DISCOGS_KEY", None), patch("utils.enrich.DISCOGS_SECRET", None):
        # Should not raise
        track = await enrich_track({"title": "Creep", "artist": "Radiohead"}, SPOTIFY_TOKEN="tok")

    assert track["title"] == "Creep"
