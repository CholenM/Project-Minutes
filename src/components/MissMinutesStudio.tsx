"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Download, RotateCcw, X } from "lucide-react";
import { Header } from "./Header";
import { RecorderPanel, type PipelineStage } from "./RecorderPanel";
import { MinutesEditor } from "./MinutesEditor";
import { ExportShareBar } from "./ExportShareBar";
import { MeetingHistory } from "./MeetingHistory";
import {
  deleteLocalMeeting,
  loadLocalMeetings,
  saveLocalMeeting,
} from "@/lib/local-storage";
import type {
  MeetingMinutes,
  ProcessMeetingResponse,
  TemplateStyle,
} from "@/lib/types";

interface PendingAudio {
  blob: Blob;
  durationSeconds: number;
  title: string;
  templateStyle: TemplateStyle;
}

function getAudioExtension(mimeType: string): string {
  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("mpeg")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

function formatDurationBrief(seconds: number): string {
  if (!seconds) return "";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function MissMinutesStudio() {
  // Current meeting metadata inputs
  const [title, setTitle] = useState("");
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>("standard");

  // Pipeline & active meeting state
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [pendingAudio, setPendingAudio] = useState<PendingAudio | null>(null);
  const [activeMeeting, setActiveMeeting] = useState<MeetingMinutes | null>(null);

  // History
  const [meetings, setMeetings] = useState<MeetingMinutes[]>([]);

  // Load local meetings on mount
  useEffect(() => {
    setMeetings(loadLocalMeetings());
  }, []);

  const commitMeetingResult = (
    payload: ProcessMeetingResponse["minutes"],
    durationSeconds: number,
    existingId?: string
  ) => {
    const now = new Date().toISOString();
    const completed: MeetingMinutes = {
      id: existingId || crypto.randomUUID(),
      ...payload,
      durationSeconds,
      storageSource: "local",
      createdAt: now,
      updatedAt: now,
    };

    setActiveMeeting(completed);
    saveLocalMeeting(completed);
    setMeetings((prev) => [completed, ...prev.filter((m) => m.id !== completed.id)]);

    if (!existingId) {
      setTitle("");
      setTemplateStyle("standard");
    }
  };

  /**
   * Single-call multimodal audio processing: Audio -> Structured Minutes + Transcript.
   * Keeps the recorded/uploaded Blob in pendingAudio until processing succeeds so
   * users can safely retry on 429/503/network errors without losing their meeting.
   */
  const processPendingAudio = async (pending: PendingAudio) => {
    setPipelineError(null);
    setActiveMeeting(null);
    setStage("processing");

    try {
      const formData = new FormData();
      const ext = getAudioExtension(pending.blob.type);

      formData.append("audio", pending.blob, `meeting.${ext}`);
      if (pending.title.trim()) formData.append("title", pending.title.trim());
      formData.append("date", new Date().toISOString().slice(0, 10));
      formData.append("templateStyle", pending.templateStyle);

      const res = await fetch("/api/process-meeting", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as ProcessMeetingResponse & {
        error?: string;
      };

      if (!res.ok || !data.minutes) {
        throw new Error(data.error || "Failed to process meeting audio.");
      }

      setPendingAudio(null);
      commitMeetingResult(data.minutes, pending.durationSeconds);
    } catch (err) {
      setPipelineError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setStage("idle");
    }
  };

  const handleAudioReady = async (blob: Blob, durationSeconds: number) => {
    const pending: PendingAudio = {
      blob,
      durationSeconds,
      title: title.trim(),
      templateStyle,
    };
    setPendingAudio(pending);
    await processPendingAudio(pending);
  };

  const handleRetryProcessing = async () => {
    if (!pendingAudio || stage === "processing") return;
    await processPendingAudio({
      ...pendingAudio,
      title: title.trim() || pendingAudio.title,
      templateStyle,
    });
  };

  const handleDownloadPendingAudio = () => {
    if (!pendingAudio) return;
    const ext = getAudioExtension(pendingAudio.blob.type);
    const url = URL.createObjectURL(pendingAudio.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meeting-recording-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const formatFromText = async (rawTranscript: string, existingId?: string) => {
    setPipelineError(null);
    setStage("processing");
    try {
      const res = await fetch("/api/format-minutes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawTranscript,
          title: activeMeeting?.title || undefined,
          date: activeMeeting?.date || new Date().toISOString().slice(0, 10),
          attendees: activeMeeting?.attendees || [],
          templateStyle: activeMeeting?.templateStyle || "standard",
        }),
      });

      const data = (await res.json()) as ProcessMeetingResponse & {
        error?: string;
      };
      if (!res.ok || !data.minutes) {
        throw new Error(data.error || "Failed to format transcript.");
      }

      commitMeetingResult(
        data.minutes,
        activeMeeting?.durationSeconds || 0,
        existingId
      );
    } catch (err) {
      setPipelineError(
        err instanceof Error ? err.message : "Failed to format transcript."
      );
    } finally {
      setStage("idle");
    }
  };

  const handleMeetingChange = (updated: MeetingMinutes) => {
    setActiveMeeting(updated);
    saveLocalMeeting(updated);
    setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleDeleteMeeting = (meeting: MeetingMinutes) => {
    deleteLocalMeeting(meeting.id);
    setMeetings((prev) => prev.filter((m) => m.id !== meeting.id));
    if (activeMeeting?.id === meeting.id) {
      setActiveMeeting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0c0c0f]">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {pipelineError && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3.5 text-xs text-red-200">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <div>
                  <div>
                    <strong className="font-semibold">Processing Failed: </strong>
                    {pipelineError}
                  </div>
                  {pendingAudio && (
                    <p className="mt-1 text-[11px] text-red-200/80">
                      Your recording is safe
                      {pendingAudio.durationSeconds > 0
                        ? ` (${formatDurationBrief(pendingAudio.durationSeconds)})`
                        : ""}{" "}
                      — you can retry processing or download a backup copy.
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPipelineError(null);
                  setPendingAudio(null);
                }}
                title="Dismiss"
                className="rounded p-1 text-red-300/70 transition hover:bg-red-500/20 hover:text-red-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pendingAudio && stage === "idle" && (
              <div className="mt-3 flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={handleRetryProcessing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry Processing
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPendingAudio}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-zinc-900/80 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800"
                >
                  <Download className="h-3.5 w-3.5 text-amber-400" />
                  Download Audio Backup
                </button>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Primary Workspace */}
          <div className="space-y-6 lg:col-span-8 xl:col-span-9">
            <RecorderPanel
              title={title}
              onTitleChange={setTitle}
              templateStyle={templateStyle}
              onTemplateStyleChange={setTemplateStyle}
              stage={stage}
              onAudioReady={handleAudioReady}
              onRecordingStateChange={(next) => {
                if (next === "recording" && stage === "idle") {
                  setActiveMeeting(null);
                  setPipelineError(null);
                  setPendingAudio(null);
                }
                setStage(next);
              }}
            />

            {activeMeeting && (
              <>
                <ExportShareBar meeting={activeMeeting} />
                <MinutesEditor
                  meeting={activeMeeting}
                  onChange={handleMeetingChange}
                  onReformat={() => {
                    if (activeMeeting.rawTranscript.trim()) {
                      formatFromText(activeMeeting.rawTranscript, activeMeeting.id);
                    }
                  }}
                  isReformatting={stage === "processing"}
                />
              </>
            )}
          </div>

          {/* Archive Sidebar */}
          <div className="lg:col-span-4 xl:col-span-3">
            <MeetingHistory
              meetings={meetings}
              activeId={activeMeeting?.id || null}
              onSelect={(m) => {
                setActiveMeeting(m);
              }}
              onDelete={handleDeleteMeeting}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
