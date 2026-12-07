/**
 * Local persistent fallback store for GRPMIS.
 * Ensures 100% full CRUD functionality and persistence even when running without the Python API.
 */
import type { DashboardState, SystemRole } from "../api/grpmis"

const STORAGE_KEY = "grpmis_local_state_v4"
const ACCOUNTS_STORAGE_KEY = "grpmis_local_accounts_v1"
const SESSION_EMAIL_KEY = "grpmis_local_session_email_v1"
const SHARED_RESOURCES_KEY = "grpmis_shared_resources_v1"
const SHARED_EVALUATIONS_KEY = "grpmis_shared_evaluations_v1"
const AUDIT_STORAGE_KEY = "grpmis_audit_log_v1"

export interface LocalAccount {
  email: string
  password: string
  full_name: string
  role: string
  program: string
}

export const DEFAULT_ACCOUNTS: LocalAccount[] = [
  {
    email: "jhey.ebro@chmsu.edu.ph",
    password: "Chmsu@2026",
    full_name: "Jhey Ree Ebro",
    role: "Graduate Student",
    program: "Master of Science in Education · Thesis Track",
  },
  {
    email: "mc.villanueva@chmsu.edu.ph",
    password: "Chmsu@2026",
    full_name: "Maria Clarisse Villanueva",
    role: "Graduate Student",
    program: "Master of Science in Information Technology · Thesis Track",
  },
  {
    email: "roberto.reyes@chmsu.edu.ph",
    password: "Adviser@2026",
    full_name: "Dr. Roberto Reyes",
    role: "Faculty Adviser",
    program: "College of Education · Graduate Faculty",
  },
]

const ALLOWED_LOCAL_ROLES = new Set(["Graduate Student", "Faculty Adviser"])

function stateKeyForEmail(email?: string): string {
  if (!email) return STORAGE_KEY
  return `${STORAGE_KEY}_${email.trim().toLowerCase()}`
}

export function loadLocalAccounts(): LocalAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LocalAccount[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Effectively delete any non-Faculty / non-Graduate Student accounts
        const filtered = parsed.filter((a) => ALLOWED_LOCAL_ROLES.has(a.role))
        const map = new Map(filtered.map((a) => [a.email.toLowerCase(), a]))
        for (const def of DEFAULT_ACCOUNTS) {
          if (!map.has(def.email.toLowerCase())) {
            map.set(def.email.toLowerCase(), def)
          }
        }
        const cleaned = Array.from(map.values())
        saveLocalAccounts(cleaned)
        return cleaned
      }
    }
  } catch {
    // ignore
  }
  window.localStorage.setItem(
    ACCOUNTS_STORAGE_KEY,
    JSON.stringify(DEFAULT_ACCOUNTS),
  )
  return [...DEFAULT_ACCOUNTS]
}

export function saveLocalAccounts(accounts: LocalAccount[]): void {
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts))
  } catch {
    // ignore
  }
}

export function authenticateLocalAccount(
  email: string,
  password: string,
): LocalAccount {
  const cleanEmail = email.trim().toLowerCase()
  const accounts = loadLocalAccounts()
  const match = accounts.find((a) => a.email.toLowerCase() === cleanEmail)
  if (!match || match.password !== password) {
    throw new Error("Invalid institutional email or password.")
  }
  window.localStorage.setItem(SESSION_EMAIL_KEY, match.email)
  return match
}

export function registerLocalAccount(payload: {
  full_name: string
  email: string
  password: string
  role: string
  program: string
}): LocalAccount {
  const cleanEmail = payload.email.trim().toLowerCase()
  const accounts = loadLocalAccounts()
  if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
    throw new Error("An account with this institutional email already exists.")
  }
  const newAccount: LocalAccount = {
    email: cleanEmail,
    password: payload.password,
    full_name: payload.full_name.trim(),
    role: payload.role || "Graduate Student",
    program:
      payload.program.trim() || "Master of Science in Education · Thesis Track",
  }
  saveLocalAccounts([...accounts, newAccount])
  window.localStorage.setItem(SESSION_EMAIL_KEY, newAccount.email)
  return newAccount
}

export function getLocalSessionEmail(): string | null {
  return window.localStorage.getItem(SESSION_EMAIL_KEY)
}

