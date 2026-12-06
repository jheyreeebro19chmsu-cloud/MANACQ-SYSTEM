import { useState, type FormEvent } from "react"
import type {
  CreateTopicPayload,
  ProgressItem,
  ResearchTopic,
  UpdateTopicPayload,
} from "../api/grpmis"
import { RESEARCH_LIFECYCLE_PHASES } from "../store/localStore"
import { Icon } from "./Icons"

const PHASES = RESEARCH_LIFECYCLE_PHASES

const CATEGORIES = [
  "Thesis",
  "Dissertation",
  "Action Research",
  "Capstone",
  "Institutional Study",
]

interface ResearchViewProps {
  topics: ResearchTopic[]
  progressItems: ProgressItem[]
  overallProgress: number
  facultyMode?: boolean
  onCreateTopic: (payload: CreateTopicPayload) => Promise<void>
  onUpdateTopic: (id: number, payload: UpdateTopicPayload) => Promise<void>
  onDeleteTopic: (id: number) => Promise<void>
  onCreateStage: (payload: {
    label: string
    value: number
    tone: string
  }) => Promise<void>
  onUpdateStage: (
    id: number,
    payload: { label?: string; value?: number; tone?: string },
  ) => Promise<void>
  onDeleteStage: (id: number) => Promise<void>
}

