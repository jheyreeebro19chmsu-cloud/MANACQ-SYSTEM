"""Supabase PostgREST repository for GRPMIS."""

from __future__ import annotations

import os
from typing import Any

import httpx

from .auth import hash_password, verify_password

from .schemas import (
    CreateFeedbackRequest,
    CreateMilestoneRequest,
    CreateProgressItemRequest,
    CreatePublicationRequest,
    CreateTopicRequest,
    DashboardState,
    FeedbackOut,
    GenerateReportRequest,
    MilestoneOut,
    PreferencesRequest,
    ProfileUpdateRequest,
    ProgressItemOut,
    PublicationOut,
    ReportOut,
    ResearchTopicOut,
    UpdateProgressItemRequest,
    UpdatePublicationRequest,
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


def _req(method: str, path: str, *, params: dict[str, str] | None = None, json: Any = None, prefer_return: bool = False) -> Any:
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


def _recalc_progress(user_id: int) -> None:
    items = _safe_get("grpmis_progress_items", {"user_id": f"eq.{user_id}", "select": "value"})
    if items:
        avg = round(sum(int(i["value"]) for i in items) / len(items))
        _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"research_progress": min(100, max(0, avg))})


def _recalc_readiness(user_id: int) -> None:
    pubs = _safe_get("grpmis_publications", {"user_id": f"eq.{user_id}", "select": "checks"})
    if pubs:
        total = 0
        checked = 0
        for p in pubs:
            checks = p.get("checks") or []
            total += len(checks)
            checked += sum(1 for c in checks if c)
        if total > 0:
            score = round((checked / total) * 100)
            _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"readiness_score": score})


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    seeded = {
        "jhey.ebro@chmsu.edu.ph": ("Jhey Ree Ebro", "JE", "Graduate Student", "Master of Science in Education · Thesis Track", "Chmsu@2026"),
        "roberto.reyes@chmsu.edu.ph": ("Dr. Roberto Reyes", "RR", "Faculty Adviser", "College of Education · Graduate Faculty", "Adviser@2026"),
        "andrea.lim@chmsu.edu.ph": ("Dr. Andrea Lim", "AL", "Graduate Program Coordinator", "Graduate School Office · Program Coordination", "Coord@2026"),
        "elena.soriano@chmsu.edu.ph": ("Dr. Elena Soriano", "ES", "Research Administrator", "Research & Development Office", "Research@2026"),
        "admin@chmsu.edu.ph": ("Engr. Marco Tolentino", "MT", "System Administrator", "MIS & ICT Services · Administration", "Admin@2026"),
    }
    if email in seeded:
        s_name, s_init, s_role, s_prog, s_pw = seeded[email]
        seed_or_get_user(
            email,
            s_name,
            s_init,
            role=s_role,
            program=s_prog,
            default_password=s_pw,
        )
    rows = _req("GET", "grpmis_users", params={"email": f"eq.{email}", "select": "*"})
    if not rows:
        return None
    user = rows[0]
    if not verify_password(password, user.get("password_hash", "") or ""):
        return None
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
    return seed_or_get_user(
        email,
        full_name,
        initials,
        role=role,
        program=program,
        default_password=password,
    )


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
        if default_password and not (user.get("password_hash") or ""):
            _req(
                "PATCH",
                "grpmis_users",
                params={"id": f"eq.{user['id']}"},
                json={"password_hash": hash_password(default_password)},
            )
        return user

    payload: dict[str, Any] = {
        "email": email,
        "full_name": full_name,
        "initials": initials,
        "role": role,
        "program": program,
    }
    if default_password:
        payload["password_hash"] = hash_password(default_password)

    created = _req(
        "POST",
        "grpmis_users",
        json=payload,
        prefer_return=True,
    )
    user = created[0]
    user_id = user["id"]

    _req(
        "POST",
        "grpmis_progress_items",
        json=[
            {"user_id": user_id, "label": "Proposal & ethics clearance", "value": 100, "status": "Complete", "tone": "emerald"},
            {"user_id": user_id, "label": "Data collection", "value": 72, "status": "In progress", "tone": "blue"},
            {"user_id": user_id, "label": "Analysis & interpretation", "value": 35, "status": "In progress", "tone": "amber"},
        ],
    )
    _req(
        "POST",
        "grpmis_milestones",
        json=[
            {"user_id": user_id, "date": "18", "month": "NOV", "title": "Submit revised Chapter 3", "meta": "Due in 3 days", "status": "Priority", "completed": False},
            {"user_id": user_id, "date": "24", "month": "NOV", "title": "Adviser consultation", "meta": "10:00 AM · Research Hub", "status": "Scheduled", "completed": False},
            {"user_id": user_id, "date": "06", "month": "DEC", "title": "Research colloquium", "meta": "Presentation slot pending", "status": "Upcoming", "completed": False},
        ],
    )
    _req(
        "POST",
        "grpmis_adviser_feedback",
        json=[
            {
                "user_id": user_id,
                "adviser_name": "Dr. Roberto Reyes",
                "adviser_initials": "DR",
                "time_label": "2 hours ago",
                "comment": "Strengthen the relationship between the conceptual framework and the variables presented in Table 4. The dataset is progressing well.",
                "section": "Chapter 3 · Methodology",
                "acknowledged": False,
            },
        ],
    )
    try:
        _req(
            "POST",
            "grpmis_research_topics",
            json=[
                {
                    "user_id": user_id,
                    "title": "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
                    "category": "Thesis",
                    "adviser": "Dr. Roberto Reyes",
                    "ethics_code": "CHMSU-REC-2026-041",
                    "abstract": "Examines the effect of structured digital scaffolding modules on analytical problem-solving outcomes among state university pre-service educators.",
                    "phase": "Data Collection",
                    "progress": 72,
                },
            ],
        )
        _req(
            "POST",
            "grpmis_publications",
            json=[
                {
                    "user_id": user_id,
                    "title": "Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms",
                    "journal": "Philippine Journal of Educational Measurement & Research",
                    "authors": f"{full_name}, R. Reyes",
                    "manuscript_type": "Journal Article",
                    "status": "Internal Review",
                    "target_date": "2026-12-18",
                    "doi": "",
                    "checks": [True, True, True, True, False],
                },
            ],
        )
    except httpx.HTTPError:
        pass
    return user