export function clearLocalSessionEmail(): void {
  window.localStorage.removeItem(SESSION_EMAIL_KEY)
}

export interface AuditEntry {
  id: number
  action: string
  module: string
  timestamp: string
}

export const READINESS_CHECK_LABELS = [
  "Target journal scope & audience confirmed",
  "Ethics clearance & participant consent attached",
  "Manuscript formatting & citations reviewed (APA 7th)",
  "Similarity / plagiarism screening passed (<15%)",
  "Authorship & conflict-of-interest declarations signed",
]

export const RESEARCH_LIFECYCLE_PHASES = [
  "Proposal",
  "Adviser Review",
  "Ethics Review",
  "Data Collection",
  "Data Analysis",
  "Manuscript Preparation",
  "Research Completion",
]

export const RESOURCE_CATEGORIES = [
  "Research Guidelines",
  "Research Templates",
  "Publication Guidelines",
  "Institutional Research Policies",
  "Research Forms",
  "Relevant Learning Materials",
]

export function canAccessAdminDashboard(role: string): boolean {
  return role === "Faculty Adviser"
}

export function canManageUsers(role: string): boolean {
  return role === "Faculty Adviser"
}

export function getRolePermissions(role: SystemRole): string[] {
  switch (role) {
    case "Graduate Student":
      return [
        "View & update own Student Dashboard and Research Progress Tracker",
        "Manage personal manuscripts, submission dates, and readiness checklists",
        "Record adviser consultations, feedback replies, and follow-up activities",
        "Download templates, forms, and policies from Research Resource Repository",
      ]
    case "Faculty Adviser":
      return [
        "Monitor assigned advisees' research progress and completion milestones",
        "Review manuscripts, log consultation records, and issue section feedback",
        "Access Faculty Monitoring Dashboard, cohort reports, and pilot evaluations",
        "Manage graduate student & faculty accounts and publish research resources",
      ]
  }
}

export function deriveInitials(name: string): string {
  const parts = name.replace(/\./g, " ").split(/\s+/).filter(Boolean)
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "GR"
  )
}

export function deriveNameFromEmail(
  email: string,
): { full_name: string; initials: string } {
  const local = email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim()
  const parts = local
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
  const full_name = parts.length ? parts.join(" ") : "Graduate Researcher"
  return { full_name, initials: deriveInitials(full_name) }
}

