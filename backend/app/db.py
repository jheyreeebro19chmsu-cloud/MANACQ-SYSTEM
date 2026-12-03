"""SQLite database initialization and seed data for GRPMIS."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
from pathlib import Path


def _resolve_db_path() -> Path:
    if os.environ.get("GRPMIS_DB_PATH"):
        return Path(os.environ["GRPMIS_DB_PATH"])
    if os.environ.get("VERCEL"):
        return Path(tempfile.gettempdir()) / "grpmis.db"
    default_path = Path(__file__).resolve().parent.parent / "grpmis.db"
    if os.access(default_path.parent, os.W_OK):
        return default_path
    return Path(tempfile.gettempdir()) / "grpmis.db"


DB_PATH = _resolve_db_path()


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def log_audit_event(conn: sqlite3.Connection, user_id: int, module: str, action: str) -> None:
    conn.execute(
        "INSERT INTO audit_logs (user_id, module, action) VALUES (?, ?, ?)",
        (user_id, module, action),
    )


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                initials TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'Graduate Researcher',
                program TEXT NOT NULL DEFAULT 'Master of Science in Education · Thesis Track',
                research_progress INTEGER NOT NULL DEFAULT 83,
                readiness_score INTEGER NOT NULL DEFAULT 80,
                strict_privacy INTEGER NOT NULL DEFAULT 1,
                email_updates INTEGER NOT NULL DEFAULT 1,
                notifications_read INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS progress_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                label TEXT NOT NULL,
                value INTEGER NOT NULL,
                status TEXT NOT NULL,
                tone TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS research_topics (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Thesis',
                adviser TEXT NOT NULL DEFAULT 'Dr. Roberto Reyes',
                ethics_code TEXT NOT NULL DEFAULT 'CHMSU-REC-2026-041',
                abstract TEXT NOT NULL DEFAULT '',
                phase TEXT NOT NULL DEFAULT 'Data Collection',
                progress INTEGER NOT NULL DEFAULT 76,
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS publications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                journal TEXT NOT NULL,
                authors TEXT NOT NULL DEFAULT '',
                manuscript_type TEXT NOT NULL DEFAULT 'Journal Article',
                status TEXT NOT NULL DEFAULT 'Drafting',
                target_date TEXT NOT NULL DEFAULT '2026-12-15',
                doi TEXT NOT NULL DEFAULT '',
                checks_json TEXT NOT NULL DEFAULT '[true, true, true, false, false]',
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS milestones (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                date TEXT NOT NULL,
                month TEXT NOT NULL,
                title TEXT NOT NULL,
                meta TEXT NOT NULL,
                status TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS adviser_feedback (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                adviser_name TEXT NOT NULL,
                adviser_initials TEXT NOT NULL,
                time_label TEXT NOT NULL,
                comment TEXT NOT NULL,
                section TEXT NOT NULL,
                acknowledged INTEGER NOT NULL DEFAULT 0,
                reply TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                report_type TEXT NOT NULL DEFAULT 'Semester Progress Summary',
                research_progress INTEGER NOT NULL,
                readiness_score INTEGER NOT NULL,
                completed_milestones INTEGER NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                module TEXT NOT NULL,
                action TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users (id)
            );
            """
        )
        _ensure_column(conn, "users", "password_hash", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "adviser_feedback", "reply", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "reports", "report_type", "TEXT NOT NULL DEFAULT 'Semester Progress Summary'")
        _ensure_column(conn, "reports", "notes", "TEXT NOT NULL DEFAULT ''")
        conn.commit()
        user_id = seed_default_user(conn, "jhey.ebro@chmsu.edu.ph", "Jhey Ree Ebro", "JE")
        ensure_user_seed_records(conn, user_id, "Jhey Ree Ebro")


