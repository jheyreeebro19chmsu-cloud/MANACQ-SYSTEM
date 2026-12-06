/** Typed API client for the GRPMIS Python (FastAPI) backend. */

export type SystemRole =
  | "Graduate Student"
  | "Faculty Adviser"
  | "Graduate Program Coordinator"
  | "Research Administrator"
  | "System Administrator";

export const SYSTEM_ROLES: SystemRole[] = [
  "Graduate Student",
  "Faculty Adviser",
  "Graduate Program Coordinator",
  "Research Administrator",
  "System Administrator",
];

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  initials: string;
  role: string;
  program: string;
}

export interface ProgressItem {
  id: number;
  label: string;
  value: number;
  status: string;
  tone: string;
}

export interface ResearchTopic {
  id: number;
  title: string;
  category: string;
  adviser: string;
  ethics_code: string;
  abstract: string;
  phase: string;
  progress: number;
  updated_at: string;
}

export interface Publication {
  id: number;
  title: string;
  journal: string;
  authors: string;
  manuscript_type: string;
  status: string;
  target_date: string;
  submission_date: string;
  review_status: string;
  revision_status: string;
  publication_date: string;
  doi: string;
  checks: boolean[];
}

export interface Milestone {
  id: number;
  date: string;
  month: string;
  title: string;
  meta: string;
  status: string;
  completed: boolean;
}

export interface FeedbackItem {
  id: number;
  adviser_name: string;
  adviser_initials: string;
  time_label: string;
  comment: string;
  section: string;
  acknowledged: boolean;
  reply: string;
}

export interface ConsultationRecord {
  id: number;
  adviser_name: string;
  date_label: string;
  modality: string;
  topic: string;
  notes: string;
  follow_up: string;
  completed: boolean;
}

export interface ResourceItem {
  id: number;
  title: string;
  category: string;
  file_type: string;
  description: string;
  version: string;
  updated_at: string;
  content_preview: string;
}

export interface ManagedUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  program: string;
  active: boolean;
  research_progress: number;
  research_stage: string;
  publication_status: string;
}

export interface EvaluationItem {
  id: number;
  respondent_role: string;
  program: string;
  functionality: number;
  usability: number;
  accessibility: number;
  performance: number;
  security: number;
  usefulness: number;
  acceptance: number;
  comments: string;
  created_at: string;
}

export interface ReportItem {
  id: number;
  title: string;
  report_type: string;
  research_progress: number;
  readiness_score: number;
  completed_milestones: number;
  notes: string;
  created_at: string;
}

export interface DashboardState {
  user: UserProfile;
  research_progress: number;
  readiness_score: number;
  feedback_reviewed: boolean;
  strict_privacy: boolean;
  email_updates: boolean;
  notifications_read: boolean;
  progress_items: ProgressItem[];
  research_topics: ResearchTopic[];
  publications: Publication[];
  milestones: Milestone[];
  feedback: FeedbackItem[];
  consultations: ConsultationRecord[];
  resources: ResourceItem[];
  managed_users: ManagedUser[];
  evaluations: EvaluationItem[];
  reports: ReportItem[];
}

export interface LoginResponse {
  token: string;
  user: UserProfile;
}

export type CreateTopicPayload = Omit<ResearchTopic, "id" | "updated_at">;
export type UpdateTopicPayload = Partial<CreateTopicPayload>;

export type CreatePublicationPayload = Omit<Publication, "id">;
export type UpdatePublicationPayload = Partial<CreatePublicationPayload>;

export type CreateMilestonePayload = Omit<Milestone, "id" | "completed">;
export type UpdateMilestonePayload = Partial<CreateMilestonePayload>;

export interface CreateFeedbackPayload {
  adviser_name: string;
  comment: string;
  section: string;
}

export type CreateConsultationPayload = Omit<ConsultationRecord, "id" | "completed">;
export type CreateResourcePayload = Omit<ResourceItem, "id" | "updated_at">;
export type UpdateResourcePayload = Partial<CreateResourcePayload>;
export type CreateManagedUserPayload = Omit<ManagedUser, "id" | "active">;
export type UpdateManagedUserPayload = Partial<Omit<ManagedUser, "id" | "full_name" | "email">>;
export type CreateEvaluationPayload = Omit<EvaluationItem, "id" | "created_at">;

export interface GenerateReportPayload {
  title: string;
  report_type: string;
  notes: string;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  role?: string;
  program?: string;
}

