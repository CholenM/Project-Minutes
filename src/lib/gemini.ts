import { GoogleGenAI, Type } from "@google/genai";
import type { TemplateStyle } from "./types";

export const DEFAULT_LANGUAGE_HINT =
  "English, Tagalog (Filipino), and Bisaya (Cebuano) — speakers frequently code-switch mid-sentence";

export function getDefaultModel(): string {
  return (
    process.env.GEMINI_MODEL?.trim() ||
    process.env.GEMINI_FORMATTER_MODEL?.trim() ||
    "gemini-3.5-flash-lite"
  );
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it to .env.local (see docs/01-google-ai-studio-setup.md)."
    );
  }
  return new GoogleGenAI({ apiKey });
}

const TEMPLATE_GUIDANCE: Record<TemplateStyle, string> = {
  brief:
    "Short, scannable summary focused only on key takeaways, decisions, and action items. Keep discussion points concise and omit minor back-and-forth.",
  standard:
    "Balanced, clear everyday meeting notes covering the summary, main discussion topics, decisions, and action items.",
  detailed:
    "Thorough, exact record of the meeting. Preserve specific details, numbers, dates, reasoning, nuances, and key quotes without over-summarizing.",
};

function normalizeTemplateStyle(style?: string): TemplateStyle {
  if (style === "brief" || style === "standard" || style === "detailed") {
    return style;
  }
  return "standard";
}

export interface FormattedMinutesPayload {
  title: string;
  executiveSummary: string;
  attendees: string[];
  discussionPoints: {
    topic: string;
    summary: string;
    keyDetails: string[];
  }[];
  decisions: string[];
  actionItems: {
    task: string;
    owner: string;
    dueDate: string;
    status: "open" | "done";
  }[];
  nextSteps: string[];
  cleanedTranscript: string;
}

const MINUTES_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    executiveSummary: { type: Type.STRING },
    attendees: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    discussionPoints: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          summary: { type: Type.STRING },
          keyDetails: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["topic", "summary", "keyDetails"],
      },
    },
    decisions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    actionItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          task: { type: Type.STRING },
          owner: { type: Type.STRING },
          dueDate: { type: Type.STRING },
          status: { type: Type.STRING, enum: ["open", "done"] },
        },
        required: ["task", "owner", "dueDate", "status"],
      },
    },
    nextSteps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    cleanedTranscript: { type: Type.STRING },
  },
  required: [
    "title",
    "executiveSummary",
    "attendees",
    "discussionPoints",
    "decisions",
    "actionItems",
    "nextSteps",
    "cleanedTranscript",
  ],
};

function buildSystemInstruction(style: TemplateStyle, languageContext: string): string {
  return [
    "You are Project Minutes, an elite multilingual executive assistant fluent in English, Tagalog (Filipino), and Bisaya (Cebuano).",
    "You listen directly to meeting audio (or read meeting transcripts) and produce accurate, polished, ready-to-share meeting minutes in ONE pass.",
    `Expected Languages & Code-Switching: ${languageContext}.`,
    "Your responsibilities:",
    "1. Accurately understand rapid mid-sentence code-switching between English, Tagalog (Filipino), and Bisaya (Cebuano) (Taglish / Bislish) without losing nuance, commitments, or decisions.",
    "2. Write the structured sections (title, executiveSummary, discussionPoints, decisions, actionItems, nextSteps) in clear, professional English so any stakeholder can read them effortlessly.",
    "3. In cleanedTranscript, transcribe the meeting cleanly with speaker labels (e.g. 'Speaker 1:', 'Speaker 2:', or spoken names) and timestamps [MM:SS], preserving the speakers' original languages (English/Tagalog/Bisaya words and particles like 'gyud/jud', 'bitaw', 'kanang', 'unsa', 'di ba', 'naman', 'kasi', 'po', 'lang') while fixing filler clutter and punctuation.",
    "4. Never fabricate decisions, dates, owners, or speech that were not present in the audio/transcript. Use 'Unassigned' or 'TBD' when missing.",
    `5. Formatting style (${style}): ${TEMPLATE_GUIDANCE[style]}`,
  ].join("\n");
}

function normalizeGeminiError(error: unknown): Error {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  if (msg.includes("429") || lower.includes("quota") || lower.includes("rate limit")) {
    return new Error(
      "AI service rate limit reached (429). Wait 30–60 seconds and click Retry."
    );
  }
  if (
    msg.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("high demand")
  ) {
    return new Error(
      "AI service is experiencing high demand right now (503). Wait a moment and click Retry."
    );
  }
  return error instanceof Error ? error : new Error(msg);
}

