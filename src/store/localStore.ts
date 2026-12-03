/**
 * Local persistent fallback store for GRPMIS.
 * Ensures 100% full CRUD functionality and persistence even when running without the Python API.
 */
import type { DashboardState } from "../api/grpmis";

const STORAGE_KEY = "grpmis_local_state_v3";
const AUDIT_STORAGE_KEY = "grpmis_audit_log_v1";

export interface AuditEntry {
  id: number;
  action: string;
  module: string;
  timestamp: string;
}

export const READINESS_CHECK_LABELS = [
  "Target journal scope & audience confirmed",
  "Ethics clearance & participant consent attached",
  "Manuscript formatting & citations reviewed (APA 7th)",
  "Similarity / plagiarism screening passed (<15%)",
  "Authorship & conflict-of-interest declarations signed",
];

export function deriveInitials(name: string): string {
  const parts = name
    .replace(/\./g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "GR"
  );
}

export function deriveNameFromEmail(email: string): { full_name: string; initials: string } {
  const local = email.split("@")[0].replace(/[._-]+/g, " ").trim();
  const parts = local
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  const full_name = parts.length ? parts.join(" ") : "Graduate Researcher";
  return { full_name, initials: deriveInitials(full_name) };
}

export function createSeedState(email = "jhey.ebro@chmsu.edu.ph"): DashboardState {
  const isDefault = email.toLowerCase() === "jhey.ebro@chmsu.edu.ph";
  const derived = isDefault
    ? { full_name: "Jhey Ree Ebro", initials: "JE" }
    : deriveNameFromEmail(email);

  return {
    user: {
      id: 1,
      email,
      full_name: derived.full_name,
      initials: derived.initials,
      role: "Graduate Researcher",
      program: "Master of Science in Education · Thesis Track",
    },
    research_progress: 83,
    readiness_score: 75,
    feedback_reviewed: false,
    strict_privacy: true,
    email_updates: true,
    notifications_read: false,
    progress_items: [
      { id: 1, label: "Chapter 1 · Introduction & Research Problem", value: 100, status: "Complete", tone: "emerald" },
      { id: 2, label: "Chapter 2 · Review of Related Literature", value: 100, status: "Complete", tone: "emerald" },
      { id: 3, label: "REC Ethics Clearance & Instrument Validation", value: 100, status: "Complete", tone: "emerald" },
      { id: 4, label: "Chapter 3 · Research Methodology & Design", value: 88, status: "In progress", tone: "blue" },
      { id: 5, label: "Data Collection & Fieldwork Execution", value: 72, status: "In progress", tone: "blue" },
      { id: 6, label: "Chapter 4–5 · Statistical Analysis & Discussion", value: 38, status: "In progress", tone: "amber" },
    ],
    research_topics: [
      {
        id: 1,
        title: "Blended Instructional Scaffolding and Mathematical Problem-Solving Competencies of Pre-Service Teachers",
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
        title: "Institutional Readiness for Open-Access Graduate Research Repositories in Western Visayas",
        category: "Action Research",
        adviser: "Dr. Andrea Lim",
        ethics_code: "CHMSU-REC-2026-089",
        abstract:
          "Evaluates Dublin Core metadata compliance, faculty archiving practices, and long-term digital preservation workflows across regional higher education libraries to inform CHMSU open-science policy.",
        phase: "Analysis",
        progress: 64,
        updated_at: "2026-12-01 16:40",
      },
      {
        id: 3,
        title: "Formative AI-Assisted Feedback Loops in Graduate Academic Writing Seminars",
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
        title: "Baseline Assessment of Research Mentorship Satisfaction in State University Graduate Programs",
        category: "Capstone",
        adviser: "Dr. Roberto Reyes",
        ethics_code: "CHMSU-REC-2025-214",
        abstract:
          "Completed descriptive-correlational study identifying key adviser communication practices that significantly predict on-time thesis completion rates.",
        phase: "Completed",
        progress: 100,
        updated_at: "2026-09-18 15:05",
      },
    ],
    publications: [
      {
        id: 1,
        title: "Scaffolding Quantitative Reasoning in Blended Teacher Education Classrooms",
        journal: "Philippine Journal of Educational Measurement & Research",
        authors: `${derived.full_name}, R. Reyes`,
        manuscript_type: "Journal Article",
        status: "Under Peer Review",
        target_date: "2026-12-18",
        doi: "10.5281/pjemr.2026.0142",
        checks: [true, true, true, true, true],
      },
      {
        id: 2,
        title: "Designing Privacy-Preserving Graduate Research Dashboards for State Universities",
        journal: "ASEAN Higher Education Technology Conference 2026",
        authors: `${derived.full_name}, A. Lim`,
        manuscript_type: "Conference Paper",
        status: "Internal Review",
        target_date: "2027-01-25",
        doi: "",
        checks: [true, true, true, true, false],
      },
      {
        id: 3,
        title: "Open-Access Metadata Standards for Regional Graduate Thesis Repositories",
        journal: "Journal of Philippine Librarianship & Information Studies",
        authors: `${derived.full_name}, A. Lim, M. Santos`,
        manuscript_type: "Journal Article",
        status: "Drafting",
        target_date: "2027-03-10",
        doi: "",
        checks: [true, true, false, false, false],
      },
      {
        id: 4,
        title: "Mentorship Communication Patterns and Thesis Completion Outcomes in Public HEIs",
        journal: "CHMSU Graduate Research Journal (Vol. 14, Issue 2)",
        authors: `${derived.full_name}, R. Reyes`,
        manuscript_type: "Journal Article",
        status: "Published",
        target_date: "2026-08-30",
        doi: "10.5281/chmsu.grj.2026.1402",
        checks: [true, true, true, true, true],
      },
    ],
    milestones: [
      { id: 1, date: "12", month: "SEP", title: "Thesis proposal defense approved", meta: "Passed with minor revisions · Panel A", status: "Scheduled", completed: true },
      { id: 2, date: "28", month: "OCT", title: "REC ethics clearance certificate issued", meta: "Protocol CHMSU-REC-2026-041", status: "Priority", completed: true },
      { id: 3, date: "18", month: "NOV", title: "Submit revised Chapter 3 methodology", meta: "Due in 3 days · Upload to adviser portal", status: "Priority", completed: false },
      { id: 4, date: "24", month: "NOV", title: "Adviser consultation & dataset audit", meta: "10:00 AM · Graduate Research Hub Room 204", status: "Scheduled", completed: false },
      { id: 5, date: "06", month: "DEC", title: "Graduate research colloquium", meta: "15-minute oral presentation slot", status: "Upcoming", completed: false },
      { id: 6, date: "14", month: "DEC", title: "Statistical validation with consultant", meta: "2:00 PM · SPSS/R output verification", status: "Scheduled", completed: false },
      { id: 7, date: "22", month: "JAN", title: "Pre-oral defense manuscript submission", meta: "Submit 4 bound copies to Graduate Office", status: "Priority", completed: false },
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
        reply: "Completed Shapiro-Wilk diagnostics and added partial eta squared reporting to the analysis script.",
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
        reply: "Integrated three 2025 ASEAN peer-reviewed studies and updated APA 7th references.",
      },
    ],
    reports: [
      {
        id: 1,
        title: "Mid-Semester Graduate Progress Snapshot",
        report_type: "Semester Progress Summary",
        research_progress: 74,
        readiness_score: 68,
        completed_milestones: 2,
        notes: "Proposal approved by panel; REC ethics clearance issued; pilot data collection completed across two sections.",
        created_at: "2026-10-30 16:05",
      },
      {
        id: 2,
        title: "Advisory Panel Consultation Packet — Cycle 2",
        report_type: "Adviser Review Packet",
        research_progress: 80,
        readiness_score: 72,
        completed_milestones: 2,
        notes: "Compiled Chapter 3 revisions, reliability test tables, and statistical analysis plan for Dr. Reyes and Prof. Santos.",
        created_at: "2026-11-15 11:30",
      },
      {
        id: 3,
        title: "Q4 Journal Submission Readiness Dossier",
        report_type: "Publication Readiness Dossier",
        research_progress: 83,
        readiness_score: 80,
        completed_milestones: 2,
        notes: "PJEMR manuscript passed similarity check (9%) and entered external peer review.",
        created_at: "2026-12-01 09:15",
      },
    ],
  };
}

