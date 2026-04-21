"""Tests for utils/spotify_token.py — token caching and refresh."""
import time
import pytest
import httpx
import respx
from unittest.mock import patch
from utils.spotify_token import get_spotify_token, _cache


@pytest.fixture(autouse=True)
def reset_token_cache():
    """Reset the in-memory token cache before every test."""
    _cache["token"] = None
    _cache["expires_at"] = 0.0
    yield
    _cache["token"] = None
    _cache["expires_at"] = 0.0


@pytest.mark.asyncio
async def test_raises_without_credentials():
    with patch("utils.spotify_token.SPOTIFY_CLIENT_ID", None):
        with pytest.raises(RuntimeError, match="SPOTIFY_CLIENT_ID"):
            await get_spotify_token()


@pytest.mark.asyncio
@respx.mock
async def test_fetches_token_from_spotify():
    respx.post("https://accounts.spotify.com/api/token").mock(
        return_value=httpx.Response(200, json={"access_token": "test-token-123", "expires_in": 3600})
    )
    with patch("utils.spotify_token.SPOTIFY_CLIENT_ID", "id"):
        with patch("utils.spotify_token.SPOTIFY_CLIENT_SECRET", "secret"):
            token = await get_spotify_token()
    assert token == "test-token-123"


@pytest.mark.asyncio
@respx.mock
async def test_token_is_cached():
    respx.post("https://accounts.spotify.com/api/token").mock(
        return_value=httpx.Response(200, json={"access_token": "cached-token", "expires_in": 3600})
    )
    with patch("utils.spotify_token.SPOTIFY_CLIENT_ID", "id"):
        with patch("utils.spotify_token.SPOTIFY_CLIENT_SECRET", "secret"):
            t1 = await get_spotify_token()
            t2 = await get_spotify_token()
    assert t1 == t2 == "cached-token"
    # Should only have called Spotify once
    assert respx.calls.call_count == 1


@pytest.mark.asyncio
@respx.mock
async def test_raises_on_non_200_response():
    respx.post("https://accounts.spotify.com/api/token").mock(
        return_value=httpx.Response(401, json={"error": "invalid_client"})
    )
    with patch("utils.spotify_token.SPOTIFY_CLIENT_ID", "id"):
        with patch("utils.spotify_token.SPOTIFY_CLIENT_SECRET", "secret"):
            with pytest.raises(RuntimeError, match="Failed to get Spotify token"):
                await get_spotify_token()


@pytest.mark.asyncio
@respx.mock
async def test_expired_token_is_refreshed():
    respx.post("https://accounts.spotify.com/api/token").mock(
        return_value=httpx.Response(200, json={"access_token": "new-token", "expires_in": 3600})
    )
    # Pre-set an expired token
    _cache["token"] = "old-token"
    _cache["expires_at"] = time.monotonic() - 1  # already expired

    with patch("utils.spotify_token.SPOTIFY_CLIENT_ID", "id"):
        with patch("utils.spotify_token.SPOTIFY_CLIENT_SECRET", "secret"):
            token = await get_spotify_token()
    assert token == "new-token"
