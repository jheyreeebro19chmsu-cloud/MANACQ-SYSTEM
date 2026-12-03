"""Pydantic schemas for the GRPMIS FastAPI backend."""

from __future__ import annotations

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3)
    password: str = Field(min_length=1)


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
    doi: str = Field(default="")
    checks: list[bool] = Field(default_factory=lambda: [True, False, False, False, False])


class UpdatePublicationRequest(BaseModel):
    title: str | None = None
    journal: str | None = None
    authors: str | None = None
    manuscript_type: str | None = None
    status: str | None = None
    target_date: str | None = None
    doi: str | None = None
    checks: list[bool] | None = None


class CreateMilestoneRequest(BaseModel):
    date: str = Field(min_length=1, max_length=4)
    month: str = Field(min_length=2, max_length=6)
    title: str = Field(min_length=2)
    meta: str = Field(default="Scheduled requirement")
    status: str = Field(default="Upcoming")


class CreateFeedbackRequest(BaseModel):
    adviser_name: str = Field(default="Dr. Roberto Reyes")
    comment: str = Field(min_length=3)
    section: str = Field(default="General Consultation")


class ReplyFeedbackRequest(BaseModel):
    reply: str = Field(min_length=1)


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