export function recalcMetrics(state: DashboardState): DashboardState {
  const research_progress = state.progress_items.length
    ? Math.round(state.progress_items.reduce((acc, item) => acc + item.value, 0) / state.progress_items.length)
    : state.research_progress;

  let totalChecks = 0;
  let passedChecks = 0;
  for (const pub of state.publications) {
    totalChecks += pub.checks.length;
    passedChecks += pub.checks.filter(Boolean).length;
  }
  const readiness_score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : state.readiness_score;
  const feedback_reviewed = state.feedback.length ? state.feedback.every((f) => f.acknowledged) : true;

  return {
    ...state,
    research_progress,
    readiness_score,
    feedback_reviewed,
  };
}

export function loadLocalState(email?: string): DashboardState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DashboardState;
      if (parsed && parsed.user && Array.isArray(parsed.research_topics) && Array.isArray(parsed.publications)) {
        return recalcMetrics(parsed);
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const seeded = recalcMetrics(createSeedState(email));
  saveLocalState(seeded);
  return seeded;
}

export function saveLocalState(state: DashboardState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function resetLocalState(email?: string): DashboardState {
  const fresh = recalcMetrics(createSeedState(email));
  saveLocalState(fresh);
  return fresh;
}

export function loadAuditLog(): AuditEntry[] {
  try {
    const raw = window.localStorage.getItem(AUDIT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuditEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 1,
      action: "Institutional workspace initialized with CHMSU privacy safeguards",
      module: "Security",
      timestamp: "2026-12-03 08:30",
    },
    {
      id: 2,
      action: "Ethics clearance protocol CHMSU-REC-2026-041 verified",
      module: "My Research",
      timestamp: "2026-12-02 15:10",
    },
    {
      id: 3,
      action: "PJEMR manuscript moved to Under Peer Review",
      module: "Publications",
      timestamp: "2026-12-01 09:15",
    },
  ];
}

export function appendAuditLog(action: string, module: string): AuditEntry[] {
  const current = loadAuditLog();
  const next: AuditEntry[] = [
    {
      id: nextId(current),
      action,
      module,
      timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
    },
    ...current,
  ].slice(0, 30);
  try {
    window.localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function nextId(items: { id: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
}
