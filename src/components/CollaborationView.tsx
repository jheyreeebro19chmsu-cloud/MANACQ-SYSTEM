import { useState, type FormEvent } from "react";
import type { CreateFeedbackPayload, FeedbackItem } from "../api/grpmis";
import { Icon } from "./Icons";

interface CollaborationViewProps {
  feedback: FeedbackItem[];
  onCreateFeedback: (payload: CreateFeedbackPayload) => Promise<void>;
  onAcknowledgeFeedback: (id: number) => Promise<void>;
  onReplyFeedback: (id: number, reply: string) => Promise<void>;
  onDeleteFeedback: (id: number) => Promise<void>;
}

const ADVISERS = [
  { name: "Dr. Roberto Reyes", initials: "DR", role: "Lead Thesis Adviser", dept: "College of Education" },
  { name: "Dr. Andrea Lim", initials: "AL", role: "Methodology Panelist", dept: "Graduate Studies" },
  { name: "Prof. Miguel Santos", initials: "MS", role: "Statistical Consultant", dept: "Research & Development" },
];

export default function CollaborationView({
  feedback,
  onCreateFeedback,
  onAcknowledgeFeedback,
  onReplyFeedback,
  onDeleteFeedback,
}: CollaborationViewProps) {
  const [filter, setFilter] = useState<"All" | "Pending" | "Acknowledged">("All");
  const [adviserName, setAdviserName] = useState("Dr. Roberto Reyes");
  const [section, setSection] = useState("Chapter 3 · Methodology");
  const [comment, setComment] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

  const filtered = feedback.filter((item) => {
    if (filter === "Pending") return !item.acknowledged;
    if (filter === "Acknowledged") return item.acknowledged;
    return true;
  });

  const handleLogFeedback = async (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim()) return;
    await onCreateFeedback({
      adviser_name: adviserName.trim() || "Dr. Roberto Reyes",
      section: section.trim() || "General Consultation",
      comment: comment.trim(),
    });
    setComment("");
  };

  const handleSendReply = async (id: number) => {
    const draft = (replyDrafts[id] ?? "").trim();
    if (!draft) return;
    await onReplyFeedback(id, draft);
    setReplyDrafts((prev) => ({ ...prev, [id]: "" }));
  };

  return (
    <div className="space-y-6">
      {/* Advisory Panel Directory */}
      <div className="grid gap-4 md:grid-cols-3">
        {ADVISERS.map((adv, idx) => (
          <div
            key={adv.name}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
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
              <div className="truncate text-sm font-bold text-slate-900">{adv.name}</div>
              <div className="truncate text-xs font-semibold text-blue-700">{adv.role}</div>
              <div className="truncate text-[11px] text-slate-400">{adv.dept}</div>
            </div>
          </div>
        ))}
      </div>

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
                      <div className="text-sm font-bold text-slate-900">{item.adviser_name}</div>
                      <div className="text-[11px] text-slate-400">{item.time_label}</div>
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

                <p className="mt-3 text-sm leading-6 text-slate-600">{item.comment}</p>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <Icon name="document" className="size-3.5" />
                  {item.section}
                </div>

                {item.reply && (
                  <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
                      Your revision response
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-700">{item.reply}</p>
                  </div>
                )}

                <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
                  <input
                    value={replyDrafts[item.id] ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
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

        {/* Log Consultation Note / New Feedback Form */}
        <form
          onSubmit={handleLogFeedback}
          className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6"
        >
          <div className="font-display text-lg font-extrabold text-slate-950">
            Log Consultation / Feedback
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Record recommendations from panel consultations or submit a review request.
          </p>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Adviser / Panelist</span>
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
              <span className="mb-1.5 block text-xs font-bold text-slate-700">Manuscript section</span>
              <input
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g., Chapter 4 · Statistical Analysis"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-700">
                Recommendation / consultation notes *
              </span>
              <textarea
                required
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Summarize the adviser feedback, required revisions, or consultation agenda..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
              />
            </label>

            <button
              type="submit"
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-950 px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-900"
            >
              <Icon name="plus" className="size-4 text-amber-300" />
              Save collaboration record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
