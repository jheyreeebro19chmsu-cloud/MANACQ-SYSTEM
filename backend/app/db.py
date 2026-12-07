"""SQLite database initialization and seed data for GRPMIS."""

from __future__ import annotations

import json
import os
import sqlite3
import tempfile
from pathlib import Path

from .auth import hash_password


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
                role TEXT NOT NULL DEFAULT 'Graduate Student',
                program TEXT NOT NULL DEFAULT 'Master of Science in Education · Thesis Track',
                research_progress INTEGER NOT NULL DEFAULT 83,
                readiness_score INTEGER NOT NULL DEFAULT 75,
                strict_privacy INTEGER NOT NULL DEFAULT 1,
                email_updates INTEGER NOT NULL DEFAULT 1,
                notifications_read INTEGER NOT NULL DEFAULT 0,
                password_hash TEXT NOT NULL DEFAULT ''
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
                submission_date TEXT NOT NULL DEFAULT '',
                review_status TEXT NOT NULL DEFAULT 'Not yet submitted',
                revision_status TEXT NOT NULL DEFAULT 'None',
                publication_date TEXT NOT NULL DEFAULT '',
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

            CREATE TABLE IF NOT EXISTS consultations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                adviser_name TEXT NOT NULL,
                date_label TEXT NOT NULL,
                modality TEXT NOT NULL,
                topic TEXT NOT NULL,
                notes TEXT NOT NULL DEFAULT '',
                follow_up TEXT NOT NULL DEFAULT '',
                completed INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS resources (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                file_type TEXT NOT NULL,
                description TEXT NOT NULL,
                version TEXT NOT NULL DEFAULT 'v2026.1',
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                content_preview TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS managed_users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL,
                role TEXT NOT NULL,
                program TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                research_progress INTEGER NOT NULL DEFAULT 50,
                research_stage TEXT NOT NULL DEFAULT 'Proposal',
                publication_status TEXT NOT NULL DEFAULT 'Drafting',
                FOREIGN KEY (user_id) REFERENCES users (id)
            );

            CREATE TABLE IF NOT EXISTS evaluations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                respondent_role TEXT NOT NULL,
                program TEXT NOT NULL,
                functionality INTEGER NOT NULL,
                usability INTEGER NOT NULL,
                accessibility INTEGER NOT NULL,
                performance INTEGER NOT NULL,
                security INTEGER NOT NULL,
                usefulness INTEGER NOT NULL,
                acceptance INTEGER NOT NULL,
                comments TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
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
        _ensure_column(conn, "publications", "submission_date", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "publications", "review_status", "TEXT NOT NULL DEFAULT 'Not yet submitted'")
        _ensure_column(conn, "publications", "revision_status", "TEXT NOT NULL DEFAULT 'None'")
        _ensure_column(conn, "publications", "publication_date", "TEXT NOT NULL DEFAULT ''")
        # Effectively delete any legacy non-Faculty / non-Graduate Student accounts and their child records
        legacy_ids = [
            row["id"]
            for row in conn.execute(
                "SELECT id FROM users WHERE role NOT IN ('Graduate Student', 'Faculty Adviser')"
            ).fetchall()
        ]
        if legacy_ids:
            placeholders = ",".join("?" for _ in legacy_ids)
            for child_table in (
                "progress_items",
                "research_topics",
                "publications",
                "milestones",
                "adviser_feedback",
                "consultations",
                "resources",
                "managed_users",
                "evaluations",
                "reports",
                "audit_logs",
            ):
                conn.execute(f"DELETE FROM {child_table} WHERE user_id IN ({placeholders})", legacy_ids)
            conn.execute(f"DELETE FROM users WHERE id IN ({placeholders})", legacy_ids)
        conn.execute("DELETE FROM managed_users WHERE role NOT IN ('Graduate Student', 'Faculty Adviser')")
        conn.commit()
        seeded_accounts = [
            (
                "jhey.ebro@chmsu.edu.ph",
                "Jhey Ree Ebro",
                "JE",
                "Graduate Student",
                "Master of Science in Education · Thesis Track",
                "Chmsu@2026",
            ),
            (
                "mc.villanueva@chmsu.edu.ph",
                "Maria Clarisse Villanueva",
                "MV",
                "Graduate Student",
                "Master of Science in Information Technology · Thesis Track",
                "Chmsu@2026",
            ),
            (
                "roberto.reyes@chmsu.edu.ph",
                "Dr. Roberto Reyes",
                "RR",
                "Faculty Adviser",
                "College of Education · Graduate Faculty",
                "Adviser@2026",
            ),
        ]
        for acct_email, acct_name, acct_initials, acct_role, acct_prog, acct_pw in seeded_accounts:
            uid = seed_default_user(
                conn,
                acct_email,
                acct_name,
                acct_initials,
                role=acct_role,
                program=acct_prog,
                default_password=acct_pw,
            )
            ensure_user_seed_records(conn, uid, acct_name)


