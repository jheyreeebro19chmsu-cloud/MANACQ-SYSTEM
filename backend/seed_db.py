"""Clean & idempotent database seeder for GRPMIS (Supabase + local SQLite).

Usage:
    backend/.venv/Scripts/python.exe backend/seed_db.py
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
import httpx

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

from app.auth import hash_password  # noqa: E402
from app.db import DB_PATH, get_connection, init_db  # noqa: E402
from app import supabase_repo  # noqa: E402


STUDENT_EMAIL = "jhey.ebro@chmsu.edu.ph"
FACULTY_EMAIL = "roberto.reyes@chmsu.edu.ph"


def seed_sqlite_clean() -> None:
    if DB_PATH.exists():
        DB_PATH.unlink()
    init_db()
    with get_connection() as conn:
        counts = {}
        for tbl in (
            "users",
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
        ):
            counts[tbl] = conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
    print("SQLite (backend/grpmis.db) cleanly seeded:", counts)


def _sb_delete_all(table: str) -> bool:
    try:
        supabase_repo._req("DELETE", table, params={"id": "gt.0"})
        return True
    except httpx.HTTPStatusError as exc:
        print(f"  [WARN] Could not clear {table}: HTTP {exc.response.status_code} ({exc.response.text[:140]})")
        return False


def _sb_insert(table: str, rows: list[dict]) -> bool:
    try:
        supabase_repo._req("POST", table, json=rows)
        return True
    except httpx.HTTPStatusError as exc:
        print(f"  [WARN] Could not seed {table}: HTTP {exc.response.status_code} ({exc.response.text[:180]})")
        return False


def seed_supabase_clean() -> None:
    if not supabase_repo.is_supabase_configured():
        print("Supabase is not configured in backend/.env — skipped.")
        return

    print("Cleaning & seeding Supabase database...")

    # Clear child tables first, then users
    child_tables = [
        "grpmis_audit_logs",
        "grpmis_evaluations",
        "grpmis_managed_users",
        "grpmis_resources",
        "grpmis_consultations",
        "grpmis_reports",
        "grpmis_adviser_feedback",
        "grpmis_milestones",
        "grpmis_publications",
        "grpmis_research_topics",
        "grpmis_progress_items",
    ]
    for tbl in child_tables:
        _sb_delete_all(tbl)
    _sb_delete_all("grpmis_users")

    # Seed ONLY the 2 clean institutional accounts (Graduate Student + Faculty Adviser)
    user_payload = [
        {
            "email": STUDENT_EMAIL,
            "full_name": "Jhey Ree Ebro",
            "initials": "JE",
            "role": "Graduate Student",
            "program": "Master of Science in Education · Thesis Track",
            "research_progress": 71,
            "readiness_score": 80,
            "strict_privacy": True,
            "email_updates": True,
            "notifications_read": False,
            "password_hash": hash_password("Chmsu@2026"),
        },
        {
            "email": FACULTY_EMAIL,
            "full_name": "Dr. Roberto Reyes",
            "initials": "RR",
            "role": "Faculty Adviser",
            "program": "College of Education · Graduate Faculty",
            "research_progress": 100,
            "readiness_score": 100,
            "strict_privacy": True,
            "email_updates": True,
            "notifications_read": True,
            "password_hash": hash_password("Adviser@2026"),
        },
    ]
    try:
        created_users = supabase_repo._req("POST", "grpmis_users", json=user_payload, prefer_return=True)
    except httpx.HTTPStatusError as exc:
        if "password_hash" in exc.response.text:
            print("  [NOTE] grpmis_users is missing 'password_hash' — run backend/supabase_schema.sql in Supabase SQL Editor to upgrade!")
            fallback_payload = [{k: v for k, v in u.items() if k != "password_hash"} for u in user_payload]
            created_users = supabase_repo._req("POST", "grpmis_users", json=fallback_payload, prefer_return=True)
        else:
            raise
    user_map = {u["email"]: int(u["id"]) for u in created_users}
    student_id = user_map[STUDENT_EMAIL]
    faculty_id = user_map[FACULTY_EMAIL]

    # 1. Progress Items (Graduate Student)
    _sb_insert(
        "grpmis_progress_items",
        [
            {"user_id": student_id, "label": "Research Proposal Status", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": student_id, "label": "Adviser Review & Endorsement", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": student_id, "label": "Ethics Review Status (REC)", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": student_id, "label": "Data Collection Status", "value": 76, "status": "In progress", "tone": "blue"},
            {"user_id": student_id, "label": "Data Analysis Status", "value": 58, "status": "In progress", "tone": "blue"},
            {"user_id": student_id, "label": "Manuscript Preparation", "value": 45, "status": "In progress", "tone": "amber"},
            {"user_id": student_id, "label": "Research Completion & Defense", "value": 20, "status": "In progress", "tone": "amber"},
        ],
    )

    # 2. Research Topics (Graduate Student)
    _sb_insert(
        "grpmis_research_topics",
        [
            {
                "user_id": student_id,
                "title": "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
                "category": "Thesis",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-041",
                "abstract": "Investigates the impact of structured digital scaffolding modules on non-routine mathematical problem-solving proficiency among 180 pre-service educators.",
                "phase": "Data Collection",
                "progress": 76,
            },
            {
                "user_id": student_id,
                "title": "Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas",
                "category": "Action Research",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-089",
                "abstract": "Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries.",
                "phase": "Data Analysis",
                "progress": 64,
            },
        ],
    )

    # 3. Publications (Graduate Student)
    pub_rows = [
        {
            "user_id": student_id,
            "title": "Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms",
            "journal": "Philippine Journal of Educational Measurement & Research",
            "authors": "Jhey Ree Ebro, R. Reyes",
            "manuscript_type": "Journal Article",
            "status": "Under Peer Review",
            "target_date": "2026-12-18",
            "submission_date": "2026-11-12",
            "review_status": "External Peer Review (2 Reviewers)",
            "revision_status": "Minor Revision Pending",
            "publication_date": "",
            "doi": "10.5281/pjemr.2026.0142",
            "checks": [True, True, True, True, True],
        },
        {
            "user_id": student_id,
            "title": "Designing Privacy-Preserving Graduate Research Dashboards for State Universities",
            "journal": "ASEAN Higher Education Technology Conference 2026",
            "authors": "Jhey Ree Ebro, R. Reyes",
            "manuscript_type": "Conference Paper",
            "status": "Internal Review",
            "target_date": "2027-01-25",
            "submission_date": "",
            "review_status": "Adviser Pre-Submission Screening",
            "revision_status": "Formatting Check",
            "publication_date": "",
            "doi": "",
            "checks": [True, True, True, False, False],
        },
    ]
    if not _sb_insert("grpmis_publications", pub_rows):
        minimal_pubs = [
            {k: v for k, v in p.items() if k not in ("submission_date", "review_status", "revision_status", "publication_date")}
            for p in pub_rows
        ]
        _sb_insert("grpmis_publications", minimal_pubs)

    # 4. Milestones (Graduate Student)
    _sb_insert(
        "grpmis_milestones",
        [
            {"user_id": student_id, "date": "12", "month": "SEP", "title": "Thesis proposal defense approved", "meta": "Passed with minor revisions · Panel A", "status": "Scheduled", "completed": True},
            {"user_id": student_id, "date": "28", "month": "OCT", "title": "REC ethics clearance certificate issued", "meta": "Protocol CHMSU-REC-2026-041", "status": "Priority", "completed": True},
            {"user_id": student_id, "date": "18", "month": "NOV", "title": "Submit revised Chapter 3 methodology", "meta": "Due in 3 days · Revision deadline", "status": "Priority", "completed": False},
            {"user_id": student_id, "date": "24", "month": "NOV", "title": "Adviser consultation & dataset audit", "meta": "10:00 AM · Graduate Research Hub Room 204", "status": "Scheduled", "completed": False},
            {"user_id": student_id, "date": "06", "month": "DEC", "title": "Graduate research colloquium", "meta": "15-minute oral presentation slot", "status": "Upcoming", "completed": False},
        ],
    )

    # 5. Adviser Feedback (Graduate Student)
    _sb_insert(
        "grpmis_adviser_feedback",
        [
            {
                "user_id": student_id,
                "adviser_name": "Dr. Roberto Reyes",
                "adviser_initials": "RR",
                "time_label": "2 hours ago",
                "comment": "Strengthen the alignment between your conceptual framework diagram and the moderator variables presented in Table 4.",
                "section": "Chapter 3 · Methodology",
                "acknowledged": False,
                "reply": "",
            },
            {
                "user_id": student_id,
                "adviser_name": "Dr. Roberto Reyes",
                "adviser_initials": "RR",
                "time_label": "1 week ago",
                "comment": "Literature synthesis in Section 2.3 is thorough. Add two recent 2025 ASEAN teacher-education citations.",
                "section": "Chapter 2 · Literature Review",
                "acknowledged": True,
                "reply": "Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references.",
            },
        ],
    )

    # 6. Consultations (Graduate Student)
    _sb_insert(
        "grpmis_consultations",
        [
            {
                "user_id": student_id,
                "adviser_name": "Dr. Roberto Reyes",
                "date_label": "Nov 24, 2026 · 10:00 AM",
                "modality": "In-Person · Graduate Research Hub",
                "topic": "Chapter 3 Sampling & Conceptual Framework Alignment",
                "notes": "Reviewed quasi-experimental group matching and verified instrument administration schedule.",
                "follow_up": "Revise Table 4 moderator variables and re-upload Chapter 3 PDF.",
                "completed": False,
            },
        ],
    )

    # 7. Shared Institutional Resources (owned by Faculty Adviser, shared to all)
    _sb_insert(
        "grpmis_resources",
        [
            {
                "user_id": faculty_id,
                "title": "CHMSU Graduate Thesis & Dissertation Formatting Manual",
                "category": "Research Guidelines",
                "file_type": "PDF Guide",
                "description": "Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.",
                "version": "v2026.2",
                "content_preview": "# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Citation Style: APA 7th Edition",
            },
            {
                "user_id": faculty_id,
                "title": "IMRaD & Thesis Proposal Manuscript Template",
                "category": "Research Templates",
                "file_type": "DOCX / MD",
                "description": "Structured graduate proposal and IMRaD manuscript template with pre-formatted headings and tables.",
                "version": "v2026.1",
                "content_preview": "# Graduate Research Proposal Template\n## Chapter 1: Introduction\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology",
            },
            {
                "user_id": faculty_id,
                "title": "CHMSU Journal Submission & Peer-Review Guidelines",
                "category": "Publication Guidelines",
                "file_type": "PDF Guide",
                "description": "Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.",
                "version": "v2026.1",
                "content_preview": "# Publication & Peer-Review Guidelines\n1. Verify target journal indexing.\n2. Keep similarity below 15%.",
            },
            {
                "user_id": faculty_id,
                "title": "Research Ethics Committee (REC) Protocol & Data Privacy Policy",
                "category": "Institutional Research Policies",
                "file_type": "Policy Doc",
                "description": "University policy on human participant consent, anonymization, and Data Privacy Act (RA 10173) compliance.",
                "version": "v2025.4",
                "content_preview": "# Institutional Research Ethics & Privacy Policy\n- REC clearance required prior to human-subject fieldwork.",
            },
            {
                "user_id": faculty_id,
                "title": "REC Form 2A · Ethics Clearance & Adviser Endorsement Form",
                "category": "Research Forms",
                "file_type": "Fillable Form",
                "description": "Official routing form required before proposal defense and ethics board evaluation.",
                "version": "v2026.1",
                "content_preview": "# REC Form 2A — Ethics Clearance Application\n- Researcher Name\n- Program\n- Research Title\n- Adviser Signature",
            },
            {
                "user_id": faculty_id,
                "title": "Quantitative & Qualitative Data Analysis Workshop Pack",
                "category": "Relevant Learning Materials",
                "file_type": "Workshop Deck",
                "description": "Applied reference covering Cronbach's alpha, Shapiro-Wilk tests, ANCOVA, and thematic coding.",
                "version": "v2026.1",
                "content_preview": "# Graduate Data Analysis Reference\n- Reliability: Cronbach's alpha >= 0.70\n- Verify normality (Shapiro-Wilk).",
            },
        ],
    )

    # 8. Reports (Graduate Student)
    _sb_insert(
        "grpmis_reports",
        [
            {
                "user_id": student_id,
                "title": "Mid-Semester Graduate Progress Snapshot",
                "report_type": "Semester Progress Summary",
                "research_progress": 71,
                "readiness_score": 80,
                "completed_milestones": 2,
                "notes": "Proposal approved by panel; REC ethics clearance issued; data collection underway.",
            },
        ],
    )

    # 9. Pilot Evaluations (shared)
    _sb_insert(
        "grpmis_evaluations",
        [
            {
                "user_id": student_id,
                "respondent_role": "Graduate Student",
                "program": "Master of Science in Education",
                "functionality": 5,
                "usability": 5,
                "accessibility": 4,
                "performance": 5,
                "security": 5,
                "usefulness": 5,
                "acceptance": 5,
                "comments": "Centralizes chapter tracking, resources, and adviser feedback cleanly.",
            },
            {
                "user_id": faculty_id,
                "respondent_role": "Faculty Adviser",
                "program": "College of Education",
                "functionality": 5,
                "usability": 5,
                "accessibility": 5,
                "performance": 5,
                "security": 5,
                "usefulness": 5,
                "acceptance": 5,
                "comments": "Direct student workspace sync makes advising and cohort tracking effortless.",
            },
        ],
    )

    # 10. Initial Audit Log
    _sb_insert(
        "grpmis_audit_logs",
        [
            {"user_id": student_id, "module": "Security", "action": "Database cleanly seeded with Graduate Student account"},
            {"user_id": faculty_id, "module": "Security", "action": "Database cleanly seeded with Faculty Adviser account"},
        ],
    )

    # Print final row counts
    summary = {}
    for tbl in [
        "grpmis_users",
        "grpmis_progress_items",
        "grpmis_research_topics",
        "grpmis_publications",
        "grpmis_milestones",
        "grpmis_adviser_feedback",
        "grpmis_consultations",
        "grpmis_resources",
        "grpmis_managed_users",
        "grpmis_evaluations",
        "grpmis_reports",
        "grpmis_audit_logs",
    ]:
        rows = supabase_repo._safe_get(tbl, {"select": "id"})
        summary[tbl] = len(rows)
    print("Supabase cleanly seeded:", summary)


if __name__ == "__main__":
    seed_sqlite_clean()
    seed_supabase_clean()
