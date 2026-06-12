"""Unit tests for db.py — written first (TDD)."""
import pytest
import aiosqlite
import json

from db import init_db, get_profile, put_profile, insert_signal, get_boost, merge_profiles


@pytest.fixture
async def db_path(tmp_path):
    path = str(tmp_path / "test.db")
    await init_db(path)
    return path


# ── init_db ───────────────────────────────────────────────────────────────────

async def test_init_db_creates_all_tables(tmp_path):
    path = str(tmp_path / "test.db")
    await init_db(path)
    async with aiosqlite.connect(path) as conn:
        async with conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        ) as cur:
            tables = {row[0] for row in await cur.fetchall()}
    assert "user_profiles" in tables
    assert "signals" in tables
    assert "co_occurrence" in tables


async def test_init_db_is_idempotent(tmp_path):
    path = str(tmp_path / "test.db")
    await init_db(path)
    await init_db(path)  # second call must not raise


# ── get_profile / put_profile ─────────────────────────────────────────────────

async def test_get_profile_returns_none_when_missing(db_path):
    result = await get_profile("nonexistent", db_path)
    assert result is None


async def test_put_profile_creates_new(db_path):
    await put_profile("user1", {"artists": ["Radiohead"], "genres": ["rock"]}, db_path)
    result = await get_profile("user1", db_path)
    assert result == {"artists": ["Radiohead"], "genres": ["rock"]}


async def test_put_profile_updates_existing(db_path):
    await put_profile("user1", {"artists": ["Radiohead"]}, db_path)
    await put_profile("user1", {"artists": ["Portishead"]}, db_path)
    result = await get_profile("user1", db_path)
    assert result == {"artists": ["Portishead"]}


# ── insert_signal ─────────────────────────────────────────────────────────────

