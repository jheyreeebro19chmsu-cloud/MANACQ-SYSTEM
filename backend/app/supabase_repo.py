"""Supabase PostgREST repository for GRPMIS (full CRUD + cross-account sync)."""

from __future__ import annotations

import os
from typing import Any

import httpx

from .auth import hash_password, verify_password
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
    ManagedUserOut,
    MilestoneOut,
    PreferencesRequest,
    ProfileUpdateRequest,
    ProgressItemOut,
    PublicationOut,
    ReportOut,
    ResearchTopicOut,
    ResourceOut,
    UpdateManagedUserRequest,
    UpdateMilestoneRequest,
    UpdateProgressItemRequest,
    UpdatePublicationRequest,
    UpdateResourceRequest,
    UpdateTopicRequest,
    UserProfile,
)


def is_supabase_configured() -> bool:
    return bool(os.environ.get("SUPABASE_URL", "").strip() and os.environ.get("SUPABASE_KEY", "").strip())


def _base_url() -> str:
    return os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1"


def _headers(*, prefer_return: bool = False) -> dict[str, str]:
    key = os.environ["SUPABASE_KEY"].strip()
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    if prefer_return:
        headers["Prefer"] = "return=representation"
    return headers


def _req(
    method: str,
    path: str,
    *,
    params: dict[str, str] | None = None,
    json: Any = None,
    prefer_return: bool = False,
) -> Any:
    with httpx.Client(timeout=15.0) as client:
        resp = client.request(
            method,
            f"{_base_url()}/{path}",
            headers=_headers(prefer_return=prefer_return),
            params=params,
            json=json,
        )
        resp.raise_for_status()
        return resp.json() if resp.content else None


def _safe_get(path: str, params: dict[str, str]) -> list[dict[str, Any]]:
    try:
        rows = _req("GET", path, params=params)
        return rows if isinstance(rows, list) else []
    except httpx.HTTPError:
        return []


def _initials(name: str) -> str:
    parts = [p for p in name.replace(".", " ").split() if p]
    return "".join(p[0] for p in parts[:2]).upper() or "AD"


def log_audit(user_id: int, module: str, action: str) -> None:
    try:
        _req("POST", "grpmis_audit_logs", json={"user_id": user_id, "module": module, "action": action})
    except httpx.HTTPError:
        pass


def resolve_workspace_user_id(viewer_id: int, target_student_id: int | None) -> tuple[int, int]:
    if target_student_id is None or target_student_id == viewer_id:
        return viewer_id, viewer_id
    viewers = _safe_get("grpmis_users", {"id": f"eq.{viewer_id}", "select": "id,role"})
    targets = _safe_get("grpmis_users", {"id": f"eq.{target_student_id}", "select": "id,role"})
    if viewers and viewers[0].get("role") == "Faculty Adviser" and targets and targets[0].get("role") == "Graduate Student":
        return viewer_id, int(targets[0]["id"])
    return viewer_id, viewer_id


def _recalc_progress(user_id: int) -> None:
    items = _safe_get("grpmis_progress_items", {"user_id": f"eq.{user_id}", "select": "value"})
    avg = round(sum(int(i["value"]) for i in items) / len(items)) if items else 0
    _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"research_progress": min(100, max(0, avg))})


def _recalc_readiness(user_id: int) -> None:
    pubs = _safe_get("grpmis_publications", {"user_id": f"eq.{user_id}", "select": "checks"})
    total = 0
    checked = 0
    for p in pubs:
        checks = p.get("checks") or []
        total += len(checks)
        checked += sum(1 for c in checks if c)
    score = round((checked / total) * 100) if total > 0 else 0
    _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"readiness_score": score})


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    seeded = {
        "jhey.ebro@chmsu.edu.ph": ("Jhey Ree Ebro", "JE", "Graduate Student", "Master of Science in Education · Thesis Track", "Chmsu@2026"),
        "roberto.reyes@chmsu.edu.ph": ("Dr. Roberto Reyes", "RR", "Faculty Adviser", "College of Education · Graduate Faculty", "Adviser@2026"),
    }
    if email in seeded:
        s_name, s_init, s_role, s_prog, s_pw = seeded[email]
        seed_or_get_user(email, s_name, s_init, role=s_role, program=s_prog, default_password=s_pw)
    rows = _req("GET", "grpmis_users", params={"email": f"eq.{email}", "select": "*"})
    if not rows:
        return None
    user = rows[0]
    if not verify_password(password, user.get("password_hash", "") or ""):
        return None
    log_audit(int(user["id"]), "Security", f"User signed in ({email})")
    return user


