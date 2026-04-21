"""
Redis cache with graceful fallback — if Redis is unavailable, all calls are no-ops.
"""
import json
import logging

logger = logging.getLogger(__name__)

_redis = None
_redis_checked = False


async def _get_redis():
    global _redis, _redis_checked
    if _redis_checked:
        return _redis
    _redis_checked = True
    try:
        import redis.asyncio as aioredis
        client = aioredis.Redis(host="localhost", port=6379, decode_responses=True, socket_connect_timeout=1)
        await client.ping()
        _redis = client
        logger.info("[Cache] Redis connected")
    except Exception as e:
        logger.warning(f"[Cache] Redis unavailable ({e}) — caching disabled")
        _redis = None
    return _redis


def make_key(type_: str, query: str, depth: int, include_original: bool, offset: int) -> str:
    """Cache key covers the expensive parts (enrichment). Year filters applied on read."""
    q = query.lower().strip()
    return f"recs:v1:{type_}:{q}:{depth}:{include_original}:{offset}"


async def get(key: str) -> dict | None:
    r = await _get_redis()
    if r is None:
        return None
    try:
        raw = await r.get(key)
        return json.loads(raw) if raw else None
    except Exception as e:
        logger.debug(f"[Cache] get error: {e}")
        return None


async def set(key: str, value: dict, ttl: int = 3600) -> None:
    r = await _get_redis()
    if r is None:
        return
    try:
        await r.setex(key, ttl, json.dumps(value))
    except Exception as e:
        logger.debug(f"[Cache] set error: {e}")
