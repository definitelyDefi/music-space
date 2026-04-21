"""Tests for utils/cache.py — make_key and get/set with mocked Redis."""
import pytest
import json
from unittest.mock import AsyncMock, MagicMock, patch
from utils.cache import make_key, get, set as cache_set


def test_make_key_basic():
    key = make_key("artist", "Radiohead", 1, True, 0)
    assert key == "recs:v1:artist:radiohead:1:True:0"


def test_make_key_strips_and_lowercases_query():
    key = make_key("track", "  CREEP  ", 2, False, 20)
    assert "creep" in key
    assert "CREEP" not in key


def test_make_key_different_params_produce_different_keys():
    k1 = make_key("artist", "radiohead", 1, True, 0)
    k2 = make_key("artist", "radiohead", 2, True, 0)
    k3 = make_key("artist", "radiohead", 1, False, 0)
    k4 = make_key("artist", "radiohead", 1, True, 20)
    assert k1 != k2
    assert k1 != k3
    assert k1 != k4


@pytest.mark.asyncio
async def test_get_returns_none_when_redis_unavailable():
    import utils.cache as cache_mod
    # Reset the module-level state
    cache_mod._redis = None
    cache_mod._redis_checked = False
    with patch("utils.cache._get_redis", return_value=None):
        result = await get("any-key")
    assert result is None


@pytest.mark.asyncio
async def test_get_returns_parsed_json():
    mock_redis = AsyncMock()
    mock_redis.get = AsyncMock(return_value=json.dumps({"tracks": [{"title": "Creep"}]}))
    with patch("utils.cache._get_redis", return_value=mock_redis):
        result = await get("some-key")
    assert result == {"tracks": [{"title": "Creep"}]}


@pytest.mark.asyncio
async def test_get_returns_none_for_missing_key():
    mock_redis = AsyncMock()
    mock_redis.get = AsyncMock(return_value=None)
    with patch("utils.cache._get_redis", return_value=mock_redis):
        result = await get("missing")
    assert result is None


@pytest.mark.asyncio
async def test_get_handles_redis_exception_gracefully():
    mock_redis = AsyncMock()
    mock_redis.get = AsyncMock(side_effect=Exception("connection error"))
    with patch("utils.cache._get_redis", return_value=mock_redis):
        result = await get("bad-key")
    assert result is None


@pytest.mark.asyncio
async def test_set_is_noop_when_redis_unavailable():
    with patch("utils.cache._get_redis", return_value=None):
        # Should not raise
        await cache_set("key", {"data": 1})


@pytest.mark.asyncio
async def test_set_calls_setex_with_correct_args():
    mock_redis = AsyncMock()
    mock_redis.setex = AsyncMock()
    with patch("utils.cache._get_redis", return_value=mock_redis):
        await cache_set("my-key", {"x": 1}, ttl=600)
    mock_redis.setex.assert_called_once_with("my-key", 600, json.dumps({"x": 1}))


@pytest.mark.asyncio
async def test_set_handles_redis_exception_gracefully():
    mock_redis = AsyncMock()
    mock_redis.setex = AsyncMock(side_effect=Exception("write error"))
    with patch("utils.cache._get_redis", return_value=mock_redis):
        await cache_set("key", {"data": 1})  # should not raise
