import { NextRequest, NextResponse } from "next/server";
import { formatMeetingMinutes } from "@/lib/gemini";
import type { TemplateStyle } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      rawTranscript?: string;
      title?: string;
      date?: string;
      attendees?: string[];
      templateStyle?: TemplateStyle;
      languageHint?: string;
      formatterModel?: string;
    };

    if (!body.rawTranscript?.trim()) {
      return NextResponse.json(
        { error: "rawTranscript is required to format meeting minutes." },
        { status: 400 }
      );
    }

    const { data, model } = await formatMeetingMinutes({
      rawTranscript: body.rawTranscript,
      title: body.title,
      date: body.date,
      attendees: body.attendees,
      templateStyle: body.templateStyle,
      languageHint: body.languageHint,
      modelOverride: body.formatterModel,
    });

    return NextResponse.json({
      minutes: {
        title: data.title || body.title || "Untitled Meeting",
        date: body.date || new Date().toISOString().slice(0, 10),
        attendees: data.attendees || body.attendees || [],
        templateStyle: body.templateStyle || "standard",
        executiveSummary: data.executiveSummary,
        discussionPoints: data.discussionPoints,
        decisions: data.decisions,
        actionItems: data.actionItems,
        nextSteps: data.nextSteps,
        rawTranscript: body.rawTranscript,
        cleanedTranscript: data.cleanedTranscript,
        model,
      },
      model,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to format meeting minutes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
