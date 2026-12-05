"use client";

import { Trash2, Clock, FileText } from "lucide-react";
import type { MeetingMinutes } from "@/lib/types";

interface MeetingHistoryProps {
  meetings: MeetingMinutes[];
  activeId: string | null;
  onSelect: (meeting: MeetingMinutes) => void;
  onDelete: (meeting: MeetingMinutes) => void;
}

export function MeetingHistory({
  meetings,
  activeId,
  onSelect,
  onDelete,
}: MeetingHistoryProps) {
  return (
    <aside className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-4 shadow-xl">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-white">Meeting Archive</h2>
        <p className="text-[11px] text-zinc-500">
          Saved locally in your browser
        </p>
      </div>

      {meetings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center">
          <FileText className="mx-auto mb-2 h-6 w-6 text-zinc-600" />
          <p className="text-xs text-zinc-400">No meetings recorded yet.</p>
          <p className="mt-1 text-[11px] text-zinc-600">
            Click Start to record your first meeting.
          </p>
        </div>
      ) : (
        <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1">
          {meetings.map((item) => {
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                onClick={() => onSelect(item)}
                className={`group cursor-pointer rounded-xl border p-3 transition ${
                  isActive
                    ? "border-amber-500/60 bg-amber-500/10"
                    : "border-zinc-800/80 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-900"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-xs font-semibold text-zinc-100">
                      {item.title}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {item.date}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(item);
                    }}
                    title="Delete meeting"
                    aria-label={`Delete ${item.title}`}
                    className="shrink-0 rounded-lg border border-zinc-800 bg-zinc-900/80 p-1.5 text-zinc-400 transition hover:border-red-500/40 hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
