import { useState, type FormEvent } from "react"
import type {
  CreateResourcePayload,
  ResourceItem,
  UpdateResourcePayload,
} from "../api/grpmis"
import { RESOURCE_CATEGORIES } from "../store/localStore"
import { Icon, Modal } from "./Icons"

interface ResourcesViewProps {
  resources: ResourceItem[]
  canManage: boolean
  onCreateResource: (payload: CreateResourcePayload) => Promise<void>
  onUpdateResource: (
    id: number,
    payload: UpdateResourcePayload,
  ) => Promise<void>
  onDeleteResource: (id: number) => Promise<void>
}

function downloadResourceFile(res: ResourceItem) {
  const body = [
    `# ${res.title}`,
    `Category: ${res.category} | Version: ${res.version} | Format: ${res.file_type}`,
    "",
    res.description,
    "",
    "---",
    res.content_preview || "Institutional document template.",
  ].join("\n")
  const blob = new Blob([body], { type: "text/markdown;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${res.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 42)}.md`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export default function ResourcesView({
  resources,
  canManage,
  onCreateResource,
  onUpdateResource,
  onDeleteResource,
}: ResourcesViewProps) {
  const [categoryFilter, setCategoryFilter] = useState("All")
  const [query, setQuery] = useState("")
  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)

  const [title, setTitle] = useState("")
  const [category, setCategory] = useState(RESOURCE_CATEGORIES[0])
  const [fileType, setFileType] = useState("PDF / DOCX")
  const [version, setVersion] = useState("v2026.1")
  const [description, setDescription] = useState("")
  const [contentPreview, setContentPreview] = useState("")

  const filtered = resources.filter((item) => {
    const matchesCategory =
      categoryFilter === "All" || item.category === categoryFilter
    const q = query.trim().toLowerCase()
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    return matchesCategory && matchesQuery
  })

  const resetForm = () => {
    setEditingId(null)
    setTitle("")
    setCategory(RESOURCE_CATEGORIES[0])
    setFileType("PDF / DOCX")
    setVersion("v2026.1")
    setDescription("")
    setContentPreview("")
    setShowForm(false)
  }

  const openEdit = (res: ResourceItem) => {
    setEditingId(res.id)
    setTitle(res.title)
    setCategory(res.category)
    setFileType(res.file_type)
    setVersion(res.version)
    setDescription(res.description)
    setContentPreview(res.content_preview)
    setShowForm(true)
  }

  const submitForm = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    const payload: CreateResourcePayload = {
      title: title.trim(),
      category,
      file_type: fileType.trim() || "PDF Guide",
      description: description.trim() || "Institutional research resource.",
      version: version.trim() || "v2026.1",
      content_preview:
        contentPreview.trim() || `# ${title.trim()}\n${description.trim()}`,
    }
    if (editingId !== null) {
      await onUpdateResource(editingId, payload)
    } else {
      await onCreateResource(payload)
    }
    resetForm()
  }

  return (
    <div className="space-y-6">
      {/* Search & Add Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:flex-row md:items-center">
        <div className="relative flex-1 md:max-w-md">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guidelines, templates, policies, REC forms..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              if (showForm) resetForm()
              else setShowForm(true)
            }}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-900"
          >
            <Icon
              name={showForm ? "close" : "plus"}
              className="size-4 text-amber-300"
            />
            {showForm ? "Cancel" : "Publish resource"}
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {["All", ...RESOURCE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              categoryFilter === cat
                ? "bg-blue-950 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Add Resource Form */}
      {showForm && (
        <form
          onSubmit={submitForm}
          className="rounded-2xl border border-blue-200 bg-white p-6 shadow-md"
        >
          <div className="font-display text-lg font-extrabold text-slate-950">
            {editingId !== null
              ? "Edit Research Resource"
              : "Add Research Resource to Repository"}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Resource title *
              </span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Thesis Oral Defense Routing Slip & Checklist"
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
                {RESOURCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Format
                </span>
                <input
                  value={fileType}
                  onChange={(e) => setFileType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-slate-700">
                  Version
                </span>
                <input
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
                />
              </label>
            </div>
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Summary description
              </span>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Purpose, applicable graduate track, and instructions..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
            <label className="block md:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Template / guideline content (for preview & download)
              </span>
              <textarea
                rows={3}
                value={contentPreview}
                onChange={(e) => setContentPreview(e.target.value)}
                placeholder="Paste key sections, form fields, or policy guidelines..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-blue-950 px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              {editingId !== null ? "Save changes" : "Save to repository"}
            </button>
          </div>
        </form>
      )}

      {/* Resources Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No research resources match your filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((res) => (
            <div
              key={res.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                  {res.category}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {res.file_type}
                  </span>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(res)}
                        title="Edit resource"
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
                      >
                        <Icon name="edit" className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteResource(res.id)}
                        title="Remove resource"
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Icon name="trash" className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <h3 className="mt-3 font-display text-base font-extrabold text-slate-950">
                {res.title}
              </h3>
              <p className="mt-1.5 text-xs leading-5 text-slate-500">
                {res.description}
              </p>

              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
                <span>Version {res.version}</span>
                <span>Updated {res.updated_at}</span>
              </div>

              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPreviewItem(res)}
                  className="flex-1 cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => downloadResourceFile(res)}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-950 px-3 py-2 text-xs font-bold text-white hover:bg-blue-900"
                >
                  <Icon name="download" className="size-3.5 text-amber-300" />
                  Download
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <Modal
          wide
          title={previewItem.title}
          description={`${previewItem.category} · ${previewItem.file_type} · ${previewItem.version}`}
          onClose={() => setPreviewItem(null)}
        >
          <p className="text-xs leading-5 text-slate-600">
            {previewItem.description}
          </p>
          <pre className="mt-4 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-6 text-slate-800">
            {previewItem.content_preview}
          </pre>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => downloadResourceFile(previewItem)}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-blue-950 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-900"
            >
              <Icon name="download" className="size-4 text-amber-300" />
              Download template / guide
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