def ensure_user_seed_records(conn: sqlite3.Connection, user_id: int, full_name: str) -> None:
    topic_count = conn.execute("SELECT COUNT(*) AS cnt FROM research_topics WHERE user_id = ?", (user_id,)).fetchone()["cnt"]
    if topic_count == 0:
        conn.executemany(
            """
            INSERT INTO research_topics (user_id, title, category, adviser, ethics_code, abstract, phase, progress)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
                    "Thesis",
                    "Dr. Roberto Reyes",
                    "CHMSU-REC-2026-041",
                    "Investigates the impact of structured digital scaffolding modules on non-routine mathematical problem-solving proficiency among 180 pre-service educators.",
                    "Data Collection",
                    76,
                ),
                (
                    user_id,
                    "Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas",
                    "Action Research",
                    "Dr. Andrea Lim",
                    "CHMSU-REC-2026-089",
                    "Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries.",
                    "Analysis",
                    64,
                ),
                (
                    user_id,
                    "Formative AI-Assisted Feedback Loops in Graduate Academic Writing Seminars",
                    "Institutional Study",
                    "Prof. Miguel Santos",
                    "CHMSU-REC-2026-112",
                    "Explores how rubric-aligned formative feedback interventions affect literature synthesis quality and citation accuracy among graduate students.",
                    "Ethics Review",
                    42,
                ),
                (
                    user_id,
                    "Baseline Assessment of Research Mentorship Satisfaction in State University Graduate Programs",
                    "Capstone",
                    "Dr. Roberto Reyes",
                    "CHMSU-REC-2025-214",
                    "Completed descriptive-correlational study identifying key adviser communication practices that significantly predict on-time thesis completion rates.",
                    "Completed",
                    100,
                ),
            ],
        )

    pub_count = conn.execute("SELECT COUNT(*) AS cnt FROM publications WHERE user_id = ?", (user_id,)).fetchone()["cnt"]
    if pub_count == 0:
        conn.executemany(
            """
            INSERT INTO publications (user_id, title, journal, authors, manuscript_type, status, target_date, doi, checks_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms",
                    "Philippine Journal of Educational Measurement & Research",
                    f"{full_name}, R. Reyes",
                    "Journal Article",
                    "Under Peer Review",
                    "2026-12-18",
                    "10.5281/pjemr.2026.0142",
                    json.dumps([True, True, True, True, True]),
                ),
                (
                    user_id,
                    "Designing Privacy-Preserving Graduate Research Dashboards for State Universities",
                    "ASEAN Higher Education Technology Conference 2026",
                    f"{full_name}, A. Lim",
                    "Conference Paper",
                    "Internal Review",
                    "2027-01-25",
                    "",
                    json.dumps([True, True, True, True, False]),
                ),
                (
                    user_id,
                    "Open-Access Metadata Standards for Regional Graduate Thesis Repositories",
                    "Journal of Philippine Librarianship & Information Studies",
                    f"{full_name}, A. Lim, M. Santos",
                    "Journal Article",
                    "Drafting",
                    "2027-03-10",
                    "",
                    json.dumps([True, True, False, False, False]),
                ),
                (
                    user_id,
                    "Mentorship Communication Patterns and Thesis Completion Outcomes in Public HEIs",
                    "CHMSU Graduate Research Journal (Vol. 14, Issue 2)",
                    f"{full_name}, R. Reyes",
                    "Journal Article",
                    "Published",
                    "2026-08-30",
                    "10.5281/chmsu.grj.2026.1402",
                    json.dumps([True, True, True, True, True]),
                ),
            ],
        )

    report_count = conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE user_id = ?", (user_id,)).fetchone()["cnt"]
    if report_count == 0:
        conn.executemany(
            """
            INSERT INTO reports (user_id, title, report_type, research_progress, readiness_score, completed_milestones, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "Mid-Semester Graduate Progress Snapshot",
                    "Semester Progress Summary",
                    74,
                    68,
                    2,
                    "Proposal approved by panel; REC ethics clearance issued; pilot data collection completed across two sections.",
                ),
                (
                    user_id,
                    "Advisory Panel Consultation Packet — Cycle 2",
                    "Adviser Review Packet",
                    80,
                    72,
                    2,
                    "Compiled Chapter 3 revisions, reliability test tables, and statistical analysis plan for Dr. Reyes and Prof. Santos.",
                ),
                (
                    user_id,
                    "Q4 Journal Submission Readiness Dossier",
                    "Publication Readiness Dossier",
                    83,
                    80,
                    2,
                    "PJEMR manuscript passed similarity check (9%) and entered external peer review.",
                ),
            ],
        )

    conn.commit()


def seed_default_user(conn: sqlite3.Connection, email: str, full_name: str, initials: str) -> int:
    existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        user_id = int(existing["id"])
        ensure_user_seed_records(conn, user_id, full_name)
        return user_id

    cur = conn.execute(
        """
        INSERT INTO users (email, full_name, initials)
        VALUES (?, ?, ?)
        """,
        (email, full_name, initials),
    )
    user_id = int(cur.lastrowid)

    conn.executemany(
        """
        INSERT INTO progress_items (user_id, label, value, status, tone)
        VALUES (?, ?, ?, ?, ?)
        """,
        [
            (user_id, "Chapter 1 · Introduction & Research Problem", 100, "Complete", "emerald"),
            (user_id, "Chapter 2 · Review of Related Literature", 100, "Complete", "emerald"),
            (user_id, "REC Ethics Clearance & Instrument Validation", 100, "Complete", "emerald"),
            (user_id, "Chapter 3 · Research Methodology & Design", 88, "In progress", "blue"),
            (user_id, "Data Collection & Fieldwork Execution", 72, "In progress", "blue"),
            (user_id, "Chapter 4–5 · Statistical Analysis & Discussion", 38, "In progress", "amber"),
        ],
    )

    conn.executemany(
        """
        INSERT INTO milestones (user_id, date, month, title, meta, status, completed)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (user_id, "12", "SEP", "Thesis proposal defense approved", "Passed with minor revisions · Panel A", "Scheduled", 1),
            (user_id, "28", "OCT", "REC ethics clearance certificate issued", "Protocol CHMSU-REC-2026-041", "Priority", 1),
            (user_id, "18", "NOV", "Submit revised Chapter 3 methodology", "Due in 3 days · Upload to adviser portal", "Priority", 0),
            (user_id, "24", "NOV", "Adviser consultation & dataset audit", "10:00 AM · Graduate Research Hub Room 204", "Scheduled", 0),
            (user_id, "06", "DEC", "Graduate research colloquium", "15-minute oral presentation slot", "Upcoming", 0),
            (user_id, "14", "DEC", "Statistical validation with consultant", "2:00 PM · SPSS/R output verification", "Scheduled", 0),
            (user_id, "22", "JAN", "Pre-oral defense manuscript submission", "Submit 4 bound copies to Graduate Office", "Priority", 0),
        ],
    )

    conn.executemany(
        """
        INSERT INTO adviser_feedback (user_id, adviser_name, adviser_initials, time_label, comment, section, acknowledged, reply)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        [
            (
                user_id,
                "Dr. Roberto Reyes",
                "DR",
                "2 hours ago",
                "Strengthen the alignment between your conceptual framework diagram and the moderator variables presented in Table 4. The quasi-experimental dataset is progressing very well.",
                "Chapter 3 · Methodology",
                0,
                "",
            ),
            (
                user_id,
                "Dr. Andrea Lim",
                "AL",
                "Yesterday",
                "Include the Cronbach's alpha reliability coefficients and pilot-test sample demographics in Appendix C prior to pre-oral routing.",
                "Instrument Validation",
                0,
                "",
            ),
            (
                user_id,
                "Prof. Miguel Santos",
                "MS",
                "3 days ago",
                "Check normality assumptions using Shapiro-Wilk before running ANCOVA on the posttest scores; document effect sizes (partial eta squared).",
                "Chapter 4 · Statistical Plan",
                1,
                "Completed Shapiro-Wilk diagnostics and added partial eta squared reporting to the analysis script.",
            ),
            (
                user_id,
                "Dr. Roberto Reyes",
                "DR",
                "2 weeks ago",
                "Literature synthesis in Section 2.3 is thorough. Add two recent 2025 ASEAN teacher-education citations to strengthen regional context.",
                "Chapter 2 · Literature Review",
                1,
                "Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references.",
            ),
        ],
    )

    ensure_user_seed_records(conn, user_id, full_name)
    conn.commit()
    return user_id