/**
 * Single-call multimodal pipeline: Audio -> Structured Meeting Minutes + Transcript.
 * Uses inline base64 for files <= 15 MB, and Gemini Files API for larger files (up to 100 MB).
 */
export async function processAudioToMinutes(params: {
  buffer: Buffer;
  mimeType: string;
  title?: string;
  date?: string;
  attendees?: string[];
  templateStyle?: TemplateStyle;
  languageHint?: string;
  modelOverride?: string;
}): Promise<{ data: FormattedMinutesPayload; model: string }> {
  const ai = getGeminiClient();
  const model = params.modelOverride?.trim() || getDefaultModel();
  const style: TemplateStyle = normalizeTemplateStyle(params.templateStyle);
  const languageContext = params.languageHint?.trim() || DEFAULT_LANGUAGE_HINT;
  const mimeType = params.mimeType || "audio/webm";

  const systemInstruction = buildSystemInstruction(style, languageContext);
  const userPrompt = [
    `Meeting Title Hint: ${params.title?.trim() || "(Infer a clear, concise title from the audio)"}`,
    `Meeting Date: ${params.date || new Date().toISOString().slice(0, 10)}`,
    `Known Attendees: ${params.attendees?.length ? params.attendees.join(", ") : "(Infer any named attendees from the audio, or return empty array)"}`,
    "",
    "Listen to the attached meeting audio carefully and return the structured JSON meeting minutes and cleaned multilingual transcript.",
  ].join("\n");

  const useFilesApi = params.buffer.length > 15 * 1024 * 1024;

  try {
    let text = "";

    if (useFilesApi) {
      const audioBlob = new Blob([new Uint8Array(params.buffer)], {
        type: mimeType,
      });
      const uploaded = await ai.files.upload({
        file: audioBlob,
        config: { mimeType },
      });

      try {
        // Wait briefly if file is still processing on Google's side
        let fileState = uploaded.state;
        let fileName = uploaded.name;
        let attempts = 0;
        while (fileState === "PROCESSING" && fileName && attempts < 15) {
          await new Promise((r) => setTimeout(r, 2000));
          const check = await ai.files.get({ name: fileName });
          fileState = check.state;
          attempts += 1;
        }

        const response = await ai.models.generateContent({
          model,
          contents: [
            {
              role: "user",
              parts: [
                { text: userPrompt },
                {
                  fileData: {
                    fileUri: uploaded.uri,
                    mimeType: uploaded.mimeType || mimeType,
                  },
                },
              ],
            },
          ],
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema: MINUTES_RESPONSE_SCHEMA,
          },
        });
        text = response.text?.trim() || "";
      } finally {
        if (uploaded.name) {
          await ai.files.delete({ name: uploaded.name }).catch(() => {});
        }
      }
    } else {
      const base64Audio = params.buffer.toString("base64");
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              { text: userPrompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: MINUTES_RESPONSE_SCHEMA,
        },
      });
      text = response.text?.trim() || "";
    }

    if (!text) {
      throw new Error("Gemini returned an empty response. Check that your audio contains audible speech.");
    }

    const parsed = JSON.parse(text) as FormattedMinutesPayload;
    return { data: parsed, model };
  } catch (error) {
    throw normalizeGeminiError(error);
  }
}

/**
 * Text-to-Minutes formatter (used when pasting a transcript or clicking Re-format with LLM).
 */
export async function formatMeetingMinutes(params: {
  rawTranscript: string;
  title?: string;
  date?: string;
  attendees?: string[];
  templateStyle?: TemplateStyle;
  languageHint?: string;
  modelOverride?: string;
}): Promise<{ data: FormattedMinutesPayload; model: string }> {
  const ai = getGeminiClient();
  const model = params.modelOverride?.trim() || getDefaultModel();
  const style: TemplateStyle = normalizeTemplateStyle(params.templateStyle);
  const languageContext = params.languageHint?.trim() || DEFAULT_LANGUAGE_HINT;

  const systemInstruction = buildSystemInstruction(style, languageContext);
  const userPrompt = [
    `Meeting Title Hint: ${params.title?.trim() || "(Infer a clear, concise title from the transcript)"}`,
    `Meeting Date: ${params.date || new Date().toISOString().slice(0, 10)}`,
    `Known Attendees: ${params.attendees?.length ? params.attendees.join(", ") : "(Infer any named attendees from the transcript, or return empty array)"}`,
    "",
    "MEETING TRANSCRIPT:",
    params.rawTranscript,
  ].join("\n");

  try {
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: MINUTES_RESPONSE_SCHEMA,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("The formatter LLM returned an empty response.");
    }

    const parsed = JSON.parse(text) as FormattedMinutesPayload;
    return { data: parsed, model };
  } catch (error) {
    throw normalizeGeminiError(error);
  }
}
