import { useEffect, useState, type FormEvent } from "react";
import {
  getStoredToken,
  grpmisApi,
  setStoredToken,
  type CreateFeedbackPayload,
  type CreateMilestonePayload,
  type CreatePublicationPayload,
  type CreateTopicPayload,
  type DashboardState,
  type GenerateReportPayload,
  type ProfileUpdatePayload,
  type UpdatePublicationPayload,
  type UpdateTopicPayload,
} from "./api/grpmis";
import CollaborationView from "./components/CollaborationView";
import { Action, Icon, Modal, type IconName } from "./components/Icons";
import MilestonesView from "./components/MilestonesView";
import PublicationsView from "./components/PublicationsView";
import ReportsView from "./components/ReportsView";
import ResearchView from "./components/ResearchView";
import SystemFunctionsView from "./components/SystemFunctionsView";
import {
  appendAuditLog,
  createSeedState,
  deriveInitials,
  loadAuditLog,
  loadLocalState,
  nextId,
  recalcMetrics,
  resetLocalState,
  saveLocalState,
  type AuditEntry,
} from "./store/localStore";

const navItems: { label: string; icon: IconName; subtitle: string }[] = [
  {
    label: "Dashboard",
    icon: "grid",
    subtitle: "Review your research progress, publication readiness, and upcoming requirements.",
  },
  {
    label: "My Research",
    icon: "research",
    subtitle: "Manage registered research topics, ethics clearances, and chapter-by-chapter progress.",
  },
  {
    label: "Publications",
    icon: "publication",
    subtitle: "Track journal and conference manuscripts, submission status, and readiness checklists.",
  },
  {
    label: "Milestones",
    icon: "milestone",
    subtitle: "Schedule and track defense dates, chapter submissions, and academic deadlines.",
  },
  {
    label: "Adviser Collaboration",
    icon: "people",
    subtitle: "Review panel recommendations, log consultations, and submit revision responses.",
  },
  {
    label: "Reports",
    icon: "report",
    subtitle: "Generate timestamped institutional progress snapshots and export Markdown or CSV.",
  },
  {
    label: "System Functions",
    icon: "shield",
    subtitle: "Explore all operational GRPMIS modules, view the live audit log, and back up or restore workspace data.",
  },
];

