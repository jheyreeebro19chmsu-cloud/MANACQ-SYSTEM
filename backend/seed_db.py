"""Clean & idempotent full database seeder for GRPMIS (local SQLite + Supabase).

Seeds EXACTLY 3 institutional users (2 Graduate Students + 1 Faculty Adviser)
and ALL system records across all 12 tables.

Usage:
    backend/.venv/Scripts/python.exe backend/seed_db.py
"""

from __future__ import annotations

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


STUDENT1_EMAIL = "jhey.ebro@chmsu.edu.ph"
STUDENT2_EMAIL = "mc.villanueva@chmsu.edu.ph"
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
            "audit_logs",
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

    # Seed EXACTLY 3 institutional accounts (2 Graduate Students + 1 Faculty Adviser)
    user_payload = [
        {
            "email": STUDENT1_EMAIL,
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
            "email": STUDENT2_EMAIL,
            "full_name": "Maria Clarisse Villanueva",
            "initials": "MV",
            "role": "Graduate Student",
            "program": "Master of Science in Information Technology · Thesis Track",
            "research_progress": 91,
            "readiness_score": 90,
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
            print("  [NOTE] grpmis_users is missing 'password_hash' — run backend/supabase_seed.sql in Supabase SQL Editor!")
            fallback_payload = [{k: v for k, v in u.items() if k != "password_hash"} for u in user_payload]
            created_users = supabase_repo._req("POST", "grpmis_users", json=fallback_payload, prefer_return=True)
        else:
            raise
    user_map = {u["email"]: int(u["id"]) for u in created_users}
    s1 = user_map[STUDENT1_EMAIL]
    s2 = user_map[STUDENT2_EMAIL]
    f1 = user_map[FACULTY_EMAIL]

    # 1. Progress Items (7 stages for Student 1 + 7 stages for Student 2)
    _sb_insert(
        "grpmis_progress_items",
        [
            {"user_id": s1, "label": "Research Proposal Status", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s1, "label": "Adviser Review & Endorsement", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s1, "label": "Ethics Review Status (REC)", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s1, "label": "Data Collection Status", "value": 76, "status": "In progress", "tone": "blue"},
            {"user_id": s1, "label": "Data Analysis Status", "value": 58, "status": "In progress", "tone": "blue"},
            {"user_id": s1, "label": "Manuscript Preparation", "value": 45, "status": "In progress", "tone": "amber"},
            {"user_id": s1, "label": "Research Completion & Defense", "value": 20, "status": "In progress", "tone": "amber"},
            {"user_id": s2, "label": "Research Proposal Status", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s2, "label": "Adviser Review & Endorsement", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s2, "label": "Ethics Review Status (REC)", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s2, "label": "Data Collection Status", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": s2, "label": "Data Analysis Status", "value": 96, "status": "Complete", "tone": "emerald"},
            {"user_id": s2, "label": "Manuscript Preparation", "value": 88, "status": "In progress", "tone": "blue"},
            {"user_id": s2, "label": "Research Completion & Defense", "value": 55, "status": "In progress", "tone": "blue"},
        ],
    )

    # 2. Research Topics (all 4 studies for Student 1 + 2 studies for Student 2)
    _sb_insert(
        "grpmis_research_topics",
        [
            {
                "user_id": s1,
                "title": "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
                "category": "Thesis",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-041",
                "abstract": "Investigates the impact of structured digital scaffolding modules on non-routine mathematical problem-solving proficiency among 180 pre-service educators.",
                "phase": "Data Collection",
                "progress": 76,
            },
            {
                "user_id": s1,
                "title": "Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas",
                "category": "Action Research",
                "adviser": "Dr. Andrea Lim",
                "ethics_code": "CHMSU-REC-2026-089",
                "abstract": "Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries.",
                "phase": "Data Analysis",
                "progress": 64,
            },
            {
                "user_id": s1,
                "title": "Formative AI-Assisted Feedback Loops in Graduate Academic Writing Seminars",
                "category": "Institutional Study",
                "adviser": "Prof. Miguel Santos",
                "ethics_code": "CHMSU-REC-2026-112",
                "abstract": "Explores how rubric-aligned formative feedback interventions affect literature synthesis quality and citation accuracy among graduate students.",
                "phase": "Ethics Review",
                "progress": 42,
            },
            {
                "user_id": s1,
                "title": "Baseline Assessment of Research Mentorship Satisfaction in State University Graduate Programs",
                "category": "Capstone",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2025-214",
                "abstract": "Completed descriptive-correlational study identifying key adviser communication practices that significantly predict on-time thesis completion rates.",
                "phase": "Research Completion",
                "progress": 100,
            },
            {
                "user_id": s2,
                "title": "Cloud-Native Telemetry and Anomaly Detection for Campus Learning Management Systems",
                "category": "Thesis",
                "adviser": "Dr. Roberto Reyes",
                "ethics_code": "CHMSU-REC-2026-067",
                "abstract": "Designs a lightweight real-time observability pipeline to detect student disengagement patterns and service bottlenecks across university LMS deployments.",
                "phase": "Manuscript Preparation",
                "progress": 91,
            },
            {
                "user_id": s2,
                "title": "Zero-Trust Authentication Benchmarks for Public University Research Portals",
                "category": "Action Research",
                "adviser": "Dr. Andrea Lim",
                "ethics_code": "CHMSU-REC-2026-103",
                "abstract": "Evaluates PBKDF2, passkey, and role-scoped token workflows for securing graduate thesis repositories in compliance with RA 10173.",
                "phase": "Data Analysis",
                "progress": 82,
            },
        ],
    )

    # 3. Publications (all 4 manuscripts for Student 1 + 2 for Student 2)
    pub_rows = [
        {
            "user_id": s1,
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
            "user_id": s1,
            "title": "Designing Privacy-Preserving Graduate Research Dashboards for State Universities",
            "journal": "ASEAN Higher Education Technology Conference 2026",
            "authors": "Jhey Ree Ebro, A. Lim",
            "manuscript_type": "Conference Paper",
            "status": "Internal Review",
            "target_date": "2027-01-25",
            "submission_date": "",
            "review_status": "Adviser Pre-Submission Screening",
            "revision_status": "Formatting Check",
            "publication_date": "",
            "doi": "",
            "checks": [True, True, True, True, False],
        },
        {
            "user_id": s1,
            "title": "Open-Access Metadata Standards for Regional Graduate Thesis Repositories",
            "journal": "Journal of Philippine Librarianship & Information Studies",
            "authors": "Jhey Ree Ebro, A. Lim, M. Santos",
            "manuscript_type": "Journal Article",
            "status": "Drafting",
            "target_date": "2027-03-10",
            "submission_date": "",
            "review_status": "Not yet submitted",
            "revision_status": "None",
            "publication_date": "",
            "doi": "",
            "checks": [True, True, False, False, False],
        },
        {
            "user_id": s1,
            "title": "Mentorship Communication Patterns and Thesis Completion Outcomes in Public HEIs",
            "journal": "CHMSU Graduate Research Journal (Vol. 14, Issue 2)",
            "authors": "Jhey Ree Ebro, R. Reyes",
            "manuscript_type": "Journal Article",
            "status": "Published",
            "target_date": "2026-08-30",
            "submission_date": "2026-05-14",
            "review_status": "Accepted & Proofed",
            "revision_status": "Completed",
            "publication_date": "2026-08-30",
            "doi": "10.5281/chmsu.grj.2026.1402",
            "checks": [True, True, True, True, True],
        },
        {
            "user_id": s2,
            "title": "Real-Time Telemetry Pipelines for Predicting Graduate Course Bottlenecks",
            "journal": "Philippine Computing Journal",
            "authors": "Maria Clarisse Villanueva, R. Reyes",
            "manuscript_type": "Journal Article",
            "status": "Accepted",
            "target_date": "2026-12-20",
            "submission_date": "2026-09-18",
            "review_status": "Accepted with Minor Copyedits",
            "revision_status": "Final Proof Submitted",
            "publication_date": "",
            "doi": "10.5281/pcj.2026.0881",
            "checks": [True, True, True, True, True],
        },
        {
            "user_id": s2,
            "title": "Role-Scoped Access Governance in State University Research Systems",
            "journal": "International Conference on Educational Information Systems 2026",
            "authors": "Maria Clarisse Villanueva, A. Lim",
            "manuscript_type": "Conference Paper",
            "status": "Under Peer Review",
            "target_date": "2027-02-14",
            "submission_date": "2026-11-28",
            "review_status": "External Peer Review (2 Reviewers)",
            "revision_status": "Awaiting Reviewer Comments",
            "publication_date": "",
            "doi": "",
            "checks": [True, True, True, True, False],
        },
    ]
    if not _sb_insert("grpmis_publications", pub_rows):
        minimal_pubs = [
            {k: v for k, v in p.items() if k not in ("submission_date", "review_status", "revision_status", "publication_date")}
            for p in pub_rows
        ]
        _sb_insert("grpmis_publications", minimal_pubs)

    # 4. Milestones (all 7 for Student 1 + 4 for Student 2)
    _sb_insert(
        "grpmis_milestones",
        [
            {"user_id": s1, "date": "12", "month": "SEP", "title": "Thesis proposal defense approved", "meta": "Passed with minor revisions · Panel A", "status": "Scheduled", "completed": True},
            {"user_id": s1, "date": "28", "month": "OCT", "title": "REC ethics clearance certificate issued", "meta": "Protocol CHMSU-REC-2026-041", "status": "Priority", "completed": True},
            {"user_id": s1, "date": "18", "month": "NOV", "title": "Submit revised Chapter 3 methodology", "meta": "Due in 3 days · Upload to adviser portal", "status": "Priority", "completed": False},
            {"user_id": s1, "date": "24", "month": "NOV", "title": "Adviser consultation & dataset audit", "meta": "10:00 AM · Graduate Research Hub Room 204", "status": "Scheduled", "completed": False},
            {"user_id": s1, "date": "06", "month": "DEC", "title": "Graduate research colloquium", "meta": "15-minute oral presentation slot", "status": "Upcoming", "completed": False},
            {"user_id": s1, "date": "14", "month": "DEC", "title": "Statistical validation with consultant", "meta": "2:00 PM · SPSS/R output verification", "status": "Scheduled", "completed": False},
            {"user_id": s1, "date": "22", "month": "JAN", "title": "Pre-oral defense manuscript submission", "meta": "Submit 4 bound copies to Graduate Office", "status": "Priority", "completed": False},
            {"user_id": s2, "date": "05", "month": "SEP", "title": "Thesis proposal defense approved", "meta": "Unanimous approval · IT Panel B", "status": "Scheduled", "completed": True},
            {"user_id": s2, "date": "19", "month": "OCT", "title": "Campus LMS telemetry dataset approved", "meta": "Protocol CHMSU-REC-2026-067", "status": "Priority", "completed": True},
            {"user_id": s2, "date": "30", "month": "NOV", "title": "Chapter 4 & 5 adviser pre-oral review", "meta": "Reviewed with Dr. Roberto Reyes", "status": "Scheduled", "completed": True},
            {"user_id": s2, "date": "16", "month": "DEC", "title": "Final oral defense presentation", "meta": "9:00 AM · Graduate Studies AVR", "status": "Priority", "completed": False},
        ],
    )

    # 5. Adviser Feedback (all 4 for Student 1 + 2 for Student 2)
    _sb_insert(
        "grpmis_adviser_feedback",
        [
            {"user_id": s1, "adviser_name": "Dr. Roberto Reyes", "adviser_initials": "DR", "time_label": "2 hours ago", "comment": "Strengthen the alignment between your conceptual framework diagram and the moderator variables presented in Table 4. The quasi-experimental dataset is progressing very well.", "section": "Chapter 3 · Methodology", "acknowledged": False, "reply": ""},
            {"user_id": s1, "adviser_name": "Dr. Andrea Lim", "adviser_initials": "AL", "time_label": "Yesterday", "comment": "Include the Cronbach's alpha reliability coefficients and pilot-test sample demographics in Appendix C prior to pre-oral routing.", "section": "Instrument Validation", "acknowledged": False, "reply": ""},
            {"user_id": s1, "adviser_name": "Prof. Miguel Santos", "adviser_initials": "MS", "time_label": "3 days ago", "comment": "Check normality assumptions using Shapiro-Wilk before running ANCOVA on the posttest scores; document effect sizes (partial eta squared).", "section": "Chapter 4 · Statistical Plan", "acknowledged": True, "reply": "Completed Shapiro-Wilk diagnostics and added partial eta squared reporting to the analysis script."},
            {"user_id": s1, "adviser_name": "Dr. Roberto Reyes", "adviser_initials": "DR", "time_label": "2 weeks ago", "comment": "Literature synthesis in Section 2.3 is thorough. Add two recent 2025 ASEAN teacher-education citations to strengthen regional context.", "section": "Chapter 2 · Literature Review", "acknowledged": True, "reply": "Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references."},
            {"user_id": s2, "adviser_name": "Dr. Roberto Reyes", "adviser_initials": "DR", "time_label": "5 hours ago", "comment": "Excellent benchmark comparisons in Chapter 4. Add a brief latency-vs-throughput summary table before final defense routing.", "section": "Chapter 4 · Results & Discussion", "acknowledged": False, "reply": ""},
            {"user_id": s2, "adviser_name": "Dr. Andrea Lim", "adviser_initials": "AL", "time_label": "4 days ago", "comment": "Ensure the RA 10173 data retention schedule is explicitly referenced in Section 3.5.", "section": "Chapter 3 · Ethics & Security", "acknowledged": True, "reply": "Added RA 10173 retention policy citation and anonymization workflow diagram."},
        ],
    )

    # 6. Consultations (all 2 for Student 1 + 2 for Student 2)
    _sb_insert(
        "grpmis_consultations",
        [
            {"user_id": s1, "adviser_name": "Dr. Roberto Reyes", "date_label": "Nov 24, 2026 · 10:00 AM", "modality": "In-Person · Graduate Research Hub", "topic": "Chapter 3 Sampling & Conceptual Framework Alignment", "notes": "Reviewed quasi-experimental group matching and verified instrument administration schedule.", "follow_up": "Revise Table 4 moderator variables and re-upload Chapter 3 PDF.", "completed": False},
            {"user_id": s1, "adviser_name": "Prof. Miguel Santos", "date_label": "Nov 10, 2026 · 2:00 PM", "modality": "Online · Google Meet", "topic": "ANCOVA Normality & Effect Size Diagnostics", "notes": "Walked through SPSS/R scripts for Shapiro-Wilk and Levene's homogeneity checks.", "follow_up": "Attach diagnostic appendix tables to Chapter 4 draft.", "completed": True},
            {"user_id": s2, "adviser_name": "Dr. Roberto Reyes", "date_label": "Dec 09, 2026 · 1:30 PM", "modality": "In-Person · Graduate Research Hub", "topic": "Pre-Oral Defense Slide Deck & Telemetry Findings Review", "notes": "Verified anomaly detection precision/recall figures and defense Q&A talking points.", "follow_up": "Finalize bound manuscript copies for panel distribution.", "completed": False},
            {"user_id": s2, "adviser_name": "Dr. Andrea Lim", "date_label": "Nov 18, 2026 · 3:00 PM", "modality": "Online · Google Meet", "topic": "Zero-Trust Authentication Threat Model Walkthrough", "notes": "Confirmed OWASP ASVS alignment and session token expiration controls.", "follow_up": "Append threat-model matrix to Appendix B.", "completed": True},
        ],
    )

    # 7. Shared Institutional Resources (all 6 resources from system)
    _sb_insert(
        "grpmis_resources",
        [
            {"user_id": f1, "title": "CHMSU Graduate Thesis & Dissertation Formatting Manual", "category": "Research Guidelines", "file_type": "PDF Guide", "description": "Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.", "version": "v2026.2", "content_preview": "# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Font: Times New Roman 12pt or Public Sans 11pt\n- Citation Style: APA 7th Edition"},
            {"user_id": f1, "title": "IMRaD & Thesis Proposal Manuscript Template", "category": "Research Templates", "file_type": "DOCX / MD", "description": "Structured graduate proposal and IMRaD manuscript template with pre-formatted headings, abstract limits, and tables.", "version": "v2026.1", "content_preview": "# Graduate Research Proposal Template\n## Chapter 1: Introduction\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology"},
            {"user_id": f1, "title": "CHMSU Journal Submission & Peer-Review Guidelines", "category": "Publication Guidelines", "file_type": "PDF Guide", "description": "Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.", "version": "v2026.1", "content_preview": "# Publication & Peer-Review Guidelines\n1. Verify target journal indexing.\n2. Ensure plagiarism similarity index is below 15%."},
            {"user_id": f1, "title": "Research Ethics Committee (REC) Protocol & Data Privacy Policy", "category": "Institutional Research Policies", "file_type": "Policy Doc", "description": "University policy on human participant consent, anonymization, data retention, and Data Privacy Act (RA 10173) compliance.", "version": "v2025.4", "content_preview": "# Institutional Research Ethics & Privacy Policy\n- All studies involving human participants require REC clearance prior to fieldwork."},
            {"user_id": f1, "title": "REC Form 2A · Ethics Clearance & Adviser Endorsement Form", "category": "Research Forms", "file_type": "Fillable Form", "description": "Official routing form required before proposal defense and ethics board evaluation.", "version": "v2026.1", "content_preview": "# REC Form 2A — Ethics Clearance Application\n- Researcher Name:\n- Graduate Program:\n- Research Title:\n- Assigned Adviser Signature:"},
            {"user_id": f1, "title": "Quantitative & Qualitative Data Analysis Workshop Pack", "category": "Relevant Learning Materials", "file_type": "Workshop Deck", "description": "Applied reference covering Cronbach's alpha, Shapiro-Wilk tests, ANCOVA, and Braun & Clarke thematic coding.", "version": "v2026.1", "content_preview": "# Graduate Data Analysis Reference\n- Reliability: Cronbach's alpha >= 0.70\n- Parametric tests: Shapiro-Wilk & Levene"},
        ],
    )

    # 8. Managed Users Directory (all 6 entries from system)
    _sb_insert(
        "grpmis_managed_users",
        [
            {"user_id": f1, "full_name": "Jhey Ree Ebro", "email": STUDENT1_EMAIL, "role": "Graduate Student", "program": "Master of Science in Education", "active": True, "research_progress": 71, "research_stage": "Data Collection", "publication_status": "Under Peer Review"},
            {"user_id": f1, "full_name": "Maria Clarisse Villanueva", "email": STUDENT2_EMAIL, "role": "Graduate Student", "program": "Master of Science in Information Technology", "active": True, "research_progress": 91, "research_stage": "Manuscript Preparation", "publication_status": "Accepted"},
            {"user_id": f1, "full_name": "Paolo Lorenzo Navarro", "email": "pl.navarro@chmsu.edu.ph", "role": "Graduate Student", "program": "Master of Public Administration", "active": True, "research_progress": 58, "research_stage": "Ethics Review", "publication_status": "Drafting"},
            {"user_id": f1, "full_name": "Angela Mae Bautista", "email": "am.bautista@chmsu.edu.ph", "role": "Graduate Student", "program": "Doctor of Philosophy in Education", "active": True, "research_progress": 100, "research_stage": "Research Completion", "publication_status": "Published"},
            {"user_id": f1, "full_name": "Dr. Roberto Reyes", "email": FACULTY_EMAIL, "role": "Faculty Adviser", "program": "College of Education", "active": True, "research_progress": 100, "research_stage": "Adviser Review", "publication_status": "Published"},
            {"user_id": f1, "full_name": "Dr. Andrea Lim", "email": "andrea.lim@chmsu.edu.ph", "role": "Faculty Adviser", "program": "Graduate Studies Faculty", "active": True, "research_progress": 100, "research_stage": "Adviser Review", "publication_status": "Published"},
        ],
    )

    # 9. Evaluations (3 pilot evaluations)
    _sb_insert(
        "grpmis_evaluations",
        [
            {"user_id": s1, "respondent_role": "Graduate Student", "program": "Master of Science in Education", "functionality": 5, "usability": 5, "accessibility": 4, "performance": 5, "security": 5, "usefulness": 5, "acceptance": 5, "comments": "Centralizes chapter tracking and adviser feedback in one dashboard."},
            {"user_id": s2, "respondent_role": "Graduate Student", "program": "Master of Science in Information Technology", "functionality": 5, "usability": 5, "accessibility": 5, "performance": 5, "security": 5, "usefulness": 5, "acceptance": 5, "comments": "Real-time adviser sync and manuscript readiness checklists keep pre-oral preparation structured."},
            {"user_id": f1, "respondent_role": "Faculty Adviser", "program": "College of Education", "functionality": 5, "usability": 4, "accessibility": 5, "performance": 5, "security": 5, "usefulness": 5, "acceptance": 5, "comments": "Consultation records and revision logs reduce email back-and-forth."},
        ],
    )

    # 10. Reports (all 3 for Student 1 + 1 for Student 2)
    report_rows = [
        {"user_id": s1, "title": "Mid-Semester Graduate Progress Snapshot", "report_type": "Semester Progress Summary", "research_progress": 74, "readiness_score": 68, "completed_milestones": 2, "notes": "Proposal approved by panel; REC ethics clearance issued; pilot data collection completed across two sections."},
        {"user_id": s1, "title": "Advisory Panel Consultation Packet — Cycle 2", "report_type": "Adviser Review Packet", "research_progress": 80, "readiness_score": 72, "completed_milestones": 2, "notes": "Compiled Chapter 3 revisions, reliability test tables, and statistical analysis plan for Dr. Reyes and Prof. Santos."},
        {"user_id": s1, "title": "Q4 Journal Submission Readiness Dossier", "report_type": "Publication Readiness Dossier", "research_progress": 83, "readiness_score": 80, "completed_milestones": 2, "notes": "PJEMR manuscript passed similarity check (9%) and entered external peer review."},
        {"user_id": s2, "title": "Pre-Oral Defense Readiness & Publication Summary", "report_type": "Publication Readiness Dossier", "research_progress": 91, "readiness_score": 90, "completed_milestones": 3, "notes": "PCJ manuscript accepted with minor copyedits; final oral defense scheduled for Dec 16, 2026."},
    ]
    if not _sb_insert("grpmis_reports", report_rows):
        minimal_reports = [{k: v for k, v in r.items() if k not in ("report_type", "notes")} for r in report_rows]
        _sb_insert("grpmis_reports", minimal_reports)

    # 11. Audit Logs
    _sb_insert(
        "grpmis_audit_logs",
        [
            {"user_id": s1, "module": "Auth", "action": "Seeded Graduate Student workspace (Jhey Ree Ebro)"},
            {"user_id": s1, "module": "Research", "action": "Synced 4 research studies, 4 manuscripts, and 7 milestones"},
            {"user_id": s2, "module": "Auth", "action": "Seeded Graduate Student workspace (Maria Clarisse Villanueva)"},
            {"user_id": f1, "module": "Auth", "action": "Seeded Faculty Adviser account (Dr. Roberto Reyes)"},
            {"user_id": f1, "module": "Resources", "action": "Published 6 institutional research resources and cohort directory"},
        ],
    )

    print("Supabase cleanly seeded with 3 institutional users and full system records!")


if __name__ == "__main__":
    seed_sqlite_clean()
    try:
        seed_supabase_clean()
    except Exception as exc:  # noqa: BLE001
        print(f"Supabase REST seed notice: {exc}")
        print("-> To seed Supabase directly (and create all 12 tables + columns), run backend/supabase_seed.sql in Supabase SQL Editor.")
