"use client";

import {
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  AlertTriangle,
  Cloud,
  CloudOff,
} from "lucide-react";
import type { AppConfigStatus } from "@/lib/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  config: AppConfigStatus | null;
  isDriveConnected: boolean;
  model: string;
  onModelChange: (val: string) => void;
  languageHint: string;
  onLanguageHintChange: (val: string) => void;
}

export function SettingsModal({
  open,
  onClose,
  config,
  isDriveConnected,
  model,
  onModelChange,
  languageHint,
  onLanguageHintChange,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {config && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  config.geminiConfigured
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                }`}
                title={
                  config.geminiConfigured
                    ? "Google AI Studio API key is configured"
                    : "Add GEMINI_API_KEY in .env.local"
                }
              >
                {config.geminiConfigured ? (
                  <Sparkles className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {config.geminiConfigured ? "AI Studio Ready" : "AI Key Missing"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                  isDriveConnected
                    ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                    : "border-zinc-700 bg-zinc-900 text-zinc-400"
                }`}
              >
                {isDriveConnected ? (
                  <Cloud className="h-3.5 w-3.5" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5" />
                )}
                {isDriveConnected ? "Drive Connected" : "Local Storage"}
              </span>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Gemini Multimodal Model ID (Audio → Minutes in 1 Call)
            </label>
            <input
              type="text"
              value={model}
              onChange={(e) => onModelChange(e.target.value)}
              placeholder="e.g., gemini-3.5-flash-lite or gemini-3.5-flash"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-zinc-500">
              Overrides <code>GEMINI_MODEL</code> for this session. Processes both
              audio understanding and minutes formatting in a single API call.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Spoken Language / Code-Switching Hint
            </label>
            <input
              type="text"
              value={languageHint}
              onChange={(e) => onLanguageHintChange(e.target.value)}
              placeholder="e.g., English, Tagalog (Filipino), and Bisaya (Cebuano)"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          {config && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-3.5 text-xs">
              <div className="mb-2 font-semibold text-zinc-200">
                Server Configuration Checklist
              </div>
              <ul className="space-y-1.5">
                <li className="flex items-center gap-2">
                  {config.geminiConfigured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-400" />
                  )}
                  <span className="text-zinc-300">
                    Google AI Studio (<code>GEMINI_API_KEY</code>)
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {config.googleDriveConfigured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-zinc-500" />
                  )}
                  <span className="text-zinc-300">
                    Google Drive OAuth (Folder: <code>{config.driveFolderName}</code>)
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  {config.metaSendApiConfigured ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-zinc-500" />
                  )}
                  <span className="text-zinc-300">
                    Optional Meta Page Send API (<code>META_PAGE_ACCESS_TOKEN</code>)
                  </span>
                </li>
              </ul>
              <p className="mt-2.5 text-[11px] text-zinc-500">
                See the <code>docs/</code> folder in this repository for step-by-step setup guides.
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
