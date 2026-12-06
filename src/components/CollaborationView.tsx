import { useState, type FormEvent } from "react"
import type {
  ConsultationRecord,
  CreateConsultationPayload,
  CreateFeedbackPayload,
  FeedbackItem,
} from "../api/grpmis"
import { Icon } from "./Icons"

interface CollaborationViewProps {
  feedback: FeedbackItem[]
  consultations: ConsultationRecord[]
  assignedAdviser: string
  onAssignAdviser: (adviser: string) => Promise<void>
  onCreateFeedback: (payload: CreateFeedbackPayload) => Promise<void>
  onAcknowledgeFeedback: (id: number) => Promise<void>
  onReplyFeedback: (id: number, reply: string) => Promise<void>
  onDeleteFeedback: (id: number) => Promise<void>
  onCreateConsultation: (payload: CreateConsultationPayload) => Promise<void>
  onToggleConsultation: (id: number) => Promise<void>
  onDeleteConsultation: (id: number) => Promise<void>
}

const ADVISERS = [
  {
    name: "Dr. Roberto Reyes",
    initials: "DR",
    role: "Lead Thesis Adviser",
    dept: "College of Education",
  },
  {
    name: "Dr. Andrea Lim",
    initials: "AL",
    role: "Methodology Panelist",
    dept: "Graduate Studies",
  },
  {
    name: "Prof. Miguel Santos",
    initials: "MS",
    role: "Statistical Consultant",
    dept: "Research & Development",
  },
]

