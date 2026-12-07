"""FastAPI application entry point for GRPMIS."""

from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from . import supabase_repo
from .auth import create_token, hash_password, verify_password, verify_token
from .db import create_blank_user, get_connection, init_db, log_audit_event, seed_default_user
from .schemas import (
    AuditLogOut,
    ConsultationOut,
    CreateConsultationRequest,
    CreateEvaluationRequest,
    CreateFeedbackRequest,
    CreateManagedUserRequest,
    CreateMilestoneRequest,
    CreateProgressItemRequest,
    CreatePublicationRequest,
    CreateResourceRequest,
    CreateTopicRequest,
    DashboardState,
    EvaluationOut,
    FeedbackOut,
    GenerateReportRequest,
    LoginRequest,
    LoginResponse,
    ManagedUserOut,
    MilestoneOut,
    PreferencesRequest,
    ProfileUpdateRequest,
    ProgressItemOut,
    PublicationOut,
    RecordProgressRequest,
    ReplyFeedbackRequest,
    ReportOut,
    ResearchTopicOut,
    ResourceOut,
    SignupRequest,
    UpdateManagedUserRequest,
    UpdateMilestoneRequest,
    UpdateProgressItemRequest,
    UpdatePublicationRequest,
    UpdateResourceRequest,
    UpdateTopicRequest,
    UserProfile,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not supabase_repo.is_supabase_configured():
        init_db()
    yield


app = FastAPI(title="GRPMIS API", version="2.1.0", lifespan=lifespan)

_default_origins = ["http://localhost:8443", "http://127.0.0.1:8443", "http://localhost:5173"]
_extra_origins = [
    o.strip() for o in os.environ.get("GRPMIS_ALLOWED_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_default_origins + _extra_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(httpx.HTTPError)
async def supabase_http_exception_handler(_: Request, exc: httpx.HTTPError) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_502_BAD_GATEWAY,
        content={"detail": f"Upstream database service error: {exc.__class__.__name__}"},
    )


def _derive_name_and_initials(email: str) -> tuple[str, str]:
    local = email.split("@", 1)[0].replace(".", " ").replace("_", " ").strip()
    parts = [p.capitalize() for p in local.split() if p]
    full_name = " ".join(parts) if parts else "Graduate Researcher"
    initials = "".join(p[0] for p in parts[:2]).upper() or "GR"
    return full_name, initials


def _initials_from_name(name: str) -> str:
    parts = [p for p in name.replace(".", " ").split() if p]
    return "".join(p[0] for p in parts[:2]).upper() or "AD"


def get_current_user_id(authorization: str | None = Header(default=None)) -> int:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    token = authorization.removeprefix("Bearer ").strip()
    payload = verify_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return int(payload["sub"])


def resolve_workspace_user_id(
    viewer_id: int,
    x_target_student_id: int | None = Header(default=None, alias="X-Target-Student-Id"),
) -> tuple[int, int]:
    """Return (viewer_id, workspace_user_id). Faculty Advisers can target any Graduate Student."""
    if x_target_student_id is None or x_target_student_id == viewer_id:
        return viewer_id, viewer_id
    if supabase_repo.is_supabase_configured():
        return supabase_repo.resolve_workspace_user_id(viewer_id, x_target_student_id)
    with get_connection() as conn:
        viewer = conn.execute("SELECT role FROM users WHERE id = ?", (viewer_id,)).fetchone()
        target = conn.execute("SELECT id, role FROM users WHERE id = ?", (x_target_student_id,)).fetchone()
    if viewer and viewer["role"] == "Faculty Adviser" and target and target["role"] == "Graduate Student":
        return viewer_id, int(target["id"])
    return viewer_id, viewer_id


def get_workspace_ctx(
    viewer_id: int = Depends(get_current_user_id),
    x_target_student_id: int | None = Header(default=None, alias="X-Target-Student-Id"),
) -> tuple[int, int]:
    return resolve_workspace_user_id(viewer_id, x_target_student_id)


def _recalc_sqlite_progress(conn, user_id: int) -> None:
    rows = conn.execute("SELECT value FROM progress_items WHERE user_id = ?", (user_id,)).fetchall()
    if rows:
        avg = round(sum(int(r["value"]) for r in rows) / len(rows))
        conn.execute("UPDATE users SET research_progress = ? WHERE id = ?", (min(100, max(0, avg)), user_id))


def _recalc_sqlite_readiness(conn, user_id: int) -> None:
    rows = conn.execute("SELECT checks_json FROM publications WHERE user_id = ?", (user_id,)).fetchall()
    total = 0
    checked = 0
    for r in rows:
        try:
            checks = json.loads(r["checks_json"])
        except (ValueError, TypeError):
            checks = []
        total += len(checks)
        checked += sum(1 for c in checks if c)
    if total > 0:
        conn.execute("UPDATE users SET readiness_score = ? WHERE id = ?", (round((checked / total) * 100), user_id))


def build_dashboard_state(user_id: int, workspace_user_id: int | None = None) -> DashboardState:
    target_id = workspace_user_id if workspace_user_id is not None else user_id
    with get_connection() as conn:
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        target_row = conn.execute("SELECT * FROM users WHERE id = ?", (target_id,)).fetchone() or user_row

        progress_rows = conn.execute(
            "SELECT id, label, value, status, tone FROM progress_items WHERE user_id = ? ORDER BY id",
            (target_id,),
        ).fetchall()
        topic_rows = conn.execute(
            """
            SELECT id, title, category, adviser, ethics_code, abstract, phase, progress, updated_at
            FROM research_topics WHERE user_id = ? ORDER BY id DESC
            """,
            (target_id,),
        ).fetchall()
        pub_rows = conn.execute(
            """
            SELECT id, title, journal, authors, manuscript_type, status, target_date,
                   submission_date, review_status, revision_status, publication_date, doi, checks_json
            FROM publications WHERE user_id = ? ORDER BY id DESC
            """,
            (target_id,),
        ).fetchall()
        milestone_rows = conn.execute(
            "SELECT id, date, month, title, meta, status, completed FROM milestones WHERE user_id = ? ORDER BY id",
            (target_id,),
        ).fetchall()
        feedback_rows = conn.execute(
            """
            SELECT id, adviser_name, adviser_initials, time_label, comment, section, acknowledged, reply
            FROM adviser_feedback WHERE user_id = ? ORDER BY id DESC
            """,
            (target_id,),
        ).fetchall()
        consultation_rows = conn.execute(
            """
            SELECT id, adviser_name, date_label, modality, topic, notes, follow_up, completed
            FROM consultations WHERE user_id = ? ORDER BY id DESC
            """,
            (target_id,),
        ).fetchall()
        # Shared institutional resources across all accounts (deduplicated by title, newest first)
        resource_rows = conn.execute(
            """
            SELECT id, title, category, file_type, description, version, updated_at, content_preview
            FROM resources
            WHERE id IN (SELECT MAX(id) FROM resources GROUP BY title)
            ORDER BY id DESC
            """
        ).fetchall()

        # Live synced institutional directory from real `users` table + any extra provisioned managed_users
        real_users = conn.execute(
            """
            SELECT id, full_name, email, role, program, research_progress
            FROM users
            WHERE role IN ('Graduate Student', 'Faculty Adviser')
            ORDER BY id ASC
            """
        ).fetchall()
        synced_users: list[ManagedUserOut] = []
        seen_emails: set[str] = set()
        for ru in real_users:
            seen_emails.add(ru["email"].lower())
            lead_topic = conn.execute(
                "SELECT phase FROM research_topics WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                (ru["id"],),
            ).fetchone()
            lead_pub = conn.execute(
                "SELECT status FROM publications WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                (ru["id"],),
            ).fetchone()
            synced_users.append(
                ManagedUserOut(
                    id=ru["id"],
                    full_name=ru["full_name"],
                    email=ru["email"],
                    role=ru["role"],
                    program=ru["program"],
                    active=True,
                    research_progress=int(ru["research_progress"]),
                    research_stage=lead_topic["phase"] if lead_topic else ("Adviser Review" if ru["role"] == "Faculty Adviser" else "Not Started"),
                    publication_status=lead_pub["status"] if lead_pub else ("Published" if ru["role"] == "Faculty Adviser" else "None"),
                )
            )

        extra_managed = conn.execute(
            """
            SELECT id, full_name, email, role, program, active, research_progress, research_stage, publication_status
            FROM managed_users WHERE user_id = ? ORDER BY id ASC
            """,
            (user_id,),
        ).fetchall()
        for em in extra_managed:
            if em["email"].lower() not in seen_emails and em["role"] in ("Graduate Student", "Faculty Adviser"):
                synced_users.append(
                    ManagedUserOut(
                        id=em["id"],
                        full_name=em["full_name"],
                        email=em["email"],
                        role=em["role"],
                        program=em["program"],
                        active=bool(em["active"]),
                        research_progress=em["research_progress"],
                        research_stage=em["research_stage"],
                        publication_status=em["publication_status"],
                    )
                )

        evaluation_rows = conn.execute(
            """
            SELECT id, respondent_role, program, functionality, usability, accessibility,
                   performance, security, usefulness, acceptance, comments, created_at
            FROM evaluations ORDER BY id DESC LIMIT 30
            """
        ).fetchall()
        report_rows = conn.execute(
            """
            SELECT id, title, report_type, research_progress, readiness_score, completed_milestones, notes, created_at
            FROM reports WHERE user_id = ? ORDER BY id DESC LIMIT 20
            """,
            (target_id,),
        ).fetchall()

    feedback_list = [
        FeedbackOut(
            id=r["id"],
            adviser_name=r["adviser_name"],
            adviser_initials=r["adviser_initials"],
            time_label=r["time_label"],
            comment=r["comment"],
            section=r["section"],
            acknowledged=bool(r["acknowledged"]),
            reply=r["reply"] or "",
        )
        for r in feedback_rows
    ]

    publications = []
    for r in pub_rows:
        try:
            checks = [bool(c) for c in json.loads(r["checks_json"])]
        except (ValueError, TypeError):
            checks = [True, False, False, False, False]
        publications.append(
            PublicationOut(
                id=r["id"],
                title=r["title"],
                journal=r["journal"],
                authors=r["authors"],
                manuscript_type=r["manuscript_type"],
                status=r["status"],
                target_date=r["target_date"],
                submission_date=r["submission_date"] or "",
                review_status=r["review_status"] or "Not yet submitted",
                revision_status=r["revision_status"] or "None",
                publication_date=r["publication_date"] or "",
                doi=r["doi"],
                checks=checks,
            )
        )

    return DashboardState(
        user=UserProfile(
            id=user_row["id"],
            email=user_row["email"],
            full_name=user_row["full_name"],
            initials=user_row["initials"],
            role=user_row["role"],
            program=user_row["program"],
        ),
        research_progress=target_row["research_progress"],
        readiness_score=target_row["readiness_score"],
        feedback_reviewed=all(f.acknowledged for f in feedback_list) if feedback_list else True,
        strict_privacy=bool(user_row["strict_privacy"]),
        email_updates=bool(user_row["email_updates"]),
        notifications_read=bool(user_row["notifications_read"]),
        progress_items=[ProgressItemOut(**dict(r)) for r in progress_rows],
        research_topics=[ResearchTopicOut(**dict(r)) for r in topic_rows],
        publications=publications,
        milestones=[
            MilestoneOut(
                id=r["id"],
                date=r["date"],
                month=r["month"],
                title=r["title"],
                meta=r["meta"],
                status=r["status"],
                completed=bool(r["completed"]),
            )
            for r in milestone_rows
        ],
        feedback=feedback_list,
        consultations=[
            ConsultationOut(
                id=r["id"],
                adviser_name=r["adviser_name"],
                date_label=r["date_label"],
                modality=r["modality"],
                topic=r["topic"],
                notes=r["notes"],
                follow_up=r["follow_up"],
                completed=bool(r["completed"]),
            )
            for r in consultation_rows
        ],
        resources=[ResourceOut(**dict(r)) for r in resource_rows],
        managed_users=synced_users,
        evaluations=[EvaluationOut(**dict(r)) for r in evaluation_rows],
        reports=[ReportOut(**dict(r)) for r in report_rows],
    )


@app.get("/api/health")
def health() -> dict[str, str]:
    db_mode = "supabase" if supabase_repo.is_supabase_configured() else "sqlite"
    return {"status": "ok", "service": "grpmis-api", "database": db_mode}


@app.post("/api/auth/login", response_model=LoginResponse)
def login(body: LoginRequest) -> LoginResponse:
    email = body.email.strip().lower()
    if not email or not body.password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email and password are required")

    if supabase_repo.is_supabase_configured():
        row = supabase_repo.authenticate_user(email, body.password)
        if not row:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid institutional email or password.",
            )
        user_id = int(row["id"])
    else:
        with get_connection() as conn:
            row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
            if not row or not verify_password(body.password, row["password_hash"] or ""):
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid institutional email or password.",
                )
            user_id = int(row["id"])
            log_audit_event(conn, user_id, "Security", f"User signed in ({email})")
            conn.commit()

    token = create_token(user_id, email)
    return LoginResponse(
        token=token,
        user=UserProfile(
            id=row["id"],
            email=row["email"],
            full_name=row["full_name"],
            initials=row["initials"],
            role=row["role"],
            program=row["program"],
        ),
    )


