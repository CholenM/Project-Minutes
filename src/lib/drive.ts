import type { MeetingMinutes } from "./types";

const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";

export function getDriveFolderName(): string {
  return process.env.GOOGLE_DRIVE_FOLDER_NAME?.trim() || "Miss Minutes";
}

export async function ensureMissMinutesFolder(
  accessToken: string,
  folderName = getDriveFolderName()
): Promise<string> {
  const escaped = folderName.replace(/'/g, "\\'");
  const query = `mimeType='application/vnd.google-apps.folder' and name='${escaped}' and trashed=false`;

  const searchRes = await fetch(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!searchRes.ok) {
    const errText = await searchRes.text();
    throw new Error(`Google Drive folder lookup failed: ${errText}`);
  }

  const searchData = (await searchRes.json()) as {
    files?: { id: string; name: string }[];
  };

  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch(DRIVE_FILES_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create '${folderName}' folder in Google Drive: ${errText}`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadFileToDrive(params: {
  accessToken: string;
  folderId: string;
  name: string;
  mimeType: string;
  data: Buffer;
  makePublicLink?: boolean;
}): Promise<{ id: string; webViewLink: string }> {
  const boundary = `miss_minutes_${Date.now()}`;
  const metadata = JSON.stringify({
    name: params.name,
    parents: [params.folderId],
  });

  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    "utf-8"
  );
  const suffix = Buffer.from(`\r\n--${boundary}--`, "utf-8");
  const multipartBody = Buffer.concat([prefix, params.data, suffix]);

  const uploadRes = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,webViewLink`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Google Drive upload failed: ${errText}`);
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    webViewLink?: string;
  };

  if (params.makePublicLink) {
    await fetch(`${DRIVE_FILES_API}/${uploaded.id}/permissions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
      }),
    });
  }

  return {
    id: uploaded.id,
    webViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

export async function listMeetingsFromDrive(
  accessToken: string,
  folderName = getDriveFolderName()
): Promise<MeetingMinutes[]> {
  const folderId = await ensureMissMinutesFolder(accessToken, folderName);
  const query = `'${folderId}' in parents and mimeType='application/json' and trashed=false`;

  const listRes = await fetch(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(query)}&orderBy=modifiedTime desc&pageSize=25&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }
  );

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Failed to list meetings from Google Drive: ${errText}`);
  }

  const listData = (await listRes.json()) as {
    files?: { id: string; name: string }[];
  };

  const files = listData.files || [];
  const records = await Promise.all(
    files.map(async (file) => {
      try {
        const res = await fetch(`${DRIVE_FILES_API}/${file.id}?alt=media`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: "no-store",
        });
        if (!res.ok) return null;
        const parsed = (await res.json()) as MeetingMinutes;
        return {
          ...parsed,
          driveJsonFileId: file.id,
          storageSource: "drive" as const,
        };
      } catch {
        return null;
      }
    })
  );

  return records.filter((item): item is NonNullable<typeof item> => item !== null);
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await fetch(`${DRIVE_FILES_API}/${fileId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