def create_user_account(
    email: str,
    full_name: str,
    initials: str,
    password: str,
    role: str,
    program: str,
) -> dict[str, Any] | None:
    existing = _req("GET", "grpmis_users", params={"email": f"eq.{email}", "select": "id"})
    if existing:
        return None
    created = _req(
        "POST",
        "grpmis_users",
        json={
            "email": email,
            "full_name": full_name,
            "initials": initials,
            "role": role,
            "program": program,
            "research_progress": 0,
            "readiness_score": 0,
            "notifications_read": True,
            "password_hash": hash_password(password),
        },
        prefer_return=True,
    )
    if created:
        log_audit(int(created[0]["id"]), "Security", f"New account registered ({email} · {role})")
    return created[0] if created else None


def seed_or_get_user(
    email: str,
    full_name: str,
    initials: str,
    *,
    role: str = "Graduate Student",
    program: str = "Master of Science in Education · Thesis Track",
    default_password: str = "",
) -> dict[str, Any]:
    rows = _req("GET", "grpmis_users", params={"email": f"eq.{email}", "select": "*"})
    if rows:
        user = rows[0]
        patch: dict[str, Any] = {}
        if default_password and not (user.get("password_hash") or ""):
            patch["password_hash"] = hash_password(default_password)
        if user.get("role") != role and role in ("Graduate Student", "Faculty Adviser"):
            patch["role"] = role
        if patch:
            _req("PATCH", "grpmis_users", params={"id": f"eq.{user['id']}"}, json=patch)
            user.update(patch)
        return user

    payload: dict[str, Any] = {
        "email": email,
        "full_name": full_name,
        "initials": initials,
        "role": role,
        "program": program,
        "research_progress": 71 if role == "Graduate Student" else 100,
        "readiness_score": 75 if role == "Graduate Student" else 100,
    }
    if default_password:
        payload["password_hash"] = hash_password(default_password)

    created = _req("POST", "grpmis_users", json=payload, prefer_return=True)
    return created[0]


