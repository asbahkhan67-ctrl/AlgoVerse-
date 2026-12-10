"""SQLite persistence helpers and schema initialization for AlgoVerse."""

from __future__ import annotations

import os
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

_DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "algoverse.db"


def get_db_path() -> Path:
    """Resolve the active SQLite database path dynamically from ALGOVERSE_DB_PATH."""
    raw = os.environ.get("ALGOVERSE_DB_PATH")
    path = Path(raw) if raw else _DEFAULT_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    """Yield a context-managed SQLite connection with Row factory enabled."""
    db_path = get_db_path()
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA foreign_keys = ON;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create the users, datasets, and saved_runs tables if they do not exist."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS datasets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                name TEXT NOT NULL,
                data_type TEXT NOT NULL,
                item_count INTEGER NOT NULL,
                items_json TEXT NOT NULL,
                scenario_label TEXT NOT NULL,
                inversion_count INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS saved_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                algorithm TEXT NOT NULL,
                title TEXT NOT NULL,
                data_type TEXT NOT NULL,
                item_count INTEGER NOT NULL,
                comparisons INTEGER NOT NULL,
                swaps INTEGER NOT NULL,
                total_us REAL NOT NULL,
                stage_timings_json TEXT NOT NULL,
                config_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_datasets_user_id ON datasets (user_id);
            CREATE INDEX IF NOT EXISTS idx_saved_runs_user_id ON saved_runs (user_id);
            """
        )