export interface SignupPayload {
  full_name: string;
  email: string;
  password: string;
  role: string;
  program: string;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const TOKEN_STORAGE_KEY = "grpmis_token";

export function getStoredToken(): string | null {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(path, { ...options, headers });
  if (!response.ok) {
    let message = response.statusText || `Request failed (${response.status})`;
    const text = await response.text().catch(() => "");
    if (text) {
      try {
        const parsed = JSON.parse(text) as { detail?: string };
        message = parsed.detail || text;
      } catch {
        message = text;
      }
    }
    throw new ApiError(response.status, message);
  }
  return (await response.json()) as T;
}

export const grpmisApi = {
  login(email: string, password: string) {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  signup(payload: SignupPayload) {
    return request<LoginResponse>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  fetchDashboard() {
    return request<DashboardState>("/api/dashboard");
  },

  // Progress
  recordProgress(label: string, increase: number, progress_item_id?: number) {
    return request<DashboardState>("/api/progress", {
      method: "POST",
      body: JSON.stringify({ label, increase, progress_item_id }),
    });
  },
  createProgressItem(payload: { label: string; value: number; tone: string }) {
    return request<DashboardState>("/api/progress-items", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateProgressItem(id: number, payload: { label?: string; value?: number; tone?: string }) {
    return request<DashboardState>(`/api/progress-items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteProgressItem(id: number) {
    return request<DashboardState>(`/api/progress-items/${id}`, {
      method: "DELETE",
    });
  },

  // Research Topics
  createTopic(payload: CreateTopicPayload) {
    return request<DashboardState>("/api/topics", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateTopic(id: number, payload: UpdateTopicPayload) {
    return request<DashboardState>(`/api/topics/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteTopic(id: number) {
    return request<DashboardState>(`/api/topics/${id}`, {
      method: "DELETE",
    });
  },

  // Publications & Readiness
  createPublication(payload: CreatePublicationPayload) {
    return request<DashboardState>("/api/publications", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updatePublication(id: number, payload: UpdatePublicationPayload) {
    return request<DashboardState>(`/api/publications/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deletePublication(id: number) {
    return request<DashboardState>(`/api/publications/${id}`, {
      method: "DELETE",
    });
  },
  advanceReadiness() {
    return request<DashboardState>("/api/readiness/advance", {
      method: "POST",
    });
  },

  // Milestones
  createMilestone(payload: CreateMilestonePayload) {
    return request<DashboardState>("/api/milestones", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateMilestone(milestoneId: number, payload: UpdateMilestonePayload) {
    return request<DashboardState>(`/api/milestones/${milestoneId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  toggleMilestone(milestoneId: number) {
    return request<DashboardState>(`/api/milestones/${milestoneId}/toggle`, {
      method: "POST",
    });
  },
  deleteMilestone(milestoneId: number) {
    return request<DashboardState>(`/api/milestones/${milestoneId}`, {
      method: "DELETE",
    });
  },

  // Feedback
  createFeedback(payload: CreateFeedbackPayload) {
    return request<DashboardState>("/api/feedback", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  acknowledgeFeedback(feedbackId: number) {
    return request<DashboardState>(`/api/feedback/${feedbackId}/acknowledge`, {
      method: "POST",
    });
  },
  replyFeedback(feedbackId: number, reply: string) {
    return request<DashboardState>(`/api/feedback/${feedbackId}/reply`, {
      method: "POST",
      body: JSON.stringify({ reply }),
    });
  },
  deleteFeedback(feedbackId: number) {
    return request<DashboardState>(`/api/feedback/${feedbackId}`, {
      method: "DELETE",
    });
  },

  // Consultations
  createConsultation(payload: CreateConsultationPayload) {
    return request<DashboardState>("/api/consultations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  toggleConsultation(consultationId: number) {
    return request<DashboardState>(`/api/consultations/${consultationId}/toggle`, {
      method: "POST",
    });
  },
  deleteConsultation(consultationId: number) {
    return request<DashboardState>(`/api/consultations/${consultationId}`, {
      method: "DELETE",
    });
  },

  // Resource Repository
  createResource(payload: CreateResourcePayload) {
    return request<DashboardState>("/api/resources", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateResource(resourceId: number, payload: UpdateResourcePayload) {
    return request<DashboardState>(`/api/resources/${resourceId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteResource(resourceId: number) {
    return request<DashboardState>(`/api/resources/${resourceId}`, {
      method: "DELETE",
    });
  },

  // User & Access Management
  createManagedUser(payload: CreateManagedUserPayload) {
    return request<DashboardState>("/api/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateManagedUser(managedId: number, payload: UpdateManagedUserPayload) {
    return request<DashboardState>(`/api/users/${managedId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteManagedUser(managedId: number) {
    return request<DashboardState>(`/api/users/${managedId}`, {
      method: "DELETE",
    });
  },

  // Pilot Evaluation
  createEvaluation(payload: CreateEvaluationPayload) {
    return request<DashboardState>("/api/evaluations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Profile & Preferences
  updateProfile(payload: ProfileUpdatePayload) {
    return request<DashboardState>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  updatePreferences(prefs: {
    strict_privacy?: boolean;
    email_updates?: boolean;
    notifications_read?: boolean;
  }) {
    return request<DashboardState>("/api/preferences", {
      method: "PATCH",
      body: JSON.stringify(prefs),
    });
  },

  // Reports
  generateReport(payload?: GenerateReportPayload) {
    return request<DashboardState>("/api/reports/generate", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },
  deleteReport(reportId: number) {
    return request<DashboardState>(`/api/reports/${reportId}`, {
      method: "DELETE",
    });
  },
};