def build_dashboard_state(user_id: int, workspace_user_id: int | None = None) -> DashboardState:
    target_id = workspace_user_id if workspace_user_id is not None else user_id
    users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "*"})
    if not users:
        raise ValueError("User not found in Supabase")
    u = users[0]

    target_rows = _safe_get("grpmis_users", {"id": f"eq.{target_id}", "select": "*"})
    t_user = target_rows[0] if target_rows else u

    progress_rows = _safe_get("grpmis_progress_items", {"user_id": f"eq.{target_id}", "order": "id.asc", "select": "*"})
    topic_rows = _safe_get("grpmis_research_topics", {"user_id": f"eq.{target_id}", "order": "id.desc", "select": "*"})
    pub_rows = _safe_get("grpmis_publications", {"user_id": f"eq.{target_id}", "order": "id.desc", "select": "*"})
    milestone_rows = _safe_get("grpmis_milestones", {"user_id": f"eq.{target_id}", "order": "id.asc", "select": "*"})
    feedback_rows = _safe_get("grpmis_adviser_feedback", {"user_id": f"eq.{target_id}", "order": "id.desc", "select": "*"})
    consultation_rows = _safe_get("grpmis_consultations", {"user_id": f"eq.{target_id}", "order": "id.desc", "select": "*"})
    all_resource_rows = _safe_get("grpmis_resources", {"order": "id.desc", "select": "*"})
    evaluation_rows = _safe_get("grpmis_evaluations", {"order": "id.desc", "limit": "30", "select": "*"})
    report_rows = _safe_get("grpmis_reports", {"user_id": f"eq.{target_id}", "order": "id.desc", "limit": "20", "select": "*"})

    # Deduplicate shared resources by title (newest wins)
    seen_res_titles: set[str] = set()
    unique_resources: list[ResourceOut] = []
    for r in all_resource_rows:
        t_key = str(r.get("title", "")).strip().lower()
        if t_key and t_key not in seen_res_titles:
            seen_res_titles.add(t_key)
            unique_resources.append(
                ResourceOut(
                    id=r["id"],
                    title=r["title"],
                    category=r["category"],
                    file_type=r["file_type"],
                    description=r["description"],
                    version=r.get("version", "v2026.1") or "v2026.1",
                    updated_at=str(r.get("updated_at", ""))[:10],
                    content_preview=r.get("content_preview", "") or "",
                )
            )

    # Live synced directory from grpmis_users + extra grpmis_managed_users
    all_users = _safe_get("grpmis_users", {"order": "id.asc", "select": "id,full_name,email,role,program,research_progress"})
    all_topics = _safe_get("grpmis_research_topics", {"order": "id.desc", "select": "user_id,phase"})
    all_pubs = _safe_get("grpmis_publications", {"order": "id.desc", "select": "user_id,status"})
    lead_phase_by_uid: dict[int, str] = {}
    for row in all_topics:
        uid = int(row["user_id"])
        if uid not in lead_phase_by_uid:
            lead_phase_by_uid[uid] = row["phase"]
    lead_pub_by_uid: dict[int, str] = {}
    for row in all_pubs:
        uid = int(row["user_id"])
        if uid not in lead_pub_by_uid:
            lead_pub_by_uid[uid] = row["status"]

    synced_users: list[ManagedUserOut] = []
    seen_emails: set[str] = set()
    for ru in all_users:
        if ru.get("role") not in ("Graduate Student", "Faculty Adviser"):
            continue
        seen_emails.add(str(ru["email"]).lower())
        uid = int(ru["id"])
        synced_users.append(
            ManagedUserOut(
                id=uid,
                full_name=ru["full_name"],
                email=ru["email"],
                role=ru["role"],
                program=ru["program"],
                active=True,
                research_progress=int(ru.get("research_progress", 0)),
                research_stage=lead_phase_by_uid.get(uid, "Adviser Review" if ru["role"] == "Faculty Adviser" else "Not Started"),
                publication_status=lead_pub_by_uid.get(uid, "Published" if ru["role"] == "Faculty Adviser" else "None"),
            )
        )

    extra_managed = _safe_get("grpmis_managed_users", {"user_id": f"eq.{user_id}", "order": "id.asc", "select": "*"})
    for em in extra_managed:
        if str(em.get("email", "")).lower() not in seen_emails and em.get("role") in ("Graduate Student", "Faculty Adviser"):
            synced_users.append(
                ManagedUserOut(
                    id=em["id"],
                    full_name=em["full_name"],
                    email=em["email"],
                    role=em["role"],
                    program=em["program"],
                    active=bool(em.get("active", True)),
                    research_progress=int(em.get("research_progress", 0)),
                    research_stage=em.get("research_stage", "Proposal"),
                    publication_status=em.get("publication_status", "Drafting"),
                )
            )

    feedback_list = [
        FeedbackOut(
            id=r["id"],
            adviser_name=r["adviser_name"],
            adviser_initials=r["adviser_initials"],
            time_label=r["time_label"],
            comment=r["comment"],
            section=r["section"],
            acknowledged=bool(r["acknowledged"]),
            reply=r.get("reply", "") or "",
        )
        for r in feedback_rows
    ]

    return DashboardState(
        user=UserProfile(
            id=u["id"],
            email=u["email"],
            full_name=u["full_name"],
            initials=u["initials"],
            role=u["role"],
            program=u["program"],
        ),
        research_progress=int(t_user.get("research_progress", 0)),
        readiness_score=int(t_user.get("readiness_score", 0)),
        feedback_reviewed=all(f.acknowledged for f in feedback_list) if feedback_list else True,
        strict_privacy=bool(u["strict_privacy"]),
        email_updates=bool(u["email_updates"]),
        notifications_read=bool(u["notifications_read"]),
        progress_items=[ProgressItemOut(**r) for r in progress_rows],
        research_topics=[
            ResearchTopicOut(
                id=r["id"],
                title=r["title"],
                category=r["category"],
                adviser=r["adviser"],
                ethics_code=r["ethics_code"],
                abstract=r.get("abstract", "") or "",
                phase=r["phase"],
                progress=int(r["progress"]),
                updated_at=str(r.get("updated_at", ""))[:16].replace("T", " "),
            )
            for r in topic_rows
        ],
        publications=[
            PublicationOut(
                id=r["id"],
                title=r["title"],
                journal=r["journal"],
                authors=r.get("authors", "") or "",
                manuscript_type=r.get("manuscript_type", "Journal Article"),
                status=r.get("status", "Drafting"),
                target_date=r.get("target_date", ""),
                submission_date=r.get("submission_date", "") or "",
                review_status=r.get("review_status", "Not yet submitted") or "Not yet submitted",
                revision_status=r.get("revision_status", "None") or "None",
                publication_date=r.get("publication_date", "") or "",
                doi=r.get("doi", "") or "",
                checks=list(r.get("checks") or [True, False, False, False, False]),
            )
            for r in pub_rows
        ],
        milestones=[MilestoneOut(**r) for r in milestone_rows],
        feedback=feedback_list,
        consultations=[
            ConsultationOut(
                id=r["id"],
                adviser_name=r["adviser_name"],
                date_label=r["date_label"],
                modality=r["modality"],
                topic=r["topic"],
                notes=r.get("notes", "") or "",
                follow_up=r.get("follow_up", "") or "",
                completed=bool(r.get("completed", False)),
            )
            for r in consultation_rows
        ],
        resources=unique_resources,
        managed_users=synced_users,
        evaluations=[
            EvaluationOut(
                id=r["id"],
                respondent_role=r["respondent_role"],
                program=r["program"],
                functionality=int(r["functionality"]),
                usability=int(r["usability"]),
                accessibility=int(r["accessibility"]),
                performance=int(r["performance"]),
                security=int(r["security"]),
                usefulness=int(r["usefulness"]),
                acceptance=int(r["acceptance"]),
                comments=r.get("comments", "") or "",
                created_at=str(r.get("created_at", ""))[:16].replace("T", " "),
            )
            for r in evaluation_rows
        ],
        reports=[
            ReportOut(
                id=r["id"],
                title=r["title"],
                report_type=r.get("report_type", "Semester Progress Summary") or "Semester Progress Summary",
                research_progress=int(r["research_progress"]),
                readiness_score=int(r["readiness_score"]),
                completed_milestones=int(r["completed_milestones"]),
                notes=r.get("notes", "") or "",
                created_at=str(r.get("created_at", ""))[:16].replace("T", " "),
            )
            for r in report_rows
        ],
    )


