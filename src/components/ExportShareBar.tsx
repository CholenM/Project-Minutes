"use client";

import { useState } from "react";
import { Download, Check, FileText } from "lucide-react";
import { downloadMeetingPdf, getMeetingPdfFileName } from "@/lib/pdf";
import type { MeetingMinutes } from "@/lib/types";

interface ExportShareBarProps {
  meeting: MeetingMinutes;
}

export function ExportShareBar({ meeting }: ExportShareBarProps) {
  const [exported, setExported] = useState(false);

  const handleDownloadPdf = () => {
    downloadMeetingPdf(meeting);
    setExported(true);
    setTimeout(() => setExported(false), 2500);
  };

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl sm:px-5 sm:py-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-white">
              Ready to export
            </h3>
            <p className="truncate text-xs text-zinc-400">
              {getMeetingPdfFileName(meeting)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 shadow-lg shadow-amber-500/15 transition hover:bg-amber-400 active:scale-[0.98]"
        >
          {exported ? (
            <>
              <Check className="h-4 w-4 stroke-[2.5]" />
              <span>PDF Downloaded</span>
            </>
          ) : (
            <>
              <Download className="h-4 w-4 stroke-[2.2]" />
              <span>Export PDF</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
