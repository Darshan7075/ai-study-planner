import json
import os
import sqlite3
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(__file__), "study_planner.db")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS assessments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT NOT NULL,
                name TEXT NOT NULL,
                score REAL NOT NULL,
                rank TEXT NOT NULL,
                rank_icon TEXT NOT NULL,
                rank_color TEXT NOT NULL,
                cluster INTEGER NOT NULL,
                previous_marks INTEGER NOT NULL,
                burnout_json TEXT,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS study_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT NOT NULL,
                log_type TEXT NOT NULL,
                label TEXT NOT NULL,
                minutes INTEGER NOT NULL,
                xp INTEGER NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def save_assessment(record: dict) -> int:
    created_at = record.get("created_at") or datetime.utcnow().isoformat()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO assessments (
                student_id, name, score, rank, rank_icon, rank_color,
                cluster, previous_marks, burnout_json, payload_json, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record.get("student_id", "ST-001"),
                record.get("name", "Guest Student"),
                float(record.get("score", 0)),
                record.get("rank", "Silver"),
                record.get("rank_icon", "🥈"),
                record.get("rank_color", "#6366f1"),
                int(record.get("cluster", 0)),
                int(record.get("previous_marks", 0)),
                json.dumps(record.get("burnout")) if record.get("burnout") else None,
                json.dumps(record),
                created_at,
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def list_assessments(limit: int = 20) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT payload_json, created_at FROM assessments ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    results = []
    for row in rows:
        try:
            item = json.loads(row["payload_json"])
            item.setdefault("created_at", row["created_at"])
            results.append(item)
        except Exception:
            continue
    return results


def add_study_log(student_id: str, log_type: str, label: str, minutes: int, xp: int) -> dict:
    created_at = datetime.utcnow().isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO study_logs (student_id, log_type, label, minutes, xp, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (student_id, log_type, label, minutes, xp, created_at),
        )
        conn.commit()
    return get_gamification_stats()


def get_gamification_stats() -> dict:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT log_type, minutes, xp, created_at FROM study_logs ORDER BY id DESC"
        ).fetchall()

    total_xp = sum(int(r["xp"]) for r in rows)
    total_minutes = sum(int(r["minutes"]) for r in rows)
    pomodoros = sum(1 for r in rows if r["log_type"] == "pomodoro")
    level = 1 + (total_xp // 100)

    # 7-day consistency map
    today = datetime.utcnow().date()
    day_totals: dict[str, dict] = {}
    for offset in range(6, -1, -1):
        d = (today - timedelta(days=offset)).isoformat()
        day_totals[d] = {"date": d, "label": (today - timedelta(days=offset)).strftime("%a"), "minutes": 0, "xp": 0}

    active_days: set[str] = set()
    for r in rows:
        day_str = str(r["created_at"])[:10]
        active_days.add(day_str)
        if day_str in day_totals:
            day_totals[day_str]["minutes"] += int(r["minutes"])
            day_totals[day_str]["xp"] += int(r["xp"])

    # Compute current consecutive-day streak ending today or yesterday
    streak = 0
    cursor = today if today.isoformat() in active_days else (today - timedelta(days=1))
    while cursor.isoformat() in active_days:
        streak += 1
        cursor -= timedelta(days=1)

    return {
        "total_xp": total_xp,
        "level": level,
        "xp_in_level": total_xp % 100,
        "streak_days": streak,
        "total_minutes": total_minutes,
        "pomodoro_sessions": pomodoros,
        "weekly_activity": list(day_totals.values()),
    }