def record_progress(user_id: int, increase: int, progress_item_id: int | None = None) -> DashboardState:
    items = _safe_get("grpmis_progress_items", {"user_id": f"eq.{user_id}", "order": "id.asc", "select": "id,label,value"})
    target = next((i for i in items if i["id"] == progress_item_id), None) if progress_item_id is not None else None
    if target is None:
        target = next((i for i in items if i["value"] < 100), items[-1] if items else None)
    if target:
        item_val = min(100, int(target["value"]) + increase)
        _req(
            "PATCH",
            "grpmis_progress_items",
            params={"id": f"eq.{target['id']}"},
            json={"value": item_val, "status": "Complete" if item_val == 100 else "In progress"},
        )
        _recalc_progress(user_id)
    else:
        users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "research_progress"})
        next_val = min(100, int(users[0]["research_progress"]) + increase)
        _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"research_progress": next_val})
    return build_dashboard_state(user_id)


def create_progress_item(user_id: int, body: CreateProgressItemRequest) -> DashboardState:
    status = "Complete" if body.value == 100 else ("Not started" if body.value == 0 else "In progress")
    _req("POST", "grpmis_progress_items", json={"user_id": user_id, "label": body.label, "value": body.value, "status": status, "tone": body.tone})
    _recalc_progress(user_id)
    return build_dashboard_state(user_id)


