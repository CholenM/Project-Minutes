"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import {
  Download,
  CloudUpload,
  Send,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Share2,
  X,
} from "lucide-react";
import {
  downloadMeetingPdf,
  generateMeetingPdfBase64,
  generateMeetingPdfBlob,
  getMeetingPdfFileName,
} from "@/lib/pdf";
import type { AppConfigStatus, MeetingMinutes } from "@/lib/types";

interface ExportShareBarProps {
  meeting: MeetingMinutes;
  config: AppConfigStatus | null;
  onMeetingSaved: (updated: MeetingMinutes) => void;
}

function buildMessengerTextSummary(meeting: MeetingMinutes): string {
  const lines: string[] = [
    `📋 Meeting Minutes: ${meeting.title}`,
    `📅 Date: ${meeting.date}`,
    "",
    `Summary: ${meeting.executiveSummary}`,
  ];

  if (meeting.decisions.length > 0) {
    lines.push("", "✅ Decisions:");
    meeting.decisions.forEach((d) => lines.push(`• ${d}`));
  }

  if (meeting.actionItems.length > 0) {
    lines.push("", "📌 Action Items:");
    meeting.actionItems.forEach((a) =>
      lines.push(`• ${a.task} (${a.owner}, due: ${a.dueDate})`)
    );
  }

  if (meeting.drivePdfUrl) {
    lines.push("", `📄 Full PDF: ${meeting.drivePdfUrl}`);
  }

  return lines.join("\n");
}