function LoginView({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState("jhey.ebro@chmsu.edu.ph");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Enter your institutional email address and password.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-950 via-blue-700 to-amber-400" />
      <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-blue-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 size-[30rem] rounded-full bg-amber-100/60 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-7xl items-center gap-12 px-5 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <section className="hidden max-w-xl lg:block">
          <div className="mb-10 flex items-center gap-4">
            <div className="logo-mark relative flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-blue-950 text-white shadow-xl shadow-blue-950/20">
              <span className="relative z-10 font-display text-xl font-extrabold tracking-tight">GR</span>
            </div>
            <div>
              <div className="font-display text-2xl font-extrabold tracking-tight text-blue-950">GRPMIS</div>
              <div className="mt-1 text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                Graduate Research System
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">
            <Icon name="shield" className="size-4" />
            CHMSU institutional access
          </div>
          <div className="mt-6 font-display text-4xl font-extrabold leading-tight tracking-tight text-slate-950 xl:text-5xl">
            Research progress, publication readiness, and collaboration in one secure workspace.
          </div>
          <div className="mt-5 max-w-lg text-base leading-7 text-slate-500">
            A privacy-conscious information system supporting graduate researchers and authorized academic personnel at Carlos Hilado Memorial State University.
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Icon name="research" />
              </div>
              <div className="mt-4 text-sm font-bold text-slate-800">Documented progress</div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                Maintain structured research topics, chapters, and milestone records.
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Icon name="publication" />
              </div>
              <div className="mt-4 text-sm font-bold text-slate-800">Publication support</div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                Assess manuscript readiness and track submissions for journal publication.
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="logo-mark relative flex size-11 items-center justify-center overflow-hidden rounded-xl bg-blue-950 text-white shadow-lg shadow-blue-950/20">
              <span className="relative z-10 font-display text-lg font-extrabold">GR</span>
            </div>
            <div>
              <div className="font-display text-lg font-extrabold leading-none text-blue-950">GRPMIS</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Graduate Research System
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-blue-950/10 sm:p-9">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-blue-950 text-amber-300">
              <Icon name="lock" className="size-5" />
            </div>
            <div className="mt-6 font-display text-2xl font-extrabold tracking-tight text-slate-950">
              Welcome back
            </div>
            <div className="mt-2 text-sm leading-6 text-slate-500">
              Sign in to access your graduate research dashboard.
            </div>

            <form className="mt-7 space-y-5" onSubmit={submitLogin}>
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-slate-700">
                  Institutional email address
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  placeholder="name@chmsu.edu.ph"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-slate-700">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  placeholder="Enter your password"
                />
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold leading-5 text-amber-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-950/20 transition hover:bg-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:opacity-60"
              >
                {submitting ? "Signing in..." : "Sign in to GRPMIS"}
                <Icon name="arrow" className="size-4 text-amber-300" />
              </button>
            </form>

            <div className="mt-6 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
              <Icon name="shield" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
              <div className="text-[11px] leading-5 text-slate-500">
                Access is restricted to authorized users. Activity may be logged in accordance with university privacy and information security policies.
              </div>
            </div>
          </div>
          <div className="mt-6 text-center text-[11px] leading-5 text-slate-400">
            Carlos Hilado Memorial State University
            <br />
            Graduate Research and Publication Management Information System
          </div>
        </section>
      </div>
    </main>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [state, setState] = useState<DashboardState>(() => createSeedState());
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [period, setPeriod] = useState("This semester");
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(() => loadAuditLog());

  // Settings form drafts
  const [draftName, setDraftName] = useState("");
  const [draftRole, setDraftRole] = useState("");
  const [draftProgram, setDraftProgram] = useState("");

  const syncState = (next: DashboardState, persistLocal = true) => {
    const recalculated = recalcMetrics(next);
    setState(recalculated);
    if (persistLocal) saveLocalState(recalculated);
  };

  useEffect(() => {
    if (!getStoredToken()) return;
    grpmisApi
      .fetchDashboard()
      .then((data) => {
        setState(data);
        setBackendConnected(true);
        setIsAuthenticated(true);
      })
      .catch(() => {
        setStoredToken(null);
      });
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for search
  useEffect(() => {
    if (!isAuthenticated) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setActivePanel((current) => (current === "search" ? null : "search"));
      } else if (event.key === "Escape") {
        setActivePanel(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthenticated]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };

  const runMutation = async (
    apiCall: () => Promise<DashboardState>,
    localFallback: (prev: DashboardState) => DashboardState,
    successMessage: string,
    moduleName = activeNav,
  ) => {
    if (backendConnected) {
      try {
        const updated = await apiCall();
        setState(updated);
        saveLocalState(updated);
        setAuditLog(appendAuditLog(successMessage, moduleName));
        flash(successMessage);
        return;
      } catch {
        // Fall back seamlessly to local persistence
      }
    }
    setState((prev) => {
      const next = recalcMetrics(localFallback(prev));
      saveLocalState(next);
      return next;
    });
    setAuditLog(appendAuditLog(successMessage, moduleName));
    flash(successMessage);
  };

  const handleLogin = async (email: string, password: string) => {
    try {
      const res = await grpmisApi.login(email, password);
      setStoredToken(res.token);
      const dashboard = await grpmisApi.fetchDashboard();
      setState(dashboard);
      saveLocalState(dashboard);
      setBackendConnected(true);
      setIsAuthenticated(true);
      flash("Connected to GRPMIS Python backend");
    } catch {
      setBackendConnected(false);
      const local = loadLocalState(email);
      if (local.user.email !== email) {
        const updated = createSeedState(email);
        syncState(updated);
      } else {
        setState(local);
      }
      setIsAuthenticated(true);
      flash("Signed in with local persistent workspace");
    }
  };

  // --- CRUD Handlers ---

  const handleRecordProgress = async (label: string, increase: number, progressItemId?: number) => {
    await runMutation(
      () => grpmisApi.recordProgress(label, increase, progressItemId),
      (prev) => {
        const items = [...prev.progress_items];
        const idx =
          progressItemId !== undefined
            ? items.findIndex((i) => i.id === progressItemId)
            : items.findIndex((i) => i.value < 100);
        const targetIdx = idx >= 0 ? idx : items.length - 1;
        if (targetIdx >= 0) {
          const nextVal = Math.min(100, items[targetIdx].value + increase);
          items[targetIdx] = {
            ...items[targetIdx],
            value: nextVal,
            status: nextVal === 100 ? "Complete" : "In progress",
          };
        }
        return { ...prev, progress_items: items };
      },
      `${label} (+${increase}%) recorded`,
    );
    setActivePanel(null);
  };

  const handleCreateStage = async (payload: { label: string; value: number; tone: string }) => {
    await runMutation(
      () => grpmisApi.createProgressItem(payload),
      (prev) => ({
        ...prev,
        progress_items: [
          ...prev.progress_items,
          {
            id: nextId(prev.progress_items),
            label: payload.label,
            value: payload.value,
            status: payload.value === 100 ? "Complete" : payload.value === 0 ? "Not started" : "In progress",
            tone: payload.tone,
          },
        ],
      }),
      `Added stage "${payload.label}"`,
    );
  };

  const handleUpdateStage = async (
    id: number,
    payload: { label?: string; value?: number; tone?: string },
  ) => {
    await runMutation(
      () => grpmisApi.updateProgressItem(id, payload),
      (prev) => ({
        ...prev,
        progress_items: prev.progress_items.map((item) => {
          if (item.id !== id) return item;
          const nextVal = payload.value ?? item.value;
          return {
            ...item,
            label: payload.label ?? item.label,
            tone: payload.tone ?? item.tone,
            value: nextVal,
            status: nextVal === 100 ? "Complete" : nextVal === 0 ? "Not started" : "In progress",
          };
        }),
      }),
      "Stage progress updated",
    );
  };

  const handleDeleteStage = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteProgressItem(id),
      (prev) => ({
        ...prev,
        progress_items: prev.progress_items.filter((item) => item.id !== id),
      }),
      "Stage removed",
    );
  };

  const handleCreateTopic = async (payload: CreateTopicPayload) => {
    await runMutation(
      () => grpmisApi.createTopic(payload),
      (prev) => ({
        ...prev,
        research_topics: [
          {
            id: nextId(prev.research_topics),
            ...payload,
            updated_at: new Date().toISOString().slice(0, 16).replace("T", " "),
          },
          ...prev.research_topics,
        ],
      }),
      "Research topic registered",
    );
  };

  const handleUpdateTopic = async (id: number, payload: UpdateTopicPayload) => {
    await runMutation(
      () => grpmisApi.updateTopic(id, payload),
      (prev) => ({
        ...prev,
        research_topics: prev.research_topics.map((topic) =>
          topic.id === id
            ? {
                ...topic,
                ...payload,
                updated_at: new Date().toISOString().slice(0, 16).replace("T", " "),
              }
            : topic,
        ),
      }),
      "Research topic updated",
    );
  };

  const handleDeleteTopic = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteTopic(id),
      (prev) => ({
        ...prev,
        research_topics: prev.research_topics.filter((topic) => topic.id !== id),
      }),
      "Research topic deleted",
    );
  };

  const handleCreatePublication = async (payload: CreatePublicationPayload) => {
    await runMutation(
      () => grpmisApi.createPublication(payload),
      (prev) => ({
        ...prev,
        publications: [{ id: nextId(prev.publications), ...payload }, ...prev.publications],
      }),
      "Manuscript registered",
    );
  };

  const handleUpdatePublication = async (id: number, payload: UpdatePublicationPayload) => {
    await runMutation(
      () => grpmisApi.updatePublication(id, payload),
      (prev) => ({
        ...prev,
        publications: prev.publications.map((pub) =>
          pub.id === id ? { ...pub, ...payload } : pub,
        ),
      }),
      "Publication record updated",
    );
  };

  const handleDeletePublication = async (id: number) => {
    await runMutation(
      () => grpmisApi.deletePublication(id),
      (prev) => ({
        ...prev,
        publications: prev.publications.filter((pub) => pub.id !== id),
      }),
      "Publication removed",
    );
  };

  const handleCreateMilestone = async (payload: CreateMilestonePayload) => {
    await runMutation(
      () => grpmisApi.createMilestone(payload),
      (prev) => ({
        ...prev,
        milestones: [
          ...prev.milestones,
          { id: nextId(prev.milestones), ...payload, completed: false },
        ],
      }),
      "Milestone added to schedule",
    );
  };

  const handleToggleMilestone = async (id: number) => {
    await runMutation(
      () => grpmisApi.toggleMilestone(id),
      (prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === id ? { ...m, completed: !m.completed } : m,
        ),
      }),
      "Milestone status updated",
    );
  };

  const handleDeleteMilestone = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteMilestone(id),
      (prev) => ({
        ...prev,
        milestones: prev.milestones.filter((m) => m.id !== id),
      }),
      "Milestone deleted",
    );
  };

  const handleCreateFeedback = async (payload: CreateFeedbackPayload) => {
    await runMutation(
      () => grpmisApi.createFeedback(payload),
      (prev) => ({
        ...prev,
        feedback: [
          {
            id: nextId(prev.feedback),
            adviser_name: payload.adviser_name,
            adviser_initials: deriveInitials(payload.adviser_name),
            time_label: "Just now",
            comment: payload.comment,
            section: payload.section,
            acknowledged: false,
            reply: "",
          },
          ...prev.feedback,
        ],
      }),
      "Collaboration note saved",
    );
  };

  const handleAcknowledgeFeedback = async (id: number) => {
    await runMutation(
      () => grpmisApi.acknowledgeFeedback(id),
      (prev) => ({
        ...prev,
        feedback: prev.feedback.map((f) => (f.id === id ? { ...f, acknowledged: true } : f)),
      }),
      "Feedback acknowledged",
    );
  };

  const handleReplyFeedback = async (id: number, reply: string) => {
    await runMutation(
      () => grpmisApi.replyFeedback(id, reply),
      (prev) => ({
        ...prev,
        feedback: prev.feedback.map((f) =>
          f.id === id ? { ...f, reply, acknowledged: true } : f,
        ),
      }),
      "Revision response sent",
    );
  };

  const handleDeleteFeedback = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteFeedback(id),
      (prev) => ({
        ...prev,
        feedback: prev.feedback.filter((f) => f.id !== id),
      }),
      "Feedback entry removed",
    );
  };

  const handleGenerateReport = async (payload: GenerateReportPayload) => {
    await runMutation(
      () => grpmisApi.generateReport(payload),
      (prev) => ({
        ...prev,
        reports: [
          {
            id: nextId(prev.reports),
            title: payload.title,
            report_type: payload.report_type,
            research_progress: prev.research_progress,
            readiness_score: prev.readiness_score,
            completed_milestones: prev.milestones.filter((m) => m.completed).length,
            notes: payload.notes,
            created_at: new Date().toISOString().slice(0, 16).replace("T", " "),
          },
          ...prev.reports,
        ],
      }),
      "Progress report generated and archived",
    );
  };

  const handleDeleteReport = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteReport(id),
      (prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== id),
      }),
      "Report deleted",
    );
  };

  const handleSavePreferences = async (
    prefs: { strict_privacy?: boolean; email_updates?: boolean; notifications_read?: boolean },
    message: string,
  ) => {
    await runMutation(
      () => grpmisApi.updatePreferences(prefs),
      (prev) => ({
        ...prev,
        strict_privacy: prefs.strict_privacy ?? prev.strict_privacy,
        email_updates: prefs.email_updates ?? prev.email_updates,
        notifications_read: prefs.notifications_read ?? prev.notifications_read,
      }),
      message,
    );
    setActivePanel(null);
  };

  const handleSaveProfile = async (payload: ProfileUpdatePayload) => {
    await runMutation(
      () => grpmisApi.updateProfile(payload),
      (prev) => {
        const nextName = payload.full_name?.trim() || prev.user.full_name;
        return {
          ...prev,
          user: {
            ...prev.user,
            full_name: nextName,
            initials: deriveInitials(nextName),
            role: payload.role?.trim() || prev.user.role,
            program: payload.program?.trim() || prev.user.program,
          },
        };
      },
      "Profile and settings saved",
    );
    setActivePanel(null);
  };

  const openSettings = () => {
    setDraftName(state.user.full_name);
    setDraftRole(state.user.role);
    setDraftProgram(state.user.program);
    setActivePanel("settings");
  };

  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />;
  }

  const pendingFeedbackCount = state.feedback.filter((f) => !f.acknowledged).length;
  const completedMilestonesCount = state.milestones.filter((m) => m.completed).length;
  const activeMilestones = state.milestones.filter((m) => !m.completed);
  const currentNavMeta = navItems.find((n) => n.label === activeNav) ?? navItems[0];
  const ringDegrees = Math.round((state.readiness_score / 100) * 360);

  // Build live global search index
  const searchResults = (() => {
    const q = searchQuery.trim().toLowerCase();
    const items: { label: string; category: string; nav: string }[] = [
      ...navItems.map((n) => ({ label: n.label, category: "Workspace", nav: n.label })),
      ...state.research_topics.map((t) => ({
        label: t.title,
        category: `Research · ${t.phase}`,
        nav: "My Research",
      })),
      ...state.publications.map((p) => ({
        label: `${p.title} (${p.journal})`,
        category: `Publication · ${p.status}`,
        nav: "Publications",
      })),
      ...state.milestones.map((m) => ({
        label: `${m.title} — ${m.month} ${m.date}`,
        category: m.completed ? "Milestone · Completed" : `Milestone · ${m.status}`,
        nav: "Milestones",
      })),
      ...state.feedback.map((f) => ({
        label: `${f.adviser_name}: ${f.section}`,
        category: "Adviser Feedback",
        nav: "Adviser Collaboration",
      })),
      ...state.reports.map((r) => ({
        label: r.title,
        category: "Report",
        nav: "Reports",
      })),
    ];
    if (!q) return items.slice(0, 8);
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.category.toLowerCase().includes(q),
    );
  })();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {notice && (
        <div className="fixed right-5 top-5 z-50 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-2xl">
          <span className="flex size-6 items-center justify-center rounded-full bg-emerald-400 text-slate-900">
            <Icon name="check" className="size-4" />
          </span>
          {notice}
        </div>
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          mobileNav ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col px-4 py-5">
          <div className="flex items-center gap-3 px-2 pb-7">
            <div className="logo-mark relative flex size-11 items-center justify-center overflow-hidden rounded-xl bg-blue-950 text-white shadow-lg shadow-blue-950/20">
              <span className="relative z-10 font-display text-lg font-extrabold tracking-tight">GR</span>
            </div>
            <div>
              <div className="font-display text-lg font-extrabold leading-none tracking-tight text-blue-950">
                GRPMIS
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Graduate Research System
              </div>
            </div>
          </div>

          <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
            Workspace
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => (
              <Action
                key={item.label}
                onClick={() => {
                  setActiveNav(item.label);
                  setMobileNav(false);
                }}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                  activeNav === item.label
                    ? "bg-blue-950 text-white shadow-md shadow-blue-950/10"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                <Icon
                  name={item.icon}
                  className={`size-[19px] ${
                    activeNav === item.label
                      ? "text-amber-300"
                      : "text-slate-400 group-hover:text-blue-700"
                  }`}
                />
                <span>{item.label}</span>
                {item.label === "Adviser Collaboration" && pendingFeedbackCount > 0 && (
                  <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                    {pendingFeedbackCount}
                  </span>
                )}
              </Action>
            ))}
          </nav>

          <div className="mt-auto">
            <div className="mb-4 rounded-2xl bg-blue-50 p-4">
              <div className="mb-3 flex size-9 items-center justify-center rounded-lg bg-blue-950 text-amber-300">
                <Icon name="shield" className="size-5" />
              </div>
              <div className="text-sm font-bold text-blue-950">
                {state.strict_privacy ? "Data protection enabled" : "Standard access mode"}
              </div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                Role-based access and institutional privacy safeguards are active.
              </div>
              <Action
                onClick={() => setActivePanel("privacy")}
                className="mt-3 flex items-center gap-1 text-xs font-bold text-blue-700"
              >
                Review privacy controls <Icon name="arrow" className="size-3.5" />
              </Action>
            </div>
            <Action
              onClick={openSettings}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Icon name="settings" className="size-[19px] text-slate-400" /> Settings & Profile
            </Action>
            <div className="mt-3 flex items-center gap-3 border-t border-slate-100 px-2 pt-4">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-extrabold text-amber-950">
                {state.user.initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{state.user.full_name}</div>
                <div className="truncate text-xs text-slate-400">{state.user.role}</div>
              </div>
              <Action
                label="Sign out"
                onClick={() => {
                  setStoredToken(null);
                  setBackendConnected(false);
                  setActivePanel(null);
                  setMobileNav(false);
                  setIsAuthenticated(false);
                }}
                className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-800"
              >
                <Icon name="logout" className="size-4" />
              </Action>
            </div>
          </div>
        </div>
      </aside>

      {mobileNav && (
        <Action
          label="Close navigation"
          onClick={() => setMobileNav(false)}
          className="fixed inset-0 z-30 bg-slate-950/30 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Main Content */}
      <main className="min-h-screen lg:ml-64">
        <header className="sticky top-0 z-20 flex h-[72px] items-center border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl md:px-8">
          <Action
            label="Open navigation"
            onClick={() => setMobileNav(true)}
            className="mr-3 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Icon name="menu" />
          </Action>
          <Action
            onClick={() => setActivePanel("search")}
            className="hidden min-w-0 items-center gap-3 rounded-xl bg-slate-100 px-3 py-2 md:flex md:w-72 xl:w-96"
          >
            <Icon name="search" className="size-4 text-slate-400" />
            <span className="text-sm text-slate-400">
              Search topics, publications, milestones...
            </span>
            <span className="ml-auto rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
              Ctrl K
            </span>
          </Action>

          <div className="ml-auto flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold sm:inline-flex ${
                backendConnected
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  backendConnected ? "bg-emerald-500" : "bg-blue-500"
                }`}
              />
              {backendConnected ? "API Synced" : "Local Sync Active"}
            </span>
            <Action
              onClick={() => setActivePanel("notifications")}
              label="Notifications"
              className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
            >
              <Icon name="bell" className="size-5" />
              {!state.notifications_read &&
                (pendingFeedbackCount > 0 || activeMilestones.length > 0) && (
                  <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-white bg-amber-500" />
                )}
            </Action>
            <div className="mx-2 hidden h-7 w-px bg-slate-200 sm:block" />
            <div className="hidden text-right sm:block">
              <div className="text-xs font-bold text-slate-800">Academic Year 2026–2027</div>
              <div className="text-[10px] font-medium text-slate-400">First Semester</div>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-5 py-7 md:px-8 lg:py-9">
          {/* Page Header */}
          <section className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
                {activeNav === "Dashboard" ? "Graduate Research Dashboard" : "GRPMIS Workspace"}
              </div>
              <div className="font-display text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
                {activeNav === "Dashboard" ? `Welcome, ${state.user.full_name}.` : activeNav}
              </div>
              <div className="mt-2 text-sm text-slate-500 md:text-base">
                {currentNavMeta.subtitle}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Action
                onClick={() =>
                  setPeriod(period === "This semester" ? "Academic year" : "This semester")
                }
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 shadow-sm hover:border-slate-300"
              >
                <Icon name="calendar" className="size-4" /> {period}{" "}
                <span className="text-slate-300">⌄</span>
              </Action>
              <Action
                onClick={() => setActivePanel("progress")}
                className="flex items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/20 hover:bg-blue-900"
              >
                <Icon name="plus" className="size-4 text-amber-300" /> Record progress
              </Action>
            </div>
          </section>

          {/* Active Workspace Body */}
          {activeNav === "Dashboard" && (
            <>
              <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    icon: "research" as IconName,
                    label: "Research progress",
                    value: `${state.research_progress}%`,
                    note: `${state.research_topics.length} active topic${state.research_topics.length === 1 ? "" : "s"}`,
                    color: "blue",
                    targetNav: "My Research",
                  },
                  {
                    icon: "milestone" as IconName,
                    label: "Milestones",
                    value: `${completedMilestonesCount}/${state.milestones.length}`,
                    note: `${activeMilestones.length} remaining`,
                    color: "amber",
                    targetNav: "Milestones",
                  },
                  {
                    icon: "publication" as IconName,
                    label: "Readiness score",
                    value: `${state.readiness_score}`,
                    note: `${state.publications.length} manuscript${state.publications.length === 1 ? "" : "s"}`,
                    color: "emerald",
                    targetNav: "Publications",
                  },
                  {
                    icon: "people" as IconName,
                    label: "Pending feedback",
                    value: `${pendingFeedbackCount}`,
                    note: pendingFeedbackCount === 0 ? "All reviewed" : "Items for review",
                    color: "violet",
                    targetNav: "Adviser Collaboration",
                  },
                ].map((stat) => (
                  <Action
                    key={stat.label}
                    onClick={() => setActiveNav(stat.targetNav)}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-transform hover:-translate-y-0.5 hover:border-blue-200"
                  >
                    <div className="flex items-start justify-between">
                      <div
                        className={`flex size-10 items-center justify-center rounded-xl icon-${stat.color}`}
                      >
                        <Icon name={stat.icon} className="size-5" />
                      </div>
                      <Icon name="arrow" className="size-4 text-slate-300" />
                    </div>
                    <div className="mt-5 text-xs font-semibold text-slate-500">{stat.label}</div>
                    <div className="mt-1 flex items-end gap-2">
                      <span className="font-display text-3xl font-extrabold tracking-tight text-slate-950">
                        {stat.value}
                      </span>
                      <span
                        className={`mb-1 text-xs font-bold ${
                          stat.color === "amber" || stat.color === "violet"
                            ? "text-amber-700"
                            : "text-emerald-600"
                        }`}
                      >
                        {stat.note}
                      </span>
                    </div>
                  </Action>
                ))}
              </section>

              <section className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
                <div className="space-y-6">
                  {/* Research Progress Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-6 flex items-start justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Research progress
                        </div>
                        <div className="mt-1 text-xs text-slate-400">{state.user.program}</div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("My Research")}
                        className="flex items-center gap-1 text-xs font-bold text-blue-700"
                      >
                        Manage research <Icon name="arrow" className="size-3.5" />
                      </Action>
                    </div>
                    <div className="mb-7 rounded-xl bg-slate-50 p-4">
                      <div className="mb-3 flex items-end justify-between">
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                            Lead study
                          </div>
                          <div className="mt-1 line-clamp-1 text-sm font-bold text-slate-800">
                            {state.research_topics[0]?.title ??
                              "Data collection & preliminary analysis"}
                          </div>
                        </div>
                        <div className="font-display text-2xl font-extrabold text-blue-950">
                          {state.research_progress}%
                        </div>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-blue-700 transition-all"
                          style={{ width: `${state.research_progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="space-y-5">
                      {state.progress_items.map((item) => (
                        <div key={item.id}>
                          <div className="mb-2 flex items-center gap-3">
                            <div
                              className={`flex size-6 shrink-0 items-center justify-center rounded-full ${
                                item.value === 100
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {item.value === 100 ? (
                                <Icon name="check" className="size-3.5" />
                              ) : (
                                <span className="size-1.5 rounded-full bg-current" />
                              )}
                            </div>
                            <div className="flex-1 text-sm font-semibold text-slate-700">
                              {item.label}
                            </div>
                            <div className="text-xs font-bold text-slate-400">{item.value}%</div>
                          </div>
                          <div className="ml-9 h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full transition-all bar-${item.tone}`}
                              style={{ width: `${item.value}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recent Adviser Feedback Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Recent adviser feedback
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Comments and recommendations from the advisory panel
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("Adviser Collaboration")}
                        className="flex items-center gap-1 text-xs font-bold text-blue-700"
                      >
                        Open thread <Icon name="arrow" className="size-3.5" />
                      </Action>
                    </div>
                    <div className="space-y-3">
                      {state.feedback.slice(0, 2).map((fb) => (
                        <Action
                          key={fb.id}
                          onClick={() => setActiveNav("Adviser Collaboration")}
                          className="group flex items-start gap-4 rounded-xl border border-slate-100 p-4 hover:border-blue-200 hover:bg-blue-50/40"
                        >
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-extrabold text-blue-800">
                            {fb.adviser_initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-slate-800">
                                {fb.adviser_name}
                              </span>
                              <span className="text-[10px] text-slate-400">{fb.time_label}</span>
                              {fb.acknowledged && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                  Reviewed
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 line-clamp-2 text-sm leading-6 text-slate-500">
                              {fb.comment}
                            </div>
                            <div className="mt-3 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
                              <Icon name="document" className="size-3" /> {fb.section}
                            </div>
                          </div>
                          <Icon
                            name="arrow"
                            className="mt-1 size-4 text-slate-300 group-hover:text-blue-700"
                          />
                        </Action>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                  {/* Publication Readiness Card */}
                  <div className="publication-card relative overflow-hidden rounded-2xl bg-blue-950 p-6 text-white shadow-xl shadow-blue-950/15">
                    <div className="absolute -right-10 -top-12 size-40 rounded-full border border-white/10" />
                    <div className="absolute -right-3 -top-3 size-20 rounded-full border border-white/10" />
                    <div className="relative">
                      <div className="mb-5 flex items-center justify-between">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                          <Icon name="publication" className="size-5" />
                        </div>
                        <div className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                          {state.readiness_score >= 70 ? "Good standing" : "In preparation"}
                        </div>
                      </div>
                      <div className="font-display text-lg font-extrabold">
                        Publication readiness
                      </div>
                      <div className="mt-1 text-xs leading-5 text-blue-200">
                        {state.publications[0]
                          ? `Lead manuscript: ${state.publications[0].title}`
                          : "Your manuscript is progressing toward journal submission."}
                      </div>
                      <div className="mt-6 flex items-center gap-5">
                        <div
                          className="flex size-24 shrink-0 items-center justify-center rounded-full"
                          style={{
                            background: `conic-gradient(var(--color-amber-300) 0deg ${ringDegrees}deg, color-mix(in srgb, white 12%, transparent) ${ringDegrees}deg 360deg)`,
                          }}
                        >
                          <div className="flex size-19 items-center justify-center rounded-full bg-blue-950">
                            <div className="text-center">
                              <span className="font-display text-2xl font-extrabold">
                                {state.readiness_score}
                              </span>
                              <span className="text-xs text-blue-300">/100</span>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="flex items-center gap-2 text-blue-100">
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                            {state.publications.length} active manuscript
                            {state.publications.length === 1 ? "" : "s"}
                          </div>
                          <div className="flex items-center gap-2 text-blue-100">
                            <span className="size-1.5 rounded-full bg-emerald-400" />
                            Ethics & scope tracked
                          </div>
                          <div className="flex items-center gap-2 text-blue-100">
                            <span className="size-1.5 rounded-full bg-amber-300" />
                            Interactive checklist active
                          </div>
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("Publications")}
                        className="mt-6 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-950 hover:bg-blue-50"
                      >
                        Open publications workspace <Icon name="arrow" className="size-4" />
                      </Action>
                    </div>
                  </div>

                  {/* Upcoming Milestones Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-5 flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Upcoming milestones
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Scheduled requirements and institutional activities
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("Milestones")}
                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                      >
                        <Icon name="calendar" className="size-4" />
                      </Action>
                    </div>
                    <div className="space-y-1">
                      {state.milestones.slice(0, 4).map((item) => (
                        <Action
                          key={item.id}
                          onClick={() => handleToggleMilestone(item.id)}
                          className="group flex items-center gap-3 rounded-xl px-1.5 py-2.5 hover:bg-slate-50"
                        >
                          <div
                            className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl ${
                              item.completed
                                ? "bg-emerald-100 text-emerald-800"
                                : item.status === "Priority"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            <span className="font-display text-base font-extrabold leading-none">
                              {item.date}
                            </span>
                            <span className="mt-0.5 text-[8px] font-extrabold tracking-wider">
                              {item.month}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`truncate text-sm font-bold ${
                                item.completed ? "text-slate-400 line-through" : "text-slate-800"
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-[10px] font-medium text-slate-400">
                              <Icon name="calendar" className="size-3" /> {item.meta}
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              item.completed
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {item.completed ? "Done" : "Toggle"}
                          </span>
                        </Action>
                      ))}
                    </div>
                    <Action
                      onClick={() => setActiveNav("Milestones")}
                      className="mt-3 border-t border-slate-100 pt-4 text-center text-xs font-bold text-blue-700"
                    >
                      Manage all milestones
                    </Action>
                  </div>
                </div>
              </section>
            </>
          )}

          {activeNav === "My Research" && (
            <ResearchView
              topics={state.research_topics}
              progressItems={state.progress_items}
              overallProgress={state.research_progress}
              onCreateTopic={handleCreateTopic}
              onUpdateTopic={handleUpdateTopic}
              onDeleteTopic={handleDeleteTopic}
              onCreateStage={handleCreateStage}
              onUpdateStage={handleUpdateStage}
              onDeleteStage={handleDeleteStage}
            />
          )}

          {activeNav === "Publications" && (
            <PublicationsView
              publications={state.publications}
              readinessScore={state.readiness_score}
              defaultAuthor={state.user.full_name}
              onCreatePublication={handleCreatePublication}
              onUpdatePublication={handleUpdatePublication}
              onDeletePublication={handleDeletePublication}
            />
          )}

          {activeNav === "Milestones" && (
            <MilestonesView
              milestones={state.milestones}
              onCreateMilestone={handleCreateMilestone}
              onToggleMilestone={handleToggleMilestone}
              onDeleteMilestone={handleDeleteMilestone}
            />
          )}

          {activeNav === "Adviser Collaboration" && (
            <CollaborationView
              feedback={state.feedback}
              onCreateFeedback={handleCreateFeedback}
              onAcknowledgeFeedback={handleAcknowledgeFeedback}
              onReplyFeedback={handleReplyFeedback}
              onDeleteFeedback={handleDeleteFeedback}
            />
          )}

          {activeNav === "Reports" && (
            <ReportsView
              state={state}
              onGenerateReport={handleGenerateReport}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {activeNav === "System Functions" && (
            <SystemFunctionsView
              state={state}
              backendConnected={backendConnected}
              auditLog={auditLog}
              onNavigate={(nav) => setActiveNav(nav)}
              onOpenPanel={(panel) => setActivePanel(panel)}
              onImportState={(imported) => {
                syncState(imported);
                setAuditLog(appendAuditLog("Restored workspace from JSON backup", "System Functions"));
                flash("Workspace restored from JSON backup");
              }}
              onExportSuccess={(msg) => {
                setAuditLog(appendAuditLog(msg, "System Functions"));
                flash(msg);
              }}
            />
          )}

          <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-slate-200 py-5 text-[10px] text-slate-400 sm:flex-row">
            <span>GRPMIS · Carlos Hilado Memorial State University</span>
            <span>Supporting research progress and publication readiness.</span>
          </footer>
        </div>
      </main>

      {/* Global Search Modal */}
      {activePanel === "search" && (
        <Modal
          title="Search GRPMIS"
          description="Search across your research topics, publications, milestones, feedback, and reports."
          onClose={() => {
            setActivePanel(null);
            setSearchQuery("");
          }}
        >
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a title, journal, adviser, or milestone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
          />
          <div className="mt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {searchQuery ? `Matches (${searchResults.length})` : "Quick destinations"}
          </div>
          <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
            {searchResults.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                No matching records were found.
              </div>
            ) : (
              searchResults.map((result, idx) => (
                <Action
                  key={`${result.nav}-${idx}`}
                  onClick={() => {
                    setActiveNav(result.nav);
                    setActivePanel(null);
                    setSearchQuery("");
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 hover:border-blue-200 hover:bg-blue-50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-800">
                      {result.label}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400">{result.category}</div>
                  </div>
                  <Icon name="arrow" className="size-4 shrink-0 text-slate-400" />
                </Action>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Notifications Modal */}
      {activePanel === "notifications" && (
        <Modal
          title="Notifications"
          description="Live reminders based on your active milestones and pending adviser feedback."
          onClose={() => setActivePanel(null)}
        >
          <div className="space-y-3">
            {activeMilestones.slice(0, 3).map((m) => (
              <Action
                key={m.id}
                onClick={() => {
                  setActiveNav("Milestones");
                  setActivePanel(null);
                }}
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 hover:bg-amber-100/70"
              >
                <div className="text-sm font-bold text-slate-800">{m.title}</div>
                <div className="mt-1 text-xs leading-5 text-slate-500">
                  {m.month} {m.date} · {m.meta}
                </div>
              </Action>
            ))}
            {pendingFeedbackCount > 0 && (
              <Action
                onClick={() => {
                  setActiveNav("Adviser Collaboration");
                  setActivePanel(null);
                }}
                className="rounded-xl border border-blue-100 bg-blue-50 p-4 hover:bg-blue-100/70"
              >
                <div className="text-sm font-bold text-slate-800">
                  {pendingFeedbackCount} pending adviser recommendation
                  {pendingFeedbackCount === 1 ? "" : "s"}
                </div>
                <div className="mt-1 text-xs leading-5 text-slate-500">
                  Open Adviser Collaboration to review and submit your revision response.
                </div>
              </Action>
            )}
            {activeMilestones.length === 0 && pendingFeedbackCount === 0 && (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                You are all caught up! No pending notifications.
              </div>
            )}
          </div>
          <Action
            onClick={() =>
              handleSavePreferences({ notifications_read: true }, "Notifications marked as read")
            }
            className="mt-5 rounded-xl bg-blue-950 px-4 py-3 text-center text-sm font-bold text-white hover:bg-blue-900"
          >
            Mark all as read
          </Action>
        </Modal>
      )}

      {/* Privacy Modal */}
      {activePanel === "privacy" && (
        <Modal
          title="Privacy Controls"
          description="Manage how your research records are protected and shared within the institution."
          onClose={() => setActivePanel(null)}
        >
          <div className="space-y-3">
            <Action
              onClick={() =>
                setState((prev) => ({ ...prev, strict_privacy: !prev.strict_privacy }))
              }
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="text-sm font-bold text-slate-800">Restricted research access</div>
                <div className="mt-1 text-xs text-slate-500">
                  Limit access to you, your adviser, and authorized personnel.
                </div>
              </div>
              <div
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  state.strict_privacy ? "bg-emerald-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 size-4 rounded-full bg-white transition-all ${
                    state.strict_privacy ? "left-6" : "left-1"
                  }`}
                />
              </div>
            </Action>
            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
              Research records follow institutional retention, access-control, and consent requirements.
            </div>
          </div>
          <Action
            onClick={() =>
              handleSavePreferences(
                { strict_privacy: state.strict_privacy },
                "Privacy preferences saved",
              )
            }
            className="mt-5 rounded-xl bg-blue-950 px-4 py-3 text-center text-sm font-bold text-white hover:bg-blue-900"
          >
            Save privacy preferences
          </Action>
        </Modal>
      )}

      {/* Settings & Profile Modal */}
      {activePanel === "settings" && (
        <Modal
          title="Profile & Account Settings"
          description="Update your graduate researcher profile, notification preferences, or workspace data."
          onClose={() => setActivePanel(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveProfile({
                full_name: draftName,
                role: draftRole,
                program: draftProgram,
              });
            }}
            className="space-y-4"
          >
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Full name</span>
              <input
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Role</span>
              <input
                required
                value={draftRole}
                onChange={(e) => setDraftRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Academic program</span>
              <input
                required
                value={draftProgram}
                onChange={(e) => setDraftProgram(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>

            <Action
              onClick={() =>
                handleSavePreferences(
                  { email_updates: !state.email_updates },
                  "Email reminder preference updated",
                )
              }
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="text-sm font-bold text-slate-800">Email progress reminders</div>
                <div className="mt-1 text-xs text-slate-500">
                  Receive deadline and adviser activity summaries.
                </div>
              </div>
              <div
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  state.email_updates ? "bg-blue-700" : "bg-slate-300"
                }`}
              >
                <span
                  className={`absolute top-1 size-4 rounded-full bg-white transition-all ${
                    state.email_updates ? "left-6" : "left-1"
                  }`}
                />
              </div>
            </Action>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {!backendConnected && (
                <button
                  type="button"
                  onClick={() => {
                    const fresh = resetLocalState(state.user.email);
                    setState(fresh);
                    setActivePanel(null);
                    flash("Demo workspace data reset to defaults");
                  }}
                  className="cursor-pointer rounded-xl border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                >
                  Reset local data
                </button>
              )}
              <button
                type="submit"
                className="ml-auto cursor-pointer rounded-xl bg-blue-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-900"
              >
                Save profile
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Quick Record Progress Modal */}
      {activePanel === "progress" && (
        <Modal
          title="Record Research Progress"
          description="Select a quick milestone update or open My Research to edit stages and topics."
          onClose={() => setActivePanel(null)}
        >
          <div className="space-y-2">
            {[
              ["Data collection activity completed", 5],
              ["Statistical analysis milestone completed", 8],
              ["Chapter revision approved by adviser", 10],
            ].map(([label, increase]) => (
              <Action
                key={String(label)}
                onClick={() => handleRecordProgress(String(label), Number(increase))}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50"
              >
                {label}
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                  +{increase}%
                </span>
              </Action>
            ))}
          </div>
          <Action
            onClick={() => {
              setActivePanel(null);
              setActiveNav("My Research");
            }}
            className="mt-4 rounded-xl bg-slate-100 px-4 py-3 text-center text-xs font-bold text-blue-800 hover:bg-blue-50"
          >
            Open full My Research tracker & topic registry →
          </Action>
        </Modal>
      )}
    </div>
  );
}
