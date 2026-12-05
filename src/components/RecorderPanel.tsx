"use client";

import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Square,
  Pause,
  Play,
  Upload,
  FileText,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { TemplateStyle } from "@/lib/types";

export type PipelineStage = "idle" | "recording" | "paused" | "processing";

interface RecorderPanelProps {
  title: string;
  onTitleChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  attendeesText: string;
  onAttendeesTextChange: (value: string) => void;
  templateStyle: TemplateStyle;
  onTemplateStyleChange: (value: TemplateStyle) => void;
  languageHint: string;
  onLanguageHintChange: (value: string) => void;
  stage: PipelineStage;
  model: string;
  onAudioReady: (blob: Blob, durationSeconds: number) => void;
  onTranscriptSubmit: (rawTranscript: string) => void;
  onRecordingStateChange: (state: "idle" | "recording" | "paused") => void;
}

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hrs > 0 ? `${String(hrs).padStart(2, "0")}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function RecorderPanel({
  title,
  onTitleChange,
  date,
  onDateChange,
  attendeesText,
  onAttendeesTextChange,
  templateStyle,
  onTemplateStyleChange,
  languageHint,
  onLanguageHintChange,
  stage,
  model,
  onAudioReady,
  onTranscriptSubmit,
  onRecordingStateChange,
}: RecorderPanelProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [showPasteMode, setShowPasteMode] = useState(false);
  const [pastedTranscript, setPastedTranscript] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);

  // Waveform visualizer refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const isBusy = stage === "processing";
  const isRecording = stage === "recording";
  const isPaused = stage === "paused";

  useEffect(() => {
    return () => {
      cleanupAudioResources();
    };
  }, []);

  const cleanupAudioResources = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startWaveform = (stream: MediaStream) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const audioCtx = new AudioCtx();
    audioCtxRef.current = audioCtx;
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      analyser.getByteFrequencyData(dataArray);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const barCount = 48;
      const step = Math.floor(bufferLength / barCount);
      const barWidth = canvas.width / barCount - 2;

      for (let i = 0; i < barCount; i++) {
        const val = dataArray[i * step] || 0;
        const barHeight = Math.max(4, (val / 255) * (canvas.height - 6));
        const x = i * (barWidth + 2);
        const y = (canvas.height - barHeight) / 2;

        ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }
    };

    draw();
  };

  const handleStartRecording = async () => {
    setMicError(null);
    chunksRef.current = [];
    setElapsedSeconds(0);
    elapsedRef.current = 0;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = new MediaRecorder(stream, {
        ...(preferredMime ? { mimeType: preferredMime } : {}),
        audioBitsPerSecond: 24000, // ~1.8 MB per 10 mins — ~25 min fits inside a single Vercel request
      });

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const finalDuration = elapsedRef.current;
        cleanupAudioResources();
        if (blob.size > 0) {
          onAudioReady(blob, finalDuration);
        } else {
          onRecordingStateChange("idle");
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      onRecordingStateChange("recording");

      startWaveform(stream);

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
      }, 1000);
    } catch (err) {
      cleanupAudioResources();
      setMicError(
        err instanceof Error
          ? `Microphone access failed: ${err.message}`
          : "Could not access microphone. Please grant microphone permissions."
      );
      onRecordingStateChange("idle");
    }
  };

  const handlePauseResume = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;

    if (recorder.state === "recording") {
      recorder.pause();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      onRecordingStateChange("paused");
    } else if (recorder.state === "paused") {
      recorder.resume();
      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSeconds(elapsedRef.current);
      }, 1000);
      onRecordingStateChange("recording");
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onAudioReady(file, 0);
    e.target.value = "";
  };

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/80 p-5 shadow-xl sm:p-6">
      {/* Meeting Metadata Inputs */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Meeting Title <span className="text-zinc-600">(optional — AI can infer)</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            disabled={isBusy}
            placeholder="e.g., Q4 Product Roadmap Sync"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            disabled={isBusy}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500/60 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Minutes Style
          </label>
          <select
            value={templateStyle}
            onChange={(e) => onTemplateStyleChange(e.target.value as TemplateStyle)}
            disabled={isBusy}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500/60 focus:outline-none"
          >
            <option value="standard">Standard Corporate</option>
            <option value="executive">Executive Brief</option>
            <option value="standup">Agile Standup</option>
            <option value="board">Formal Board Minutes</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Spoken Languages / Code-Switching
          </label>
          <select
            value={languageHint}
            onChange={(e) => onLanguageHintChange(e.target.value)}
            disabled={isBusy}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500/60 focus:outline-none"
          >
            <option value="English, Tagalog (Filipino), and Bisaya (Cebuano) — speakers frequently code-switch mid-sentence">
              English + Tagalog + Bisaya (Code-Switch)
            </option>
            <option value="English and Tagalog (Taglish) — speakers frequently code-switch mid-sentence">
              English + Tagalog (Taglish)
            </option>
            <option value="English and Bisaya (Cebuano / Bislish) — speakers frequently code-switch mid-sentence">
              English + Bisaya (Bislish)
            </option>
            <option value="English only">English Only</option>
            <option value="Auto-detect all spoken languages and preserve code-switching accurately">
              Auto-Detect All Languages
            </option>
            {![
              "English, Tagalog (Filipino), and Bisaya (Cebuano) — speakers frequently code-switch mid-sentence",
              "English and Tagalog (Taglish) — speakers frequently code-switch mid-sentence",
              "English and Bisaya (Cebuano / Bislish) — speakers frequently code-switch mid-sentence",
              "English only",
              "Auto-detect all spoken languages and preserve code-switching accurately",
            ].includes(languageHint) && (
              <option value={languageHint}>Custom: {languageHint}</option>
            )}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Attendees <span className="text-zinc-600">(comma-separated, optional)</span>
          </label>
          <input
            type="text"
            value={attendeesText}
            onChange={(e) => onAttendeesTextChange(e.target.value)}
            disabled={isBusy}
            placeholder="e.g., John, Maria, Alex"
            className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Recorder / Pipeline Stage Area */}
      <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        {stage === "idle" && (
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={handleStartRecording}
                className="group relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-zinc-950 shadow-lg shadow-amber-500/25 transition hover:scale-105 active:scale-95"
              >
                <Mic className="h-7 w-7 stroke-[2.3]" />
              </button>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Ready to capture your meeting
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Click <strong className="text-amber-300">Start</strong> to record (or upload audio).
                  When you click <strong className="text-amber-300">End</strong>,{" "}
                  <code className="text-zinc-300">{model}</code> listens to the audio and
                  generates formatted minutes in <strong>one single API call</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800">
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                <span>Upload Audio</span>
                <input
                  type="file"
                  accept="audio/*,.webm,.mp3,.wav,.m4a,.ogg"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowPasteMode((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
              >
                <FileText className="h-3.5 w-3.5 text-sky-400" />
                <span>Paste Transcript</span>
              </button>
            </div>
          </div>
        )}

        {(isRecording || isPaused) && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`h-3 w-3 rounded-full ${
                    isRecording
                      ? "animate-pulse bg-red-500 shadow-lg shadow-red-500/60"
                      : "bg-amber-400"
                  }`}
                />
                <span className="font-mono text-2xl font-bold tracking-wider text-white">
                  {formatTimer(elapsedSeconds)}
                </span>
                <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                  {isRecording ? "Recording Audio" : "Paused"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePauseResume}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700"
                >
                  {isRecording ? (
                    <>
                      <Pause className="h-4 w-4" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" /> Resume
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-red-600/20 transition hover:bg-red-500"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  End Meeting &amp; Process
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={640}
              height={54}
              className="h-14 w-full rounded-lg border border-zinc-800 bg-zinc-950/90"
            />
          </div>
        )}

        {isBusy && (
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
              <span className="text-sm font-semibold text-white">
                Listening to audio &amp; generating structured minutes in a single Gemini call...
              </span>
            </div>

            <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Single-Model Processing: {model} (1 API request)</span>
            </div>
          </div>
        )}
      </div>

      {/* Paste Raw Transcript Drawer */}
      {showPasteMode && stage === "idle" && (
        <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
          <label className="mb-1.5 block text-xs font-medium text-zinc-300">
            Paste a raw transcript to run Stage 2 (Gemini Formatter) directly:
          </label>
          <textarea
            rows={5}
            value={pastedTranscript}
            onChange={(e) => setPastedTranscript(e.target.value)}
            placeholder="Paste raw speech-to-text transcript here..."
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
          />
          <div className="mt-2.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasteMode(false)}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!pastedTranscript.trim()}
              onClick={() => {
                onTranscriptSubmit(pastedTranscript.trim());
                setShowPasteMode(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400 disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Format Minutes
            </button>
          </div>
        </div>
      )}

      {micError && (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {micError}
        </p>
      )}
    </section>
  );
}
