import { useState, type FormEvent } from "react"
import type {
  CreatePublicationPayload,
  Publication,
  UpdatePublicationPayload,
} from "../api/grpmis"
import { READINESS_CHECK_LABELS } from "../store/localStore"
import { Icon } from "./Icons"

const MANUSCRIPT_TYPES = [
  "Journal Article",
  "Conference Paper",
  "Book Chapter",
  "Policy Brief",
]
const PUB_STATUSES = [
  "Drafting",
  "Internal Review",
  "Submitted",
  "Under Peer Review",
  "Revision Required",
  "Accepted",
  "Rejected",
  "Published",
]

const REVIEW_STATUSES = [
  "Not yet submitted",
  "Adviser Pre-Submission Screening",
  "Editorial Initial Screening",
  "External Peer Review (2 Reviewers)",
  "Accepted & Proofed",
  "Declined / Re-target",
]

const REVISION_STATUSES = [
  "None",
  "Formatting Check",
  "Minor Revision Pending",
  "Major Revision Pending",
  "Revision Submitted",
  "Completed",
]

interface PublicationsViewProps {
  publications: Publication[]
  readinessScore: number
  defaultAuthor: string
  facultyMode?: boolean
  onCreatePublication: (payload: CreatePublicationPayload) => Promise<void>
  onUpdatePublication: (
    id: number,
    payload: UpdatePublicationPayload,
  ) => Promise<void>
  onDeletePublication: (id: number) => Promise<void>
}