def update_progress_item(user_id: int, item_id: int, body: UpdateProgressItemRequest) -> DashboardState:
    payload: dict[str, Any] = {}
    if body.label is not None:
        payload["label"] = body.label
    if body.tone is not None:
        payload["tone"] = body.tone
    if body.value is not None:
        payload["value"] = body.value
        payload["status"] = "Complete" if body.value == 100 else ("Not started" if body.value == 0 else "In progress")
    if payload:
        _req("PATCH", "grpmis_progress_items", params={"id": f"eq.{item_id}", "user_id": f"eq.{user_id}"}, json=payload)
        _recalc_progress(user_id)
    return build_dashboard_state(user_id)


def delete_progress_item(user_id: int, item_id: int) -> DashboardState:
    _req("DELETE", "grpmis_progress_items", params={"id": f"eq.{item_id}", "user_id": f"eq.{user_id}"})
    _recalc_progress(user_id)
    return build_dashboard_state(user_id)


def create_topic(user_id: int, body: CreateTopicRequest) -> DashboardState:
    _req("POST", "grpmis_research_topics", json={"user_id": user_id, **body.model_dump()})
    log_audit(user_id, "My Research", f"Registered research topic '{body.title}'")
    return build_dashboard_state(user_id)


def update_topic(viewer_id: int, target_id: int, topic_id: int, body: UpdateTopicRequest) -> DashboardState:
    payload = {k: v for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_research_topics", params={"id": f"eq.{topic_id}", "user_id": f"eq.{target_id}"}, json=payload)
        log_audit(viewer_id, "My Research", f"Updated research topic #{topic_id}")
    return build_dashboard_state(viewer_id, target_id)


def delete_topic(user_id: int, topic_id: int) -> DashboardState:
    _req("DELETE", "grpmis_research_topics", params={"id": f"eq.{topic_id}", "user_id": f"eq.{user_id}"})
    return build_dashboard_state(user_id)


def create_publication(user_id: int, body: CreatePublicationRequest) -> DashboardState:
    _req("POST", "grpmis_publications", json={"user_id": user_id, **body.model_dump()})
    _recalc_readiness(user_id)
    log_audit(user_id, "Publications", f"Added manuscript '{body.title}'")
    return build_dashboard_state(user_id)


def update_publication(viewer_id: int, target_id: int, pub_id: int, body: UpdatePublicationRequest) -> DashboardState:
    payload = {k: v for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_publications", params={"id": f"eq.{pub_id}", "user_id": f"eq.{target_id}"}, json=payload)
        if body.checks is not None:
            _recalc_readiness(target_id)
        log_audit(viewer_id, "Publications", f"Updated manuscript #{pub_id}")
    return build_dashboard_state(viewer_id, target_id)


def delete_publication(user_id: int, pub_id: int) -> DashboardState:
    _req("DELETE", "grpmis_publications", params={"id": f"eq.{pub_id}", "user_id": f"eq.{user_id}"})
    _recalc_readiness(user_id)
    return build_dashboard_state(user_id)


def advance_readiness(user_id: int) -> DashboardState:
    users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "readiness_score"})
    next_score = min(100, int(users[0]["readiness_score"]) + 8)
    _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"readiness_score": next_score})
    return build_dashboard_state(user_id)


def create_milestone(viewer_id: int, target_id: int, body: CreateMilestoneRequest) -> DashboardState:
    _req(
        "POST",
        "grpmis_milestones",
        json={
            "user_id": target_id,
            "date": body.date.zfill(2),
            "month": body.month.upper()[:3],
            "title": body.title,
            "meta": body.meta,
            "status": body.status,
            "completed": False,
        },
    )
    return build_dashboard_state(viewer_id, target_id)


