"""Pydantic schemas for the GRPMIS FastAPI backend."""

from __future__ import annotations

from pydantic import BaseModel, Field


VALID_ROLES = (
    "Graduate Student",
    "Faculty Adviser",
    "Graduate Program Coordinator",
    "Research Administrator",
    "System Administrator",
)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3)
    password: str = Field(min_length=1)


class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2)
    email: str = Field(min_length=3)
    password: str = Field(min_length=6)
    role: str = Field(default="Graduate Student")
    program: str = Field(default="Master of Science in Education · Thesis Track")


class UserProfile(BaseModel):
    id: int
    email: str
    full_name: str
    initials: str
    role: str
    program: str


class LoginResponse(BaseModel):
    token: str
    user: UserProfile


class ProgressItemOut(BaseModel):
    id: int
    label: str
    value: int
    status: str
    tone: str


class ResearchTopicOut(BaseModel):
    id: int
    title: str
    category: str
    adviser: str
    ethics_code: str
    abstract: str
    phase: str
    progress: int
    updated_at: str


class PublicationOut(BaseModel):
    id: int
    title: str
    journal: str
    authors: str
    manuscript_type: str
    status: str
    target_date: str
    submission_date: str = ""
    review_status: str = "Not yet submitted"
    revision_status: str = "None"
    publication_date: str = ""
    doi: str
    checks: list[bool]


class MilestoneOut(BaseModel):
    id: int
    date: str
    month: str
    title: str
    meta: str
    status: str
    completed: bool


class FeedbackOut(BaseModel):
    id: int
    adviser_name: str
    adviser_initials: str
    time_label: str
    comment: str
    section: str
    acknowledged: bool
    reply: str = ""


class ConsultationOut(BaseModel):
    id: int
    adviser_name: str
    date_label: str
    modality: str
    topic: str
    notes: str
    follow_up: str
    completed: bool


class ResourceOut(BaseModel):
    id: int
    title: str
    category: str
    file_type: str
    description: str
    version: str
    updated_at: str
    content_preview: str


class ManagedUserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: str
    program: str
    active: bool
    research_progress: int
    research_stage: str
    publication_status: str


class EvaluationOut(BaseModel):
    id: int
    respondent_role: str
    program: str
    functionality: int
    usability: int
    accessibility: int
    performance: int
    security: int
    usefulness: int
    acceptance: int
    comments: str
    created_at: str


class ReportOut(BaseModel):
    id: int
    title: str
    report_type: str
    research_progress: int
    readiness_score: int
    completed_milestones: int
    notes: str
    created_at: str


class AuditLogOut(BaseModel):
    id: int
    module: str
    action: str
    created_at: str


class DashboardState(BaseModel):
    user: UserProfile
    research_progress: int
    readiness_score: int
    feedback_reviewed: bool
    strict_privacy: bool
    email_updates: bool
    notifications_read: bool
    progress_items: list[ProgressItemOut]
    research_topics: list[ResearchTopicOut]
    publications: list[PublicationOut]
    milestones: list[MilestoneOut]
    feedback: list[FeedbackOut]
    consultations: list[ConsultationOut]
    resources: list[ResourceOut]
    managed_users: list[ManagedUserOut]
    evaluations: list[EvaluationOut]
    reports: list[ReportOut]


class RecordProgressRequest(BaseModel):
    label: str
    increase: int = Field(ge=1, le=50)
    progress_item_id: int | None = None


class CreateProgressItemRequest(BaseModel):
    label: str = Field(min_length=2)
    value: int = Field(default=0, ge=0, le=100)
    tone: str = Field(default="blue")


class UpdateProgressItemRequest(BaseModel):
    label: str | None = None
    value: int | None = Field(default=None, ge=0, le=100)
    tone: str | None = None


class CreateTopicRequest(BaseModel):
    title: str = Field(min_length=3)
    category: str = Field(default="Thesis")
    adviser: str = Field(default="Dr. Roberto Reyes")
    ethics_code: str = Field(default="CHMSU-REC-2026-041")
    abstract: str = Field(default="")
    phase: str = Field(default="Proposal")
    progress: int = Field(default=15, ge=0, le=100)