def build_dashboard_state(user_id: int) -> DashboardState:
    users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "*"})
    if not users:
        raise ValueError("User not found in Supabase")
    u = users[0]

    progress_rows = _safe_get("grpmis_progress_items", {"user_id": f"eq.{user_id}", "order": "id.asc", "select": "*"})
    topic_rows = _safe_get("grpmis_research_topics", {"user_id": f"eq.{user_id}", "order": "id.desc", "select": "*"})
    pub_rows = _safe_get("grpmis_publications", {"user_id": f"eq.{user_id}", "order": "id.desc", "select": "*"})
    milestone_rows = _safe_get("grpmis_milestones", {"user_id": f"eq.{user_id}", "order": "id.asc", "select": "*"})
    feedback_rows = _safe_get("grpmis_adviser_feedback", {"user_id": f"eq.{user_id}", "order": "id.desc", "select": "*"})
    report_rows = _safe_get("grpmis_reports", {"user_id": f"eq.{user_id}", "order": "id.desc", "limit": "20", "select": "*"})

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
        research_progress=u["research_progress"],
        readiness_score=u["readiness_score"],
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
                updated_at=str(r.get("updated_at", "")),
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
                doi=r.get("doi", "") or "",
                checks=list(r.get("checks") or [True, False, False, False, False]),
            )
            for r in pub_rows
        ],
        milestones=[MilestoneOut(**r) for r in milestone_rows],
        feedback=feedback_list,
        consultations=[],
        resources=[],
        managed_users=[],
        evaluations=[],
        reports=[
            ReportOut(
                id=r["id"],
                title=r["title"],
                report_type=r.get("report_type", "Semester Progress Summary") or "Semester Progress Summary",
                research_progress=int(r["research_progress"]),
                readiness_score=int(r["readiness_score"]),
                completed_milestones=int(r["completed_milestones"]),
                notes=r.get("notes", "") or "",
                created_at=str(r.get("created_at", "")),
            )
            for r in report_rows
        ],
    )


def record_progress(user_id: int, increase: int, progress_item_id: int | None = None) -> DashboardState:
    items = _safe_get("grpmis_progress_items", {"user_id": f"eq.{user_id}", "order": "id.asc", "select": "id,label,value"})
    target = None
    if progress_item_id is not None:
        target = next((i for i in items if i["id"] == progress_item_id), None)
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
    _req(
        "POST",
        "grpmis_progress_items",
        json={"user_id": user_id, "label": body.label, "value": body.value, "status": status, "tone": body.tone},
    )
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
    return build_dashboard_state(user_id)


