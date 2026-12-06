import { useState, type FormEvent } from "react"
import type {
  CreateEvaluationPayload,
  DashboardState,
  GenerateReportPayload,
  UpdateManagedUserPayload,
} from "../api/grpmis"
import { RESEARCH_LIFECYCLE_PHASES } from "../store/localStore"
import { Icon } from "./Icons"

interface AdminDashboardViewProps {
  state: DashboardState
  onUpdateStudent: (
    id: number,
    payload: UpdateManagedUserPayload,
  ) => Promise<void>
  onGenerateAdminReport: (payload: GenerateReportPayload) => Promise<void>
  onSubmitEvaluation: (payload: CreateEvaluationPayload) => Promise<void>
}

const EVAL_CRITERIA: { key: keyof CreateEvaluationPayload; label: string }[] = [
  { key: "functionality", label: "Functionality" },
  { key: "usability", label: "Usability" },
  { key: "accessibility", label: "Accessibility" },
  { key: "performance", label: "Performance" },
  { key: "security", label: "Security" },
  { key: "usefulness", label: "Usefulness" },
  { key: "acceptance", label: "User Acceptance" },
]

export default function AdminDashboardView({
  state,
  onUpdateStudent,
  onGenerateAdminReport,
  onSubmitEvaluation,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<"monitoring" | "evaluation">("monitoring")
  const [programFilter, setProgramFilter] = useState("All")
  const [search, setSearch] = useState("")

  // Evaluation form state (Objective 6 & 7)
  const [evalRole, setEvalRole] = useState(state.user.role)
  const [evalProgram, setEvalProgram] = useState(
    "Master of Science in Education",
  )
  const [scores, setScores] = useState({
    functionality: 5,
    usability: 5,
    accessibility: 5,
    performance: 5,
    security: 5,
    usefulness: 5,
    acceptance: 5,
  })
  const [comments, setComments] = useState("")

  const students = state.managed_users.filter(
    (u) => u.role === "Graduate Student",
  )
  const programs = Array.from(new Set(students.map((s) => s.program)))

  const filteredStudents = students.filter((s) => {
    const matchesProg = programFilter === "All" || s.program === programFilter
    const q = search.trim().toLowerCase()
    const matchesQ =
      !q ||
      s.full_name.toLowerCase().includes(q) ||
      s.program.toLowerCase().includes(q) ||
      s.research_stage.toLowerCase().includes(q)
    return matchesProg && matchesQ
  })

  const avgProgress = students.length
    ? Math.round(
        students.reduce((sum, s) => sum + s.research_progress, 0) /
          students.length,
      )
    : 0
  const completedCount = students.filter(
    (s) =>
      s.research_stage === "Research Completion" || s.research_progress === 100,
  ).length
  const publishedOrAccepted = students.filter(
    (s) =>
      s.publication_status === "Published" ||
      s.publication_status === "Accepted",
  ).length

  // Program-level completion summary
  const programStats = programs.map((prog) => {
    const cohort = students.filter((s) => s.program === prog)
    const avg = cohort.length
      ? Math.round(
          cohort.reduce((sum, s) => sum + s.research_progress, 0) /
            cohort.length,
        )
      : 0
    const pubs = cohort.filter(
      (s) => s.publication_status !== "Drafting",
    ).length
    return { program: prog, count: cohort.length, avg, pubs }
  })

  // Evaluation averages
  const evalAverages = EVAL_CRITERIA.map((c) => {
    const count = state.evaluations.length
    const avg = count
      ? (
          state.evaluations.reduce((sum, ev) => sum + Number(ev[c.key]), 0) /
          count
        ).toFixed(2)
      : "0.00"
    return { ...c, avg }
  })

  const handleExportProgramCsv = () => {
    const header =
      "Student,Email,Program,Progress (%),Research Stage,Publication Status"
    const rows = filteredStudents.map((s) =>
      [
        `"${s.full_name}"`,
        `"${s.email}"`,
        `"${s.program}"`,
        s.research_progress,
        `"${s.research_stage}"`,
        `"${s.publication_status}"`,
      ].join(","),
    )
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "grpmis-administrative-cohort-report.csv"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleEvalSubmit = async (e: FormEvent) => {
    e.preventDefault()
    await onSubmitEvaluation({
      respondent_role: evalRole,
      program: evalProgram,
      ...scores,
      comments: comments.trim(),
    })
    setComments("")
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("monitoring")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === "monitoring"
                ? "bg-blue-950 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Consolidated Cohort & Program Monitoring
          </button>
          <button
            type="button"
            onClick={() => setTab("evaluation")}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === "evaluation"
                ? "bg-blue-950 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Pilot Evaluation & Quality Metrics ({state.evaluations.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportProgramCsv}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Icon name="download" className="size-3.5" />
            Export Cohort CSV
          </button>
          <button
            type="button"
            onClick={() =>
              onGenerateAdminReport({
                title: `Administrative Program Report — ${programFilter}`,
                report_type: "Program-Level Administrative Report",
                notes: `Monitored ${filteredStudents.length} graduate students; cohort average progress ${avgProgress}%; ${publishedOrAccepted} accepted/published outputs.`,
              })
            }
            className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-950 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900"
          >
            <Icon name="report" className="size-3.5 text-amber-300" />
            Save Program Report
          </button>
        </div>
      </div>

      {tab === "monitoring" ? (
        <>
          {/* Admin KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">
                Graduate students tracked
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-slate-950">
                {students.length}
              </div>
              <div className="mt-1 text-xs font-bold text-blue-700">
                Across {programs.length} graduate programs
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">
                Average cohort progress
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-blue-950">
                {avgProgress}%
              </div>
              <div className="mt-1 text-xs font-bold text-emerald-600">
                On-track institutional pacing
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">
                Research completions
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-emerald-700">
                {completedCount}/{students.length}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-400">
                {students.length
                  ? Math.round((completedCount / students.length) * 100)
                  : 0}
                % completion rate
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">
                Accepted / published
              </div>
              <div className="mt-2 font-display text-3xl font-extrabold text-amber-700">
                {publishedOrAccepted}
              </div>
              <div className="mt-1 text-xs font-bold text-amber-700">
                {
                  students.filter((s) => s.publication_status !== "Drafting")
                    .length
                }{" "}
                active in review pipeline
              </div>
            </div>
          </div>

          {/* Program-Level Completion Statistics */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Program-Level Research Completion & Publication Statistics
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Consolidated completion averages and active publication counts per
              graduate program.
            </p>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {programStats.map((stat) => {
                const isSelected = programFilter === stat.program
                return (
                  <button
                    key={stat.program}
                    type="button"
                    onClick={() =>
                      setProgramFilter(isSelected ? "All" : stat.program)
                    }
                    className={`cursor-pointer rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/70 shadow-xs"
                        : "border-slate-100 bg-slate-50 hover:border-blue-200 hover:bg-blue-50/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-800">
                        {stat.program}
                      </span>
                      <span className="font-display text-lg font-extrabold text-blue-950">
                        {stat.avg}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-700"
                        style={{ width: `${stat.avg}%` }}
                      />
                    </div>
                    <div className="mt-2 flex justify-between text-[11px] font-medium text-slate-500">
                      <span>
                        {stat.count} enrolled researcher
                        {stat.count === 1 ? "" : "s"}
                      </span>
                      <span>
                        {isSelected
                          ? "Filtered · Click to reset"
                          : `${stat.pubs} manuscript(s) submitted/published`}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Student Research Status Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
              <div>
                <h3 className="font-display text-lg font-extrabold text-slate-950">
                  Student Research & Publication Status Monitor
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Update student lifecycle stages or publication status directly
                  from administrative review.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter student or stage..."
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
                <select
                  value={programFilter}
                  onChange={(e) => setProgramFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="All">All Programs</option>
                  {programs.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="pb-3 pr-4">Graduate Student</th>
                    <th className="pb-3 pr-4">Program</th>
                    <th className="pb-3 pr-4">Progress</th>
                    <th className="pb-3 pr-4">Research Stage</th>
                    <th className="pb-3">Publication Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4">
                        <div className="font-bold text-slate-900">
                          {student.full_name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {student.email}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-600">
                        {student.program}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-blue-700"
                              style={{ width: `${student.research_progress}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-800">
                            {student.research_progress}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <select
                          value={student.research_stage}
                          onChange={(e) =>
                            onUpdateStudent(student.id, {
                              research_stage: e.target.value,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          {RESEARCH_LIFECYCLE_PHASES.map((phase) => (
                            <option key={phase} value={phase}>
                              {phase}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5">
                        <select
                          value={student.publication_status}
                          onChange={(e) =>
                            onUpdateStudent(student.id, {
                              publication_status: e.target.value,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          {[
                            "Drafting",
                            "Internal Review",
                            "Submitted",
                            "Under Peer Review",
                            "Revision Required",
                            "Accepted",
                            "Published",
                          ].map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Objective 6 & 7: Platform Evaluation & Pilot Implementation */
        <div className="grid gap-6 xl:grid-cols-[1.25fr_1fr]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <h3 className="font-display text-lg font-extrabold text-slate-950">
                Pilot Evaluation Summary (ISO/TAM Criteria · 1–5 Scale)
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Aggregated pilot deployment feedback across{" "}
                {state.evaluations.length} graduate respondents.
              </p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {evalAverages.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
                  >
                    <span className="text-xs font-bold text-slate-700">
                      {item.label}
                    </span>
                    <span className="rounded-lg bg-blue-950 px-2.5 py-1 text-xs font-extrabold text-amber-300">
                      {item.avg} / 5.0
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <h3 className="font-display text-lg font-extrabold text-slate-950">
                Pilot Implementation Feedback Log
              </h3>
              <div className="mt-4 space-y-3">
                {state.evaluations.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-blue-900">
                        {ev.respondent_role} · {ev.program}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {ev.created_at}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-slate-600">
                      {ev.comments || "No qualitative remarks provided."}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleEvalSubmit}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
          >
            <h3 className="font-display text-lg font-extrabold text-slate-950">
              Submit Pilot Evaluation Survey
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Evaluate GRPMIS across functionality, usability, accessibility,
              performance, security, usefulness, and acceptance.
            </p>
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700">
                    Role
                  </span>
                  <input
                    value={evalRole}
                    onChange={(e) => setEvalRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-slate-700">
                    Program
                  </span>
                  <input
                    value={evalProgram}
                    onChange={(e) => setEvalProgram(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
              </div>

              {EVAL_CRITERIA.map((c) => {
                const k = c.key as keyof typeof scores
                return (
                  <div
                    key={c.key}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-xs font-semibold text-slate-700">
                      {c.label}
                    </span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() =>
                            setScores((prev) => ({ ...prev, [k]: num }))
                          }
                          className={`size-7 cursor-pointer rounded-lg text-xs font-bold ${
                            scores[k] === num
                              ? "bg-blue-950 text-white"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}

              <label className="block pt-2">
                <span className="mb-1 block text-xs font-bold text-slate-700">
                  Pilot improvement recommendations
                </span>
                <textarea
                  rows={3}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Share usability or workflow improvement suggestions..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800"
                />
              </label>

              <button
                type="submit"
                className="w-full cursor-pointer rounded-xl bg-blue-950 px-4 py-3 text-xs font-bold text-white hover:bg-blue-900"
              >
                Record pilot evaluation
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
