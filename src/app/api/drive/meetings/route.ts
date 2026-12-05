import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  deleteDriveFile,
  ensureMissMinutesFolder,
  listMeetingsFromDrive,
  uploadFileToDrive,
} from "@/lib/drive";
import type { MeetingMinutes } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

function sanitizeFileName(input: string): string {
  return (
    input
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "Meeting Minutes"
  );
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      return NextResponse.json(
        { error: "Not signed in to Google Drive." },
        { status: 401 }
      );
    }

    const meetings = await listMeetingsFromDrive(session.accessToken);
    return NextResponse.json({ meetings });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load meetings from Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      return NextResponse.json(
        { error: "Sign in with Google first to save to Google Drive." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      meeting: MeetingMinutes;
      pdfBase64?: string;
      makePublicLink?: boolean;
    };

    if (!body.meeting) {
      return NextResponse.json({ error: "Missing meeting payload." }, { status: 400 });
    }

    const folderId = await ensureMissMinutesFolder(session.accessToken);
    const safeTitle = sanitizeFileName(body.meeting.title);
    const dateStamp = body.meeting.date || new Date().toISOString().slice(0, 10);
    const baseFileName = `${dateStamp} - ${safeTitle}`;

    let drivePdfFileId = body.meeting.drivePdfFileId;
    let drivePdfUrl = body.meeting.drivePdfUrl;

    if (body.pdfBase64) {
      const pdfBuffer = Buffer.from(body.pdfBase64, "base64");
      const pdfResult = await uploadFileToDrive({
        accessToken: session.accessToken,
        folderId,
        name: `${baseFileName}.pdf`,
        mimeType: "application/pdf",
        data: pdfBuffer,
        makePublicLink: Boolean(body.makePublicLink),
      });
      drivePdfFileId = pdfResult.id;
      drivePdfUrl = pdfResult.webViewLink;
    }

    const updatedMeeting: MeetingMinutes = {
      ...body.meeting,
      drivePdfFileId,
      drivePdfUrl,
      storageSource: "drive",
      updatedAt: new Date().toISOString(),
    };

    const jsonResult = await uploadFileToDrive({
      accessToken: session.accessToken,
      folderId,
      name: `${baseFileName}.minutes.json`,
      mimeType: "application/json",
      data: Buffer.from(JSON.stringify(updatedMeeting, null, 2), "utf-8"),
      makePublicLink: false,
    });

    updatedMeeting.driveJsonFileId = jsonResult.id;

    return NextResponse.json({
      meeting: updatedMeeting,
      pdfUrl: drivePdfUrl,
      jsonFileId: jsonResult.id,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save meeting to Google Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.accessToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const jsonFileId = searchParams.get("jsonFileId");
    const pdfFileId = searchParams.get("pdfFileId");

    if (jsonFileId) {
      await deleteDriveFile(session.accessToken, jsonFileId);
    }
    if (pdfFileId) {
      await deleteDriveFile(session.accessToken, pdfFileId);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete file from Drive.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
