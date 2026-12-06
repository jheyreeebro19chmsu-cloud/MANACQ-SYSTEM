import { useState, type FormEvent } from "react"
import type {
  CreateMilestonePayload,
  Milestone,
  UpdateMilestonePayload,
} from "../api/grpmis"
import { Icon } from "./Icons"

const MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
]
const STATUSES = ["Priority", "Scheduled", "Upcoming", "Optional"]

interface MilestonesViewProps {
  milestones: Milestone[]
  onCreateMilestone: (payload: CreateMilestonePayload) => Promise<void>
  onUpdateMilestone: (
    id: number,
    payload: UpdateMilestonePayload,
  ) => Promise<void>
  onToggleMilestone: (id: number) => Promise<void>
  onDeleteMilestone: (id: number) => Promise<void>
}

export default function MilestonesView({
  milestones,
  onCreateMilestone,
  onUpdateMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}: MilestonesViewProps) {
  const [filter, setFilter] =
    useState<"All" | "Active" | "Completed" | "Priority">("All")
  const [editingId, setEditingId] = useState<number | null>(null)
  const [title, setTitle] = useState("")
  const [day, setDay] = useState("15")
  const [month, setMonth] = useState("DEC")
  const [meta, setMeta] = useState("")
  const [status, setStatus] = useState("Upcoming")

  const completedCount = milestones.filter((m) => m.completed).length
  const activeCount = milestones.length - completedCount
  const priorityCount = milestones.filter(
    (m) => !m.completed && m.status === "Priority",
  ).length

  const filtered = milestones.filter((m) => {
    if (filter === "Active") return !m.completed
    if (filter === "Completed") return m.completed
    if (filter === "Priority") return m.status === "Priority"
    return true
  })

  const resetForm = () => {
    setEditingId(null)
    setTitle("")
    setDay("15")
    setMonth("DEC")
    setMeta("")
    setStatus("Upcoming")
  }

  const openEdit = (item: Milestone) => {
    setEditingId(item.id)
    setTitle(item.title)
    setDay(item.date)
    setMonth(item.month)
    setMeta(item.meta)
    setStatus(item.status)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    const payload: CreateMilestonePayload = {
      date: day.trim().padStart(2, "0").slice(0, 2),
      month,
      title: title.trim(),
      meta: meta.trim() || "Scheduled requirement",
      status,
    }
    if (editingId !== null) {
      await onUpdateMilestone(editingId, payload)
    } else {
      await onCreateMilestone(payload)
    }
    resetForm()
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">
            Active requirements
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-slate-950">
            {activeCount}
          </div>
          <div className="mt-1 text-xs font-bold text-amber-700">
            {priorityCount} high priority
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">
            Completed milestones
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-emerald-700">
            {completedCount}
          </div>
          <div className="mt-1 text-xs font-bold text-emerald-600">
            {milestones.length
              ? Math.round((completedCount / milestones.length) * 100)
              : 0}
            % completion rate
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-semibold text-slate-500">
            Total scheduled
          </div>
          <div className="mt-2 font-display text-3xl font-extrabold text-blue-950">
            {milestones.length}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-400">
            Academic Year 2026–2027
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        {/* Milestone List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold text-slate-950">
              Milestone Schedule
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(["All", "Active", "Completed", "Priority"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      filter === tab
                        ? "bg-blue-950 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {tab}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                No milestones in this view.
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 rounded-xl border p-4 transition ${
                    item.completed
                      ? "border-emerald-200 bg-emerald-50/40"
                      : "border-slate-200 bg-white hover:border-blue-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleMilestone(item.id)}
                    aria-label={
                      item.completed ? "Mark as active" : "Mark as complete"
                    }
                    className={`flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                      item.completed
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-300 bg-white text-transparent hover:border-blue-600"
                    }`}
                  >
                    <Icon name="check" className="size-4" />
                  </button>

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
                      className={`text-sm font-bold ${
                        item.completed
                          ? "text-slate-400 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{item.meta}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.completed
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "Priority"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.completed ? "Completed" : item.status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      title="Edit milestone"
                      className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                    >
                      <Icon name="edit" className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMilestone(item.id)}
                      title="Delete milestone"
                      className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Icon name="trash" className="size-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Add New Milestone Form */}
        <form
          onSubmit={handleSubmit}
          className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
        >
          <div className="font-display text-lg font-extrabold text-slate-950">
            {editingId !== null
              ? "Edit Milestone Entry"
              : "Add Milestone Entry"}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Schedule defense dates, chapter deadlines, ethics renewals, or
            consultations.
          </p>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Milestone title *
              </span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Pre-oral defense presentation"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Day (01–31)
                </span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Month
                </span>
                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Details / Venue / Time
              </span>
              <input
                value={meta}
                onChange={(e) => setMeta(e.target.value)}
                placeholder="e.g., 2:00 PM · Graduate School Conference Room"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Priority level
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex gap-2">
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="cursor-pointer rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-900"
              >
                <Icon
                  name={editingId !== null ? "check" : "plus"}
                  className="size-4 text-amber-300"
                />
                {editingId !== null
                  ? "Save milestone changes"
                  : "Add milestone to calendar"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
