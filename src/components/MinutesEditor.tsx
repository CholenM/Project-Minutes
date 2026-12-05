"use client";

import { useState } from "react";
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  RefreshCw,
  FileText,
  ListChecks,
  MessageSquareText,
} from "lucide-react";
import type { MeetingMinutes } from "@/lib/types";

interface MinutesEditorProps {
  meeting: MeetingMinutes;
  onChange: (updated: MeetingMinutes) => void;
  onReformat: () => void;
  isReformatting: boolean;
}

export function MinutesEditor({
  meeting,
  onChange,
  onReformat,
  isReformatting,
}: MinutesEditorProps) {
  const [activeTab, setActiveTab] = useState<"minutes" | "cleaned" | "raw">(
    "minutes"
  );

  const updateField = <K extends keyof MeetingMinutes>(
    key: K,
    value: MeetingMinutes[K]
  ) => {
    onChange({ ...meeting, [key]: value, updatedAt: new Date().toISOString() });
  };

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 shadow-xl">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-3.5">
        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab("minutes")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "minutes"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Formatted Minutes
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("cleaned")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "cleaned"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Cleaned Transcript
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("raw")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "raw"
                ? "bg-amber-500 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Raw STT
          </button>
        </div>

        <button
          type="button"
          onClick={onReformat}
          disabled={isReformatting || !meeting.rawTranscript.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-amber-500/50 hover:text-amber-200 disabled:opacity-45"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isReformatting ? "animate-spin" : ""}`}
          />
          Re-format with LLM
        </button>
      </div>

      {/* Tab Body */}
      <div className="p-5 sm:p-6">
        {activeTab === "minutes" && (
          <div className="space-y-6">
            {/* Title & Summary */}
            <div className="space-y-3">
              <input
                type="text"
                value={meeting.title}
                onChange={(e) => updateField("title", e.target.value)}
                className="w-full rounded-lg border border-transparent bg-transparent text-xl font-bold text-white hover:border-zinc-800 focus:border-amber-500/50 focus:bg-zinc-900 focus:px-3 focus:py-1.5 focus:outline-none"
              />
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Executive Summary
                </h3>
                <textarea
                  rows={3}
                  value={meeting.executiveSummary}
                  onChange={(e) =>
                    updateField("executiveSummary", e.target.value)
                  }
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 text-sm leading-relaxed text-zinc-200 focus:border-amber-500/50 focus:outline-none"
                />
              </div>
            </div>

            {/* Key Discussion Points */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Key Discussion Points
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField("discussionPoints", [
                      ...meeting.discussionPoints,
                      { topic: "New Topic", summary: "", keyDetails: [] },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Topic
                </button>
              </div>
              <div className="space-y-3">
                {meeting.discussionPoints.map((point, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-3.5"
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <input
                        type="text"
                        value={point.topic}
                        onChange={(e) => {
                          const next = [...meeting.discussionPoints];
                          next[idx] = { ...point, topic: e.target.value };
                          updateField("discussionPoints", next);
                        }}
                        className="flex-1 rounded bg-transparent text-sm font-semibold text-white focus:bg-zinc-950 focus:px-2 focus:py-1 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "discussionPoints",
                            meeting.discussionPoints.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={point.summary}
                      onChange={(e) => {
                        const next = [...meeting.discussionPoints];
                        next[idx] = { ...point, summary: e.target.value };
                        updateField("discussionPoints", next);
                      }}
                      className="w-full rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-2 text-xs text-zinc-300 focus:border-amber-500/40 focus:outline-none"
                    />
                    {point.keyDetails.length > 0 && (
                      <ul className="mt-2 space-y-1 pl-4 text-xs text-zinc-400 list-disc">
                        {point.keyDetails.map((detail, dIdx) => (
                          <li key={dIdx}>{detail}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Decisions Made */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Decisions Made
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField("decisions", [...meeting.decisions, ""])
                  }
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Decision
                </button>
              </div>
              <div className="space-y-2">
                {meeting.decisions.length === 0 && (
                  <p className="text-xs text-zinc-500">No explicit decisions recorded.</p>
                )}
                {meeting.decisions.map((decision, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={decision}
                      onChange={(e) => {
                        const next = [...meeting.decisions];
                        next[idx] = e.target.value;
                        updateField("decisions", next);
                      }}
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-sm text-zinc-200 focus:border-amber-500/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "decisions",
                          meeting.decisions.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Items */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Action Items
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField("actionItems", [
                      ...meeting.actionItems,
                      { task: "", owner: "Unassigned", dueDate: "TBD", status: "open" },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Action Item
                </button>
              </div>

              <div className="space-y-2">
                {meeting.actionItems.length === 0 && (
                  <p className="text-xs text-zinc-500">No action items extracted.</p>
                )}
                {meeting.actionItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="flex items-center gap-2 sm:col-span-6">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...meeting.actionItems];
                          next[idx] = {
                            ...item,
                            status: item.status === "done" ? "open" : "done",
                          };
                          updateField("actionItems", next);
                        }}
                        className="text-amber-400"
                      >
                        {item.status === "done" ? (
                          <CheckSquare className="h-4 w-4" />
                        ) : (
                          <Square className="h-4 w-4 text-zinc-500" />
                        )}
                      </button>
                      <input
                        type="text"
                        value={item.task}
                        placeholder="Action item task"
                        onChange={(e) => {
                          const next = [...meeting.actionItems];
                          next[idx] = { ...item, task: e.target.value };
                          updateField("actionItems", next);
                        }}
                        className={`flex-1 bg-transparent text-sm focus:outline-none ${
                          item.status === "done"
                            ? "text-zinc-500 line-through"
                            : "text-zinc-100"
                        }`}
                      />
                    </div>
                    <input
                      type="text"
                      value={item.owner}
                      placeholder="Owner"
                      onChange={(e) => {
                        const next = [...meeting.actionItems];
                        next[idx] = { ...item, owner: e.target.value };
                        updateField("actionItems", next);
                      }}
                      className="rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300 sm:col-span-3"
                    />
                    <div className="flex items-center gap-1.5 sm:col-span-3">
                      <input
                        type="text"
                        value={item.dueDate}
                        placeholder="Due date"
                        onChange={(e) => {
                          const next = [...meeting.actionItems];
                          next[idx] = { ...item, dueDate: e.target.value };
                          updateField("actionItems", next);
                        }}
                        className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-300"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            "actionItems",
                            meeting.actionItems.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-zinc-500 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Next Steps */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Next Steps
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField("nextSteps", [...meeting.nextSteps, ""])
                  }
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Step
                </button>
              </div>
              <div className="space-y-2">
                {meeting.nextSteps.map((step, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={step}
                      onChange={(e) => {
                        const next = [...meeting.nextSteps];
                        next[idx] = e.target.value;
                        updateField("nextSteps", next);
                      }}
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-1.5 text-sm text-zinc-200 focus:border-amber-500/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          "nextSteps",
                          meeting.nextSteps.filter((_, i) => i !== idx)
                        )
                      }
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "cleaned" && (
          <textarea
            rows={16}
            value={meeting.cleanedTranscript}
            onChange={(e) => updateField("cleanedTranscript", e.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:border-amber-500/50 focus:outline-none"
          />
        )}

        {activeTab === "raw" && (
          <div className="space-y-2">
            <p className="text-xs text-zinc-400">
              Transcript generated by <code className="text-zinc-300">{meeting.model || "Gemini"}</code>.
              Edit if needed and click <strong>Re-format with LLM</strong> to regenerate minutes.
            </p>
            <textarea
              rows={16}
              value={meeting.rawTranscript}
              onChange={(e) => updateField("rawTranscript", e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 font-mono text-xs leading-relaxed text-zinc-300 focus:border-amber-500/50 focus:outline-none"
            />
          </div>
        )}
      </div>
    </section>
  );
}