def update_milestone(viewer_id: int, target_id: int, milestone_id: int, body: UpdateMilestoneRequest) -> DashboardState:
    payload: dict[str, Any] = {}
    if body.date is not None:
        payload["date"] = body.date.strip().zfill(2)[:2]
    if body.month is not None:
        payload["month"] = body.month.strip().upper()[:3]
    if body.title is not None:
        payload["title"] = body.title.strip()
    if body.meta is not None:
        payload["meta"] = body.meta.strip()
    if body.status is not None:
        payload["status"] = body.status.strip()
    if payload:
        _req("PATCH", "grpmis_milestones", params={"id": f"eq.{milestone_id}", "user_id": f"eq.{target_id}"}, json=payload)
    return build_dashboard_state(viewer_id, target_id)


def toggle_milestone(viewer_id: int, target_id: int, milestone_id: int) -> DashboardState:
    rows = _req("GET", "grpmis_milestones", params={"id": f"eq.{milestone_id}", "user_id": f"eq.{target_id}", "select": "completed"})
    if rows:
        _req("PATCH", "grpmis_milestones", params={"id": f"eq.{milestone_id}", "user_id": f"eq.{target_id}"}, json={"completed": not bool(rows[0]["completed"])})
    return build_dashboard_state(viewer_id, target_id)


def delete_milestone(viewer_id: int, target_id: int, milestone_id: int) -> DashboardState:
    _req("DELETE", "grpmis_milestones", params={"id": f"eq.{milestone_id}", "user_id": f"eq.{target_id}"})
    return build_dashboard_state(viewer_id, target_id)


def create_feedback(viewer_id: int, target_id: int, body: CreateFeedbackRequest) -> DashboardState:
    _req(
        "POST",
        "grpmis_adviser_feedback",
        json={
            "user_id": target_id,
            "adviser_name": body.adviser_name,
            "adviser_initials": _initials(body.adviser_name),
            "time_label": "Just now",
            "comment": body.comment,
            "section": body.section,
            "acknowledged": False,
            "reply": "",
        },
    )
    log_audit(viewer_id, "Adviser Collaboration", f"Posted adviser feedback on {body.section}")
    return build_dashboard_state(viewer_id, target_id)


def acknowledge_feedback(viewer_id: int, target_id: int, feedback_id: int) -> DashboardState:
    _req("PATCH", "grpmis_adviser_feedback", params={"id": f"eq.{feedback_id}", "user_id": f"eq.{target_id}"}, json={"acknowledged": True})
    return build_dashboard_state(viewer_id, target_id)


def reply_feedback(viewer_id: int, target_id: int, feedback_id: int, reply: str) -> DashboardState:
    _req("PATCH", "grpmis_adviser_feedback", params={"id": f"eq.{feedback_id}", "user_id": f"eq.{target_id}"}, json={"reply": reply, "acknowledged": True})
    return build_dashboard_state(viewer_id, target_id)


def delete_feedback(viewer_id: int, target_id: int, feedback_id: int) -> DashboardState:
    _req("DELETE", "grpmis_adviser_feedback", params={"id": f"eq.{feedback_id}", "user_id": f"eq.{target_id}"})
    return build_dashboard_state(viewer_id, target_id)


def create_consultation(viewer_id: int, target_id: int, body: CreateConsultationRequest) -> DashboardState:
    _req("POST", "grpmis_consultations", json={"user_id": target_id, **body.model_dump(), "completed": False})
    log_audit(viewer_id, "Adviser Collaboration", f"Logged consultation '{body.topic}'")
    return build_dashboard_state(viewer_id, target_id)


def toggle_consultation(viewer_id: int, target_id: int, consultation_id: int) -> DashboardState:
    rows = _req("GET", "grpmis_consultations", params={"id": f"eq.{consultation_id}", "user_id": f"eq.{target_id}", "select": "completed"})
    if rows:
        _req("PATCH", "grpmis_consultations", params={"id": f"eq.{consultation_id}", "user_id": f"eq.{target_id}"}, json={"completed": not bool(rows[0]["completed"])})
    return build_dashboard_state(viewer_id, target_id)


def delete_consultation(viewer_id: int, target_id: int, consultation_id: int) -> DashboardState:
    _req("DELETE", "grpmis_consultations", params={"id": f"eq.{consultation_id}", "user_id": f"eq.{target_id}"})
    return build_dashboard_state(viewer_id, target_id)


