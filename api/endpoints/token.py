from fastapi import APIRouter

from utils.spotify_token import get_spotify_token

router = APIRouter()


@router.get("/token")
async def get_token():
    token = await get_spotify_token()
    return {"access_token": token}
