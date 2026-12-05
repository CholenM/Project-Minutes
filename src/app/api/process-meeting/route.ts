import { NextRequest, NextResponse } from "next/server";
import { processAudioToMinutes } from "@/lib/gemini";
import type { TemplateStyle } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB (uses Gemini Files API > 15 MB)

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audio = formData.get("audio");
    const title = formData.get("title")?.toString() || "";
    const date = formData.get("date")?.toString() || new Date().toISOString().slice(0, 10);
    const attendeesRaw = formData.get("attendees")?.toString() || "";
    const templateStyle = (formData.get("templateStyle")?.toString() ||
      "standard") as TemplateStyle;
    const languageHint = formData.get("languageHint")?.toString() || "";
    const modelOverride = formData.get("model")?.toString() || "";

    if (!audio || !(audio instanceof File)) {
      return NextResponse.json(
        { error: "Missing audio file in form data field 'audio'." },
        { status: 400 }
      );
    }

    if (audio.size === 0) {
      return NextResponse.json(
        { error: "Uploaded audio file is empty." },
        { status: 400 }
      );
    }

    if (audio.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          error:
            "Audio file exceeds 100 MB limit. Please compress the recording first.",
        },
        { status: 413 }
      );
    }

    const attendees = attendeesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const arrayBuffer = await audio.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = audio.type || "audio/webm";

    const { data, model } = await processAudioToMinutes({
      buffer,
      mimeType,
      title,
      date,
      attendees,
      templateStyle,
      languageHint,
      modelOverride,
    });

    return NextResponse.json({
      minutes: {
        title: data.title || title || "Untitled Meeting",
        date,
        attendees: data.attendees || attendees,
        templateStyle,
        executiveSummary: data.executiveSummary,
        discussionPoints: data.discussionPoints,
        decisions: data.decisions,
        actionItems: data.actionItems,
        nextSteps: data.nextSteps,
        rawTranscript: data.cleanedTranscript,
        cleanedTranscript: data.cleanedTranscript,
        model,
      },
      model,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to process meeting audio.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
