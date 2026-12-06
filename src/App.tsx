import { useEffect, useState, type FormEvent } from "react"
import {
  ApiError,
  getStoredToken,
  grpmisApi,
  setStoredToken,
  setTargetStudentId,
  type CreateConsultationPayload,
  type CreateEvaluationPayload,
  type CreateFeedbackPayload,
  type CreateManagedUserPayload,
  type CreateMilestonePayload,
  type CreatePublicationPayload,
  type CreateResourcePayload,
  type CreateTopicPayload,
  type DashboardState,
  type GenerateReportPayload,
  type ProfileUpdatePayload,
  type SignupPayload,
  type SystemRole,
  type UpdateManagedUserPayload,
  type UpdateMilestonePayload,
  type UpdatePublicationPayload,
  type UpdateResourcePayload,
  type UpdateTopicPayload,
} from "./api/grpmis"
import AccessManagementView from "./components/AccessManagementView"
import AdminDashboardView from "./components/AdminDashboardView"
import CollaborationView from "./components/CollaborationView"
import { Action, Icon, Modal, type IconName } from "./components/Icons"
import MilestonesView from "./components/MilestonesView"
import PublicationsView from "./components/PublicationsView"
import ReportsView from "./components/ReportsView"
import ResearchView from "./components/ResearchView"
import ResourcesView from "./components/ResourcesView"
import SystemFunctionsView from "./components/SystemFunctionsView"
import {
  appendAuditLog,
  authenticateLocalAccount,
  buildSyncedManagedUsers,
  canAccessAdminDashboard,
  canManageUsers,
  clearLocalSessionEmail,
  createBlankState,
  createSeedState,
  DEFAULT_ACCOUNTS,
  deriveInitials,
  getLocalSessionEmail,
  loadAuditLog,
  loadSyncedWorkspace,
  nextId,
  recalcMetrics,
  registerLocalAccount,
  resetLocalState,
  saveLocalState,
  saveSyncedWorkspace,
  type AuditEntry,
} from "./store/localStore"

const navItems: {
  label: string
  facultyLabel?: string
  icon: IconName
  subtitle: string
  facultySubtitle?: string
  section: "Overview" | "Research & Publication" | "Support & Resources" | "Administration"
  requiresStudent?: boolean
  requiresAdmin?: boolean
  requiresUserManager?: boolean
}[] = [
  {
    label: "Dashboard",
    icon: "grid",
    section: "Overview",
    requiresStudent: true,
    subtitle:
      "Centralized view of your research title, current stage, milestones, pending tasks, feedback, and publication status.",
  },
  {
    label: "Admin Dashboard",
    facultyLabel: "Faculty Dashboard",
    icon: "sliders",
    section: "Overview",
    subtitle:
      "Manage graduate students' research progress, review publication statuses, export program reports, and review pilot evaluations.",
    requiresAdmin: true,
  },
  {
    label: "My Research",
    facultyLabel: "Student Research",
    icon: "research",
    section: "Research & Publication",
    subtitle:
      "Track proposal, adviser review, ethics review, data collection, analysis, manuscript preparation, and completion.",
    facultySubtitle:
      "Review graduate students' registered research topics, inspect chapter progress, and approve phase transitions.",
  },
  {
    label: "Publications",
    facultyLabel: "Student Publications",
    icon: "publication",
    section: "Research & Publication",
    subtitle:
      "Organize manuscripts, target journals, submission/review/revision dates, acceptance status, and publication checklists.",
    facultySubtitle:
      "Monitor graduate students' manuscripts, verify publication readiness checklists, and update review statuses.",
  },
  {
    label: "Milestones",
    icon: "milestone",
    section: "Research & Publication",
    subtitle:
      "Schedule and track defense dates, chapter deadlines, ethics requirements, and research milestones.",
  },
  {
    label: "Adviser Collaboration",
    icon: "people",
    section: "Support & Resources",
    subtitle:
      "Manage adviser assignment, consultation records, adviser feedback, and follow-up activities.",
  },
  {
    label: "Resource Repository",
    icon: "folder",
    section: "Support & Resources",
    subtitle:
      "Access research guidelines, templates, publication standards, institutional policies, REC forms, and learning materials.",
    facultySubtitle:
      "Publish, update, and manage official research guidelines, templates, institutional policies, and REC forms.",
  },
  {
    label: "Reports",
    icon: "report",
    section: "Support & Resources",
    subtitle:
      "Generate timestamped institutional progress snapshots and export Markdown or CSV.",
  },
  {
    label: "Access Management",
    icon: "lock",
    section: "Administration",
    subtitle:
      "Manage Graduate Student and Faculty Adviser accounts and review role-based permissions.",
    requiresUserManager: true,
  },
  {
    label: "System Functions",
    icon: "shield",
    section: "Administration",
    subtitle:
      "Explore all operational GRPMIS modules, view the live audit log, and back up or restore workspace data.",
  },
]

function defaultNavForRole(role: string): string {
  return canAccessAdminDashboard(role) ? "Admin Dashboard" : "Dashboard"
}

const SIGNUP_ROLES: SystemRole[] = [
  "Graduate Student",
  "Faculty Adviser",
]