export function ExportShareBar({
  meeting,
  config,
  onMeetingSaved,
}: ExportShareBarProps) {
  const { data: session } = useSession();
  const [includeTranscript, setIncludeTranscript] = useState(true);
  const [makePublicLink, setMakePublicLink] = useState(true);
  const [isSavingDrive, setIsSavingDrive] = useState(false);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  const [showMessengerModal, setShowMessengerModal] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Optional Meta Page Send API fields
  const [recipientPsid, setRecipientPsid] = useState("");
  const [isSendingMeta, setIsSendingMeta] = useState(false);

  const handleDownloadPdf = () => {
    downloadMeetingPdf(meeting, { includeTranscript });
  };

  const handleSaveToDrive = async (
    forcePublic?: boolean
  ): Promise<MeetingMinutes | null> => {
    setDriveError(null);
    setDriveStatus(null);
    setIsSavingDrive(true);
    try {
      const pdfBase64 = await generateMeetingPdfBase64(meeting, {
        includeTranscript,
      });

      const res = await fetch("/api/drive/meetings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meeting,
          pdfBase64,
          makePublicLink: forcePublic ?? makePublicLink,
        }),
      });

      const data = (await res.json()) as {
        meeting?: MeetingMinutes;
        error?: string;
      };

      if (!res.ok || !data.meeting) {
        throw new Error(data.error || "Failed to save to Google Drive.");
      }

      onMeetingSaved(data.meeting);
      setDriveStatus("Saved PDF & record to Google Drive!");
      return data.meeting;
    } catch (err) {
      setDriveError(
        err instanceof Error ? err.message : "Failed to save to Google Drive."
      );
      return null;
    } finally {
      setIsSavingDrive(false);
    }
  };

  const handleNativeSharePdf = async () => {
    setShareFeedback(null);
    try {
      const blob = generateMeetingPdfBlob(meeting, { includeTranscript });
      const file = new File([blob], getMeetingPdfFileName(meeting), {
        type: "application/pdf",
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Meeting Minutes: ${meeting.title}`,
          text: buildMessengerTextSummary(meeting),
          files: [file],
        });
        setShareFeedback("Shared PDF via system share sheet!");
      } else {
        downloadMeetingPdf(meeting, { includeTranscript });
        await navigator.clipboard.writeText(buildMessengerTextSummary(meeting));
        setShareFeedback(
          "Your browser doesn't support direct file sharing — PDF downloaded and summary copied so you can drop it into Messenger."
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setShareFeedback(
        err instanceof Error ? err.message : "Could not open native share sheet."
      );
    }
  };

  const handleOpenMessengerLink = async () => {
    setShareFeedback(null);
    let current = meeting;

    if (!current.drivePdfUrl && session?.accessToken) {
      const saved = await handleSaveToDrive(true);
      if (saved) current = saved;
    }

    const summaryText = buildMessengerTextSummary(current);
    await navigator.clipboard.writeText(summaryText).catch(() => {});

    const targetUrl = current.drivePdfUrl || window.location.href;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const fbAppId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID;

    if (isMobile) {
      window.location.href = `fb-messenger://share/?link=${encodeURIComponent(
        targetUrl
      )}`;
      setShareFeedback("Opening Messenger app with link & copied summary...");
    } else if (fbAppId) {
      const dialogUrl = `https://www.facebook.com/dialog/send?app_id=${encodeURIComponent(
        fbAppId
      )}&link=${encodeURIComponent(targetUrl)}&redirect_uri=${encodeURIComponent(
        window.location.href
      )}`;
      window.open(dialogUrl, "_blank", "noopener,noreferrer");
      setShareFeedback("Opened Facebook Send Dialog & copied summary to clipboard.");
    } else {
      window.open("https://www.messenger.com/", "_blank", "noopener,noreferrer");
      setShareFeedback(
        current.drivePdfUrl
          ? "Summary + Google Drive PDF link copied! Paste directly into your Messenger chat."
          : "Summary copied! Download the PDF or connect Google Drive for a shareable link, then paste into Messenger."
      );
    }
  };

  const handleCopySummary = async () => {
    await navigator.clipboard.writeText(buildMessengerTextSummary(meeting));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleMetaSendApi = async () => {
    setShareFeedback(null);
    setIsSendingMeta(true);
    try {
      const res = await fetch("/api/messenger/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientPsid,
          title: meeting.title,
          summary: meeting.executiveSummary,
          pdfUrl: meeting.drivePdfUrl,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Meta Send API request failed.");
      }
      setShareFeedback("Sent via Meta Page Send API!");
    } catch (err) {
      setShareFeedback(
        err instanceof Error ? err.message : "Failed to send via Meta API."
      );
    } finally {
      setIsSendingMeta(false);
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-4 shadow-xl sm:p-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeTranscript}
              onChange={(e) => setIncludeTranscript(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-amber-500"
            />
            <span>Include cleaned transcript in PDF</span>
          </label>

          {session?.accessToken && (
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={makePublicLink}
                onChange={(e) => setMakePublicLink(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-amber-500"
              />
              <span>Shareable Drive link (for Messenger)</span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-amber-500/60 hover:bg-zinc-800"
          >
            <Download className="h-4 w-4 text-amber-400" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={() => handleSaveToDrive()}
            disabled={!session?.accessToken || isSavingDrive}
            title={
              session?.accessToken
                ? "Upload PDF & meeting record to your Google Drive"
                : "Connect Google Drive in the top bar first"
            }
            className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isSavingDrive ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CloudUpload className="h-4 w-4" />
            )}
            Save to Google Drive
          </button>

          <button
            type="button"
            onClick={() => setShowMessengerModal(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/20 transition hover:from-blue-500 hover:to-indigo-500"
          >
            <Send className="h-4 w-4" />
            Export &amp; Send to Messenger
          </button>
        </div>
      </div>

      {(driveStatus || driveError || meeting.drivePdfUrl) && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3 text-xs">
          <div>
            {driveStatus && <span className="text-emerald-400">{driveStatus}</span>}
            {driveError && <span className="text-red-400">{driveError}</span>}
          </div>
          {meeting.drivePdfUrl && (
            <a
              href={meeting.drivePdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
            >
              View PDF in Google Drive
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Messenger Share Modal */}
      {showMessengerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="h-5 w-5 text-blue-400" />
                <h3 className="text-base font-bold text-white">
                  Send PDF &amp; Minutes to Messenger
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMessengerModal(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleNativeSharePdf}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-left transition hover:border-blue-500/50 hover:bg-zinc-900"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    Share PDF File Directly (Web Share API)
                  </div>
                  <div className="text-xs text-zinc-400">
                    Attaches the generated PDF via your device share sheet (best on mobile/tablet).
                  </div>
                </div>
                <Share2 className="h-5 w-5 shrink-0 text-blue-400" />
              </button>

              <button
                type="button"
                onClick={handleOpenMessengerLink}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-left transition hover:border-blue-500/50 hover:bg-zinc-900"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    Open Messenger + Share Google Drive PDF Link
                  </div>
                  <div className="text-xs text-zinc-400">
                    Copies formatted summary &amp; Drive PDF link, then opens Messenger.
                  </div>
                </div>
                <ExternalLink className="h-5 w-5 shrink-0 text-sky-400" />
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-left transition hover:border-amber-500/50 hover:bg-zinc-900"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    Copy Messenger-Formatted Summary
                  </div>
                  <div className="text-xs text-zinc-400">
                    Copies clean bullet-point summary, decisions, action items &amp; PDF link.
                  </div>
                </div>
                {copiedSummary ? (
                  <Check className="h-5 w-5 shrink-0 text-emerald-400" />
                ) : (
                  <Copy className="h-5 w-5 shrink-0 text-amber-400" />
                )}
              </button>

              {config?.metaSendApiConfigured && (
                <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3.5">
                  <div className="mb-2 text-xs font-semibold text-blue-300">
                    Automated Meta Page Send API
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={recipientPsid}
                      onChange={(e) => setRecipientPsid(e.target.value)}
                      placeholder="Recipient PSID (or leave blank for default)"
                      className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={handleMetaSendApi}
                      disabled={isSendingMeta}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      {isSendingMeta ? "Sending..." : "Send"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {shareFeedback && (
              <p className="mt-4 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-amber-200">
                {shareFeedback}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