export default function CollaborationView({
  feedback,
  consultations,
  assignedAdviser,
  onAssignAdviser,
  onCreateFeedback,
  onAcknowledgeFeedback,
  onReplyFeedback,
  onDeleteFeedback,
  onCreateConsultation,
  onToggleConsultation,
  onDeleteConsultation,
}: CollaborationViewProps) {
  const [subTab, setSubTab] = useState<"feedback" | "consultations">("feedback")
  const [filter, setFilter] = useState<"All" | "Pending" | "Acknowledged">(
    "All",
  )
  const [adviserName, setAdviserName] = useState(
    assignedAdviser || "Dr. Roberto Reyes",
  )
  const [section, setSection] = useState("Chapter 3 · Methodology")
  const [comment, setComment] = useState("")
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({})

  // Consultation form state
  const [cAdviser, setCAdviser] = useState(
    assignedAdviser || "Dr. Roberto Reyes",
  )
  const [cDate, setCDate] = useState("Dec 12, 2026 · 10:00 AM")
  const [cModality, setCModality] = useState(
    "In-Person · Graduate Research Hub",
  )
  const [cTopic, setCTopic] = useState("")
  const [cNotes, setCNotes] = useState("")
  const [cFollowUp, setCFollowUp] = useState("")

  const filtered = feedback.filter((item) => {
    if (filter === "Pending") return !item.acknowledged
    if (filter === "Acknowledged") return item.acknowledged
    return true
  })

  const handleLogFeedback = async (event: FormEvent) => {
    event.preventDefault()
    if (!comment.trim()) return
    await onCreateFeedback({
      adviser_name: adviserName.trim() || "Dr. Roberto Reyes",
      section: section.trim() || "General Consultation",
      comment: comment.trim(),
    })
    setComment("")
  }

  const handleLogConsultation = async (event: FormEvent) => {
    event.preventDefault()
    if (!cTopic.trim()) return
    await onCreateConsultation({
      adviser_name: cAdviser,
      date_label: cDate.trim() || "Scheduled",
      modality: cModality,
      topic: cTopic.trim(),
      notes: cNotes.trim(),
      follow_up: cFollowUp.trim() || "Prepare updated manuscript draft.",
    })
    setCTopic("")
    setCNotes("")
    setCFollowUp("")
  }

  const handleSendReply = async (id: number) => {
    const draft = (replyDrafts[id] ?? "").trim()
    if (!draft) return
    await onReplyFeedback(id, draft)
    setReplyDrafts((prev) => ({ ...prev, [id]: "" }))
  }

  return (
    <div className="space-y-6">
      {/* Adviser Assignment Directory */}
      <div className="grid gap-4 md:grid-cols-3">
        {ADVISERS.map((adv, idx) => {
          const isPrimary = assignedAdviser === adv.name
          return (
            <div
              key={adv.name}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm transition ${
                isPrimary
                  ? "border-blue-400 bg-blue-50/50"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold ${
                    idx === 0
                      ? "bg-blue-100 text-blue-900"
                      : idx === 1
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {adv.initials}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900">
                    {adv.name}
                  </div>
                  <div className="truncate text-xs font-semibold text-blue-700">
                    {adv.role}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {adv.dept}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onAssignAdviser(adv.name)}
                className={`shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${
                  isPrimary
                    ? "bg-blue-950 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                {isPrimary ? "Assigned" : "Assign"}
              </button>
            </div>
          )
        })}
      </div>

      {/* Sub-tabs for Feedback vs Consultation Records */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab("feedback")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === "feedback"
              ? "bg-blue-950 text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          Adviser Feedback & Revisions ({feedback.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("consultations")}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === "consultations"
              ? "bg-blue-950 text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          Consultation Records & Follow-up Activities ({consultations.length})
        </button>
      </div>

      {subTab === "feedback" ? (
        <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          {/* Feedback & Revision Thread */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold text-slate-950">
                Adviser Feedback & Revision Log ({filtered.length})
              </h2>
              <div className="flex gap-1.5">
                {(["All", "Pending", "Acknowledged"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      filter === tab
                        ? "bg-blue-950 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
                No feedback records match this filter.
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-extrabold text-blue-800">
                        {item.adviser_initials}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {item.adviser_name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.time_label}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                          item.acknowledged
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.acknowledged ? "Acknowledged" : "Pending review"}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteFeedback(item.id)}
                        title="Delete entry"
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icon name="trash" className="size-4" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {item.comment}
                  </p>

                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    <Icon name="document" className="size-3.5" />
                    {item.section}
                  </div>

                  {item.reply && (
                    <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
                        Your revision response
                      </div>
                      <p className="mt-1 text-xs leading-5 text-slate-700">
                        {item.reply}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
                    <input
                      value={replyDrafts[item.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Write a revision note or response to your adviser..."
                      className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleSendReply(item.id)}
                        className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900"
                      >
                        <Icon name="send" className="size-3.5 text-amber-300" />
                        Send reply
                      </button>
                      {!item.acknowledged && (
                        <button
                          type="button"
                          onClick={() => onAcknowledgeFeedback(item.id)}
                          className="cursor-pointer rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          Acknowledge
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Log New Adviser Comment / Feedback */}
          <form
            onSubmit={handleLogFeedback}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
          >
            <div className="font-display text-lg font-extrabold text-slate-950">
              Log Adviser Comment / Feedback
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Record recommendations from panel reviews or submit a section
              feedback request.
            </p>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Adviser / Panelist
                </span>
                <select
                  value={adviserName}
                  onChange={(e) => setAdviserName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                >
                  {ADVISERS.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Manuscript section
                </span>
                <input
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g., Chapter 4 · Statistical Analysis"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Recommendation / adviser comments *
                </span>
                <textarea
                  required
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Summarize the adviser feedback, required revisions, or guidance..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>

              <button
                type="submit"
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-900"
              >
                <Icon name="plus" className="size-4 text-amber-300" />
                Save adviser comment
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
          {/* Consultation Records & Follow-up List */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-extrabold text-slate-950">
              Consultation Records & Follow-Up Activities (
              {consultations.length})
            </h2>
            {consultations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-400">
                No consultation records logged yet.
              </div>
            ) : (
              consultations.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                          {c.modality}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          {c.date_label}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-base font-extrabold text-slate-950">
                        {c.topic}
                      </h3>
                      <div className="mt-0.5 text-xs font-semibold text-blue-700">
                        Adviser: {c.adviser_name}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteConsultation(c.id)}
                      className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Icon name="trash" className="size-4" />
                    </button>
                  </div>

                  {c.notes && (
                    <p className="mt-3 text-xs leading-5 text-slate-600">
                      {c.notes}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5">
                    <div className="text-xs">
                      <span className="font-bold text-slate-700">
                        Follow-up activity:{" "}
                      </span>
                      <span
                        className={
                          c.completed
                            ? "text-slate-400 line-through"
                            : "text-slate-600"
                        }
                      >
                        {c.follow_up}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleConsultation(c.id)}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold ${
                        c.completed
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                      }`}
                    >
                      {c.completed
                        ? "Follow-up completed"
                        : "Mark follow-up done"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Log New Consultation Form */}
          <form
            onSubmit={handleLogConsultation}
            className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
          >
            <div className="font-display text-lg font-extrabold text-slate-950">
              Record Consultation Session
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Document adviser meetings, discussion notes, and assigned
              follow-up activities.
            </p>
            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Adviser
                </span>
                <select
                  value={cAdviser}
                  onChange={(e) => setCAdviser(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800"
                >
                  {ADVISERS.map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">
                    Date & time
                  </span>
                  <input
                    value={cDate}
                    onChange={(e) => setCDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">
                    Modality
                  </span>
                  <select
                    value={cModality}
                    onChange={(e) => setCModality(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
                  >
                    <option value="In-Person · Graduate Research Hub">
                      In-Person · Research Hub
                    </option>
                    <option value="Online · Google Meet">
                      Online · Google Meet
                    </option>
                    <option value="Asynchronous Manuscript Review">
                      Asynchronous Review
                    </option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Agenda / Topic *
                </span>
                <input
                  required
                  value={cTopic}
                  onChange={(e) => setCTopic(e.target.value)}
                  placeholder="e.g., Chapter 4 Table Validation"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Discussion summary
                </span>
                <textarea
                  rows={2}
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  placeholder="Key points discussed during mentorship..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-800"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Follow-up activity
                </span>
                <input
                  value={cFollowUp}
                  onChange={(e) => setCFollowUp(e.target.value)}
                  placeholder="e.g., Submit revised SPSS output by Friday"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800"
                />
              </label>
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white hover:bg-blue-900"
              >
                <Icon name="plus" className="size-4 text-amber-300" />
                Log consultation record
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