async def test_insert_signal_stores_record(db_path):
    await insert_signal("user1", "Radiohead", ["rock", "alternative"], "1990", "like", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute(
            "SELECT user_id, artist, genres, decade, action FROM signals"
        ) as cur:
            rows = await cur.fetchall()
    assert len(rows) == 1
    assert rows[0][0] == "user1"
    assert rows[0][1] == "Radiohead"
    assert json.loads(rows[0][2]) == ["rock", "alternative"]
    assert rows[0][3] == "1990"
    assert rows[0][4] == "like"


async def test_insert_signal_all_actions_accepted(db_path):
    for action in ("like", "dislike", "skip", "save"):
        await insert_signal("user1", "Radiohead", [], None, action, db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute("SELECT COUNT(*) FROM signals") as cur:
            row = await cur.fetchone()
    assert row[0] == 4


# ── co-occurrence updates ─────────────────────────────────────────────────────

async def test_insert_signal_updates_co_occurrence_for_liked_tracks(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    await insert_signal("user1", "Portishead", [], None, "like", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute(
            "SELECT artist_a, artist_b, count FROM co_occurrence ORDER BY artist_a, artist_b"
        ) as cur:
            rows = await cur.fetchall()
    pairs = {(r[0], r[1]): r[2] for r in rows}
    assert pairs.get(("Portishead", "Radiohead")) == 1
    assert pairs.get(("Radiohead", "Portishead")) == 1


async def test_insert_signal_also_creates_co_occurrence_for_save(db_path):
    await insert_signal("user1", "Radiohead", [], None, "save", db_path)
    await insert_signal("user1", "Portishead", [], None, "save", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute("SELECT COUNT(*) FROM co_occurrence") as cur:
            row = await cur.fetchone()
    assert row[0] == 2


async def test_insert_signal_increments_co_occurrence_across_users(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    await insert_signal("user1", "Portishead", [], None, "like", db_path)
    await insert_signal("user2", "Portishead", [], None, "like", db_path)
    await insert_signal("user2", "Radiohead", [], None, "like", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute(
            "SELECT count FROM co_occurrence WHERE artist_a='Radiohead' AND artist_b='Portishead'"
        ) as cur:
            row = await cur.fetchone()
    assert row[0] == 2


async def test_insert_signal_skips_co_occurrence_for_dislike_and_skip(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    await insert_signal("user1", "Portishead", [], None, "dislike", db_path)
    await insert_signal("user1", "Massive Attack", [], None, "skip", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute("SELECT COUNT(*) FROM co_occurrence") as cur:
            row = await cur.fetchone()
    assert row[0] == 0


async def test_insert_signal_no_self_co_occurrence(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute(
            "SELECT COUNT(*) FROM co_occurrence WHERE artist_a = artist_b"
        ) as cur:
            row = await cur.fetchone()
    assert row[0] == 0


# ── get_boost ─────────────────────────────────────────────────────────────────

async def test_get_boost_returns_empty_when_no_signals(db_path):
    scores = await get_boost("user1", ["Radiohead", "Portishead"], db_path)
    assert scores == {}


async def test_get_boost_returns_empty_for_empty_artist_list(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    scores = await get_boost("user1", [], db_path)
    assert scores == {}


async def test_get_boost_returns_scores_based_on_co_occurrence(db_path):
    await insert_signal("user1", "Radiohead", [], None, "like", db_path)
    await insert_signal("user1", "Portishead", [], None, "like", db_path)
    await insert_signal("user2", "Portishead", [], None, "like", db_path)
    await insert_signal("user2", "Radiohead", [], None, "like", db_path)
    scores = await get_boost("user1", ["Portishead", "Massive Attack"], db_path)
    assert "Portishead" in scores
    assert scores["Portishead"] > 0
    assert "Massive Attack" not in scores


async def test_get_boost_normalizes_between_0_and_1(db_path):
    for i in range(20):
        await insert_signal(f"seeder{i}", "Radiohead", [], None, "like", db_path)
        await insert_signal(f"seeder{i}", "Portishead", [], None, "like", db_path)
    await insert_signal("target", "Radiohead", [], None, "like", db_path)
    scores = await get_boost("target", ["Portishead"], db_path)
    assert "Portishead" in scores
    assert 0 < scores["Portishead"] < 1


# ── merge_profiles ────────────────────────────────────────────────────────────

async def test_merge_profiles_transfers_signals(db_path):
    await insert_signal("anon", "Radiohead", [], None, "like", db_path)
    await insert_signal("anon", "Portishead", [], None, "like", db_path)
    migrated = await merge_profiles("anon", "spotify-user", db_path)
    assert migrated == 2
    async with aiosqlite.connect(db_path) as conn:
        async with conn.execute("SELECT DISTINCT user_id FROM signals") as cur:
            ids = [r[0] for r in await cur.fetchall()]
    assert ids == ["spotify-user"]


async def test_merge_profiles_copies_profile_when_to_has_none(db_path):
    await put_profile("anon", {"genres": ["rock"]}, db_path)
    await insert_signal("anon", "Radiohead", [], None, "like", db_path)
    await merge_profiles("anon", "spotify-user", db_path)
    profile = await get_profile("spotify-user", db_path)
    assert profile == {"genres": ["rock"]}


async def test_merge_profiles_preserves_existing_to_profile(db_path):
    await put_profile("anon", {"genres": ["rock"]}, db_path)
    await put_profile("spotify-user", {"genres": ["jazz"]}, db_path)
    await insert_signal("anon", "Radiohead", [], None, "like", db_path)
    await merge_profiles("anon", "spotify-user", db_path)
    profile = await get_profile("spotify-user", db_path)
    assert profile == {"genres": ["jazz"]}


async def test_merge_profiles_removes_from_id_profile(db_path):
    await put_profile("anon", {"genres": ["rock"]}, db_path)
    await insert_signal("anon", "Radiohead", [], None, "like", db_path)
    await merge_profiles("anon", "spotify-user", db_path)
    assert await get_profile("anon", db_path) is None


async def test_merge_profiles_returns_zero_when_no_signals(db_path):
    result = await merge_profiles("ghost", "spotify-user", db_path)
    assert result == 0
