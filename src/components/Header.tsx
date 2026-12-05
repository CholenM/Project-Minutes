"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import {
  Clock,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  Settings,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { AppConfigStatus } from "@/lib/types";

interface HeaderProps {
  config: AppConfigStatus | null;
  onOpenSettings: () => void;
}

export function Header({ config, onOpenSettings }: HeaderProps) {
  const { data: session, status } = useSession();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0c0c0f]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-zinc-950 shadow-lg shadow-amber-500/20">
            <Clock className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-white">
                Miss Minutes
              </h1>
              <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 sm:inline-block">
                AI Meeting Scribe
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Record or Upload Audio → Gemini AI Minutes → PDF &amp; Drive
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {config && (
            <div className="hidden items-center gap-2 md:flex">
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
                  session?.accessToken
                    ? "border-sky-500/30 bg-sky-500/10 text-sky-300"
                    : "border-zinc-700 bg-zinc-900 text-zinc-400"
                }`}
              >
                {session?.accessToken ? (
                  <Cloud className="h-3.5 w-3.5" />
                ) : (
                  <CloudOff className="h-3.5 w-3.5" />
                )}
                {session?.accessToken ? "Drive Connected" : "Local Storage"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
          >
            <Settings className="h-4 w-4 text-zinc-400" />
            <span className="hidden sm:inline">Models &amp; Setup</span>
          </button>

          {status === "authenticated" && session?.user ? (
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-zinc-400 lg:inline">
                {session.user.email}
              </span>
              <button
                type="button"
                onClick={() => signOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
              >
                <LogOut className="h-4 w-4 text-zinc-400" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => signIn("google")}
              disabled={config ? !config.googleDriveConfigured : false}
              title={
                config && !config.googleDriveConfigured
                  ? "Configure Google OAuth env vars to enable Google Drive sign-in (see docs/02-google-drive-oauth-setup.md)"
                  : "Sign in with Google to save minutes & PDFs to Google Drive"
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <LogIn className="h-4 w-4" />
              <span>Connect Google Drive</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