export default function ResearchView({
  topics,
  progressItems,
  overallProgress,
  facultyMode = false,
  onCreateTopic,
  onUpdateTopic,
  onDeleteTopic,
  onCreateStage,
  onUpdateStage,
  onDeleteStage,
}: ResearchViewProps) {
  const [phaseFilter, setPhaseFilter] = useState("All")
  const [showTopicForm, setShowTopicForm] = useState(false)
  const [editingTopicId, setEditingTopicId] = useState<number | null>(null)

  const [title, setTitle] = useState("")
  const [category, setCategory] = useState("Thesis")
  const [adviser, setAdviser] = useState("Dr. Roberto Reyes")
  const [ethicsCode, setEthicsCode] = useState("CHMSU-REC-2026-")
  const [phase, setPhase] = useState("Proposal")
  const [progress, setProgress] = useState(20)
  const [abstractText, setAbstractText] = useState("")

  const [stageLabel, setStageLabel] = useState("")
  const [stageValue, setStageValue] = useState(0)
  const [stageTone, setStageTone] = useState("blue")
  const [stageDrafts, setStageDrafts] = useState<Record<number, number>>({})

  const filteredTopics =
    phaseFilter === "All"
      ? topics
      : topics.filter((t) => t.phase === phaseFilter)

  const resetTopicForm = () => {
    setTitle("")
    setCategory("Thesis")
    setAdviser("Dr. Roberto Reyes")
    setEthicsCode("CHMSU-REC-2026-")
    setPhase("Proposal")
    setProgress(20)
    setAbstractText("")
    setEditingTopicId(null)
    setShowTopicForm(false)
  }

  const openEditTopic = (topic: ResearchTopic) => {
    setEditingTopicId(topic.id)
    setTitle(topic.title)
    setCategory(topic.category)
    setAdviser(topic.adviser)
    setEthicsCode(topic.ethics_code)
    setPhase(topic.phase)
    setProgress(topic.progress)
    setAbstractText(topic.abstract)
    setShowTopicForm(true)
  }

  const submitTopic = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    const payload: CreateTopicPayload = {
      title: title.trim(),
      category,
      adviser: adviser.trim() || "Dr. Roberto Reyes",
      ethics_code: ethicsCode.trim() || "Pending REC",
      abstract: abstractText.trim(),
      phase,
      progress,
    }
    if (editingTopicId !== null) {
      await onUpdateTopic(editingTopicId, payload)
    } else {
      await onCreateTopic(payload)
    }
    resetTopicForm()
  }

  const submitStage = async (event: FormEvent) => {
    event.preventDefault()
    if (!stageLabel.trim()) return
    await onCreateStage({
      label: stageLabel.trim(),
      value: stageValue,
      tone: stageTone,
    })
    setStageLabel("")
    setStageValue(0)
  }

  return (
    <div className="space-y-6">
      {/* Top Action & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {["All", ...PHASES].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPhaseFilter(item)}
              className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                phaseFilter === item
                  ? "bg-blue-950 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        {!facultyMode && (
          <button
            type="button"
            onClick={() => {
              if (showTopicForm) resetTopicForm()
              else setShowTopicForm(true)
            }}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/15 hover:bg-blue-900"
          >
            <Icon
              name={showTopicForm ? "close" : "plus"}
              className="size-4 text-amber-300"
            />
            {showTopicForm ? "Cancel" : "Add research topic"}
          </button>
        )}
      </div>

      {facultyMode && (
        <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-5 py-3.5 text-xs font-semibold text-blue-950">
          <Icon name="shield" className="size-4 shrink-0 text-blue-700" />
          <span>
            Faculty Management Mode — You are supervising graduate student research. Only graduate students create or author research topics; you can review progress and advance approved phases.
          </span>
        </div>
      )}

      {/* Add / Edit Research Topic Form */}
      {showTopicForm && (
        <form
          onSubmit={submitTopic}
          className="rounded-2xl border border-blue-200 bg-white p-6 shadow-md"
        >
          <div className="font-display text-lg font-extrabold text-slate-950">
            {editingTopicId !== null
              ? "Edit Research Topic"
              : "Register New Research Topic"}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Enter your approved or proposed study details, ethics clearance
            code, and current phase.
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Research title *
              </span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Adaptive Assessment Modules for Graduate Mathematics"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Research adviser
              </span>
              <input
                value={adviser}
                onChange={(e) => setAdviser(e.target.value)}
                placeholder="Dr. Roberto Reyes"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Ethics clearance code
              </span>
              <input
                value={ethicsCode}
                onChange={(e) => setEthicsCode(e.target.value)}
                placeholder="CHMSU-REC-2026-041"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Current phase
              </span>
              <select
                value={phase}
                onChange={(e) => setPhase(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              >
                {PHASES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="block md:col-span-2">
              <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Completion progress</span>
                <span className="text-blue-700">{progress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-blue-700"
              />
            </label>
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Abstract / study summary
              </span>
              <textarea
                rows={3}
                value={abstractText}
                onChange={(e) => setAbstractText(e.target.value)}
                placeholder="Briefly describe the study objectives, methodology, and expected outcomes..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={resetTopicForm}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-blue-950 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-900"
            >
              {editingTopicId !== null ? "Save changes" : "Save research topic"}
            </button>
          </div>
        </form>
      )}

      {/* Main Split Grid: Topics List + Interactive Chapter/Stage Tracker */}
      <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
        {/* Research Topics Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-extrabold text-slate-950">
              Registered Research Topics ({filteredTopics.length})
            </h2>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No research topics match the selected phase. Click &ldquo;Add
              research topic&rdquo; to create one.
            </div>
          ) : (
            filteredTopics.map((topic) => (
              <div
                key={topic.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-800">
                      {topic.category}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      {topic.phase}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                      {topic.ethics_code}
                    </span>
                  </div>
                  {!facultyMode && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditTopic(topic)}
                        title="Edit topic"
                        className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                      >
                        <Icon name="edit" className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTopic(topic.id)}
                        title="Delete topic"
                        className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icon name="trash" className="size-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="mt-3 font-display text-base font-extrabold leading-snug text-slate-950">
                  {topic.title}
                </h3>
                {topic.abstract && (
                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    {topic.abstract}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Adviser:{" "}
                    <strong className="text-slate-700">{topic.adviser}</strong>
                  </span>
                  <span className="font-bold text-blue-900">
                    {topic.progress}% complete
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      topic.progress === 100 ? "bg-emerald-500" : "bg-blue-700"
                    }`}
                    style={{ width: `${topic.progress}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {!facultyMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTopic(topic.id, {
                          progress: Math.min(100, topic.progress + 10),
                        })
                      }
                      className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                    >
                      +10% progress
                    </button>
                  )}
                  {topic.phase !== "Research Completion" && (
                    <button
                      type="button"
                      onClick={() => {
                        const idx = PHASES.indexOf(topic.phase)
                        const nextPhase =
                          PHASES[Math.min(PHASES.length - 1, idx + 1)]
                        onUpdateTopic(topic.id, {
                          phase: nextPhase,
                          progress:
                            nextPhase === "Research Completion"
                              ? 100
                              : Math.min(100, topic.progress + 15),
                        })
                      }}
                      className="cursor-pointer rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100"
                    >
                      {facultyMode ? "Approve & advance phase" : "Advance phase"}
                    </button>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  {PHASES.map((step, sIdx) => {
                    const currentIdx = PHASES.indexOf(topic.phase)
                    const reached = currentIdx >= sIdx
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() =>
                          onUpdateTopic(topic.id, {
                            phase: step,
                            progress:
                              step === "Research Completion"
                                ? 100
                                : topic.progress,
                          })
                        }
                        title={`Set phase to ${step}`}
                        className={`cursor-pointer rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                          topic.phase === step
                            ? "bg-blue-950 text-amber-300"
                            : reached
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        }`}
                      >
                        {step}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Research Progress Stages & Chapters */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-end justify-between">
              <div>
                <div className="font-display text-lg font-extrabold text-slate-950">
                  Chapter & Stage Tracker
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Adjust stage progress to recalculate your overall research
                  completion.
                </div>
              </div>
              <div className="font-display text-2xl font-extrabold text-blue-950">
                {overallProgress}%
              </div>
            </div>

            <div className="mt-5 space-y-4">
              {progressItems.map((item) => {
                const displayVal = stageDrafts[item.id] ?? item.value
                const commitSlider = () => {
                  const next = stageDrafts[item.id]
                  if (next !== undefined && next !== item.value) {
                    onUpdateStage(item.id, { value: next })
                  }
                  setStageDrafts((prev) => {
                    const copy = { ...prev }
                    delete copy[item.id]
                    return copy
                  })
                }
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-800">
                        {item.label}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-blue-900">
                          {displayVal}%
                        </span>
                        {!facultyMode && (
                          <button
                            type="button"
                            onClick={() => onDeleteStage(item.id)}
                            title="Remove stage"
                            className="cursor-pointer rounded p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Icon name="trash" className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {facultyMode ? (
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full bar-${item.tone}`}
                          style={{ width: `${displayVal}%` }}
                        />
                      </div>
                    ) : (
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={displayVal}
                        onChange={(e) =>
                          setStageDrafts((prev) => ({
                            ...prev,
                            [item.id]: Number(e.target.value),
                          }))
                        }
                        onMouseUp={commitSlider}
                        onTouchEnd={commitSlider}
                        onKeyUp={commitSlider}
                        onBlur={commitSlider}
                        className="mt-2 w-full accent-blue-700"
                      />
                    )}
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{item.status}</span>
                      {!facultyMode && (
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStage(item.id, {
                                value: Math.max(0, item.value - 10),
                              })
                            }
                            className="cursor-pointer font-bold text-slate-500 hover:text-slate-800 hover:underline"
                          >
                            -10%
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStage(item.id, {
                                value: Math.min(100, item.value + 10),
                              })
                            }
                            className="cursor-pointer font-bold text-blue-700 hover:underline"
                          >
                            +10%
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {!facultyMode && (
              <form
                onSubmit={submitStage}
                className="mt-5 border-t border-slate-100 pt-4"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Add New Chapter / Stage
                </div>
                <div className="mt-2.5 flex flex-col gap-2.5">
                  <input
                    required
                    value={stageLabel}
                    onChange={(e) => setStageLabel(e.target.value)}
                    placeholder="e.g., Chapter 4 · Results & Discussion"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={stageTone}
                      onChange={(e) => setStageTone(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                    >
                      <option value="blue">Blue</option>
                      <option value="emerald">Emerald</option>
                      <option value="amber">Amber</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={stageValue}
                      onChange={(e) =>
                        setStageValue(
                          Math.min(100, Math.max(0, Number(e.target.value))),
                        )
                      }
                      className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700"
                      placeholder="%"
                    />
                    <button
                      type="submit"
                      className="ml-auto cursor-pointer rounded-xl bg-blue-950 px-4 py-2 text-xs font-bold text-white hover:bg-blue-900"
                    >
                      Add stage
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