def update_topic(user_id: int, topic_id: int, body: UpdateTopicRequest) -> DashboardState:
    payload = {k: v for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_research_topics", params={"id": f"eq.{topic_id}", "user_id": f"eq.{user_id}"}, json=payload)
    return build_dashboard_state(user_id)


def delete_topic(user_id: int, topic_id: int) -> DashboardState:
    _req("DELETE", "grpmis_research_topics", params={"id": f"eq.{topic_id}", "user_id": f"eq.{user_id}"})
    return build_dashboard_state(user_id)


def create_publication(user_id: int, body: CreatePublicationRequest) -> DashboardState:
    _req("POST", "grpmis_publications", json={"user_id": user_id, **body.model_dump()})
    _recalc_readiness(user_id)
    return build_dashboard_state(user_id)


def update_publication(user_id: int, pub_id: int, body: UpdatePublicationRequest) -> DashboardState:
    payload = {k: v for k, v in body.model_dump().items() if v is not None}
    if payload:
        _req("PATCH", "grpmis_publications", params={"id": f"eq.{pub_id}", "user_id": f"eq.{user_id}"}, json=payload)
        if body.checks is not None:
            _recalc_readiness(user_id)
    return build_dashboard_state(user_id)


def delete_publication(user_id: int, pub_id: int) -> DashboardState:
    _req("DELETE", "grpmis_publications", params={"id": f"eq.{pub_id}", "user_id": f"eq.{user_id}"})
    _recalc_readiness(user_id)
    return build_dashboard_state(user_id)


def advance_readiness(user_id: int) -> DashboardState:
    users = _req("GET", "grpmis_users", params={"id": f"eq.{user_id}", "select": "readiness_score"})
    next_score = min(100, int(users[0]["readiness_score"]) + 8)
    _req("PATCH", "grpmis_users", params={"id": f"eq.{user_id}"}, json={"readiness_score": next_score})
    return build_dashboard_state(user_id)


def create_milestone(user_id: int, body: CreateMilestoneRequest) -> DashboardState:
    _req(
        "POST",
        "grpmis_milestones",
        json={
            "user_id": user_id,
            "date": body.date.zfill(2),
            "month": body.month.upper()[:3],
            "title": body.title,
            "meta": body.meta,
            "status": body.status,
            "completed": False,
        },
    )
    return build_dashboard_state(user_id)


def toggle_milestone(user_id: int, milestone_id: int) -> DashboardState:
    rows = _req(
        "GET",
        "grpmis_milestones",
        params={"id": f"eq.{milestone_id}", "user_id": f"eq.{user_id}", "select": "completed"},
    )
    if rows:
        _req(
            "PATCH",
            "grpmis_milestones",
            params={"id": f"eq.{milestone_id}", "user_id": f"eq.{user_id}"},
            json={"completed": not bool(rows[0]["completed"])},
        )
    return build_dashboard_state(user_id)


def delete_milestone(user_id: int, milestone_id: int) -> DashboardState:
    _req("DELETE", "grpmis_milestones", params={"id": f"eq.{milestone_id}", "user_id": f"eq.{user_id}"})
    return build_dashboard_state(user_id)


def create_feedback(user_id: int, body: CreateFeedbackRequest) -> DashboardState:
    _req(
        "POST",
        "grpmis_adviser_feedback",
        json={
            "user_id": user_id,
            "adviser_name": body.adviser_name,
            "adviser_initials": _initials(body.adviser_name),
            "time_label": "Just now",
            "comment": body.comment,
            "section": body.section,
            "acknowledged": False,
            "reply": "",
        },
    )
    return build_dashboard_state(user_id)


def acknowledge_feedback(user_id: int, feedback_id: int) -> DashboardState:
    _req(
        "PATCH",
        "grpmis_adviser_feedback",
        params={"id": f"eq.{feedback_id}", "user_id": f"eq.{user_id}"},
        json={"acknowledged": True},
    )
    return build_dashboard_state(user_id)


def reply_feedback(user_id: int, feedback_id: int, reply: str) -> DashboardState:
    _req(
        "PATCH",
        "grpmis_adviser_feedback",
        params={"id": f"eq.{feedback_id}", "user_id": f"eq.{user_id}"},
        json={"reply": reply, "acknowledged": True},
    )
    return build_dashboard_state(user_id)


def delete_feedback(user_id: int, feedback_id: int) -> DashboardState:
    _req("DELETE", "grpmis_adviser_feedback", params={"id": f"eq.{feedback_id}", "user_id": f"eq.{user_id}"})
    return build_dashboard_state(user_id)


def update_profile(user_id: int, body: ProfileUpdateRequest) -> DashboardState:
    payload: dict[str, Any] = {}
    if body.full_name is not None and body.full_name.strip():
        payload["full_name"] = body.full_name.strip()
        payload["initials"] = _initials(body.full_name.strip())
    if body.role is not None and body.role.strip():
        payload["role"] = body.role.strip()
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