@app.post("/api/auth/signup", response_model=LoginResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupRequest) -> LoginResponse:
    email = body.email.strip().lower()
    full_name = body.full_name.strip()
    if not email or "@" not in email or not full_name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Valid institutional email and full name are required.")

    allowed_signup_roles = {
        "Graduate Student",
        "Faculty Adviser",
    }
    role = body.role.strip() if body.role.strip() in allowed_signup_roles else "Graduate Student"
    program = body.program.strip() or "Master of Science in Education · Thesis Track"
    initials = _initials_from_name(full_name)

    if supabase_repo.is_supabase_configured():
        row = supabase_repo.create_user_account(email, full_name, initials, body.password, role, program)
        if not row:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this institutional email already exists.",
            )
        user_id = int(row["id"])
    else:
        with get_connection() as conn:
            existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if existing:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account with this institutional email already exists.",
                )
            user_id = create_blank_user(
                conn,
                email,
                full_name,
                initials,
                role=role,
                program=program,
                password=body.password,
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            log_audit_event(conn, user_id, "Security", f"New account registered ({email} · {role})")
            conn.commit()

    token = create_token(user_id, email)
    return LoginResponse(
        token=token,
        user=UserProfile(
            id=row["id"],
            email=row["email"],
            full_name=row["full_name"],
            initials=row["initials"],
            role=row["role"],
            program=row["program"],
        ),
    )


@app.get("/api/dashboard", response_model=DashboardState)
def get_dashboard(ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.build_dashboard_state(viewer_id, target_id)
    return build_dashboard_state(viewer_id, target_id)


# --- Progress Items ---


@app.post("/api/progress", response_model=DashboardState)
def record_progress(body: RecordProgressRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.record_progress(user_id, body.increase, body.progress_item_id)
    with get_connection() as conn:
        target = None
        if body.progress_item_id is not None:
            target = conn.execute(
                "SELECT id, value FROM progress_items WHERE id = ? AND user_id = ?",
                (body.progress_item_id, user_id),
            ).fetchone()
        if target is None:
            target = conn.execute(
                "SELECT id, value FROM progress_items WHERE user_id = ? AND value < 100 ORDER BY id LIMIT 1",
                (user_id,),
            ).fetchone()
        if target:
            next_val = min(100, int(target["value"]) + body.increase)
            next_status = "Complete" if next_val == 100 else "In progress"
            conn.execute(
                "UPDATE progress_items SET value = ?, status = ? WHERE id = ?",
                (next_val, next_status, target["id"]),
            )
            _recalc_sqlite_progress(conn, user_id)
        else:
            conn.execute(
                "UPDATE users SET research_progress = MIN(100, research_progress + ?) WHERE id = ?",
                (body.increase, user_id),
            )
        conn.commit()
    return build_dashboard_state(user_id)


@app.post("/api/progress-items", response_model=DashboardState)
def create_progress_item(body: CreateProgressItemRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_progress_item(user_id, body)
    item_status = "Complete" if body.value == 100 else ("Not started" if body.value == 0 else "In progress")
    with get_connection() as conn:
        conn.execute(
            "INSERT INTO progress_items (user_id, label, value, status, tone) VALUES (?, ?, ?, ?, ?)",
            (user_id, body.label.strip(), body.value, item_status, body.tone),
        )
        _recalc_sqlite_progress(conn, user_id)
        conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/progress-items/{item_id}", response_model=DashboardState)
def update_progress_item(
    item_id: int,
    body: UpdateProgressItemRequest,
    user_id: int = Depends(get_current_user_id),
) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_progress_item(user_id, item_id, body)
    updates: list[str] = []
    values: list[object] = []
    if body.label is not None:
        updates.append("label = ?")
        values.append(body.label.strip())
    if body.tone is not None:
        updates.append("tone = ?")
        values.append(body.tone)
    if body.value is not None:
        updates.append("value = ?")
        values.append(body.value)
        updates.append("status = ?")
        values.append("Complete" if body.value == 100 else ("Not started" if body.value == 0 else "In progress"))
    if updates:
        values.extend([item_id, user_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE progress_items SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Progress stage not found")
            _recalc_sqlite_progress(conn, user_id)
            log_audit_event(conn, user_id, "My Research", f"Updated progress stage #{item_id}")
            conn.commit()
    return build_dashboard_state(user_id)


@app.delete("/api/progress-items/{item_id}", response_model=DashboardState)
def delete_progress_item(item_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_progress_item(user_id, item_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM progress_items WHERE id = ? AND user_id = ?", (item_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Progress stage not found")
        _recalc_sqlite_progress(conn, user_id)
        log_audit_event(conn, user_id, "My Research", f"Removed progress stage #{item_id}")
        conn.commit()
    return build_dashboard_state(user_id)


# --- Research Topics ---


@app.post("/api/topics", response_model=DashboardState)
def create_topic(body: CreateTopicRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_topic(user_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO research_topics (user_id, title, category, adviser, ethics_code, abstract, phase, progress)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                body.title.strip(),
                body.category.strip(),
                body.adviser.strip(),
                body.ethics_code.strip(),
                body.abstract.strip(),
                body.phase.strip(),
                body.progress,
            ),
        )
        conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/topics/{topic_id}", response_model=DashboardState)
def update_topic(topic_id: int, body: UpdateTopicRequest, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_topic(viewer_id, target_id, topic_id, body)
    updates: list[str] = []
    values: list[object] = []
    for field in ("title", "category", "adviser", "ethics_code", "abstract", "phase", "progress"):
        val = getattr(body, field)
        if val is not None:
            updates.append(f"{field} = ?")
            values.append(val.strip() if isinstance(val, str) else val)
    if updates:
        updates.append("updated_at = datetime('now')")
        values.extend([topic_id, target_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE research_topics SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Research topic not found")
            log_audit_event(conn, viewer_id, "My Research", f"Updated research topic #{topic_id}")
            conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.delete("/api/topics/{topic_id}", response_model=DashboardState)
def delete_topic(topic_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_topic(user_id, topic_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM research_topics WHERE id = ? AND user_id = ?", (topic_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Research topic not found")
        log_audit_event(conn, user_id, "My Research", f"Deleted research topic #{topic_id}")
        conn.commit()
    return build_dashboard_state(user_id)


# --- Publications & Readiness ---


@app.post("/api/publications", response_model=DashboardState)
def create_publication(body: CreatePublicationRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_publication(user_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO publications (
                user_id, title, journal, authors, manuscript_type, status, target_date,
                submission_date, review_status, revision_status, publication_date, doi, checks_json
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                body.title.strip(),
                body.journal.strip(),
                body.authors.strip(),
                body.manuscript_type.strip(),
                body.status.strip(),
                body.target_date.strip(),
                body.submission_date.strip(),
                body.review_status.strip(),
                body.revision_status.strip(),
                body.publication_date.strip(),
                body.doi.strip(),
                json.dumps(body.checks),
            ),
        )
        _recalc_sqlite_readiness(conn, user_id)
        log_audit_event(conn, user_id, "Publications", f"Added manuscript '{body.title.strip()}'")
        conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/publications/{pub_id}", response_model=DashboardState)
def update_publication(
    pub_id: int,
    body: UpdatePublicationRequest,
    ctx: tuple[int, int] = Depends(get_workspace_ctx),
) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_publication(viewer_id, target_id, pub_id, body)
    updates: list[str] = []
    values: list[object] = []
    for field in (
        "title",
        "journal",
        "authors",
        "manuscript_type",
        "status",
        "target_date",
        "submission_date",
        "review_status",
        "revision_status",
        "publication_date",
        "doi",
    ):
        val = getattr(body, field)
        if val is not None:
            updates.append(f"{field} = ?")
            values.append(val.strip())
    if body.checks is not None:
        updates.append("checks_json = ?")
        values.append(json.dumps(body.checks))
    if updates:
        values.extend([pub_id, target_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE publications SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Publication not found")
            if body.checks is not None:
                _recalc_sqlite_readiness(conn, target_id)
            log_audit_event(conn, viewer_id, "Publications", f"Updated manuscript #{pub_id}")
            conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.delete("/api/publications/{pub_id}", response_model=DashboardState)
def delete_publication(pub_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_publication(user_id, pub_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM publications WHERE id = ? AND user_id = ?", (pub_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Publication not found")
        _recalc_sqlite_readiness(conn, user_id)
        log_audit_event(conn, user_id, "Publications", f"Deleted manuscript #{pub_id}")
        conn.commit()
    return build_dashboard_state(user_id)


@app.post("/api/readiness/advance", response_model=DashboardState)
def advance_readiness(user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.advance_readiness(user_id)
    with get_connection() as conn:
        conn.execute(
            "UPDATE users SET readiness_score = MIN(100, readiness_score + 8) WHERE id = ?",
            (user_id,),
        )
        conn.commit()
    return build_dashboard_state(user_id)


# --- Milestones ---


@app.post("/api/milestones", response_model=DashboardState)
def create_milestone(body: CreateMilestoneRequest, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_milestone(viewer_id, target_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO milestones (user_id, date, month, title, meta, status, completed)
            VALUES (?, ?, ?, ?, ?, ?, 0)
            """,
            (
                target_id,
                body.date.strip().zfill(2),
                body.month.strip().upper()[:3],
                body.title.strip(),
                body.meta.strip(),
                body.status.strip(),
            ),
        )
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.patch("/api/milestones/{milestone_id}", response_model=DashboardState)
def update_milestone(
    milestone_id: int,
    body: UpdateMilestoneRequest,
    ctx: tuple[int, int] = Depends(get_workspace_ctx),
) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_milestone(viewer_id, target_id, milestone_id, body)
    updates: list[str] = []
    values: list[object] = []
    if body.date is not None:
        updates.append("date = ?")
        values.append(body.date.strip().zfill(2)[:2])
    if body.month is not None:
        updates.append("month = ?")
        values.append(body.month.strip().upper()[:3])
    if body.title is not None:
        updates.append("title = ?")
        values.append(body.title.strip())
    if body.meta is not None:
        updates.append("meta = ?")
        values.append(body.meta.strip())
    if body.status is not None:
        updates.append("status = ?")
        values.append(body.status.strip())
    if updates:
        values.extend([milestone_id, target_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE milestones SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found")
            log_audit_event(conn, viewer_id, "Milestones", f"Updated milestone #{milestone_id}")
            conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.post("/api/milestones/{milestone_id}/toggle", response_model=DashboardState)
def toggle_milestone(milestone_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.toggle_milestone(viewer_id, target_id, milestone_id)
    with get_connection() as conn:
        cur = conn.execute(
            "UPDATE milestones SET completed = CASE WHEN completed = 1 THEN 0 ELSE 1 END WHERE id = ? AND user_id = ?",
            (milestone_id, target_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found")
        log_audit_event(conn, viewer_id, "Milestones", f"Toggled milestone #{milestone_id}")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.delete("/api/milestones/{milestone_id}", response_model=DashboardState)
def delete_milestone(milestone_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_milestone(viewer_id, target_id, milestone_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM milestones WHERE id = ? AND user_id = ?", (milestone_id, target_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Milestone not found")
        log_audit_event(conn, viewer_id, "Milestones", f"Deleted milestone #{milestone_id}")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


# --- Adviser Feedback ---


@app.post("/api/feedback", response_model=DashboardState)
def create_feedback(body: CreateFeedbackRequest, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_feedback(viewer_id, target_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO adviser_feedback (user_id, adviser_name, adviser_initials, time_label, comment, section, acknowledged, reply)
            VALUES (?, ?, ?, 'Just now', ?, ?, 0, '')
            """,
            (
                target_id,
                body.adviser_name.strip(),
                _initials_from_name(body.adviser_name),
                body.comment.strip(),
                body.section.strip(),
            ),
        )
        log_audit_event(conn, viewer_id, "Adviser Collaboration", f"Posted adviser feedback on {body.section.strip()}")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.post("/api/feedback/{feedback_id}/acknowledge", response_model=DashboardState)
def acknowledge_feedback(feedback_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.acknowledge_feedback(viewer_id, target_id, feedback_id)
    with get_connection() as conn:
        conn.execute(
            "UPDATE adviser_feedback SET acknowledged = 1 WHERE id = ? AND user_id = ?",
            (feedback_id, target_id),
        )
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.post("/api/feedback/{feedback_id}/reply", response_model=DashboardState)
def reply_feedback(
    feedback_id: int,
    body: ReplyFeedbackRequest,
    ctx: tuple[int, int] = Depends(get_workspace_ctx),
) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.reply_feedback(viewer_id, target_id, feedback_id, body.reply.strip())
    with get_connection() as conn:
        conn.execute(
            "UPDATE adviser_feedback SET reply = ?, acknowledged = 1 WHERE id = ? AND user_id = ?",
            (body.reply.strip(), feedback_id, target_id),
        )
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.delete("/api/feedback/{feedback_id}", response_model=DashboardState)
def delete_feedback(feedback_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_feedback(viewer_id, target_id, feedback_id)
    with get_connection() as conn:
        conn.execute("DELETE FROM adviser_feedback WHERE id = ? AND user_id = ?", (feedback_id, target_id))
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


# --- Profile & Preferences ---


@app.patch("/api/profile", response_model=DashboardState)
def update_profile(body: ProfileUpdateRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_profile(user_id, ProfileUpdateRequest(full_name=body.full_name, program=body.program))
    updates: list[str] = []
    values: list[object] = []
    if body.full_name is not None and body.full_name.strip():
        clean = body.full_name.strip()
        updates.extend(["full_name = ?", "initials = ?"])
        values.extend([clean, _initials_from_name(clean)])
    if body.program is not None and body.program.strip():
        updates.append("program = ?")
        values.append(body.program.strip())
    if updates:
        values.append(user_id)
        with get_connection() as conn:
            conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", values)
            log_audit_event(conn, user_id, "Profile", "Updated researcher profile details")
            conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/preferences", response_model=DashboardState)
def update_preferences(body: PreferencesRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_preferences(user_id, body)
    updates: list[str] = []
    values: list[int] = []
    if body.strict_privacy is not None:
        updates.append("strict_privacy = ?")
        values.append(int(body.strict_privacy))
    if body.email_updates is not None:
        updates.append("email_updates = ?")
        values.append(int(body.email_updates))
    if body.notifications_read is not None:
        updates.append("notifications_read = ?")
        values.append(int(body.notifications_read))

    if updates:
        values.append(user_id)
        with get_connection() as conn:
            conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", values)
            conn.commit()
    return build_dashboard_state(user_id)


# --- Reports ---


@app.post("/api/reports/generate", response_model=DashboardState)
def generate_report(
    body: GenerateReportRequest | None = None,
    user_id: int = Depends(get_current_user_id),
) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.generate_report(user_id, body)
    req = body or GenerateReportRequest()
    with get_connection() as conn:
        user_row = conn.execute(
            "SELECT research_progress, readiness_score FROM users WHERE id = ?", (user_id,)
        ).fetchone()
        completed_count = conn.execute(
            "SELECT COUNT(*) AS cnt FROM milestones WHERE user_id = ? AND completed = 1", (user_id,)
        ).fetchone()["cnt"]
        conn.execute(
            """
            INSERT INTO reports (user_id, title, report_type, research_progress, readiness_score, completed_milestones, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                req.title.strip() or "Semester Progress Summary",
                req.report_type.strip() or "Semester Progress Summary",
                user_row["research_progress"],
                user_row["readiness_score"],
                completed_count,
                req.notes.strip(),
            ),
        )
        conn.commit()
    return build_dashboard_state(user_id)


@app.delete("/api/reports/{report_id}", response_model=DashboardState)
def delete_report(report_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_report(user_id, report_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM reports WHERE id = ? AND user_id = ?", (report_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")
        log_audit_event(conn, user_id, "Reports", f"Deleted report #{report_id}")
        conn.commit()
    return build_dashboard_state(user_id)


# --- Audit Log & Workspace Export ---


@app.get("/api/audit-log", response_model=list[AuditLogOut])
def get_audit_log(user_id: int = Depends(get_current_user_id)) -> list[AuditLogOut]:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.get_audit_log(user_id)
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT id, module, action, created_at FROM audit_logs WHERE user_id = ? ORDER BY id DESC LIMIT 30",
            (user_id,),
        ).fetchall()
    return [AuditLogOut(**dict(r)) for r in rows]


@app.get("/api/export", response_model=DashboardState)
def export_workspace(user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.build_dashboard_state(user_id)
    with get_connection() as conn:
        log_audit_event(conn, user_id, "System Functions", "Exported full workspace backup")
        conn.commit()
    return build_dashboard_state(user_id)


# --- Consultations ---


@app.post("/api/consultations", response_model=DashboardState)
def create_consultation(body: CreateConsultationRequest, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_consultation(viewer_id, target_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO consultations (user_id, adviser_name, date_label, modality, topic, notes, follow_up, completed)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                target_id,
                body.adviser_name.strip(),
                body.date_label.strip(),
                body.modality.strip(),
                body.topic.strip(),
                body.notes.strip(),
                body.follow_up.strip(),
            ),
        )
        log_audit_event(conn, viewer_id, "Adviser Collaboration", f"Logged consultation '{body.topic.strip()}'")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.post("/api/consultations/{consultation_id}/toggle", response_model=DashboardState)
def toggle_consultation(consultation_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.toggle_consultation(viewer_id, target_id, consultation_id)
    with get_connection() as conn:
        cur = conn.execute(
            "UPDATE consultations SET completed = CASE WHEN completed = 1 THEN 0 ELSE 1 END WHERE id = ? AND user_id = ?",
            (consultation_id, target_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation record not found")
        log_audit_event(conn, viewer_id, "Adviser Collaboration", f"Updated consultation follow-up #{consultation_id}")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


@app.delete("/api/consultations/{consultation_id}", response_model=DashboardState)
def delete_consultation(consultation_id: int, ctx: tuple[int, int] = Depends(get_workspace_ctx)) -> DashboardState:
    viewer_id, target_id = ctx
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_consultation(viewer_id, target_id, consultation_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM consultations WHERE id = ? AND user_id = ?", (consultation_id, target_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation record not found")
        conn.commit()
    return build_dashboard_state(viewer_id, target_id)


# --- Research Resource Repository ---


@app.post("/api/resources", response_model=DashboardState)
def create_resource(body: CreateResourceRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_resource(user_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO resources (user_id, title, category, file_type, description, version, content_preview)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                body.title.strip(),
                body.category.strip(),
                body.file_type.strip(),
                body.description.strip(),
                body.version.strip(),
                body.content_preview.strip(),
            ),
        )
        log_audit_event(conn, user_id, "Resource Repository", f"Published resource '{body.title.strip()}'")
        conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/resources/{resource_id}", response_model=DashboardState)
def update_resource(
    resource_id: int,
    body: UpdateResourceRequest,
    user_id: int = Depends(get_current_user_id),
) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_resource(user_id, resource_id, body)
    updates: list[str] = []
    values: list[object] = []
    for field in ("title", "category", "file_type", "description", "version", "content_preview"):
        val = getattr(body, field)
        if val is not None:
            updates.append(f"{field} = ?")
            values.append(val.strip())
    if updates:
        updates.append("updated_at = datetime('now')")
        values.extend([resource_id, user_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE resources SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")
            log_audit_event(conn, user_id, "Resource Repository", f"Updated resource #{resource_id}")
            conn.commit()
    return build_dashboard_state(user_id)


@app.delete("/api/resources/{resource_id}", response_model=DashboardState)
def delete_resource(resource_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_resource(user_id, resource_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM resources WHERE id = ? AND user_id = ?", (resource_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resource not found")
        conn.commit()
    return build_dashboard_state(user_id)


# --- User & Access Management ---


@app.post("/api/users", response_model=DashboardState)
def create_managed_user(body: CreateManagedUserRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_managed_user(user_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO managed_users (user_id, full_name, email, role, program, active, research_progress, research_stage, publication_status)
            VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
            """,
            (
                user_id,
                body.full_name.strip(),
                body.email.strip().lower(),
                body.role.strip(),
                body.program.strip(),
                body.research_progress,
                body.research_stage.strip(),
                body.publication_status.strip(),
            ),
        )
        log_audit_event(conn, user_id, "Access Management", f"Added user '{body.full_name.strip()}' ({body.role.strip()})")
        conn.commit()
    return build_dashboard_state(user_id)


@app.patch("/api/users/{managed_id}", response_model=DashboardState)
def update_managed_user(
    managed_id: int,
    body: UpdateManagedUserRequest,
    user_id: int = Depends(get_current_user_id),
) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.update_managed_user(user_id, managed_id, body)
    updates: list[str] = []
    values: list[object] = []
    for field in ("role", "program", "research_progress", "research_stage", "publication_status"):
        val = getattr(body, field)
        if val is not None:
            updates.append(f"{field} = ?")
            values.append(val.strip() if isinstance(val, str) else val)
    if body.active is not None:
        updates.append("active = ?")
        values.append(int(body.active))
    if updates:
        values.extend([managed_id, user_id])
        with get_connection() as conn:
            cur = conn.execute(f"UPDATE managed_users SET {', '.join(updates)} WHERE id = ? AND user_id = ?", values)
            if cur.rowcount == 0:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User record not found")
            log_audit_event(conn, user_id, "Access Management", f"Updated user access #{managed_id}")
            conn.commit()
    return build_dashboard_state(user_id)


@app.delete("/api/users/{managed_id}", response_model=DashboardState)
def delete_managed_user(managed_id: int, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.delete_managed_user(user_id, managed_id)
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM managed_users WHERE id = ? AND user_id = ?", (managed_id, user_id))
        if cur.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User record not found")
        conn.commit()
    return build_dashboard_state(user_id)


# --- Pilot Evaluation ---


@app.post("/api/evaluations", response_model=DashboardState)
def create_evaluation(body: CreateEvaluationRequest, user_id: int = Depends(get_current_user_id)) -> DashboardState:
    if supabase_repo.is_supabase_configured():
        return supabase_repo.create_evaluation(user_id, body)
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO evaluations (
                user_id, respondent_role, program, functionality, usability, accessibility,
                performance, security, usefulness, acceptance, comments
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                body.respondent_role.strip(),
                body.program.strip(),
                body.functionality,
                body.usability,
                body.accessibility,
                body.performance,
                body.security,
                body.usefulness,
                body.acceptance,
                body.comments.strip(),
            ),
        )
        log_audit_event(conn, user_id, "Admin Dashboard", "Submitted platform pilot evaluation")
        conn.commit()
    return build_dashboard_state(user_id)
