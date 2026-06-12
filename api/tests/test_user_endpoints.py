"""Integration tests for /user/* endpoints — written before the router (TDD)."""
import pytest
from httpx import AsyncClient, ASGITransport

from main import app
from db import init_db, get_db_path


@pytest.fixture
async def client(tmp_path):
    path = str(tmp_path / "test.db")
    await init_db(path)
    app.dependency_overrides[get_db_path] = lambda: path
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    app.dependency_overrides.pop(get_db_path, None)


# ── GET /user/profile/{user_id} ───────────────────────────────────────────────

async def test_get_profile_not_found(client):
    r = await client.get("/user/profile/unknown-user")
    assert r.status_code == 200
    body = r.json()
    assert body["found"] is False
    assert body["profile"] == {}


async def test_get_profile_returns_saved(client):
    await client.put("/user/profile/user1", json={"profile": {"genres": ["rock"]}})
    r = await client.get("/user/profile/user1")
    assert r.status_code == 200
    body = r.json()
    assert body["found"] is True
    assert body["profile"]["genres"] == ["rock"]


# ── PUT /user/profile/{user_id} ───────────────────────────────────────────────

async def test_put_profile_creates(client):
    data = {"genres": ["rock"], "decade_weights": {"1990s": 0.8}}
    r = await client.put("/user/profile/user1", json={"profile": data})
    assert r.status_code == 200
    assert r.json()["ok"] is True


async def test_put_profile_updates_existing(client):
    await client.put("/user/profile/user1", json={"profile": {"genres": ["rock"]}})
    await client.put("/user/profile/user1", json={"profile": {"genres": ["jazz"]}})
    r = await client.get("/user/profile/user1")
    assert r.json()["profile"]["genres"] == ["jazz"]


# ── POST /user/signal ─────────────────────────────────────────────────────────

async def test_post_signal_like(client):
    r = await client.post("/user/signal", json={
        "user_id": "user1", "artist": "Radiohead",
        "genres": ["rock", "alternative"], "decade": "1990", "action": "like",
    })
    assert r.status_code == 200
    assert r.json()["ok"] is True


async def test_post_signal_dislike(client):
    r = await client.post("/user/signal", json={
        "user_id": "user1", "artist": "Radiohead", "action": "dislike",
    })
    assert r.status_code == 200


async def test_post_signal_skip(client):
    r = await client.post("/user/signal", json={
        "user_id": "user1", "artist": "Radiohead", "action": "skip",
    })
    assert r.status_code == 200


async def test_post_signal_save(client):
    r = await client.post("/user/signal", json={
        "user_id": "user1", "artist": "Radiohead", "action": "save",
    })
    assert r.status_code == 200


async def test_post_signal_invalid_action_returns_422(client):
    r = await client.post("/user/signal", json={
        "user_id": "user1", "artist": "Radiohead", "action": "love",
    })
    assert r.status_code == 422


async def test_post_signal_missing_required_fields_returns_422(client):
    r = await client.post("/user/signal", json={"user_id": "user1"})
    assert r.status_code == 422


# ── GET /user/boost ───────────────────────────────────────────────────────────

async def test_get_boost_no_history(client):
    r = await client.get("/user/boost?user_id=user1&artists=Radiohead,Portishead")
    assert r.status_code == 200
    assert r.json()["scores"] == {}


async def test_get_boost_empty_artists_param(client):
    r = await client.get("/user/boost?user_id=user1")
    assert r.status_code == 200
    assert r.json()["scores"] == {}


async def test_get_boost_with_co_occurrence_data(client):
    # Build co-occurrence via signals
    for uid, a, b in [("u1", "Radiohead", "Portishead"), ("u2", "Portishead", "Radiohead")]:
        await client.post("/user/signal", json={"user_id": uid, "artist": a, "action": "like"})
        await client.post("/user/signal", json={"user_id": uid, "artist": b, "action": "like"})
    # Ask for boost for user who likes Radiohead
    await client.post("/user/signal", json={"user_id": "target", "artist": "Radiohead", "action": "like"})
    r = await client.get("/user/boost?user_id=target&artists=Portishead,Massive+Attack")
    assert r.status_code == 200
    scores = r.json()["scores"]
    assert "Portishead" in scores
    assert 0 < scores["Portishead"] < 1
    assert "Massive Attack" not in scores


# ── POST /user/merge ──────────────────────────────────────────────────────────

async def test_post_merge_transfers_signals(client):
    await client.post("/user/signal", json={"user_id": "anon", "artist": "Radiohead", "action": "like"})
    await client.post("/user/signal", json={"user_id": "anon", "artist": "Portishead", "action": "like"})
    r = await client.post("/user/merge", json={"from_id": "anon", "to_id": "spotify-user"})
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["signals_migrated"] == 2


async def test_post_merge_empty_source_returns_zero(client):
    r = await client.post("/user/merge", json={"from_id": "ghost", "to_id": "spotify-user"})
    assert r.status_code == 200
    assert r.json()["signals_migrated"] == 0


async def test_post_merge_migrated_signals_visible_via_boost(client):
    await client.post("/user/signal", json={"user_id": "anon", "artist": "Radiohead", "action": "like"})
    await client.post("/user/signal", json={"user_id": "anon", "artist": "Portishead", "action": "like"})
    await client.post("/user/merge", json={"from_id": "anon", "to_id": "spotify-user"})
    # Boost should now reflect the merged signals
    r = await client.get("/user/boost?user_id=spotify-user&artists=Portishead")
    assert r.status_code == 200
    # spotify-user now has Radiohead + Portishead signals, so co-occurrence exists
    # (though the co-occurrence was recorded under "anon", the liked-artists query now uses "spotify-user")
    # co_occurrence(Portishead, Radiohead) was set when anon liked Portishead; data is global
    # So boost for spotify-user's liked artist "Radiohead" vs target "Portishead" should be > 0
    scores = r.json()["scores"]
    assert "Portishead" in scores
