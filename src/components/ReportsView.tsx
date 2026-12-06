import { useState, type FormEvent } from "react"
import type {
  DashboardState,
  GenerateReportPayload,
  ReportItem,
} from "../api/grpmis"
import { Icon, Modal } from "./Icons"

const REPORT_TYPES = [
  "Semester Progress Summary",
  "Adviser Review Packet",
  "Publication Readiness Dossier",
  "Milestone Compliance Report",
]

interface ReportsViewProps {
  state: DashboardState
  onGenerateReport: (payload: GenerateReportPayload) => Promise<void>
  onDeleteReport: (id: number) => Promise<void>
}

function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string,
) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function ReportsView({
  state,
  onGenerateReport,
  onDeleteReport,
}: ReportsViewProps) {
  const [title, setTitle] = useState("Semester Progress Summary — AY 2026–2027")
  const [reportType, setReportType] = useState(REPORT_TYPES[0])
  const [notes, setNotes] = useState("")
  const [previewReport, setPreviewReport] = useState<ReportItem | null>(null)

  const completedMilestones = state.milestones.filter((m) => m.completed).length

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault()
    await onGenerateReport({
      title: title.trim() || reportType,
      report_type: reportType,
      notes: notes.trim(),
    })
    setNotes("")
  }

  const exportReportMarkdown = (report: ReportItem) => {
    const lines = [
      `# ${report.title}`,
      "",
      `- **Institution:** Carlos Hilado Memorial State University (GRPMIS)`,
      `- **Researcher:** ${state.user.full_name} (${state.user.email})`,
      `- **Program:** ${state.user.program}`,
      `- **Report Type:** ${report.report_type}`,
      `- **Generated At:** ${report.created_at}`,
      "",
      "## Snapshot Metrics",
      `- **Overall Research Progress:** ${report.research_progress}%`,
      `- **Publication Readiness Score:** ${report.readiness_score}/100`,
      `- **Completed Milestones:** ${report.completed_milestones}`,
      "",
      "## Registered Research Topics",
      ...state.research_topics.map(
        (t) =>
          `- **${t.title}** (${t.category} · ${t.phase} · ${t.progress}% · REC: ${t.ethics_code})`,
      ),
      "",
      "## Active Manuscripts & Publications",
      ...state.publications.map(
        (p) => `- **${p.title}** — *${p.journal}* [${p.status}]`,
      ),
      "",
      "## Executive Notes",
      report.notes || "No additional notes provided.",
    ]
    const safeName = report.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40)
    triggerFileDownload(
      `${safeName || "grpmis-report"}.md`,
      lines.join("\n"),
      "text/markdown;charset=utf-8",
    )
  }

  const exportAllCsv = () => {
    const header =
      "ID,Title,Report Type,Research Progress (%),Readiness Score,Completed Milestones,Created At,Notes"
    const rows = state.reports.map((r) =>
      [
        r.id,
        `"${r.title.replace(/"/g, '""')}"`,
        `"${r.report_type.replace(/"/g, '""')}"`,
        r.research_progress,
        r.readiness_score,
        r.completed_milestones,
        `"${r.created_at}"`,
        `"${(r.notes || "").replace(/"/g, '""')}"`,
      ].join(","),
    )
    triggerFileDownload(
      "grpmis-reports-export.csv",
      [header, ...rows].join("\n"),
      "text/csv;charset=utf-8",
    )
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.15fr_1.45fr]">
      {/* Report Builder */}
      <form
        onSubmit={handleGenerate}
        className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
      >
        <div className="font-display text-lg font-extrabold text-slate-950">
          Generate Institutional Report
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Capture a timestamped snapshot of your current research metrics,
          topics, and compliance.
        </p>

        {/* Live Snapshot Preview */}
        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-center">
          <div>
            <div className="font-display text-xl font-extrabold text-blue-950">
              {state.research_progress}%
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Progress
            </div>
          </div>
          <div>
            <div className="font-display text-xl font-extrabold text-emerald-700">
              {state.readiness_score}/100
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Readiness
            </div>
          </div>
          <div>
            <div className="font-display text-xl font-extrabold text-amber-700">
              {completedMilestones}/{state.milestones.length}
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Milestones
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-slate-700">
              Report title *
            </span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-slate-700">
              Report category
            </span>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
            >
              {REPORT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-slate-700">
              Executive remarks / accomplishments
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize key updates, ethics approvals, or adviser milestones..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
            />
          </label>

          <button
            type="submit"
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-900"
          >
            <Icon name="report" className="size-4 text-amber-300" />
            Generate & save report
          </button>
        </div>
      </form>

      {/* Saved Reports Archive */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold text-slate-950">
            Generated Reports Archive ({state.reports.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportAllCsv}
              disabled={state.reports.length === 0}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Icon name="download" className="size-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Icon name="print" className="size-3.5" />
              Print
            </button>
          </div>
        </div>

        {state.reports.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
            No reports generated yet. Use the form on the left to create your
            first snapshot.
          </div>
        ) : (
          state.reports.map((report) => (
            <div
              key={report.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                    {report.report_type}
                  </span>
                  <h3 className="mt-2 font-display text-base font-extrabold text-slate-950">
                    {report.title}
                  </h3>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Generated {report.created_at}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewReport(report)}
                    title="Preview report"
                    className="cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => exportReportMarkdown(report)}
                    title="Download Markdown report"
                    className="flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-800"
                  >
                    <Icon name="download" className="size-3.5" />
                    .MD
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReport(report.id)}
                    title="Delete report"
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Icon name="trash" className="size-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-400">Progress:</span>{" "}
                  <strong className="text-slate-800">
                    {report.research_progress}%
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Readiness:</span>{" "}
                  <strong className="text-slate-800">
                    {report.readiness_score}/100
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Milestones:</span>{" "}
                  <strong className="text-slate-800">
                    {report.completed_milestones} done
                  </strong>
                </div>
              </div>

              {report.notes && (
                <p className="mt-3 text-xs leading-5 text-slate-500">
                  {report.notes}
                </p>
              )}
            </div>
          ))
        )}
      </div>

      {previewReport && (
        <Modal
          wide
          title={previewReport.title}
          description={`${previewReport.report_type} · Generated ${previewReport.created_at}`}
          onClose={() => setPreviewReport(null)}
        >
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 text-center">
            <div>
              <div className="font-display text-xl font-extrabold text-blue-950">
                {previewReport.research_progress}%
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Progress
              </div>
            </div>
            <div>
              <div className="font-display text-xl font-extrabold text-emerald-700">
                {previewReport.readiness_score}/100
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Readiness
              </div>
            </div>
            <div>
              <div className="font-display text-xl font-extrabold text-amber-700">
                {previewReport.completed_milestones}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400">
                Milestones Done
              </div>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-slate-200 p-4 text-xs leading-6 text-slate-600">
            <div className="font-bold text-slate-800">Executive Remarks</div>
            <p className="mt-1">
              {previewReport.notes || "No executive remarks recorded."}
            </p>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Icon name="print" className="size-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={() => exportReportMarkdown(previewReport)}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-950 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              <Icon name="download" className="size-3.5 text-amber-300" />
              Download .MD
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
