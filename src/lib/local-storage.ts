import type { MeetingMinutes } from "./types";

const STORAGE_KEY = "miss-minutes:meetings:v1";

export function loadLocalMeetings(): MeetingMinutes[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MeetingMinutes[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMeeting(meeting: MeetingMinutes): MeetingMinutes[] {
  if (typeof window === "undefined") return [];
  const existing = loadLocalMeetings();
  const next = [
    { ...meeting, storageSource: meeting.storageSource || ("local" as const) },
    ...existing.filter((m) => m.id !== meeting.id),
  ].slice(0, 30);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function deleteLocalMeeting(id: string): MeetingMinutes[] {
  if (typeof window === "undefined") return [];
  const next = loadLocalMeetings().filter((m) => m.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