export function createSeedState(
  email = "jhey.ebro@chmsu.edu.ph",
  overrides?: { full_name?: string; role?: string; program?: string },
): DashboardState {
  const cleanEmail = email.trim().toLowerCase()
  const known = DEFAULT_ACCOUNTS.find(
    (a) => a.email.toLowerCase() === cleanEmail,
  )
  const full_name =
    overrides?.full_name?.trim() ||
    known?.full_name ||
    deriveNameFromEmail(cleanEmail).full_name
  const initials = deriveInitials(full_name)
  const role = overrides?.role || known?.role || "Graduate Student"
  const program =
    overrides?.program ||
    known?.program ||
    "Master of Science in Education · Thesis Track"

  return {
    user: {
      id: 1,
      email: cleanEmail,
      full_name,
      initials,
      role,
      program,
    },
    research_progress: 71,
    readiness_score: 75,
    feedback_reviewed: false,
    strict_privacy: true,
    email_updates: true,
    notifications_read: false,
    progress_items: [
      {
        id: 1,
        label: "Research Proposal Status",
        value: 100,
        status: "Complete",
        tone: "emerald",
      },
      {
        id: 2,
        label: "Adviser Review & Endorsement",
        value: 100,
        status: "Complete",
        tone: "emerald",
      },
      {
        id: 3,
        label: "Ethics Review Status (REC)",
        value: 100,
        status: "Complete",
        tone: "emerald",
      },
      {
        id: 4,
        label: "Data Collection Status",
        value: 76,
        status: "In progress",
        tone: "blue",
      },
      {
        id: 5,
        label: "Data Analysis Status",
        value: 58,
        status: "In progress",
        tone: "blue",
      },
      {
        id: 6,
        label: "Manuscript Preparation",
        value: 45,
        status: "In progress",
        tone: "amber",
      },
      {
        id: 7,
        label: "Research Completion & Defense",
        value: 20,
        status: "In progress",
        tone: "amber",
      },
    ],
    research_topics: [
      {
        id: 1,
        title:
          "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
        category: "Thesis",
        adviser: "Dr. Roberto Reyes",
        ethics_code: "CHMSU-REC-2026-041",
        abstract:
          "Investigates the impact of structured digital scaffolding modules on non-routine mathematical problem-solving proficiency among 180 pre-service educators across three state university campuses using a quasi-experimental pretest-posttest design.",
        phase: "Data Collection",
        progress: 76,
        updated_at: "2026-12-03 10:15",
      },
      {
        id: 2,
        title:
          "Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas",
        category: "Action Research",
        adviser: "Dr. Andrea Lim",
        ethics_code: "CHMSU-REC-2026-089",
        abstract:
          "Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries to inform CHMSU open-science policy.",
        phase: "Data Analysis",
        progress: 64,
        updated_at: "2026-12-01 16:40",
      },
      {
        id: 3,
        title:
          "Formative AI-Assisted Feedback Loops in Graduate Academic Writing Seminars",
        category: "Institutional Study",
        adviser: "Prof. Miguel Santos",
        ethics_code: "CHMSU-REC-2026-112",
        abstract:
          "Explores how rubric-aligned formative feedback interventions affect literature synthesis quality, citation accuracy, and academic integrity awareness among first-year graduate students.",
        phase: "Ethics Review",
        progress: 42,
        updated_at: "2026-11-29 11:20",
      },
      {
        id: 4,
        title:
          "Baseline Assessment of Research Mentorship Satisfaction in State University Graduate Programs",
        category: "Capstone",
        adviser: "Dr. Roberto Reyes",
        ethics_code: "CHMSU-REC-2025-214",
        abstract:
          "Completed descriptive-correlational study identifying key adviser communication practices that significantly predict on-time thesis completion rates.",
        phase: "Research Completion",
        progress: 100,
        updated_at: "2026-09-18 15:05",
      },
    ],
    publications: [
      {
        id: 1,
        title:
          "Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms",
        journal: "Philippine Journal of Educational Measurement & Research",
        authors: `${full_name}, R. Reyes`,
        manuscript_type: "Journal Article",
        status: "Under Peer Review",
        target_date: "2026-12-18",
        submission_date: "2026-11-12",
        review_status: "External Peer Review (2 Reviewers)",
        revision_status: "Minor Revision Pending",
        publication_date: "",
        doi: "10.5281/pjemr.2026.0142",
        checks: [true, true, true, true, true],
      },
      {
        id: 2,
        title:
          "Designing Privacy-Preserving Graduate Research Dashboards for State Universities",
        journal: "ASEAN Higher Education Technology Conference 2026",
        authors: `${full_name}, A. Lim`,
        manuscript_type: "Conference Paper",
        status: "Internal Review",
        target_date: "2027-01-25",
        submission_date: "",
        review_status: "Adviser Pre-Submission Screening",
        revision_status: "Formatting Check",
        publication_date: "",
        doi: "",
        checks: [true, true, true, true, false],
      },
      {
        id: 3,
        title:
          "Open-Access Metadata Standards for Regional Graduate Thesis Repositories",
        journal: "Journal of Philippine Librarianship & Information Studies",
        authors: `${full_name}, A. Lim, M. Santos`,
        manuscript_type: "Journal Article",
        status: "Drafting",
        target_date: "2027-03-10",
        submission_date: "",
        review_status: "Not yet submitted",
        revision_status: "None",
        publication_date: "",
        doi: "",
        checks: [true, true, false, false, false],
      },
      {
        id: 4,
        title:
          "Mentorship Communication Patterns and Thesis Completion Outcomes in Public HEIs",
        journal: "CHMSU Graduate Research Journal (Vol. 14, Issue 2)",
        authors: `${full_name}, R. Reyes`,
        manuscript_type: "Journal Article",
        status: "Published",
        target_date: "2026-08-30",
        submission_date: "2026-05-14",
        review_status: "Accepted & Proofed",
        revision_status: "Completed",
        publication_date: "2026-08-30",
        doi: "10.5281/chmsu.grj.2026.1402",
        checks: [true, true, true, true, true],
      },
    ],
    milestones: [
      {
        id: 1,
        date: "12",
        month: "SEP",
        title: "Thesis proposal defense approved",
        meta: "Passed with minor revisions · Panel A",
        status: "Scheduled",
        completed: true,
      },
      {
        id: 2,
        date: "28",
        month: "OCT",
        title: "REC ethics clearance certificate issued",
        meta: "Protocol CHMSU-REC-2026-041",
        status: "Priority",
        completed: true,
      },
      {
        id: 3,
        date: "18",
        month: "NOV",
        title: "Submit revised Chapter 3 methodology",
        meta: "Due in 3 days · Revision deadline",
        status: "Priority",
        completed: false,
      },
      {
        id: 4,
        date: "24",
        month: "NOV",
        title: "Adviser consultation & dataset audit",
        meta: "10:00 AM · Graduate Research Hub Room 204",
        status: "Scheduled",
        completed: false,
      },
      {
        id: 5,
        date: "06",
        month: "DEC",
        title: "Graduate research colloquium",
        meta: "15-minute oral presentation slot",
        status: "Upcoming",
        completed: false,
      },
      {
        id: 6,
        date: "14",
        month: "DEC",
        title: "PJEMR manuscript minor revision upload",
        meta: "Publication requirement · Due Dec 14",
        status: "Priority",
        completed: false,
      },
      {
        id: 7,
        date: "22",
        month: "JAN",
        title: "Pre-oral defense manuscript submission",
        meta: "Submit 4 bound copies to Graduate Office",
        status: "Priority",
        completed: false,
      },
    ],
    feedback: [
      {
        id: 1,
        adviser_name: "Dr. Roberto Reyes",
        adviser_initials: "DR",
        time_label: "2 hours ago",
        comment:
          "Strengthen the alignment between your conceptual framework diagram and the moderator variables presented in Table 4. The quasi-experimental dataset is progressing very well.",
        section: "Chapter 3 · Methodology",
        acknowledged: false,
        reply: "",
      },
      {
        id: 2,
        adviser_name: "Dr. Andrea Lim",
        adviser_initials: "AL",
        time_label: "Yesterday",
        comment:
          "Include the Cronbach's alpha reliability coefficients and pilot-test sample demographics in Appendix C prior to pre-oral routing.",
        section: "Instrument Validation",
        acknowledged: false,
        reply: "",
      },
      {
        id: 3,
        adviser_name: "Prof. Miguel Santos",
        adviser_initials: "MS",
        time_label: "3 days ago",
        comment:
          "Check normality assumptions using Shapiro-Wilk before running ANCOVA on the posttest scores; document effect sizes (partial eta squared).",
        section: "Chapter 4 · Statistical Plan",
        acknowledged: true,
        reply:
          "Completed Shapiro-Wilk diagnostics and added partial eta squared reporting to the analysis script.",
      },
      {
        id: 4,
        adviser_name: "Dr. Roberto Reyes",
        adviser_initials: "DR",
        time_label: "2 weeks ago",
        comment:
          "Literature synthesis in Section 2.3 is thorough. Add two recent 2025 ASEAN teacher-education citations to strengthen regional context.",
        section: "Chapter 2 · Literature Review",
        acknowledged: true,
        reply:
          "Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references.",
      },
    ],
    consultations: [
      {
        id: 1,
        adviser_name: "Dr. Roberto Reyes",
        date_label: "Nov 24, 2026 · 10:00 AM",
        modality: "In-Person · Graduate Research Hub",
        topic: "Chapter 3 Sampling & Conceptual Framework Alignment",
        notes:
          "Reviewed quasi-experimental group matching and verified instrument administration schedule.",
        follow_up:
          "Revise Table 4 moderator variables and re-upload Chapter 3 PDF.",
        completed: false,
      },
      {
        id: 2,
        adviser_name: "Prof. Miguel Santos",
        date_label: "Nov 10, 2026 · 2:00 PM",
        modality: "Online · Google Meet",
        topic: "ANCOVA Normality & Effect Size Diagnostics",
        notes:
          "Walked through SPSS/R scripts for Shapiro-Wilk and Levene's homogeneity checks.",
        follow_up: "Attach diagnostic appendix tables to Chapter 4 draft.",
        completed: true,
      },
    ],
    resources: [
      {
        id: 1,
        title: "CHMSU Graduate Thesis & Dissertation Formatting Manual",
        category: "Research Guidelines",
        file_type: "PDF Guide",
        description:
          "Official institutional style guide covering margins, pagination, preliminary pages, and APA 7th edition citations.",
        version: "v2026.2",
        updated_at: "2026-10-12",
        content_preview:
          "# CHMSU Graduate Thesis Formatting Standard\n- Margins: 1.5 in left, 1.0 in top/right/bottom\n- Font: Times New Roman 12pt or Public Sans 11pt\n- Citation Style: APA 7th Edition\n- Required Sections: Title Page, Approval Sheet, Abstract, Chapters 1-5, References, Appendices.",
      },
      {
        id: 2,
        title: "IMRaD & Thesis Proposal Manuscript Template",
        category: "Research Templates",
        file_type: "DOCX / MD",
        description:
          "Structured graduate proposal and IMRaD manuscript template with pre-formatted headings, abstract limits, and tables.",
        version: "v2026.1",
        updated_at: "2026-09-25",
        content_preview:
          "# Graduate Research Proposal Template\n## Chapter 1: Introduction\n- Background of the Study\n- Statement of the Problem\n- Conceptual Framework\n## Chapter 2: Review of Related Literature\n## Chapter 3: Methodology\n- Research Design, Respondents, Instrument Validity & Reliability, Ethical Considerations.",
      },
      {
        id: 3,
        title: "CHMSU Journal Submission & Peer-Review Guidelines",
        category: "Publication Guidelines",
        file_type: "PDF Guide",
        description:
          "Checklist for Scopus/CHED-recognized journal targeting, similarity thresholds (<15%), and peer-review response letters.",
        version: "v2026.1",
        updated_at: "2026-11-04",
        content_preview:
          "# Publication & Peer-Review Guidelines\n1. Verify target journal indexing (CHED / ASEAN Citation Index / Scopus).\n2. Ensure plagiarism similarity index is below 15%.\n3. Prepare itemized Response to Reviewers matrix for revisions.",
      },
      {
        id: 4,
        title: "Research Ethics Committee (REC) Protocol & Data Privacy Policy",
        category: "Institutional Research Policies",
        file_type: "Policy Doc",
        description:
          "University policy on human participant consent, anonymization, data retention, and Data Privacy Act (RA 10173) compliance.",
        version: "v2025.4",
        updated_at: "2026-08-19",
        content_preview:
          "# Institutional Research Ethics & Privacy Policy\n- All studies involving human participants require REC clearance prior to fieldwork.\n- Store informed consent forms securely and strip direct identifiers from analytic datasets.",
      },
      {
        id: 5,
        title: "REC Form 2A · Ethics Clearance & Adviser Endorsement Form",
        category: "Research Forms",
        file_type: "Fillable Form",
        description:
          "Official routing form required before proposal defense and ethics board evaluation.",
        version: "v2026.1",
        updated_at: "2026-10-01",
        content_preview:
          "# REC Form 2A — Ethics Clearance Application\n- Researcher Name:\n- Graduate Program:\n- Research Title:\n- Assigned Adviser Signature:\n- Attached Instruments & Consent Form Checklist.",
      },
      {
        id: 6,
        title: "Quantitative & Qualitative Data Analysis Workshop Pack",
        category: "Relevant Learning Materials",
        file_type: "Workshop Deck",
        description:
          "Applied reference covering Cronbach's alpha, Shapiro-Wilk tests, ANCOVA, and Braun & Clarke thematic coding.",
        version: "v2026.1",
        updated_at: "2026-11-18",
        content_preview:
          "# Graduate Data Analysis Reference\n- Reliability: Cronbach's alpha >= 0.70\n- Parametric tests: Verify normality (Shapiro-Wilk) and homogeneity (Levene).\n- Qualitative rigor: Member checking and inter-coder agreement.",
      },
    ],
    managed_users: [
      {
        id: 1,
        full_name,
        email: cleanEmail,
        role: "Graduate Student",
        program: "Master of Science in Education",
        active: true,
        research_progress: 71,
        research_stage: "Data Collection",
        publication_status: "Under Peer Review",
      },
      {
        id: 2,
        full_name: "Maria Clarisse Villanueva",
        email: "mc.villanueva@chmsu.edu.ph",
        role: "Graduate Student",
        program: "Master of Science in Information Technology",
        active: true,
        research_progress: 91,
        research_stage: "Manuscript Preparation",
        publication_status: "Accepted",
      },
      {
        id: 3,
        full_name: "Paolo Lorenzo Navarro",
        email: "pl.navarro@chmsu.edu.ph",
        role: "Graduate Student",
        program: "Master of Public Administration",
        active: true,
        research_progress: 58,
        research_stage: "Ethics Review",
        publication_status: "Drafting",
      },
      {
        id: 4,
        full_name: "Angela Mae Bautista",
        email: "am.bautista@chmsu.edu.ph",
        role: "Graduate Student",
        program: "Doctor of Philosophy in Education",
        active: true,
        research_progress: 100,
        research_stage: "Research Completion",
        publication_status: "Published",
      },
      {
        id: 5,
        full_name: "Dr. Roberto Reyes",
        email: "roberto.reyes@chmsu.edu.ph",
        role: "Faculty Adviser",
        program: "College of Education",
        active: true,
        research_progress: 100,
        research_stage: "Adviser Review",
        publication_status: "Published",
      },
      {
        id: 6,
        full_name: "Dr. Andrea Lim",
        email: "andrea.lim@chmsu.edu.ph",
        role: "Faculty Adviser",
        program: "Graduate Studies Faculty",
        active: true,
        research_progress: 100,
        research_stage: "Adviser Review",
        publication_status: "Published",
      },
    ],
    evaluations: [
      {
        id: 1,
        respondent_role: "Graduate Student",
        program: "Master of Science in Education",
        functionality: 5,
        usability: 5,
        accessibility: 4,
        performance: 5,
        security: 5,
        usefulness: 5,
        acceptance: 5,
        comments:
          "Centralizes chapter tracking and adviser feedback in one dashboard.",
        created_at: "2026-12-02 10:15",
      },
      {
        id: 2,
        respondent_role: "Faculty Adviser",
        program: "College of Education",
        functionality: 5,
        usability: 4,
        accessibility: 5,
        performance: 5,
        security: 5,
        usefulness: 5,
        acceptance: 5,
        comments:
          "Consultation records and revision logs reduce email back-and-forth.",
        created_at: "2026-12-03 14:20",
      },
    ],
    reports: [
      {
        id: 1,
        title: "Mid-Semester Graduate Progress Snapshot",
        report_type: "Semester Progress Summary",
        research_progress: 68,
        readiness_score: 68,
        completed_milestones: 2,
        notes:
          "Proposal approved by panel; REC ethics clearance issued; pilot data collection completed across two sections.",
        created_at: "2026-10-30 16:05",
      },
      {
        id: 2,
        title: "Advisory Panel Consultation Packet — Cycle 2",
        report_type: "Adviser Review Packet",
        research_progress: 70,
        readiness_score: 72,
        completed_milestones: 2,
        notes:
          "Compiled Chapter 3 revisions, reliability test tables, and statistical analysis plan for Dr. Reyes and Prof. Santos.",
        created_at: "2026-11-15 11:30",
      },
      {
        id: 3,
        title: "Q4 Journal Submission Readiness Dossier",
        report_type: "Publication Readiness Dossier",
        research_progress: 71,
        readiness_score: 75,
        completed_milestones: 2,
        notes:
          "PJEMR manuscript passed similarity check (9%) and entered external peer review.",
        created_at: "2026-12-01 09:15",
      },
    ],
  }
}

