import base64
import time
import httpx
import os
from dotenv import load_dotenv

load_dotenv()

SPOTIFY_CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID")
SPOTIFY_CLIENT_SECRET = os.getenv("SPOTIFY_CLIENT_SECRET")

_cache: dict = {"token": None, "expires_at": 0.0}


async def get_spotify_token() -> str:
    now = time.monotonic()
    if _cache["token"] and now < _cache["expires_at"]:
        return _cache["token"]

    if not SPOTIFY_CLIENT_ID or not SPOTIFY_CLIENT_SECRET:
        raise RuntimeError("SPOTIFY_CLIENT_ID or SPOTIFY_CLIENT_SECRET is missing")

    b64 = base64.b64encode(f"{SPOTIFY_CLIENT_ID}:{SPOTIFY_CLIENT_SECRET}".encode()).decode()

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://accounts.spotify.com/api/token",
            headers={"Authorization": f"Basic {b64}", "Content-Type": "application/x-www-form-urlencoded"},
            data={"grant_type": "client_credentials"},
        )

    if resp.status_code != 200:
        raise RuntimeError(f"Failed to get Spotify token: {resp.status_code}")

    data = resp.json()
    token = data["access_token"]
    expires_in = data.get("expires_in", 3600)

    _cache["token"] = token
    _cache["expires_at"] = now + expires_in - 60  # 60s safety margin

    return token