class UpdateTopicRequest(BaseModel):
    title: str | None = None
    category: str | None = None
    adviser: str | None = None
    ethics_code: str | None = None
    abstract: str | None = None
    phase: str | None = None
    progress: int | None = Field(default=None, ge=0, le=100)


class CreatePublicationRequest(BaseModel):
    title: str = Field(min_length=3)
    journal: str = Field(min_length=2)
    authors: str = Field(default="")
    manuscript_type: str = Field(default="Journal Article")
    status: str = Field(default="Drafting")
    target_date: str = Field(default="2026-12-15")
    submission_date: str = Field(default="")
    review_status: str = Field(default="Not yet submitted")
    revision_status: str = Field(default="None")
    publication_date: str = Field(default="")
    doi: str = Field(default="")
    checks: list[bool] = Field(default_factory=lambda: [True, False, False, False, False])


class UpdatePublicationRequest(BaseModel):
    title: str | None = None
    journal: str | None = None
    authors: str | None = None
    manuscript_type: str | None = None
    status: str | None = None
    target_date: str | None = None
    submission_date: str | None = None
    review_status: str | None = None
    revision_status: str | None = None
    publication_date: str | None = None
    doi: str | None = None
    checks: list[bool] | None = None


class CreateMilestoneRequest(BaseModel):
    date: str = Field(min_length=1, max_length=4)
    month: str = Field(min_length=2, max_length=6)
    title: str = Field(min_length=2)
    meta: str = Field(default="Scheduled requirement")
    status: str = Field(default="Upcoming")


class UpdateMilestoneRequest(BaseModel):
    date: str | None = None
    month: str | None = None
    title: str | None = None
    meta: str | None = None
    status: str | None = None


class CreateFeedbackRequest(BaseModel):
    adviser_name: str = Field(default="Dr. Roberto Reyes")
    comment: str = Field(min_length=3)
    section: str = Field(default="General Consultation")


class ReplyFeedbackRequest(BaseModel):
    reply: str = Field(min_length=1)


class CreateConsultationRequest(BaseModel):
    adviser_name: str = Field(default="Dr. Roberto Reyes")
    date_label: str = Field(min_length=2)
    modality: str = Field(default="In-Person · Research Hub")
    topic: str = Field(min_length=2)
    notes: str = Field(default="")
    follow_up: str = Field(default="")


class CreateResourceRequest(BaseModel):
    title: str = Field(min_length=2)
    category: str = Field(default="Research Guidelines")
    file_type: str = Field(default="DOCX / PDF")
    description: str = Field(default="")
    version: str = Field(default="v2026.1")
    content_preview: str = Field(default="")


class UpdateResourceRequest(BaseModel):
    title: str | None = None
    category: str | None = None
    file_type: str | None = None
    description: str | None = None
    version: str | None = None
    content_preview: str | None = None


class CreateManagedUserRequest(BaseModel):
    full_name: str = Field(min_length=2)
    email: str = Field(min_length=3)
    role: str = Field(default="Graduate Student")
    program: str = Field(default="Master of Science in Education")
    research_progress: int = Field(default=25, ge=0, le=100)
    research_stage: str = Field(default="Proposal")
    publication_status: str = Field(default="Drafting")


class UpdateManagedUserRequest(BaseModel):
    role: str | None = None
    program: str | None = None
    active: bool | None = None
    research_progress: int | None = Field(default=None, ge=0, le=100)
    research_stage: str | None = None
    publication_status: str | None = None


class CreateEvaluationRequest(BaseModel):
    respondent_role: str = Field(default="Graduate Student")
    program: str = Field(default="Master of Science in Education")
    functionality: int = Field(ge=1, le=5)
    usability: int = Field(ge=1, le=5)
    accessibility: int = Field(ge=1, le=5)
    performance: int = Field(ge=1, le=5)
    security: int = Field(ge=1, le=5)
    usefulness: int = Field(ge=1, le=5)
    acceptance: int = Field(ge=1, le=5)
    comments: str = Field(default="")


class GenerateReportRequest(BaseModel):
    title: str = Field(default="Semester Progress Summary")
    report_type: str = Field(default="Semester Progress Summary")
    notes: str = Field(default="")


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = None
    role: str | None = None
    program: str | None = None


class PreferencesRequest(BaseModel):
    strict_privacy: bool | None = None
    email_updates: bool | None = None
    notifications_read: bool | None = None
