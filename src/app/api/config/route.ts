import { NextResponse } from "next/server";
import { getDefaultModel } from "@/lib/gemini";
import type { AppConfigStatus } from "@/lib/types";

export async function GET() {
  const status: AppConfigStatus = {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    googleDriveConfigured: Boolean(
      process.env.GOOGLE_CLIENT_ID?.trim() &&
        process.env.GOOGLE_CLIENT_SECRET?.trim() &&
        process.env.AUTH_SECRET?.trim()
    ),
    metaSendApiConfigured: Boolean(process.env.META_PAGE_ACCESS_TOKEN?.trim()),
    facebookAppIdConfigured: Boolean(
      process.env.NEXT_PUBLIC_FACEBOOK_APP_ID?.trim()
    ),
    defaultModel: getDefaultModel(),
    driveFolderName: process.env.GOOGLE_DRIVE_FOLDER_NAME?.trim() || "Miss Minutes",
  };

  return NextResponse.json(status);
}