function LoginView({
  onLogin,
  onSignup,
}: {
  onLogin: (email: string, password: string) => Promise<void>
  onSignup: (payload: SignupPayload) => Promise<void>
}) {
  const [mode, setMode] = useState<"login" | "signup">("login")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("jhey.ebro@chmsu.edu.ph")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [role, setRole] = useState<SystemRole>("Graduate Student")
  const [program, setProgram] = useState(
    "Master of Science in Education · Thesis Track",
  )
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [showAccounts, setShowAccounts] = useState(false)

  const switchMode = (next: "login" | "signup") => {
    setMode(next)
    setError("")
    if (next === "signup") {
      setEmail("")
      setPassword("")
      setConfirmPassword("")
    }
  }

  const fillAccount = (acctEmail: string, acctPassword: string) => {
    setMode("login")
    setEmail(acctEmail)
    setPassword(acctPassword)
    setError("")
  }

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")

    if (mode === "login") {
      if (!email.trim() || !password) {
        setError("Enter your institutional email address and password.")
        return
      }
      setSubmitting(true)
      try {
        await onLogin(email.trim(), password)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Invalid institutional email or password.",
        )
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (!fullName.trim() || !email.trim() || !password) {
      setError("Complete all required registration fields.")
      return
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }
    setSubmitting(true)
    try {
      await onSignup({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        program:
          program.trim() || "Master of Science in Education · Thesis Track",
      })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to register account.",
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-50 text-slate-900">
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-blue-950 via-blue-700 to-amber-400" />
      <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-blue-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 size-[30rem] rounded-full bg-amber-100/60 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-7xl items-center gap-12 px-5 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-10">
        <section className="hidden max-w-xl lg:block">
          <div className="mb-10 flex items-center gap-4">
            <div className="logo-mark relative flex size-14 items-center justify-center overflow-hidden rounded-2xl bg-blue-950 text-white shadow-xl shadow-blue-950/20">
              <span className="relative z-10 font-display text-xl font-extrabold tracking-tight">
                GR
              </span>
            </div>
            <div>
              <div className="font-display text-2xl font-extrabold tracking-tight text-blue-950">
                GRPMIS
              </div>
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
            Research progress, publication readiness, and mentorship in one
            centralized workspace.
          </div>
          <div className="mt-5 max-w-lg text-base leading-7 text-slate-500">
            A role-based information system supporting graduate students,
            faculty advisers, program coordinators, and research administrators
            at Carlos Hilado Memorial State University.
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Icon name="research" />
              </div>
              <div className="mt-4 text-sm font-bold text-slate-800">
                Progress & Resource Hub
              </div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                Track ethics, data collection, milestones, templates, and REC
                forms.
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-5 shadow-sm backdrop-blur">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Icon name="publication" />
              </div>
              <div className="mt-4 text-sm font-bold text-slate-800">
                Publication & Admin Tools
              </div>
              <div className="mt-1 text-xs leading-5 text-slate-500">
                Monitor journal submissions, consultations, and program-level
                reports.
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="logo-mark relative flex size-11 items-center justify-center overflow-hidden rounded-xl bg-blue-950 text-white shadow-lg shadow-blue-950/20">
              <span className="relative z-10 font-display text-lg font-extrabold">
                GR
              </span>
            </div>
            <div>
              <div className="font-display text-lg font-extrabold leading-none text-blue-950">
                GRPMIS
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Graduate Research System
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-blue-950/10 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-blue-950 text-amber-300">
                <Icon name="lock" className="size-5" />
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 transition ${
                    mode === "login"
                      ? "bg-white text-blue-950 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 transition ${
                    mode === "signup"
                      ? "bg-white text-blue-950 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Sign up
                </button>
              </div>
            </div>

            <div className="mt-5 font-display text-2xl font-extrabold tracking-tight text-slate-950">
              {mode === "login" ? "Welcome back" : "Create GRPMIS account"}
            </div>
            <div className="mt-1.5 text-sm leading-6 text-slate-500">
              {mode === "login"
                ? "Sign in with your verified institutional credentials."
                : "Register your institutional account to access GRPMIS."}
            </div>

            <form className="mt-6 space-y-4" onSubmit={submitAuth}>
              {mode === "signup" && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-slate-700">
                      Full name *
                    </span>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="e.g., Maria Clarisse Villanueva"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    />
                  </label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold text-slate-700">
                        Role
                      </span>
                      <select
                        value={role}
                        onChange={(event) =>
                          setRole(event.target.value as SystemRole)
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                      >
                        {SIGNUP_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-bold text-slate-700">
                        Program / Unit
                      </span>
                      <input
                        type="text"
                        value={program}
                        onChange={(event) => setProgram(event.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Institutional email address *
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  placeholder="name@chmsu.edu.ph"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Password *
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  placeholder={
                    mode === "login"
                      ? "Enter your password"
                      : "Minimum 6 characters"
                  }
                />
              </label>

              {mode === "signup" && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">
                    Confirm password *
                  </span>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-100"
                    placeholder="Re-enter your password"
                  />
                </label>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold leading-5 text-rose-800"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-950/20 transition hover:bg-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:opacity-60"
              >
                {submitting
                  ? mode === "login"
                    ? "Signing in..."
                    : "Creating account..."
                  : mode === "login"
                    ? "Sign in to GRPMIS"
                    : "Create account & sign in"}
                <Icon name="arrow" className="size-4 text-amber-300" />
              </button>
            </form>

            {mode === "login" && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5">
                <button
                  type="button"
                  onClick={() => setShowAccounts((v) => !v)}
                  className="flex w-full cursor-pointer items-center justify-between text-left"
                >
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-950">
                    Institutional Test Accounts ({DEFAULT_ACCOUNTS.length}{" "}
                    Roles)
                  </span>
                  <span className="text-xs font-bold text-blue-700">
                    {showAccounts ? "Hide" : "Show"}
                  </span>
                </button>
                {showAccounts && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {DEFAULT_ACCOUNTS.map((acct) => (
                      <button
                        key={acct.email}
                        type="button"
                        onClick={() => fillAccount(acct.email, acct.password)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-blue-400 hover:bg-blue-50/60"
                      >
                        <div className="text-[11px] font-extrabold text-blue-950">
                          {acct.role}
                        </div>
                        <div className="truncate text-[10px] font-medium text-slate-600">
                          {acct.email}
                        </div>
                        <div className="text-[10px] font-bold text-amber-700">
                          Pass: {acct.password}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex items-start gap-3 rounded-xl bg-slate-50 p-3.5">
              <Icon
                name="shield"
                className="mt-0.5 size-4 shrink-0 text-emerald-700"
              />
              <div className="text-[11px] leading-5 text-slate-500">
                Access is governed by verified credentials and role-based
                security controls. Incorrect passwords are rejected.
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
  )
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [backendConnected, setBackendConnected] = useState(false)
  const [state, setState] = useState<DashboardState>(() => createSeedState())
  const [activeNav, setActiveNav] = useState("Dashboard")
  const [period, setPeriod] = useState("This semester")
  const [notice, setNotice] = useState("")
  const [mobileNav, setMobileNav] = useState(false)
  const [activePanel, setActivePanel] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [reminderFilter, setReminderFilter] = useState("All")
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(() => loadAuditLog())
  const [supervisedStudentEmail, setSupervisedStudentEmail] = useState<string | null>(null)

  const [draftName, setDraftName] = useState("")
  const [draftProgram, setDraftProgram] = useState("")

  const syncState = (next: DashboardState, persistLocal = true) => {
    const recalculated = recalcMetrics(next)
    setState(recalculated)
    if (persistLocal) saveLocalState(recalculated)
  }

  const selectSupervisedStudent = async (
    studentEmail: string,
    studentId?: number,
    viewerOverride?: DashboardState["user"],
  ) => {
    setSupervisedStudentEmail(studentEmail)
    if (backendConnected && studentId !== undefined) {
      setTargetStudentId(studentId)
      try {
        const updated = await grpmisApi.fetchDashboard()
        setState(updated)
        saveSyncedWorkspace(updated, studentEmail)
        return
      } catch {
        // fall through to local sync
      }
    }
    const viewerEmail = viewerOverride?.email || state.user.email
    const synced = loadSyncedWorkspace(viewerEmail, studentEmail)
    setState(synced)
  }

  useEffect(() => {
    const token = getStoredToken()
    if (token) {
      grpmisApi
        .fetchDashboard()
        .then(async (data) => {
          setBackendConnected(true)
          setActiveNav(defaultNavForRole(data.user.role))
          if (data.user.role === "Faculty Adviser") {
            const firstStudent = data.managed_users.find(
              (u) => u.role === "Graduate Student",
            )
            if (firstStudent) {
              setSupervisedStudentEmail(firstStudent.email)
              setTargetStudentId(firstStudent.id)
              const studentDash = await grpmisApi.fetchDashboard()
              setState(studentDash)
              setIsAuthenticated(true)
              return
            }
          }
          setState(data)
          setIsAuthenticated(true)
        })
        .catch(() => {
          setStoredToken(null)
        })
      return
    }
    const localEmail = getLocalSessionEmail()
    if (localEmail) {
      const initial = loadSyncedWorkspace(localEmail)
      if (initial.user.role === "Faculty Adviser") {
        const firstStudent = initial.managed_users.find(
          (u) => u.role === "Graduate Student",
        )
        if (firstStudent) {
          setSupervisedStudentEmail(firstStudent.email)
          setState(loadSyncedWorkspace(localEmail, firstStudent.email))
          setActiveNav(defaultNavForRole(initial.user.role))
          setIsAuthenticated(true)
          return
        }
      }
      setState(initial)
      setActiveNav(defaultNavForRole(initial.user.role))
      setIsAuthenticated(true)
    }
  }, [])

  useEffect(() => {
    if (!isAuthenticated) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setActivePanel((current) => (current === "search" ? null : "search"))
      } else if (event.key === "Escape") {
        setActivePanel(null)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isAuthenticated])

  const flash = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(""), 2800)
  }

  const runMutation = async (
    apiCall: () => Promise<DashboardState>,
    localFallback: (prev: DashboardState) => DashboardState,
    successMessage: string,
    moduleName = activeNav,
  ) => {
    if (backendConnected) {
      try {
        const updated = await apiCall()
        setState(updated)
        saveLocalState(updated)
        setAuditLog(appendAuditLog(successMessage, moduleName))
        flash(successMessage)
        return
      } catch {
        // Fall back seamlessly to local persistence
      }
    }
    setState((prev) => {
      const targetEmail =
        prev.user.role === "Faculty Adviser" ? supervisedStudentEmail : null
      const next = recalcMetrics(localFallback(prev))
      saveSyncedWorkspace(next, targetEmail)
      return {
        ...next,
        managed_users: buildSyncedManagedUsers(),
      }
    })
    setAuditLog(appendAuditLog(successMessage, moduleName))
    flash(successMessage)
  }

  const handleLogin = async (email: string, password: string) => {
    try {
      const res = await grpmisApi.login(email, password)
      setStoredToken(res.token)
      setTargetStudentId(null)
      let dashboard = await grpmisApi.fetchDashboard()
      if (dashboard.user.role === "Faculty Adviser") {
        const firstStudent = dashboard.managed_users.find(
          (u) => u.role === "Graduate Student",
        )
        if (firstStudent) {
          setSupervisedStudentEmail(firstStudent.email)
          setTargetStudentId(firstStudent.id)
          dashboard = await grpmisApi.fetchDashboard()
        }
      } else {
        setSupervisedStudentEmail(null)
      }
      setState(dashboard)
      saveSyncedWorkspace(
        dashboard,
        dashboard.user.role === "Faculty Adviser"
          ? dashboard.managed_users.find((u) => u.role === "Graduate Student")?.email
          : null,
      )
      setBackendConnected(true)
      setActiveNav(defaultNavForRole(dashboard.user.role))
      setIsAuthenticated(true)
      setAuditLog(
        appendAuditLog(
          `Signed in as ${dashboard.user.role} (${dashboard.user.email})`,
          "Security",
        ),
      )
      flash(`Signed in as ${dashboard.user.full_name} (${dashboard.user.role})`)
    } catch (err) {
      // Never bypass 4xx credential rejections from the backend
      if (
        err instanceof ApiError &&
        err.status >= 400 &&
        err.status < 500 &&
        err.status !== 404
      ) {
        throw err
      }
      // Backend offline/unavailable: strictly verify against local accounts store
      const account = authenticateLocalAccount(email, password)
      setBackendConnected(false)
      setTargetStudentId(null)
      let local = loadSyncedWorkspace(account.email, null, {
        full_name: account.full_name,
        role: account.role,
        program: account.program,
      })
      if (local.user.role === "Faculty Adviser") {
        const firstStudent = local.managed_users.find(
          (u) => u.role === "Graduate Student",
        )
        if (firstStudent) {
          setSupervisedStudentEmail(firstStudent.email)
          local = loadSyncedWorkspace(account.email, firstStudent.email, {
            full_name: account.full_name,
            role: account.role,
            program: account.program,
          })
        }
      } else {
        setSupervisedStudentEmail(null)
      }
      setState(local)
      setActiveNav(defaultNavForRole(local.user.role))
      setIsAuthenticated(true)
      setAuditLog(
        appendAuditLog(
          `Signed in locally as ${local.user.role} (${local.user.email})`,
          "Security",
        ),
      )
      flash(`Signed in as ${local.user.full_name} (${local.user.role})`)
    }
  }

  const handleSignup = async (payload: SignupPayload) => {
    try {
      const res = await grpmisApi.signup(payload)
      setStoredToken(res.token)
      const dashboard = await grpmisApi.fetchDashboard()
      setState(dashboard)
      saveLocalState(dashboard)
      setBackendConnected(true)
      setActiveNav(defaultNavForRole(dashboard.user.role))
      setIsAuthenticated(true)
      setAuditLog(
        appendAuditLog(
          `Registered new account (${dashboard.user.email})`,
          "Security",
        ),
      )
      flash(`Account created! Welcome, ${dashboard.user.full_name}`)
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status >= 400 &&
        err.status < 500 &&
        err.status !== 404
      ) {
        throw err
      }
      const account = registerLocalAccount(payload)
      setBackendConnected(false)
      setTargetStudentId(null)
      const blank = createBlankState(account.email, {
        full_name: account.full_name,
        role: account.role,
        program: account.program,
      })
      saveLocalState(blank)
      const local = loadSyncedWorkspace(account.email)
      if (local.user.role === "Faculty Adviser") {
        const firstStudent = local.managed_users.find(
          (u) => u.role === "Graduate Student",
        )
        if (firstStudent) {
          setSupervisedStudentEmail(firstStudent.email)
          setState(loadSyncedWorkspace(account.email, firstStudent.email))
        } else {
          setState(local)
        }
      } else {
        setSupervisedStudentEmail(null)
        setState(local)
      }
      setActiveNav(defaultNavForRole(local.user.role))
      setIsAuthenticated(true)
      setAuditLog(
        appendAuditLog(
          `Registered new account (${local.user.email})`,
          "Security",
        ),
      )
      flash(`Account created! Welcome, ${local.user.full_name}`)
    }
  }

  // --- CRUD Handlers ---

  const handleRecordProgress = async (
    label: string,
    increase: number,
    progressItemId?: number,
  ) => {
    await runMutation(
      () => grpmisApi.recordProgress(label, increase, progressItemId),
      (prev) => {
        const items = [...prev.progress_items]
        const idx =
          progressItemId !== undefined
            ? items.findIndex((i) => i.id === progressItemId)
            : items.findIndex((i) => i.value < 100)
        const targetIdx = idx >= 0 ? idx : items.length - 1
        if (targetIdx >= 0) {
          const nextVal = Math.min(100, items[targetIdx].value + increase)
          items[targetIdx] = {
            ...items[targetIdx],
            value: nextVal,
            status: nextVal === 100 ? "Complete" : "In progress",
          }
        }
        return { ...prev, progress_items: items }
      },
      `${label} (+${increase}%) recorded`,
    )
    setActivePanel(null)
  }

  const handleCreateStage = async (payload: {
    label: string
    value: number
    tone: string
  }) => {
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
            status:
              payload.value === 100
                ? "Complete"
                : payload.value === 0
                  ? "Not started"
                  : "In progress",
            tone: payload.tone,
          },
        ],
      }),
      `Added stage "${payload.label}"`,
    )
  }

  const handleUpdateStage = async (
    id: number,
    payload: { label?: string; value?: number; tone?: string },
  ) => {
    await runMutation(
      () => grpmisApi.updateProgressItem(id, payload),
      (prev) => ({
        ...prev,
        progress_items: prev.progress_items.map((item) => {
          if (item.id !== id) return item
          const nextVal = payload.value ?? item.value
          return {
            ...item,
            label: payload.label ?? item.label,
            tone: payload.tone ?? item.tone,
            value: nextVal,
            status:
              nextVal === 100
                ? "Complete"
                : nextVal === 0
                  ? "Not started"
                  : "In progress",
          }
        }),
      }),
      "Stage progress updated",
    )
  }

  const handleDeleteStage = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteProgressItem(id),
      (prev) => ({
        ...prev,
        progress_items: prev.progress_items.filter((item) => item.id !== id),
      }),
      "Stage removed",
    )
  }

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
    )
  }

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
                updated_at: new Date()
                  .toISOString()
                  .slice(0, 16)
                  .replace("T", " "),
              }
            : topic,
        ),
      }),
      "Research topic updated",
    )
  }

  const handleDeleteTopic = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteTopic(id),
      (prev) => ({
        ...prev,
        research_topics: prev.research_topics.filter(
          (topic) => topic.id !== id,
        ),
      }),
      "Research topic deleted",
    )
  }

  const handleCreatePublication = async (payload: CreatePublicationPayload) => {
    await runMutation(
      () => grpmisApi.createPublication(payload),
      (prev) => ({
        ...prev,
        publications: [
          { id: nextId(prev.publications), ...payload },
          ...prev.publications,
        ],
      }),
      "Manuscript registered",
    )
  }

  const handleUpdatePublication = async (
    id: number,
    payload: UpdatePublicationPayload,
  ) => {
    await runMutation(
      () => grpmisApi.updatePublication(id, payload),
      (prev) => ({
        ...prev,
        publications: prev.publications.map((pub) =>
          pub.id === id ? { ...pub, ...payload } : pub,
        ),
      }),
      "Publication record updated",
    )
  }

  const handleDeletePublication = async (id: number) => {
    await runMutation(
      () => grpmisApi.deletePublication(id),
      (prev) => ({
        ...prev,
        publications: prev.publications.filter((pub) => pub.id !== id),
      }),
      "Publication removed",
    )
  }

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
    )
  }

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
    )
  }

  const handleUpdateMilestone = async (
    id: number,
    payload: UpdateMilestonePayload,
  ) => {
    await runMutation(
      () => grpmisApi.updateMilestone(id, payload),
      (prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === id ? { ...m, ...payload } : m,
        ),
      }),
      "Milestone updated",
    )
  }

  const handleDeleteMilestone = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteMilestone(id),
      (prev) => ({
        ...prev,
        milestones: prev.milestones.filter((m) => m.id !== id),
      }),
      "Milestone deleted",
    )
  }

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
      "Adviser feedback saved",
    )
  }

  const handleAcknowledgeFeedback = async (id: number) => {
    await runMutation(
      () => grpmisApi.acknowledgeFeedback(id),
      (prev) => ({
        ...prev,
        feedback: prev.feedback.map((f) =>
          f.id === id ? { ...f, acknowledged: true } : f,
        ),
      }),
      "Feedback acknowledged",
    )
  }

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
    )
  }

  const handleDeleteFeedback = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteFeedback(id),
      (prev) => ({
        ...prev,
        feedback: prev.feedback.filter((f) => f.id !== id),
      }),
      "Feedback entry removed",
    )
  }

  const handleAssignAdviser = async (adviser: string) => {
    const leadTopic = state.research_topics[0]
    if (!leadTopic) return
    await handleUpdateTopic(leadTopic.id, { adviser })
  }

  const handleCreateConsultation = async (
    payload: CreateConsultationPayload,
  ) => {
    await runMutation(
      () => grpmisApi.createConsultation(payload),
      (prev) => ({
        ...prev,
        consultations: [
          { id: nextId(prev.consultations), ...payload, completed: false },
          ...prev.consultations,
        ],
      }),
      "Consultation record logged",
    )
  }

  const handleToggleConsultation = async (id: number) => {
    await runMutation(
      () => grpmisApi.toggleConsultation(id),
      (prev) => ({
        ...prev,
        consultations: prev.consultations.map((c) =>
          c.id === id ? { ...c, completed: !c.completed } : c,
        ),
      }),
      "Consultation follow-up updated",
    )
  }

  const handleDeleteConsultation = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteConsultation(id),
      (prev) => ({
        ...prev,
        consultations: prev.consultations.filter((c) => c.id !== id),
      }),
      "Consultation record deleted",
    )
  }

  const handleCreateResource = async (payload: CreateResourcePayload) => {
    await runMutation(
      () => grpmisApi.createResource(payload),
      (prev) => ({
        ...prev,
        resources: [
          {
            id: nextId(prev.resources),
            ...payload,
            updated_at: new Date().toISOString().slice(0, 10),
          },
          ...prev.resources,
        ],
      }),
      "Resource published to repository",
    )
  }

  const handleDeleteResource = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteResource(id),
      (prev) => ({
        ...prev,
        resources: prev.resources.filter((r) => r.id !== id),
      }),
      "Resource removed",
    )
  }

  const handleUpdateResource = async (
    id: number,
    payload: UpdateResourcePayload,
  ) => {
    await runMutation(
      () => grpmisApi.updateResource(id, payload),
      (prev) => ({
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === id
            ? {
                ...r,
                ...payload,
                updated_at: new Date().toISOString().slice(0, 10),
              }
            : r,
        ),
      }),
      "Resource updated",
    )
  }

  const handleCreateManagedUser = async (payload: CreateManagedUserPayload) => {
    await runMutation(
      () => grpmisApi.createManagedUser(payload),
      (prev) => ({
        ...prev,
        managed_users: [
          ...prev.managed_users,
          { id: nextId(prev.managed_users), ...payload, active: true },
        ],
      }),
      `User "${payload.full_name}" added (${payload.role})`,
    )
  }

  const handleUpdateManagedUser = async (
    id: number,
    payload: UpdateManagedUserPayload,
  ) => {
    await runMutation(
      () => grpmisApi.updateManagedUser(id, payload),
      (prev) => ({
        ...prev,
        managed_users: prev.managed_users.map((u) =>
          u.id === id ? { ...u, ...payload } : u,
        ),
      }),
      "User record updated",
    )
  }

  const handleDeleteManagedUser = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteManagedUser(id),
      (prev) => ({
        ...prev,
        managed_users: prev.managed_users.filter((u) => u.id !== id),
      }),
      "User removed from directory",
    )
  }

  const handleCreateEvaluation = async (payload: CreateEvaluationPayload) => {
    await runMutation(
      () => grpmisApi.createEvaluation(payload),
      (prev) => ({
        ...prev,
        evaluations: [
          {
            id: nextId(prev.evaluations),
            ...payload,
            created_at: new Date().toISOString().slice(0, 16).replace("T", " "),
          },
          ...prev.evaluations,
        ],
      }),
      "Pilot evaluation submitted",
    )
  }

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
            completed_milestones: prev.milestones.filter((m) => m.completed)
              .length,
            notes: payload.notes,
            created_at: new Date().toISOString().slice(0, 16).replace("T", " "),
          },
          ...prev.reports,
        ],
      }),
      "Progress report generated and archived",
    )
  }

  const handleDeleteReport = async (id: number) => {
    await runMutation(
      () => grpmisApi.deleteReport(id),
      (prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== id),
      }),
      "Report deleted",
    )
  }

  const handleSavePreferences = async (
    prefs: {
      strict_privacy?: boolean
      email_updates?: boolean
      notifications_read?: boolean
    },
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
    )
    setActivePanel(null)
  }

  const handleSaveProfile = async (payload: ProfileUpdatePayload) => {
    await runMutation(
      () => grpmisApi.updateProfile(payload),
      (prev) => {
        const nextName = payload.full_name?.trim() || prev.user.full_name
        return {
          ...prev,
          user: {
            ...prev.user,
            full_name: nextName,
            initials: deriveInitials(nextName),
            program: payload.program?.trim() || prev.user.program,
          },
        }
      },
      "Profile details updated",
    )
    setActivePanel(null)
  }

  const openSettings = () => {
    setDraftName(state.user.full_name)
    setDraftProgram(state.user.program)
    setActivePanel("settings")
  }

  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} onSignup={handleSignup} />
  }

  const isFaculty = state.user.role === "Faculty Adviser"
  const hasAdminAccess = canAccessAdminDashboard(state.user.role)
  const hasUserManagerAccess = canManageUsers(state.user.role)
  const visibleNavItems = navItems.filter(
    (item) =>
      (!item.requiresStudent || !isFaculty) &&
      (!item.requiresAdmin || hasAdminAccess) &&
      (!item.requiresUserManager || hasUserManagerAccess),
  )
  const pendingFeedbackCount = state.feedback.filter(
    (f) => !f.acknowledged,
  ).length
  const completedMilestonesCount = state.milestones.filter(
    (m) => m.completed,
  ).length
  const activeMilestones = state.milestones.filter((m) => !m.completed)
  const pendingConsultations = state.consultations.filter((c) => !c.completed)
  const currentNavMeta =
    navItems.find((n) => n.label === activeNav) ?? navItems[0]
  const ringDegrees = Math.round((state.readiness_score / 100) * 360)
  const leadTopic = state.research_topics[0]
  const leadPublication = state.publications[0]

  // Categorized Notification & Reminder System (Requirement F)
  const categorizedReminders = [
    ...activeMilestones.map((m) => ({
      id: `ms-${m.id}`,
      category: m.meta.toLowerCase().includes("revision")
        ? "Revision Deadlines"
        : m.meta.toLowerCase().includes("publication")
          ? "Publication Requirements"
          : m.title.toLowerCase().includes("ethics")
            ? "Ethics Requirements"
            : "Research Deadlines",
      title: m.title,
      detail: `${m.month} ${m.date} · ${m.meta}`,
      nav: "Milestones",
      tone: m.status === "Priority" ? "amber" : "blue",
    })),
    ...pendingConsultations.map((c) => ({
      id: `cons-${c.id}`,
      category: "Adviser Consultations",
      title: `Follow-up: ${c.topic}`,
      detail: `${c.adviser_name} · ${c.follow_up}`,
      nav: "Adviser Collaboration",
      tone: "blue",
    })),
    ...state.feedback
      .filter((f) => !f.acknowledged)
      .map((f) => ({
        id: `fb-${f.id}`,
        category: "Revision Deadlines",
        title: `Adviser feedback from ${f.adviser_name}`,
        detail: `${f.section} · Action required`,
        nav: "Adviser Collaboration",
        tone: "amber",
      })),
    ...state.publications
      .filter((p) => p.status === "Drafting" || p.status === "Internal Review")
      .map((p) => ({
        id: `pub-${p.id}`,
        category: "Manuscript Submission",
        title: `Prepare submission: ${p.title}`,
        detail: `${p.journal} · Target ${p.target_date}`,
        nav: "Publications",
        tone: "blue",
      })),
  ]

  const reminderCategories = [
    "All",
    "Research Deadlines",
    "Adviser Consultations",
    "Ethics Requirements",
    "Manuscript Submission",
    "Revision Deadlines",
    "Publication Requirements",
  ]

  const filteredReminders =
    reminderFilter === "All"
      ? categorizedReminders
      : categorizedReminders.filter((r) => r.category === reminderFilter)

  // Pending tasks for Student Dashboard (Requirement A)
  const pendingTasks = [
    ...activeMilestones.slice(0, 2).map((m) => ({
      id: `t-m-${m.id}`,
      label: m.title,
      tag: `${m.month} ${m.date}`,
      nav: "Milestones",
    })),
    ...state.feedback
      .filter((f) => !f.acknowledged)
      .slice(0, 2)
      .map((f) => ({
        id: `t-f-${f.id}`,
        label: `Review ${f.adviser_name}'s feedback (${f.section})`,
        tag: "Feedback",
        nav: "Adviser Collaboration",
      })),
    ...pendingConsultations.slice(0, 1).map((c) => ({
      id: `t-c-${c.id}`,
      label: c.follow_up,
      tag: "Follow-up",
      nav: "Adviser Collaboration",
    })),
  ]

  // Global search index
  const searchResults = (() => {
    const q = searchQuery.trim().toLowerCase()
    const items: { label: string; category: string; nav: string }[] = [
      ...visibleNavItems.map((n) => ({
        label: n.label,
        category: "Workspace",
        nav: n.label,
      })),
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
        category: m.completed
          ? "Milestone · Completed"
          : `Milestone · ${m.status}`,
        nav: "Milestones",
      })),
      ...state.resources.map((r) => ({
        label: r.title,
        category: `Resource · ${r.category}`,
        nav: "Resource Repository",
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
    ]
    if (!q) return items.slice(0, 8)
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    )
  })()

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
        className={`fixed inset-y-0 left-0 z-40 w-64 overflow-y-auto border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          mobileNav ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex min-h-full flex-col px-4 py-5">
          <div className="flex items-center gap-3 px-2 pb-6">
            <div className="logo-mark relative flex size-11 items-center justify-center overflow-hidden rounded-xl bg-blue-950 text-white shadow-lg shadow-blue-950/20">
              <span className="relative z-10 font-display text-lg font-extrabold tracking-tight">
                GR
              </span>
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

          <nav className="space-y-4">
            {([
              "Overview",
              "Research & Publication",
              "Support & Resources",
              "Administration",
            ] as const).map((sectionName) => {
              const sectionItems = visibleNavItems.filter(
                (item) => item.section === sectionName,
              )
              if (sectionItems.length === 0) return null
              return (
                <div key={sectionName}>
                  <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    {sectionName}
                  </div>
                  <div className="space-y-1">
                    {sectionItems.map((item) => (
                      <Action
                        key={item.label}
                        onClick={() => {
                          setActiveNav(item.label)
                          setMobileNav(false)
                        }}
                        className={`group flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-semibold transition-all ${
                          activeNav === item.label
                            ? "bg-blue-950 text-white shadow-md shadow-blue-950/15"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                        }`}
                      >
                        <Icon
                          name={item.icon}
                          className={`size-[18px] shrink-0 transition-colors ${
                            activeNav === item.label
                              ? "text-amber-300"
                              : "text-slate-400 group-hover:text-blue-700"
                          }`}
                        />
                        <span className="truncate">
                          {isFaculty && item.facultyLabel
                            ? item.facultyLabel
                            : item.label}
                        </span>
                        {item.label === "Adviser Collaboration" &&
                          pendingFeedbackCount > 0 && (
                            <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                              {pendingFeedbackCount}
                            </span>
                          )}
                      </Action>
                    ))}
                  </div>
                </div>
              )
            })}
          </nav>

          <div className="mt-auto pt-5">
            <div className="mb-3 rounded-2xl bg-blue-50 p-3.5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold text-blue-950">
                <Icon name="shield" className="size-4 text-blue-700" />
                {state.strict_privacy
                  ? "Data protection active"
                  : "Standard access"}
              </div>
              <div className="text-[11px] leading-4 text-slate-500">
                Role:{" "}
                <strong className="text-slate-700">{state.user.role}</strong>
              </div>
              <Action
                onClick={() => setActivePanel("privacy")}
                className="mt-2 flex items-center gap-1 text-[11px] font-bold text-blue-700"
              >
                Privacy controls <Icon name="arrow" className="size-3" />
              </Action>
            </div>
            <Action
              onClick={openSettings}
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              <Icon name="settings" className="size-[18px] text-slate-400" />{" "}
              Settings & Profile
            </Action>
            <div className="mt-3 flex items-center gap-3 border-t border-slate-100 px-2 pt-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-extrabold text-amber-950">
                {state.user.initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">
                  {state.user.full_name}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {state.user.role}
                </div>
              </div>
              <Action
                label="Sign out"
                onClick={() => {
                  setStoredToken(null)
                  setTargetStudentId(null)
                  setSupervisedStudentEmail(null)
                  clearLocalSessionEmail()
                  setBackendConnected(false)
                  setActivePanel(null)
                  setMobileNav(false)
                  setActiveNav("Dashboard")
                  setIsAuthenticated(false)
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
            label="Search GRPMIS"
            onClick={() => setActivePanel("search")}
            className="mr-2 rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          >
            <Icon name="search" className="size-5" />
          </Action>
          <Action
            onClick={() => setActivePanel("search")}
            className="hidden min-w-0 items-center gap-3 rounded-xl bg-slate-100 px-3 py-2 md:flex md:w-72 xl:w-96"
          >
            <Icon name="search" className="size-4 text-slate-400" />
            <span className="truncate text-sm text-slate-400">
              Search topics, resources, manuscripts...
            </span>
            <span className="ml-auto rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
              Ctrl K
            </span>
          </Action>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-900 md:inline-flex">
              Role: {state.user.role}
            </span>
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold sm:inline-flex ${
                backendConnected
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  backendConnected ? "bg-emerald-500" : "bg-blue-500"
                }`}
              />
              {backendConnected ? "API Synced" : "Local Sync"}
            </span>
            <Action
              onClick={() => setActivePanel("notifications")}
              label="Notifications"
              className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
            >
              <Icon name="bell" className="size-5" />
              {!state.notifications_read && categorizedReminders.length > 0 && (
                <span className="absolute right-2 top-2 size-2 rounded-full border-2 border-white bg-amber-500" />
              )}
            </Action>
            <div className="mx-2 hidden h-7 w-px bg-slate-200 sm:block" />
            <div className="hidden text-right sm:block">
              <div className="text-xs font-bold text-slate-800">
                Academic Year 2026–2027
              </div>
              <div className="text-[10px] font-medium text-slate-400">
                {period === "This semester"
                  ? "First Semester"
                  : "Full Academic Year"}
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] px-5 py-7 md:px-8 lg:py-9">
          {/* Page Header */}
          <section className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
                {activeNav === "Dashboard"
                  ? "Student Research Dashboard"
                  : activeNav === "Admin Dashboard"
                    ? "Faculty Research Management"
                    : "GRPMIS Workspace"}
              </div>
              <div className="font-display text-3xl font-extrabold tracking-tight text-slate-950 md:text-4xl">
                {activeNav === "Dashboard" || activeNav === "Admin Dashboard"
                  ? `Welcome, ${state.user.full_name}.`
                  : isFaculty && currentNavMeta.facultyLabel
                    ? currentNavMeta.facultyLabel
                    : activeNav}
              </div>
              <div className="mt-2 text-sm text-slate-500 md:text-base">
                {isFaculty && currentNavMeta.facultySubtitle
                  ? currentNavMeta.facultySubtitle
                  : currentNavMeta.subtitle}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Action
                onClick={() => {
                  const next =
                    period === "This semester"
                      ? "Academic year"
                      : "This semester"
                  setPeriod(next)
                  flash(`Viewing ${next.toLowerCase()} schedule`)
                }}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 shadow-sm hover:border-slate-300"
              >
                <Icon name="calendar" className="size-4" /> {period}{" "}
                <span className="text-slate-300">⌄</span>
              </Action>
              {isFaculty ? (
                <Action
                  onClick={() => setActiveNav("Adviser Collaboration")}
                  className="flex items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/20 hover:bg-blue-900"
                >
                  <Icon name="plus" className="size-4 text-amber-300" /> Log
                  adviser feedback
                </Action>
              ) : (
                <Action
                  onClick={() => setActivePanel("progress")}
                  className="flex items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/20 hover:bg-blue-900"
                >
                  <Icon name="plus" className="size-4 text-amber-300" /> Record
                  progress
                </Action>
              )}
            </div>
          </section>

          {/* Faculty Cross-Account Supervised Student Switcher */}
          {isFaculty &&
            [
              "My Research",
              "Publications",
              "Milestones",
              "Adviser Collaboration",
              "Reports",
            ].includes(activeNav) && (
              <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-blue-200 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-950 text-amber-300">
                    <Icon name="people" className="size-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                      Synced Graduate Student Workspace
                    </div>
                    <div className="text-xs text-slate-500">
                      Changes here sync directly to the selected graduate student&apos;s account.
                    </div>
                  </div>
                </div>
                <select
                  value={supervisedStudentEmail ?? ""}
                  onChange={(e) => {
                    const email = e.target.value
                    const target = state.managed_users.find(
                      (u) => u.email.toLowerCase() === email.toLowerCase(),
                    )
                    if (target) {
                      selectSupervisedStudent(target.email, target.id)
                      flash(`Now supervising ${target.full_name}`)
                    }
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                >
                  {state.managed_users
                    .filter((u) => u.role === "Graduate Student")
                    .map((student) => (
                      <option key={student.email} value={student.email}>
                        {student.full_name} ({student.email}) — {student.research_progress}%
                      </option>
                    ))}
                </select>
              </div>
            )}

          {/* A. Student Dashboard */}
          {activeNav === "Dashboard" && (
            <>
              {/* Active Project Banner */}
              {leadTopic ? (
                <div className="surface-card relative mb-6 overflow-hidden rounded-2xl p-6">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-950 via-blue-600 to-amber-400" />
                  <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-800">
                          {leadTopic.category}
                        </span>
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">
                          Stage: {leadTopic.phase}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                          {leadTopic.ethics_code}
                        </span>
                      </div>
                      <h2 className="mt-2.5 font-display text-lg font-extrabold leading-snug text-slate-950 md:text-xl">
                        {leadTopic.title}
                      </h2>
                      <div className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Assigned Adviser
                          </span>
                          <div className="mt-0.5 font-semibold text-slate-800">
                            {leadTopic.adviser}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Program Track
                          </span>
                          <div className="mt-0.5 truncate font-semibold text-slate-800">
                            {state.user.program}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Study Completion
                          </span>
                          <div className="mt-0.5 font-bold tabular-nums text-blue-900">
                            {leadTopic.progress}% complete
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Action
                        onClick={() => setActiveNav("Resource Repository")}
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        Resource Repository
                      </Action>
                      <Action
                        onClick={() => setActiveNav("My Research")}
                        className="rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-950/15 transition hover:bg-blue-900"
                      >
                        Open Research Tracker
                      </Action>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="surface-card relative mb-6 overflow-hidden rounded-2xl p-6">
                  <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-950 via-blue-600 to-amber-400" />
                  <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                        New Researcher Workspace
                      </div>
                      <h2 className="mt-1 font-display text-lg font-extrabold text-slate-950">
                        No research topic registered yet
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Start by registering your thesis or research topic and adding your first chapter stage.
                      </p>
                    </div>
                    <Action
                      onClick={() => setActiveNav("My Research")}
                      className="flex shrink-0 items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-900"
                    >
                      <Icon name="plus" className="size-4 text-amber-300" />
                      Register research topic
                    </Action>
                  </div>
                </div>
              )}

              <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    icon: "research" as IconName,
                    label: "Research progress",
                    value: `${state.research_progress}%`,
                    note: `${state.research_topics.length} active studies`,
                    color: "blue",
                    targetNav: "My Research",
                  },
                  {
                    icon: "milestone" as IconName,
                    label: "Milestones",
                    value: `${completedMilestonesCount}/${state.milestones.length}`,
                    note: `${activeMilestones.length} upcoming deadlines`,
                    color: "amber",
                    targetNav: "Milestones",
                  },
                  {
                    icon: "publication" as IconName,
                    label: "Publication readiness",
                    value: `${state.readiness_score}%`,
                    note:
                      leadPublication?.status ??
                      `${state.publications.length} manuscripts`,
                    color: "emerald",
                    targetNav: "Publications",
                  },
                  {
                    icon: "people" as IconName,
                    label: "Pending tasks & feedback",
                    value: `${pendingTasks.length}`,
                    note: `${pendingFeedbackCount} adviser review(s)`,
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
                    <div className="mt-5 text-xs font-semibold text-slate-500">
                      {stat.label}
                    </div>
                    <div className="mt-1 flex items-end gap-2">
                      <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums text-slate-950">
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
                          Research progress tracker
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          {state.user.program}
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("My Research")}
                        className="flex items-center gap-1 text-xs font-bold text-blue-700"
                      >
                        Full tracker <Icon name="arrow" className="size-3.5" />
                      </Action>
                    </div>
                    <div className="space-y-4">
                      {state.progress_items.map((item) => (
                        <div key={item.id}>
                          <div className="mb-1.5 flex items-center gap-3">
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
                            <div className="text-xs font-bold text-slate-400">
                              {item.value}%
                            </div>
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

                  {/* Pending Tasks & Reminders */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Pending tasks & notifications
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Immediate action items across deadlines, feedback, and
                          follow-ups
                        </div>
                      </div>
                      <Action
                        onClick={() => setActivePanel("notifications")}
                        className="text-xs font-bold text-blue-700"
                      >
                        All reminders ({categorizedReminders.length})
                      </Action>
                    </div>
                    <div className="space-y-2.5">
                      {pendingTasks.length === 0 ? (
                        <div className="rounded-xl bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
                          All pending tasks are complete!
                        </div>
                      ) : (
                        pendingTasks.map((task) => (
                          <Action
                            key={task.id}
                            onClick={() => setActiveNav(task.nav)}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 hover:border-blue-200 hover:bg-blue-50/40"
                          >
                            <span className="truncate text-xs font-bold text-slate-800">
                              {task.label}
                            </span>
                            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                              {task.tag}
                            </span>
                          </Action>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Recent Adviser Feedback Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Recent adviser feedback
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Latest comments and recommendations from your advisory
                          panel
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("Adviser Collaboration")}
                        className="flex items-center gap-1 text-xs font-bold text-blue-700"
                      >
                        Open thread <Icon name="arrow" className="size-3.5" />
                      </Action>
                    </div>
                    <div className="space-y-2.5">
                      {state.feedback.slice(0, 2).map((fb) => (
                        <Action
                          key={fb.id}
                          onClick={() => setActiveNav("Adviser Collaboration")}
                          className="group flex items-start gap-3.5 rounded-xl border border-slate-100 p-3.5 hover:border-blue-200 hover:bg-blue-50/40"
                        >
                          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-extrabold text-blue-800">
                            {fb.adviser_initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-slate-800">
                                {fb.adviser_name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {fb.time_label}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  fb.acknowledged
                                    ? "bg-emerald-100 text-emerald-700"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {fb.acknowledged ? "Reviewed" : "Pending"}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                              {fb.comment}
                            </p>
                          </div>
                          <Icon
                            name="arrow"
                            className="mt-1 size-4 shrink-0 text-slate-300 group-hover:text-blue-700"
                          />
                        </Action>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-6">
                  {/* Publication Status Card */}
                  <div className="publication-card relative overflow-hidden rounded-2xl bg-blue-950 p-6 text-white shadow-xl shadow-blue-950/15">
                    <div className="relative">
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                          <Icon name="publication" className="size-5" />
                        </div>
                        <div className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                          {leadPublication?.status ?? "Good standing"}
                        </div>
                      </div>
                      <div className="font-display text-lg font-extrabold">
                        Publication status & readiness
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs leading-5 text-blue-200">
                        {leadPublication
                          ? `${leadPublication.title} · ${leadPublication.journal}`
                          : "Your manuscript is progressing toward journal submission."}
                      </div>
                      <div className="mt-5 flex items-center gap-5">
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
                              <span className="text-xs text-blue-300">
                                /100
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="text-blue-100">
                            Review:{" "}
                            <strong>
                              {leadPublication?.review_status || "Pending"}
                            </strong>
                          </div>
                          <div className="text-blue-100">
                            Revision:{" "}
                            <strong>
                              {leadPublication?.revision_status || "None"}
                            </strong>
                          </div>
                          <div className="text-blue-200">
                            {state.publications.length} manuscripts tracked
                          </div>
                        </div>
                      </div>
                      <Action
                        onClick={() => setActiveNav("Publications")}
                        className="mt-5 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-950 hover:bg-blue-50"
                      >
                        Manage publications{" "}
                        <Icon name="arrow" className="size-4" />
                      </Action>
                    </div>
                  </div>

                  {/* Upcoming Deadlines & Milestones */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <div className="font-display text-lg font-extrabold text-slate-950">
                          Upcoming deadlines & milestones
                        </div>
                        <div className="mt-1 text-xs text-slate-400">
                          Click a milestone to toggle completion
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
                      {state.milestones
                        .filter((m) =>
                          period === "This semester"
                            ? ["AUG", "SEP", "OCT", "NOV", "DEC"].includes(
                                m.month.toUpperCase(),
                              )
                            : true,
                        )
                        .slice(0, 5)
                        .map((item) => (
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
                                  item.completed
                                    ? "text-slate-400 line-through"
                                    : "text-slate-800"
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="mt-1 flex items-center gap-1 text-[10px] font-medium text-slate-400">
                                <Icon name="calendar" className="size-3" />{" "}
                                {item.meta}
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
              facultyMode={isFaculty}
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
              facultyMode={isFaculty}
              onCreatePublication={handleCreatePublication}
              onUpdatePublication={handleUpdatePublication}
              onDeletePublication={handleDeletePublication}
            />
          )}

          {activeNav === "Milestones" && (
            <MilestonesView
              milestones={state.milestones}
              onCreateMilestone={handleCreateMilestone}
              onUpdateMilestone={handleUpdateMilestone}
              onToggleMilestone={handleToggleMilestone}
              onDeleteMilestone={handleDeleteMilestone}
            />
          )}

          {activeNav === "Adviser Collaboration" && (
            <CollaborationView
              feedback={state.feedback}
              consultations={state.consultations}
              assignedAdviser={leadTopic?.adviser ?? "Dr. Roberto Reyes"}
              onAssignAdviser={handleAssignAdviser}
              onCreateFeedback={handleCreateFeedback}
              onAcknowledgeFeedback={handleAcknowledgeFeedback}
              onReplyFeedback={handleReplyFeedback}
              onDeleteFeedback={handleDeleteFeedback}
              onCreateConsultation={handleCreateConsultation}
              onToggleConsultation={handleToggleConsultation}
              onDeleteConsultation={handleDeleteConsultation}
            />
          )}

          {activeNav === "Resource Repository" && (
            <ResourcesView
              resources={state.resources}
              canManage={
                canManageUsers(state.user.role) ||
                state.user.role === "Faculty Adviser"
              }
              onCreateResource={handleCreateResource}
              onUpdateResource={handleUpdateResource}
              onDeleteResource={handleDeleteResource}
            />
          )}

          {activeNav === "Reports" && (
            <ReportsView
              state={state}
              onGenerateReport={handleGenerateReport}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {activeNav === "Admin Dashboard" && hasAdminAccess && (
            <AdminDashboardView
              state={state}
              onUpdateStudent={handleUpdateManagedUser}
              onGenerateAdminReport={handleGenerateReport}
              onSubmitEvaluation={handleCreateEvaluation}
            />
          )}

          {activeNav === "Access Management" && hasUserManagerAccess && (
            <AccessManagementView
              currentRole={state.user.role}
              users={state.managed_users}
              onCreateUser={handleCreateManagedUser}
              onUpdateUser={handleUpdateManagedUser}
              onDeleteUser={handleDeleteManagedUser}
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
                syncState(imported)
                setAuditLog(
                  appendAuditLog(
                    "Restored workspace from JSON backup",
                    "System Functions",
                  ),
                )
                flash("Workspace restored from JSON backup")
              }}
              onExportSuccess={(msg) => {
                setAuditLog(appendAuditLog(msg, "System Functions"))
                flash(msg)
              }}
            />
          )}

          <footer className="mt-10 flex flex-col justify-between gap-2 border-t border-slate-200 py-5 text-[10px] text-slate-400 sm:flex-row">
            <span>GRPMIS · Carlos Hilado Memorial State University</span>
            <span>
              Supporting research progress, mentorship, resource access, and
              publication readiness.
            </span>
          </footer>
        </div>
      </main>

      {/* Global Search Modal */}
      {activePanel === "search" && (
        <Modal
          title="Search GRPMIS"
          description="Search across research topics, publications, resources, milestones, feedback, and reports."
          onClose={() => {
            setActivePanel(null)
            setSearchQuery("")
          }}
        >
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a title, journal, resource, adviser, or milestone..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100"
          />
          <div className="mt-5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {searchQuery
              ? `Matches (${searchResults.length})`
              : "Quick destinations"}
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
                    setActiveNav(result.nav)
                    setActivePanel(null)
                    setSearchQuery("")
                  }}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3 hover:border-blue-200 hover:bg-blue-50"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-800">
                      {result.label}
                    </div>
                    <div className="text-[11px] font-medium text-slate-400">
                      {result.category}
                    </div>
                  </div>
                  <Icon
                    name="arrow"
                    className="size-4 shrink-0 text-slate-400"
                  />
                </Action>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* F. Notification and Reminder System Modal */}
      {activePanel === "notifications" && (
        <Modal
          wide
          title="Notification & Reminder System"
          description="Reminders across research deadlines, adviser consultations, ethics, manuscript submissions, and revisions."
          onClose={() => setActivePanel(null)}
        >
          <div className="mb-4 flex flex-wrap gap-1.5">
            {reminderCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setReminderFilter(cat)}
                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                  reminderFilter === cat
                    ? "bg-blue-950 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="max-h-80 space-y-2.5 overflow-y-auto">
            {filteredReminders.length === 0 ? (
              <div className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                No active reminders in this category.
              </div>
            ) : (
              filteredReminders.map((rem) => (
                <Action
                  key={rem.id}
                  onClick={() => {
                    setActiveNav(rem.nav)
                    setActivePanel(null)
                  }}
                  className={`rounded-xl border p-3.5 transition ${
                    rem.tone === "amber"
                      ? "border-amber-200 bg-amber-50 hover:bg-amber-100/70"
                      : "border-blue-100 bg-blue-50 hover:bg-blue-100/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800">
                      {rem.category}
                    </span>
                    <Icon name="arrow" className="size-3.5 text-slate-400" />
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {rem.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {rem.detail}
                  </div>
                </Action>
              ))
            )}
          </div>
          <Action
            onClick={() =>
              handleSavePreferences(
                { notifications_read: true },
                "All reminders marked as read",
              )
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
                setState((prev) => ({
                  ...prev,
                  strict_privacy: !prev.strict_privacy,
                }))
              }
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
            >
              <div>
                <div className="text-sm font-bold text-slate-800">
                  Restricted research access
                </div>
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
              Research records follow institutional retention, access-control,
              and consent requirements.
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
          description="Update your graduate researcher profile, role, notification preferences, or workspace data."
          onClose={() => setActivePanel(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSaveProfile({
                full_name: draftName,
                program: draftProgram,
              })
            }}
            className="space-y-4"
          >
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Full name
              </span>
              <input
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
              <div className="text-[11px] font-bold text-slate-500">
                Assigned Account Role
              </div>
              <div className="mt-0.5 text-sm font-bold text-blue-950">
                {state.user.role}
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Academic program
              </span>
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
                <div className="text-sm font-bold text-slate-800">
                  Email progress reminders
                </div>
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
                    const fresh = resetLocalState(state.user.email)
                    setState(fresh)
                    setActivePanel(null)
                    flash("Demo workspace data reset to defaults")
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
              {
                label: "Data collection activity completed",
                increase: 5,
                keyword: "collection",
              },
              {
                label: "Data analysis milestone completed",
                increase: 8,
                keyword: "analysis",
              },
              {
                label: "Manuscript revision approved by adviser",
                increase: 10,
                keyword: "manuscript",
              },
            ].map((entry) => {
              const matched = state.progress_items.find((p) =>
                p.label.toLowerCase().includes(entry.keyword),
              )
              return (
                <Action
                  key={entry.label}
                  onClick={() =>
                    handleRecordProgress(
                      entry.label,
                      entry.increase,
                      matched?.id,
                    )
                  }
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                >
                  <div>
                    <div>{entry.label}</div>
                    {matched && (
                      <div className="mt-0.5 text-[11px] font-medium text-slate-400">
                        Updates: {matched.label} ({matched.value}%)
                      </div>
                    )}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                    +{entry.increase}%
                  </span>
                </Action>
              )
            })}
          </div>
          <Action
            onClick={() => {
              setActivePanel(null)
              setActiveNav("My Research")
            }}
            className="mt-4 rounded-xl bg-slate-100 px-4 py-3 text-center text-xs font-bold text-blue-800 hover:bg-blue-50"
          >
            Open full My Research tracker & topic registry →
          </Action>
        </Modal>
      )}
    </div>
  )
}
