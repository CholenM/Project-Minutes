"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle } from "lucide-react";
import { Header } from "./Header";
import { RecorderPanel, type PipelineStage } from "./RecorderPanel";
import { MinutesEditor } from "./MinutesEditor";
import { ExportShareBar } from "./ExportShareBar";
import { MeetingHistory } from "./MeetingHistory";
import { SettingsModal } from "./SettingsModal";
import {
  deleteLocalMeeting,
  loadLocalMeetings,
  saveLocalMeeting,
} from "@/lib/local-storage";
import type {
  AppConfigStatus,
  MeetingMinutes,
  ProcessMeetingResponse,
  TemplateStyle,
} from "@/lib/types";

export function MissMinutesStudio() {
  const { data: session } = useSession();

  const [config, setConfig] = useState<AppConfigStatus | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Single multimodal model override (default populated from /api/config)
  const [model, setModel] = useState("gemini-3.5-flash-lite");
  const [languageHint, setLanguageHint] = useState(
    "English, Tagalog (Filipino), and Bisaya (Cebuano) — speakers frequently code-switch mid-sentence"
  );

  // Current meeting metadata inputs
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendeesText, setAttendeesText] = useState("");
  const [templateStyle, setTemplateStyle] = useState<TemplateStyle>("standard");

  // Pipeline & active meeting state
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [pipelineError, setPipelineError] = useState<string | null>(null);
  const [activeMeeting, setActiveMeeting] = useState<MeetingMinutes | null>(null);

  // History
  const [meetings, setMeetings] = useState<MeetingMinutes[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState(false);

  // Load server config & local meetings on mount
  useEffect(() => {
    setMeetings(loadLocalMeetings());

    fetch("/api/config")
      .then((r) => r.json())
      .then((data: AppConfigStatus) => {
        setConfig(data);
        setModel(data.defaultModel);
      })
      .catch(() => {});
  }, []);

  const refreshDriveMeetings = useCallback(async () => {
    if (!session?.accessToken) return;
    setIsLoadingDrive(true);
    try {
      const res = await fetch("/api/drive/meetings");
      if (!res.ok) return;
      const data = (await res.json()) as { meetings?: MeetingMinutes[] };
      const driveList = data.meetings || [];
      const localList = loadLocalMeetings();

      const map = new Map<string, MeetingMinutes>();
      for (const m of localList) map.set(m.id, m);
      for (const m of driveList) map.set(m.id, m);

      const merged = Array.from(map.values()).sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      );
      setMeetings(merged);
    } finally {
      setIsLoadingDrive(false);
    }
  }, [session?.accessToken]);

  useEffect(() => {
    if (session?.accessToken) {
      refreshDriveMeetings();
    }
  }, [session?.accessToken, refreshDriveMeetings]);

  const parseAttendees = () =>
    attendeesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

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
    setTitle(completed.title);
    saveLocalMeeting(completed);
    setMeetings((prev) => [completed, ...prev.filter((m) => m.id !== completed.id)]);
  };

  /**
   * Single-call multimodal audio processing: Audio -> Structured Minutes + Transcript
   */
  const handleAudioReady = async (blob: Blob, durationSeconds: number) => {
    setPipelineError(null);
    setStage("processing");

    try {
      const formData = new FormData();
      const ext = blob.type.includes("mp4")
        ? "m4a"
        : blob.type.includes("mpeg")
          ? "mp3"
          : blob.type.includes("wav")
            ? "wav"
            : "webm";

      formData.append("audio", blob, `meeting.${ext}`);
      if (title.trim()) formData.append("title", title.trim());
      formData.append("date", date);
      if (attendeesText.trim()) formData.append("attendees", attendeesText.trim());
      formData.append("templateStyle", templateStyle);
      if (languageHint.trim()) formData.append("languageHint", languageHint.trim());
      if (model.trim()) formData.append("model", model.trim());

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

      commitMeetingResult(data.minutes, durationSeconds);
    } catch (err) {
      setPipelineError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setStage("idle");
    }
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
          title: title.trim() || undefined,
          date,
          attendees: parseAttendees(),
          templateStyle,
          languageHint: languageHint.trim() || undefined,
          formatterModel: model,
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

  const handleMeetingSavedToDrive = (updated: MeetingMinutes) => {
    setActiveMeeting(updated);
    saveLocalMeeting(updated);
    setMeetings((prev) => {
      const exists = prev.some((m) => m.id === updated.id);
      return exists
        ? prev.map((m) => (m.id === updated.id ? updated : m))
        : [updated, ...prev];
    });
  };

  const handleDeleteMeeting = async (meeting: MeetingMinutes) => {
    deleteLocalMeeting(meeting.id);
    setMeetings((prev) => prev.filter((m) => m.id !== meeting.id));
    if (activeMeeting?.id === meeting.id) {
      setActiveMeeting(null);
    }
    if (meeting.driveJsonFileId && session?.accessToken) {
      const params = new URLSearchParams();
      if (meeting.driveJsonFileId) params.set("jsonFileId", meeting.driveJsonFileId);
      if (meeting.drivePdfFileId) params.set("pdfFileId", meeting.drivePdfFileId);
      await fetch(`/api/drive/meetings?${params.toString()}`, {
        method: "DELETE",
      }).catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#0c0c0f]">
      <Header config={config} onOpenSettings={() => setSettingsOpen(true)} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {pipelineError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div>
              <strong className="font-semibold">Pipeline Error: </strong>
              {pipelineError}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Primary Workspace */}
          <div className="space-y-6 lg:col-span-8 xl:col-span-9">
            <RecorderPanel
              title={title}
              onTitleChange={setTitle}
              date={date}
              onDateChange={setDate}
              attendeesText={attendeesText}
              onAttendeesTextChange={setAttendeesText}
              templateStyle={templateStyle}
              onTemplateStyleChange={setTemplateStyle}
              languageHint={languageHint}
              onLanguageHintChange={setLanguageHint}
              stage={stage}
              model={model}
              onAudioReady={handleAudioReady}
              onTranscriptSubmit={(text) => formatFromText(text)}
              onRecordingStateChange={(next) => setStage(next)}
            />

            {activeMeeting && (
              <>
                <ExportShareBar
                  meeting={activeMeeting}
                  config={config}
                  onMeetingSaved={handleMeetingSavedToDrive}
                />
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
              isLoadingDrive={isLoadingDrive}
              isSignedIn={Boolean(session?.accessToken)}
              onSelect={(m) => {
                setActiveMeeting(m);
                setTitle(m.title);
                setDate(m.date);
                setAttendeesText(m.attendees.join(", "));
                setTemplateStyle(m.templateStyle);
              }}
              onDelete={handleDeleteMeeting}
              onRefreshDrive={refreshDriveMeetings}
            />
          </div>
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
        model={model}
        onModelChange={setModel}
        languageHint={languageHint}
        onLanguageHintChange={setLanguageHint}
      />
    </div>
  );
}