export function createBlankState(
  email: string,
  overrides?: { full_name?: string; role?: string; program?: string },
): DashboardState {
  const cleanEmail = email.trim().toLowerCase()
  const full_name =
    overrides?.full_name?.trim() || deriveNameFromEmail(cleanEmail).full_name
  const initials = deriveInitials(full_name)
  const role = overrides?.role || "Graduate Student"
  const program =
    overrides?.program?.trim() || "Master of Science in Education · Thesis Track"
  const institutionalResources = createSeedState(cleanEmail, overrides).resources

  return {
    user: {
      id: 1,
      email: cleanEmail,
      full_name,
      initials,
      role,
      program,
    },
    research_progress: 0,
    readiness_score: 0,
    feedback_reviewed: true,
    strict_privacy: true,
    email_updates: true,
    notifications_read: true,
    progress_items: [],
    research_topics: [],
    publications: [],
    milestones: [],
    feedback: [],
    consultations: [],
    resources: institutionalResources,
    managed_users: [],
    evaluations: [],
    reports: [],
  }
}

export function recalcMetrics(state: DashboardState): DashboardState {
  const research_progress = state.progress_items.length
    ? Math.round(
        state.progress_items.reduce((acc, item) => acc + item.value, 0) /
          state.progress_items.length,
      )
    : 0

  let totalChecks = 0
  let passedChecks = 0
  for (const pub of state.publications) {
    totalChecks += pub.checks.length
    passedChecks += pub.checks.filter(Boolean).length
  }
  const readiness_score =
    totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 0
  const feedback_reviewed = state.feedback.length
    ? state.feedback.every((f) => f.acknowledged)
    : true

  return {
    ...state,
    research_progress,
    readiness_score,
    feedback_reviewed,
  }
}