def create_resource(user_id: int, body: CreateResourceRequest) -> DashboardState:
    _req("POST", "grpmis_resources", json={"user_id": user_id, **body.model_dump()})
    log_audit(user_id, "Resource Repository", f"Published resource '{body.title}'")
    return build_dashboard_state(user_id)


def update_resource(user_id: int, resource_id: int, body: UpdateResourceRequest) -> DashboardState:
    payload = {k: v.strip() for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_resources", params={"id": f"eq.{resource_id}"}, json=payload)
    return build_dashboard_state(user_id)


def delete_resource(user_id: int, resource_id: int) -> DashboardState:
    _req("DELETE", "grpmis_resources", params={"id": f"eq.{resource_id}"})
    return build_dashboard_state(user_id)


def create_managed_user(user_id: int, body: CreateManagedUserRequest) -> DashboardState:
    _req("POST", "grpmis_managed_users", json={"user_id": user_id, **body.model_dump(), "active": True})
    return build_dashboard_state(user_id)


def update_managed_user(user_id: int, managed_id: int, body: UpdateManagedUserRequest) -> DashboardState:
    payload = {k: v for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_managed_users", params={"id": f"eq.{managed_id}"}, json=payload)
    return build_dashboard_state(user_id)


def delete_managed_user(user_id: int, managed_id: int) -> DashboardState:
    _req("DELETE", "grpmis_managed_users", params={"id": f"eq.{managed_id}"})
    return build_dashboard_state(user_id)


def create_evaluation(user_id: int, body: CreateEvaluationRequest) -> DashboardState:
    _req("POST", "grpmis_evaluations", json={"user_id": user_id, **body.model_dump()})
    return build_dashboard_state(user_id)


def update_profile(user_id: int, body: ProfileUpdateRequest) -> DashboardState:
    payload: dict[str, Any] = {}
    if body.full_name is not None and body.full_name.strip():
        payload["full_name"] = body.full_name.strip()
        payload["initials"] = _initials(body.full_name.strip())
    if body.program is not None and body.program.strip():
        payload["program"] = body.program.strip()
    if payload:
        _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json=payload)
    return build_dashboard_state(user_id)


def update_preferences(user_id: int, body: PreferencesRequest) -> DashboardState:
    payload: dict[str, Any] = {}
    if body.strict_privacy is not None:
        payload["strict_privacy"] = body.strict_privacy
    if body.email_updates is not None:
        payload["email_updates"] = body.email_updates
    if body.notifications_read is not None:
        payload["notifications_read"] = body.notifications_read
    if payload:
        _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json=payload)
    return build_dashboard_state(user_id)


def generate_report(user_id: int, body: GenerateReportRequest | None = None) -> DashboardState:
    users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "research_progress,readiness_score"})
    milestones = _req("GET", "grpmis_milestones", params={"user_id": f"eq.{user_id}", "completed": "eq.true", "select": "id"})
    req = body or GenerateReportRequest()
    _req(
        "POST",
        "grpmis_reports",
        json={
            "user_id": user_id,
            "title": req.title,
            "report_type": req.report_type,
            "research_progress": users[0]["research_progress"],
            "readiness_score": users[0]["readiness_score"],
            "completed_milestones": len(milestones),
            "notes": req.notes,
        },
    )
    return build_dashboard_state(user_id)


def delete_report(user_id: int, report_id: int) -> DashboardState:
    _req("DELETE", "grpmis_reports", params={"id": f"eq.{report_id}", "user_id": f"eq.{user_id}"})
    return build_dashboard_state(user_id)


def get_audit_log(user_id: int) -> list[AuditLogOut]:
    rows = _safe_get("grpmis_audit_logs", {"user_id": f"eq.{user_id}", "order": "id.desc", "limit": "30", "select": "*"})
    return [
        AuditLogOut(
            id=r["id"],
            module=r["module"],
            action=r["action"],
            created_at=str(r.get("created_at", ""))[:16].replace("T", " "),
        )
        for r in rows
    ]
