"""User profile, signal, boost, and merge endpoints."""
from typing import Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

import db

router = APIRouter(prefix="/user", tags=["user"])

_VALID_ACTIONS = {"like", "dislike", "skip", "save"}


class ProfileBody(BaseModel):
    profile: dict[str, Any]


class SignalBody(BaseModel):
    user_id: str
    artist: str
    genres: list[str] = []
    decade: str | None = None
    action: str


class MergeBody(BaseModel):
    from_id: str
    to_id: str


@router.get("/profile/{user_id}")
async def get_profile(user_id: str, path: str = Depends(db.get_db_path)):
    profile = await db.get_profile(user_id, path)
    if profile is None:
        return {"found": False, "profile": {}}
    return {"found": True, "profile": profile}


@router.put("/profile/{user_id}")
async def put_profile(user_id: str, body: ProfileBody, path: str = Depends(db.get_db_path)):
    await db.put_profile(user_id, body.profile, path)
    return {"ok": True}


@router.post("/signal")
async def post_signal(body: SignalBody, path: str = Depends(db.get_db_path)):
    if body.action not in _VALID_ACTIONS:
        raise HTTPException(status_code=422, detail=f"action must be one of {sorted(_VALID_ACTIONS)}")
    await db.insert_signal(body.user_id, body.artist, body.genres, body.decade, body.action, path)
    return {"ok": True}


@router.get("/boost")
async def get_boost(
    user_id: str,
    artists: str = "",
    path: str = Depends(db.get_db_path),
):
    artist_list = [a.strip() for a in artists.split(",") if a.strip()] if artists else []
    scores = await db.get_boost(user_id, artist_list, path)
    return {"scores": scores}


@router.post("/merge")
async def merge(body: MergeBody, path: str = Depends(db.get_db_path)):
    migrated = await db.merge_profiles(body.from_id, body.to_id, path)
    return {"ok": True, "signals_migrated": migrated}