export function loadLocalState(
  email?: string,
  overrides?: { full_name?: string; role?: string; program?: string },
): DashboardState {
  const key = stateKeyForEmail(email)
  try {
    const raw = window.localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw) as DashboardState
      if (
        parsed &&
        parsed.user &&
        Array.isArray(parsed.research_topics) &&
        Array.isArray(parsed.resources) &&
        Array.isArray(parsed.managed_users)
      ) {
        const sanitized: DashboardState = {
          ...parsed,
          managed_users: parsed.managed_users.filter((u) =>
            ALLOWED_LOCAL_ROLES.has(u.role),
          ),
        }
        return recalcMetrics(sanitized)
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const cleanEmail = (email || "").trim().toLowerCase()
  const isDefaultDemo = DEFAULT_ACCOUNTS.some(
    (a) => a.email.toLowerCase() === cleanEmail,
  )
  const initial = isDefaultDemo
    ? recalcMetrics(createSeedState(email, overrides))
    : createBlankState(email || "student@chmsu.edu.ph", overrides)
  saveLocalState(initial)
  return initial
}

export function loadSharedResources(fallbackResources: DashboardState["resources"]): DashboardState["resources"] {
  try {
    const raw = window.localStorage.getItem(SHARED_RESOURCES_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DashboardState["resources"]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  saveSharedResources(fallbackResources)
  return fallbackResources
}

export function saveSharedResources(resources: DashboardState["resources"]): void {
  try {
    window.localStorage.setItem(SHARED_RESOURCES_KEY, JSON.stringify(resources))
  } catch {
    // ignore
  }
}

export function loadSharedEvaluations(fallback: DashboardState["evaluations"]): DashboardState["evaluations"] {
  try {
    const raw = window.localStorage.getItem(SHARED_EVALUATIONS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DashboardState["evaluations"]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  saveSharedEvaluations(fallback)
  return fallback
}

export function saveSharedEvaluations(evaluations: DashboardState["evaluations"]): void {
  try {
    window.localStorage.setItem(SHARED_EVALUATIONS_KEY, JSON.stringify(evaluations))
  } catch {
    // ignore
  }
}

function readRawStateOnly(email: string): DashboardState | null {
  try {
    const raw = window.localStorage.getItem(stateKeyForEmail(email))
    if (!raw) return null
    const parsed = JSON.parse(raw) as DashboardState
    return parsed && parsed.user ? recalcMetrics(parsed) : null
  } catch {
    return null
  }
}

export function buildSyncedManagedUsers(): DashboardState["managed_users"] {
  const accounts = loadLocalAccounts()
  return accounts.map((acct, index) => {
    const existing = readRawStateOnly(acct.email)
    const isDefaultDemo = DEFAULT_ACCOUNTS.some(
      (d) => d.email.toLowerCase() === acct.email.toLowerCase(),
    )
    const st =
      existing ||
      (isDefaultDemo
        ? recalcMetrics(createSeedState(acct.email, acct))
        : createBlankState(acct.email, acct))
    const leadTopic = st.research_topics[0]
    const leadPub = st.publications[0]
    return {
      id: index + 1,
      full_name: st.user.full_name,
      email: st.user.email,
      role: st.user.role,
      program: st.user.program,
      active: true,
      research_progress: st.research_progress,
      research_stage: leadTopic
        ? leadTopic.phase
        : st.user.role === "Faculty Adviser"
          ? "Adviser Review"
          : "Not Started",
      publication_status: leadPub
        ? leadPub.status
        : st.user.role === "Faculty Adviser"
          ? "Published"
          : "None",
    }
  })
}

export function loadSyncedWorkspace(
  viewerEmail: string,
  targetStudentEmail?: string | null,
  overrides?: { full_name?: string; role?: string; program?: string },
): DashboardState {
  const viewerState = loadLocalState(viewerEmail, overrides)
  const sharedResources = loadSharedResources(viewerState.resources)
  const sharedEvaluations = loadSharedEvaluations(viewerState.evaluations)
  const syncedUsers = buildSyncedManagedUsers()

  if (
    viewerState.user.role === "Faculty Adviser" &&
    targetStudentEmail &&
    targetStudentEmail.toLowerCase() !== viewerEmail.toLowerCase()
  ) {
    const acct = loadLocalAccounts().find(
      (a) => a.email.toLowerCase() === targetStudentEmail.toLowerCase(),
    )
    const studentState = loadLocalState(
      targetStudentEmail,
      acct
        ? { full_name: acct.full_name, role: acct.role, program: acct.program }
        : undefined,
    )
    return {
      ...studentState,
      user: viewerState.user,
      strict_privacy: viewerState.strict_privacy,
      email_updates: viewerState.email_updates,
      notifications_read: viewerState.notifications_read,
      resources: sharedResources,
      evaluations: sharedEvaluations,
      managed_users: syncedUsers,
    }
  }

  return {
    ...viewerState,
    resources: sharedResources,
    evaluations: sharedEvaluations,
    managed_users: syncedUsers,
  }
}

export function saveSyncedWorkspace(
  nextState: DashboardState,
  targetStudentEmail?: string | null,
): void {
  saveSharedResources(nextState.resources)
  saveSharedEvaluations(nextState.evaluations)

  if (
    nextState.user.role === "Faculty Adviser" &&
    targetStudentEmail &&
    targetStudentEmail.toLowerCase() !== nextState.user.email.toLowerCase()
  ) {
    const existingStudent = loadLocalState(targetStudentEmail)
    const updatedStudent: DashboardState = recalcMetrics({
      ...existingStudent,
      progress_items: nextState.progress_items,
      research_topics: nextState.research_topics,
      publications: nextState.publications,
      milestones: nextState.milestones,
      feedback: nextState.feedback,
      consultations: nextState.consultations,
      reports: nextState.reports,
      resources: nextState.resources,
      evaluations: nextState.evaluations,
    })
    saveLocalState(updatedStudent)

    const existingFaculty = loadLocalState(nextState.user.email)
    saveLocalState({
      ...existingFaculty,
      user: nextState.user,
      strict_privacy: nextState.strict_privacy,
      email_updates: nextState.email_updates,
      notifications_read: nextState.notifications_read,
      resources: nextState.resources,
      evaluations: nextState.evaluations,
    })
    return
  }

  saveLocalState(nextState)
}

export function saveLocalState(state: DashboardState): void {
  try {
    window.localStorage.setItem(
      stateKeyForEmail(state.user?.email),
      JSON.stringify(state),
    )
  } catch {
    // ignore storage quota errors
  }
}

export function resetLocalState(email?: string): DashboardState {
  const fresh = recalcMetrics(createSeedState(email))
  saveLocalState(fresh)
  return fresh
}

export function loadAuditLog(): AuditEntry[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AuditEntry[]
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 1,
      action:
        "Institutional workspace initialized with CHMSU role-based access & privacy safeguards",
      module: "Security",
      timestamp: "2026-12-06 08:30",
    },
    {
      id: 2,
      action: "Ethics clearance protocol CHMSU-REC-2026-041 verified",
      module: "My Research",
      timestamp: "2026-12-05 15:10",
    },
    {
      id: 3,
      action: "PJEMR manuscript moved to Under Peer Review",
      module: "Publications",
      timestamp: "2026-12-04 09:15",
    },
  ]
}

export function appendAuditLog(action: string, module: string): AuditEntry[] {
  const current = loadAuditLog()
  const next: AuditEntry[] = [
    {
      id: nextId(current),
      action,
      module,
      timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
    },
    ...current,
  ].slice(0, 30)
  try {
    window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // ignore
  }
  return next
}

export function nextId(items: { id: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1
}