def ensure_user_seed_records(conn: sqlite3.Connection, user_id: int, full_name: str) -> None:
    if conn.execute("SELECT COUNT(*) AS cnt FROM research_topics WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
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
                    "Data Analysis",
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
                    "Research Completion",
                    100,
                ),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM publications WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO publications (user_id, title, journal, authors, manuscript_type, status, target_date, submission_date, review_status, revision_status, publication_date, doi, checks_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
                    "2026-11-12",
                    "External Peer Review (2 Reviewers)",
                    "Minor Revision Pending",
                    "",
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
                    "Adviser Pre-Submission Screening",
                    "Formatting Check",
                    "",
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
                    "Not yet submitted",
                    "None",
                    "",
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
                    "2026-05-14",
                    "Accepted & Proofed",
                    "Completed",
                    "2026-08-30",
                    "10.5281/chmsu.grj.2026.1402",
                    json.dumps([True, True, True, True, True]),
                ),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM consultations WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO consultations (user_id, adviser_name, date_label, modality, topic, notes, follow_up, completed)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "Dr. Roberto Reyes",
                    "Nov 24, 2026 · 10:00 AM",
                    "In-Person · Graduate Research Hub",
                    "Chapter 3 Sampling & Conceptual Framework Alignment",
                    "Reviewed quasi-experimental group matching and verified instrument administration schedule.",
                    "Revise Table 4 moderator variables and re-upload Chapter 3 PDF.",
                    0,
                ),
                (
                    user_id,
                    "Prof. Miguel Santos",
                    "Nov 10, 2026 · 2:00 PM",
                    "Online · Google Meet",
                    "ANCOVA Normality & Effect Size Diagnostics",
                    "Walked through SPSS/R scripts for Shapiro-Wilk and Levene's homogeneity checks.",
                    "Attach diagnostic appendix tables to Chapter 4 draft.",
                    1,
                ),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM resources WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO resources (user_id, title, category, file_type, description, version, content_preview)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "CHMSU Graduate Thesis & Dissertation Formatting Manual",
                    "Research Guidelines",
                    "PDF Guide",
                    "Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.",
                    "v2026.2",
                    "# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Font: Times New Roman 12pt or Public Sans 11pt\n- Citation Style: APA 7th Edition\n- Required Sections: Title Page, Approval Sheet, Abstract, Chapters 1-5, References, Appendices.",
                ),
                (
                    user_id,
                    "IMRaD & Thesis Proposal Manuscript Template",
                    "Research Templates",
                    "DOCX / MD",
                    "Structured graduate proposal and IMRaD manuscript template with pre-formatted headings, abstract limits, and tables.",
                    "v2026.1",
                    "# Graduate Research Proposal Template\n## Chapter 1: Introduction\n- Background of the Study\n- Statement of the Problem\n- Conceptual Framework\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology\n- Research Design, Respondents, Instrument Validity & Reliability, Ethical Considerations.",
                ),
                (
                    user_id,
                    "CHMSU Journal Submission & Peer-Review Guidelines",
                    "Publication Guidelines",
                    "PDF Guide",
                    "Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.",
                    "v2026.1",
                    "# Publication & Peer-Review Guidelines\n1. Verify target journal indexing (CHED / ASEAN Citation Index / Scopus).\n2. Ensure plagiarism similarity index is below 15%.\n3. Prepare itemized Response to Reviewers matrix for revisions.",
                ),
                (
                    user_id,
                    "Research Ethics Committee (REC) Protocol & Data Privacy Policy",
                    "Institutional Research Policies",
                    "Policy Doc",
                    "University policy on human participant consent, anonymization, data retention, and Data Privacy Act (RA 10173) compliance.",
                    "v2025.4",
                    "# Institutional Research Ethics & Privacy Policy\n- All studies involving human participants require REC clearance prior to fieldwork.\n- Store informed consent forms securely and strip direct identifiers from analytic datasets.",
                ),
                (
                    user_id,
                    "REC Form 2A · Ethics Clearance & Adviser Endorsement Form",
                    "Research Forms",
                    "Fillable Form",
                    "Official routing form required before proposal defense and ethics board evaluation.",
                    "v2026.1",
                    "# REC Form 2A — Ethics Clearance Application\n- Researcher Name:\n- Graduate Program:\n- Research Title:\n- Assigned Adviser Signature:\n- Attached Instruments & Consent Form Checklist.",
                ),
                (
                    user_id,
                    "Quantitative & Qualitative Data Analysis Workshop Pack",
                    "Relevant Learning Materials",
                    "Workshop Deck",
                    "Applied reference covering Cronbach's alpha, Shapiro-Wilk tests, ANCOVA, and Braun & Clarke thematic coding.",
                    "v2026.1",
                    "# Graduate Data Analysis Reference\n- Reliability: Cronbach's alpha >= 0.70\n- Parametric tests: Verify normality (Shapiro-Wilk) and homogeneity (Levene).\n- Qualitative rigor: Member checking and inter-coder agreement.",
                ),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM managed_users WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO managed_users (user_id, full_name, email, role, program, active, research_progress, research_stage, publication_status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (user_id, full_name, "jhey.ebro@chmsu.edu.ph", "Graduate Student", "Master of Science in Education", 1, 83, "Data Collection", "Under Peer Review"),
                (user_id, "Maria Clarisse Villanueva", "mc.villanueva@chmsu.edu.ph", "Graduate Student", "Master of Science in Information Technology", 1, 91, "Manuscript Preparation", "Accepted"),
                (user_id, "Paolo Lorenzo Navarro", "pl.navarro@chmsu.edu.ph", "Graduate Student", "Master of Public Administration", 1, 58, "Ethics Review", "Drafting"),
                (user_id, "Angela Mae Bautista", "am.bautista@chmsu.edu.ph", "Graduate Student", "Doctor of Philosophy in Education", 1, 100, "Research Completion", "Published"),
                (user_id, "Dr. Roberto Reyes", "roberto.reyes@chmsu.edu.ph", "Faculty Adviser", "College of Education", 1, 100, "Adviser Review", "Published"),
                (user_id, "Dr. Andrea Lim", "andrea.lim@chmsu.edu.ph", "Faculty Adviser", "Graduate Studies Faculty", 1, 100, "Adviser Review", "Published"),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM evaluations WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO evaluations (user_id, respondent_role, program, functionality, usability, accessibility, performance, security, usefulness, acceptance, comments)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (user_id, "Graduate Student", "Master of Science in Education", 5, 5, 4, 5, 5, 5, 5, "Centralizes chapter tracking and adviser feedback in one dashboard."),
                (user_id, "Faculty Adviser", "College of Education", 5, 4, 5, 5, 5, 5, 5, "Consultation records and revision logs reduce email back-and-forth."),
            ],
        )

    if conn.execute("SELECT COUNT(*) AS cnt FROM reports WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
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


def seed_institutional_resources(conn: sqlite3.Connection, user_id: int) -> None:
    if conn.execute("SELECT COUNT(*) AS cnt FROM resources WHERE user_id = ?", (user_id,)).fetchone()["cnt"] == 0:
        conn.executemany(
            """
            INSERT INTO resources (user_id, title, category, file_type, description, version, content_preview)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    user_id,
                    "CHMSU Graduate Thesis & Dissertation Formatting Manual",
                    "Research Guidelines",
                    "PDF Guide",
                    "Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.",
                    "v2026.2",
                    "# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Font: Times New Roman 12pt or Public Sans 11pt\n- Citation Style: APA 7th Edition\n- Required Sections: Title Page, Approval Sheet, Abstract, Chapters 1-5, References, Appendices.",
                ),
                (
                    user_id,
                    "IMRaD & Thesis Proposal Manuscript Template",
                    "Research Templates",
                    "DOCX / MD",
                    "Structured graduate proposal and IMRaD manuscript template with pre-formatted headings, abstract limits, and tables.",
                    "v2026.1",
                    "# Graduate Research Proposal Template\n## Chapter 1: Introduction\n- Background of the Study\n- Statement of the Problem\n- Conceptual Framework\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology\n- Research Design, Respondents, Instrument Validity & Reliability, Ethical Considerations.",
                ),
                (
                    user_id,
                    "CHMSU Journal Submission & Peer-Review Guidelines",
                    "Publication Guidelines",
                    "PDF Guide",
                    "Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.",
                    "v2026.1",
                    "# Publication & Peer-Review Guidelines\n1. Verify target journal indexing (CHED / ASEAN Citation Index / Scopus).\n2. Ensure plagiarism similarity index is below 15%.\n3. Prepare itemized Response to Reviewers matrix for revisions.",
                ),
                (
                    user_id,
                    "Research Ethics Committee (REC) Protocol & Data Privacy Policy",
                    "Institutional Research Policies",
                    "Policy Doc",
                    "University policy on human participant consent, anonymization, data retention, and Data Privacy Act (RA 10173) compliance.",
                    "v2025.4",
                    "# Institutional Research Ethics & Privacy Policy\n- All studies involving human participants require REC clearance prior to fieldwork.\n- Store informed consent forms securely and strip direct identifiers from analytic datasets.",
                ),
                (
                    user_id,
                    "REC Form 2A · Ethics Clearance & Adviser Endorsement Form",
                    "Research Forms",
                    "Fillable Form",
                    "Official routing form required before proposal defense and ethics board evaluation.",
                    "v2026.1",
                    "# REC Form 2A — Ethics Clearance Application\n- Researcher Name:\n- Graduate Program:\n- Research Title:\n- Assigned Adviser Signature:\n- Attached Instruments & Consent Form Checklist.",
                ),
                (
                    user_id,
                    "Quantitative & Qualitative Data Analysis Workshop Pack",
                    "Relevant Learning Materials",
                    "Workshop Deck",
                    "Applied reference covering Cronbach's alpha, Shapiro-Wilk tests, ANCOVA, and Braun & Clarke thematic coding.",
                    "v2026.1",
                    "# Graduate Data Analysis Reference\n- Reliability: Cronbach's alpha >= 0.70\n- Parametric tests: Verify normality (Shapiro-Wilk) and homogeneity (Levene).\n- Qualitative rigor: Member checking and inter-coder agreement.",
                ),
            ],
        )


def create_blank_user(
    conn: sqlite3.Connection,
    email: str,
    full_name: str,
    initials: str,
    *,
    role: str = "Graduate Student",
    program: str = "Master of Science in Education · Thesis Track",
    password: str = "",
) -> int:
    pw_hash = hash_password(password) if password else ""
    cur = conn.execute(
        """
        INSERT INTO users (
            email, full_name, initials, role, program,
            research_progress, readiness_score, notifications_read, password_hash
        )
        VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?)
        """,
        (email, full_name, initials, role, program, pw_hash),
    )
    user_id = int(cur.lastrowid)
    seed_institutional_resources(conn, user_id)
    conn.commit()
    return user_id


def seed_default_user(
    conn: sqlite3.Connection,
    email: str,
    full_name: str,
    initials: str,
    *,
    role: str = "Graduate Student",
    program: str = "Master of Science in Education · Thesis Track",
    default_password: str = "",
) -> int:
    existing = conn.execute("SELECT id, password_hash FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        user_id = int(existing["id"])
        if default_password and not (existing["password_hash"] or ""):
            conn.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (hash_password(default_password), user_id),
            )
            conn.commit()
        ensure_user_seed_records(conn, user_id, full_name)
        return user_id

    pw_hash = hash_password(default_password) if default_password else ""
    cur = conn.execute(
        """
        INSERT INTO users (email, full_name, initials, role, program, password_hash)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (email, full_name, initials, role, program, pw_hash),
    )
    user_id = int(cur.lastrowid)

    conn.executemany(
        """
        INSERT INTO progress_items (user_id, label, value, status, tone)
        VALUES (?, ?, ?, ?, ?)
        """,
        [
            (user_id, "Research Proposal Status", 100, "Complete", "emerald"),
            (user_id, "Adviser Review & Endorsement", 100, "Complete", "emerald"),
            (user_id, "Ethics Review Status (REC)", 100, "Complete", "emerald"),
            (user_id, "Data Collection Status", 76, "In progress", "blue"),
            (user_id, "Data Analysis Status", 58, "In progress", "blue"),
            (user_id, "Manuscript Preparation", 45, "In progress", "amber"),
            (user_id, "Research Completion & Defense", 20, "In progress", "amber"),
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
