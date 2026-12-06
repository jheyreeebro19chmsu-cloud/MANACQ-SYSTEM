import { useRef, type ChangeEvent } from "react"
import type { DashboardState } from "../api/grpmis"
import {
  canAccessAdminDashboard,
  canManageUsers,
  type AuditEntry,
} from "../store/localStore"
import { Icon, type IconName } from "./Icons"

interface SystemFunctionsViewProps {
  state: DashboardState
  backendConnected: boolean
  auditLog: AuditEntry[]
  onNavigate: (nav: string) => void
  onOpenPanel: (panel: string) => void
  onImportState: (imported: DashboardState) => void
  onExportSuccess: (message: string) => void
}

export default function SystemFunctionsView({
  state,
  backendConnected,
  auditLog,
  onNavigate,
  onOpenPanel,
  onImportState,
  onExportSuccess,
}: SystemFunctionsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const completedMilestones = state.milestones.filter((m) => m.completed).length
  const pendingFeedback = state.feedback.filter((f) => !f.acknowledged).length

  const functionsList: {
    title: string
    icon: IconName
    color: string
    metric: string
    description: string
    capabilities: string[]
    actionLabel: string
    onAction: () => void
  }[] = [
    {
      title: "Research Topic Registry & REC Tracking",
      icon: "research",
      color: "blue",
      metric: `${state.research_topics.length} studies`,
      description:
        "Central repository for graduate theses, dissertations, capstones, and action research studies with ethics clearance codes.",
      capabilities: [
        "Register, edit, and delete research topics",
        "Filter studies by lifecycle phase",
        "Advance study phase & track abstracts",
      ],
      actionLabel: "Open My Research",
      onAction: () => onNavigate("My Research"),
    },
    {
      title: "Chapter & Progress Calculation Engine",
      icon: "check",
      color: "emerald",
      metric: `${state.research_progress}% overall`,
      description:
        "Granular chapter-by-chapter and fieldwork progress sliders that automatically recalculate overall completion metrics.",
      capabilities: [
        "Add custom chapters or research stages",
        "Live slider adjustments (0%–100%)",
        "Quick progress increment modal",
      ],
      actionLabel: "Record Progress",
      onAction: () => onOpenPanel("progress"),
    },
    {
      title: "Publication Pipeline & Readiness Scorer",
      icon: "publication",
      color: "amber",
      metric: `${state.readiness_score}/100 score`,
      description:
        "Manage journal articles and conference papers from drafting through peer review with a 5-point readiness checklist.",
      capabilities: [
        "Track 7 submission statuses & DOIs",
        "Interactive APA/ethics/plagiarism checklist",
        "Auto-computed aggregate readiness score",
      ],
      actionLabel: "Open Publications",
      onAction: () => onNavigate("Publications"),
    },
    {
      title: "Milestone Scheduler & Compliance Calendar",
      icon: "milestone",
      color: "violet",
      metric: `${completedMilestones}/${state.milestones.length} done`,
      description:
        "Schedule defense dates, REC renewals, consultations, and colloquium slots with priority filtering and one-click toggles.",
      capabilities: [
        "Add custom dates, venues & priorities",
        "Filter by All, Active, Completed, Priority",
        "Syncs with live notification alerts",
      ],
      actionLabel: "Open Milestones",
      onAction: () => onNavigate("Milestones"),
    },
    {
      title: "Adviser Collaboration & Revision Thread",
      icon: "people",
      color: "blue",
      metric: `${pendingFeedback} pending`,
      description:
        "Structured communication channel with thesis advisers and statistical consultants for feedback tracking and revision logs.",
      capabilities: [
        "Log panel recommendations by chapter",
        "Submit researcher revision replies",
        "Acknowledge & resolve feedback threads",
      ],
      actionLabel: "Open Collaboration",
      onAction: () => onNavigate("Adviser Collaboration"),
    },
    {
      title: "Institutional Report Generator & Exporter",
      icon: "report",
      color: "emerald",
      metric: `${state.reports.length} archived`,
      description:
        "Capture timestamped progress snapshots and export formatted institutional reports for graduate school submission.",
      capabilities: [
        "Generate reports by official category",
        "Download Markdown (.md) & CSV (.csv)",
        "Print-ready formatted view",
      ],
      actionLabel: "Open Reports",
      onAction: () => onNavigate("Reports"),
    },
    {
      title: "Research Resource Repository",
      icon: "folder",
      color: "amber",
      metric: `${state.resources.length} documents`,
      description:
        "Centralized library for research guidelines, IMRaD templates, publication standards, institutional policies, REC forms, and workshop materials.",
      capabilities: [
        "Filter by 6 official resource categories",
        "Preview guidelines & download templates",
        "Publish & maintain repository versions",
      ],
      actionLabel: "Open Resource Repository",
      onAction: () => onNavigate("Resource Repository"),
    },
    ...(canAccessAdminDashboard(state.user.role)
      ? [
          {
            title: "Administrative Dashboard & Evaluation",
            icon: "report" as IconName,
            color: "emerald",
            metric: `${state.managed_users.filter((u) => u.role === "Graduate Student").length} students`,
            description:
              "Consolidated program-level progress monitoring, completion statistics, publication tracking, and ISO/TAM pilot evaluation metrics.",
            capabilities: [
              "Monitor cohort progress & publication status",
              "Export program-level reports & CSVs",
              "Collect & analyze pilot evaluation scores",
            ],
            actionLabel: "Open Admin Dashboard",
            onAction: () => onNavigate("Admin Dashboard"),
          },
        ]
      : []),
    ...(canManageUsers(state.user.role)
      ? [
          {
            title: "User & Access Management (RBAC)",
            icon: "sliders" as IconName,
            color: "violet",
            metric: state.user.role,
            description:
              "Individual login accounts with role-based access for Graduate Students and Faculty Advisers.",
            capabilities: [
              "Separate login account per system role",
              "Provision accounts & manage active status",
              "Full workspace JSON backup & restore",
            ],
            actionLabel: "Open Access Management",
            onAction: () => onNavigate("Access Management"),
          },
        ]
      : []),
  ]

  const handleExportBackup = () => {
    const payload = JSON.stringify(state, null, 2)
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `grpmis-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    onExportSuccess("Full GRPMIS workspace backup exported (.json)")
  }

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DashboardState
        if (parsed && parsed.user && Array.isArray(parsed.research_topics)) {
          onImportState(parsed)
        } else {
          onExportSuccess("Invalid backup file structure")
        }
      } catch {
        onExportSuccess("Could not parse JSON backup file")
      }
    }
    reader.readAsText(file)
    event.target.value = ""
  }

  return (
    <div className="space-y-6">
      {/* System Status & Backup Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center md:p-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-[11px] font-bold text-blue-800">
            <span
              className={`size-2 rounded-full ${
                backendConnected ? "bg-emerald-500" : "bg-blue-600"
              }`}
            />
            {backendConnected
              ? "FastAPI Backend Connected (SQLite / Supabase)"
              : "Full Interactive Mode (Local Persistent Storage Active)"}
          </div>
          <h2 className="mt-2 font-display text-xl font-extrabold text-slate-950">
            GRPMIS Core System Functions & Architecture
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Every module below is fully operational. Launch any function
            directly, inspect the live activity audit log, or export/restore
            your full workspace database.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-900"
          >
            <Icon name="download" className="size-4 text-amber-300" />
            Export JSON Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Icon name="document" className="size-4 text-blue-700" />
            Restore Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* 8 Core Functions Grid */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {functionsList.map((fn) => (
          <div
            key={fn.title}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className={`flex size-10 items-center justify-center rounded-xl icon-${fn.color}`}
              >
                <Icon name={fn.icon} className="size-5" />
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-extrabold text-slate-600">
                {fn.metric}
              </span>
            </div>
            <h3 className="mt-4 font-display text-sm font-extrabold text-slate-950">
              {fn.title}
            </h3>
            <p className="mt-1.5 text-xs leading-5 text-slate-500">
              {fn.description}
            </p>
            <ul className="mt-4 space-y-1.5 text-[11px] text-slate-600">
              {fn.capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-blue-600" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={fn.onAction}
              className="mt-auto flex w-full cursor-pointer items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-blue-800 transition hover:bg-blue-50"
              style={{ marginTop: "1.25rem" }}
            >
              <span>{fn.actionLabel}</span>
              <Icon name="arrow" className="size-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Live Activity Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Live System Activity & Audit Log
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Timestamped record of recent actions performed across GRPMIS
              modules.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
            {auditLog.length} recorded events
          </span>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {auditLog.slice(0, 10).map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-800">
                  {entry.module}
                </span>
                <span className="text-xs font-semibold text-slate-700">
                  {entry.action}
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-400">
                {entry.timestamp}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
