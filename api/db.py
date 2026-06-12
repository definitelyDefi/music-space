"""SQLite persistence layer — user profiles, signals, co-occurrence."""
import aiosqlite
import json
import time
import os
from pathlib import Path
from typing import Any

DB_PATH: str = os.getenv("MUSICSPACE_DB", str(Path(__file__).parent / "musicspace.db"))


async def init_db(db_path: str | None = None) -> None:
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS user_profiles (
                user_id TEXT PRIMARY KEY,
                profile TEXT NOT NULL DEFAULT '{}',
                updated_at REAL NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS signals (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id TEXT NOT NULL,
                artist TEXT NOT NULL,
                genres TEXT NOT NULL DEFAULT '[]',
                decade TEXT,
                action TEXT NOT NULL CHECK(action IN ('like','dislike','skip','save')),
                created_at REAL NOT NULL
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS co_occurrence (
                artist_a TEXT NOT NULL,
                artist_b TEXT NOT NULL,
                count INTEGER NOT NULL DEFAULT 1,
                PRIMARY KEY (artist_a, artist_b)
            )
        """)
        await db.execute(
            "CREATE INDEX IF NOT EXISTS idx_signals_user ON signals(user_id, created_at DESC)"
        )
        await db.execute(
            "CREATE INDEX IF NOT EXISTS idx_co_occ_a ON co_occurrence(artist_a)"
        )
        await db.commit()


async def get_profile(user_id: str, db_path: str | None = None) -> dict[str, Any] | None:
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        async with db.execute(
            "SELECT profile FROM user_profiles WHERE user_id = ?", (user_id,)
        ) as cursor:
            row = await cursor.fetchone()
    return json.loads(row[0]) if row else None


async def put_profile(user_id: str, profile: dict[str, Any], db_path: str | None = None) -> None:
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        await db.execute(
            """INSERT INTO user_profiles (user_id, profile, updated_at)
               VALUES (?, ?, ?)
               ON CONFLICT(user_id) DO UPDATE
               SET profile = excluded.profile, updated_at = excluded.updated_at""",
            (user_id, json.dumps(profile), time.time()),
        )
        await db.commit()


async def insert_signal(
    user_id: str,
    artist: str,
    genres: list[str],
    decade: str | None,
    action: str,
    db_path: str | None = None,
) -> None:
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        await db.execute(
            """INSERT INTO signals (user_id, artist, genres, decade, action, created_at)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (user_id, artist, json.dumps(genres), decade, action, time.time()),
        )
        if action in ("like", "save"):
            async with db.execute(
                """SELECT DISTINCT artist FROM signals
                   WHERE user_id = ? AND action IN ('like','save') AND artist != ?
                   ORDER BY created_at DESC LIMIT 50""",
                (user_id, artist),
            ) as cur:
                recent = [row[0] for row in await cur.fetchall()]
            for other in recent:
                await db.execute(
                    """INSERT INTO co_occurrence (artist_a, artist_b, count) VALUES (?, ?, 1)
                       ON CONFLICT(artist_a, artist_b) DO UPDATE SET count = count + 1""",
                    (artist, other),
                )
                await db.execute(
                    """INSERT INTO co_occurrence (artist_a, artist_b, count) VALUES (?, ?, 1)
                       ON CONFLICT(artist_a, artist_b) DO UPDATE SET count = count + 1""",
                    (other, artist),
                )
        await db.commit()


async def get_boost(
    user_id: str, artists: list[str], db_path: str | None = None
) -> dict[str, float]:
    if not artists:
        return {}
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        async with db.execute(
            """SELECT DISTINCT artist FROM signals
               WHERE user_id = ? AND action IN ('like','save')
               ORDER BY created_at DESC LIMIT 50""",
            (user_id,),
        ) as cur:
            liked = [row[0] for row in await cur.fetchall()]
        if not liked:
            return {}
        ph_liked = ",".join("?" * len(liked))
        ph_target = ",".join("?" * len(artists))
        async with db.execute(
            f"""SELECT artist_b, SUM(count) AS total
                FROM co_occurrence
                WHERE artist_a IN ({ph_liked}) AND artist_b IN ({ph_target})
                GROUP BY artist_b""",
            (*liked, *artists),
        ) as cur:
            rows = await cur.fetchall()
    return {row[0]: row[1] / (row[1] + 10.0) for row in rows}


async def merge_profiles(from_id: str, to_id: str, db_path: str | None = None) -> int:
    """Migrate from_id's signals into to_id. Returns number of signals moved."""
    path = db_path or DB_PATH
    async with aiosqlite.connect(path) as db:
        async with db.execute(
            "SELECT COUNT(*) FROM signals WHERE user_id = ?", (from_id,)
        ) as cur:
            count = (await cur.fetchone())[0]
        if count == 0:
            return 0
        await db.execute(
            "UPDATE signals SET user_id = ? WHERE user_id = ?", (to_id, from_id)
        )
        async with db.execute(
            "SELECT profile FROM user_profiles WHERE user_id = ?", (to_id,)
        ) as cur:
            to_exists = (await cur.fetchone()) is not None
        if not to_exists:
            async with db.execute(
                "SELECT profile FROM user_profiles WHERE user_id = ?", (from_id,)
            ) as cur:
                from_row = await cur.fetchone()
            if from_row is not None:
                await db.execute(
                    """INSERT INTO user_profiles (user_id, profile, updated_at)
                       VALUES (?, ?, ?) ON CONFLICT(user_id) DO NOTHING""",
                    (to_id, from_row[0], time.time()),
                )
        await db.execute("DELETE FROM user_profiles WHERE user_id = ?", (from_id,))
        await db.commit()
    return count


def get_db_path() -> str:
    return DB_PATH