export default function PublicationsView({
  publications,
  readinessScore,
  defaultAuthor,
  facultyMode = false,
  onCreatePublication,
  onUpdatePublication,
  onDeletePublication,
}: PublicationsViewProps) {
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState("All")

  const [title, setTitle] = useState("")
  const [journal, setJournal] = useState("")
  const [authors, setAuthors] = useState(defaultAuthor)
  const [manuscriptType, setManuscriptType] = useState("Journal Article")
  const [status, setStatus] = useState("Drafting")
  const [targetDate, setTargetDate] = useState("2026-12-20")
  const [submissionDate, setSubmissionDate] = useState("")
  const [reviewStatus, setReviewStatus] = useState(REVIEW_STATUSES[0])
  const [revisionStatus, setRevisionStatus] = useState(REVISION_STATUSES[0])
  const [publicationDate, setPublicationDate] = useState("")
  const [doi, setDoi] = useState("")

  const filtered =
    statusFilter === "All"
      ? publications
      : publications.filter((p) => p.status === statusFilter)

  const resetForm = () => {
    setTitle("")
    setJournal("")
    setAuthors(defaultAuthor)
    setManuscriptType("Journal Article")
    setStatus("Drafting")
    setTargetDate("2026-12-20")
    setSubmissionDate("")
    setReviewStatus(REVIEW_STATUSES[0])
    setRevisionStatus(REVISION_STATUSES[0])
    setPublicationDate("")
    setDoi("")
    setEditingId(null)
    setShowForm(false)
  }

  const openEdit = (pub: Publication) => {
    setEditingId(pub.id)
    setTitle(pub.title)
    setJournal(pub.journal)
    setAuthors(pub.authors)
    setManuscriptType(pub.manuscript_type)
    setStatus(pub.status)
    setTargetDate(pub.target_date)
    setSubmissionDate(pub.submission_date || "")
    setReviewStatus(pub.review_status || REVIEW_STATUSES[0])
    setRevisionStatus(pub.revision_status || REVISION_STATUSES[0])
    setPublicationDate(pub.publication_date || "")
    setDoi(pub.doi)
    setShowForm(true)
  }

  const submitForm = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !journal.trim()) return
    if (editingId !== null) {
      await onUpdatePublication(editingId, {
        title: title.trim(),
        journal: journal.trim(),
        authors: authors.trim(),
        manuscript_type: manuscriptType,
        status,
        target_date: targetDate,
        submission_date: submissionDate,
        review_status: reviewStatus,
        revision_status: revisionStatus,
        publication_date: publicationDate,
        doi: doi.trim(),
      })
    } else {
      await onCreatePublication({
        title: title.trim(),
        journal: journal.trim(),
        authors: authors.trim() || defaultAuthor,
        manuscript_type: manuscriptType,
        status,
        target_date: targetDate,
        submission_date: submissionDate,
        review_status: reviewStatus,
        revision_status: revisionStatus,
        publication_date: publicationDate,
        doi: doi.trim(),
        checks: [true, false, false, false, false],
      })
    }
    resetForm()
  }

  const toggleCheck = async (pub: Publication, checkIndex: number) => {
    const nextChecks = pub.checks.map((val, idx) =>
      idx === checkIndex ? !val : val,
    )
    await onUpdatePublication(pub.id, { checks: nextChecks })
  }

  const ringDegrees = Math.round((readinessScore / 100) * 360)

  return (
    <div className="space-y-6">
      {/* Top Readiness Banner */}
      <div className="publication-card relative overflow-hidden rounded-2xl bg-blue-950 p-6 text-white shadow-xl shadow-blue-950/15">
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-5">
            <div
              className="flex size-24 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(var(--color-amber-300) 0deg ${ringDegrees}deg, color-mix(in srgb, white 12%, transparent) ${ringDegrees}deg 360deg)`,
              }}
            >
              <div className="flex size-19 items-center justify-center rounded-full bg-blue-950">
                <div className="text-center">
                  <span className="font-display text-2xl font-extrabold">
                    {readinessScore}
                  </span>
                  <span className="text-xs text-blue-300">/100</span>
                </div>
              </div>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                Aggregate Readiness Score
              </div>
              <div className="mt-1 font-display text-2xl font-extrabold">
                {publications.length} Active Manuscript
                {publications.length === 1 ? "" : "s"}
              </div>
              <p className="mt-1 max-w-lg text-xs leading-5 text-blue-200">
                Toggle publication readiness checks on each manuscript below to
                automatically compute your institutional readiness score.
              </p>
            </div>
          </div>

          {!facultyMode && (
            <button
              type="button"
              onClick={() => {
                if (showForm) resetForm()
                else setShowForm(true)
              }}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-950 shadow-md hover:bg-blue-50"
            >
              <Icon name={showForm ? "close" : "plus"} className="size-4" />
              {showForm ? "Cancel" : "Add manuscript"}
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Publication Form */}
      {showForm && (
        <form
          onSubmit={submitForm}
          className="rounded-2xl border border-blue-200 bg-white p-6 shadow-md"
        >
          <div className="font-display text-lg font-extrabold text-slate-950">
            {editingId !== null
              ? "Edit Manuscript Entry"
              : "Register New Publication Manuscript"}
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Manuscript title *
              </span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Scaffolding Quantitative Reasoning in Teacher Education"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Target journal / conference *
              </span>
              <input
                required
                value={journal}
                onChange={(e) => setJournal(e.target.value)}
                placeholder="e.g., Philippine Journal of Educational Research"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Authors
              </span>
              <input
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="J. Ebro, R. Reyes"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Type
              </span>
              <select
                value={manuscriptType}
                onChange={(e) => setManuscriptType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {MANUSCRIPT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Submission status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {PUB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Target date
              </span>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Submission date
              </span>
              <input
                type="date"
                value={submissionDate}
                onChange={(e) => setSubmissionDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Review status
              </span>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {REVIEW_STATUSES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Revision status
              </span>
              <select
                value={revisionStatus}
                onChange={(e) => setRevisionStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {REVISION_STATUSES.map((rev) => (
                  <option key={rev} value={rev}>
                    {rev}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Publication date
              </span>
              <input
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                DOI / Tracking ID (optional)
              </span>
              <input
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder="10.xxxx/pjemr.2026.001"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-blue-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-900"
            >
              {editingId !== null ? "Update manuscript" : "Save manuscript"}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {["All", ...PUB_STATUSES].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setStatusFilter(item)}
            className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              statusFilter === item
                ? "bg-blue-950 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Manuscripts Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No manuscripts found for this filter.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {filtered.map((pub) => {
            const passed = pub.checks.filter(Boolean).length
            const pct = Math.round((passed / pub.checks.length) * 100)
            return (
              <div
                key={pub.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                      {pub.manuscript_type}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      {pub.status}
                    </span>
                  </div>
                  {!facultyMode && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(pub)}
                        className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                      >
                        <Icon name="edit" className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePublication(pub.id)}
                        className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icon name="trash" className="size-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="mt-3 font-display text-base font-extrabold text-slate-950">
                  {pub.title}
                </h3>
                <div className="mt-1 text-xs font-semibold text-blue-700">
                  {pub.journal}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Authors: {pub.authors}</span>
                  <span>Target: {pub.target_date || "TBD"}</span>
                  {pub.submission_date && (
                    <span>Submitted: {pub.submission_date}</span>
                  )}
                  {pub.publication_date && (
                    <span>Published: {pub.publication_date}</span>
                  )}
                  {pub.doi && <span>DOI: {pub.doi}</span>}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                    Review: {pub.review_status || "Not yet submitted"}
                  </span>
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                    Revision: {pub.revision_status || "None"}
                  </span>
                </div>

                {/* Readiness Checklist */}
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-700">
                      Submission readiness checklist
                    </span>
                    <span className="text-blue-800">
                      {passed}/{pub.checks.length} ({pct}%)
                    </span>
                  </div>
                  <div className="space-y-2">
                    {READINESS_CHECK_LABELS.map((label, idx) => {
                      const checked = Boolean(pub.checks[idx])
                      return (
                        <label
                          key={label}
                          className="flex cursor-pointer items-center gap-2.5 rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-blue-50/50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCheck(pub, idx)}
                            className="size-4 rounded accent-blue-700"
                          />
                          <span
                            className={
                              checked
                                ? "text-slate-400 line-through"
                                : "text-slate-700"
                            }
                          >
                            {label}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                {/* Quick Status Switcher */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Update status
                  </span>
                  <select
                    value={pub.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value
                      const today = new Date().toISOString().slice(0, 10)
                      const patch: UpdatePublicationPayload = {
                        status: nextStatus,
                      }
                      if (nextStatus === "Submitted" && !pub.submission_date) {
                        patch.submission_date = today
                      }
                      if (nextStatus === "Published" && !pub.publication_date) {
                        patch.publication_date = today
                      }
                      onUpdatePublication(pub.id, patch)
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
                  >
                    {PUB_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
