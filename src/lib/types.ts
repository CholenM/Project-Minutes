export type TemplateStyle = "standard" | "executive" | "standup" | "board";

export interface ActionItem {
  task: string;
  owner: string;
  dueDate: string;
  status: "open" | "done";
}

export interface DiscussionPoint {
  topic: string;
  summary: string;
  keyDetails: string[];
}

export interface MeetingMinutes {
  id: string;
  title: string;
  date: string;
  durationSeconds: number;
  attendees: string[];
  templateStyle: TemplateStyle;
  executiveSummary: string;
  discussionPoints: DiscussionPoint[];
  decisions: string[];
  actionItems: ActionItem[];
  nextSteps: string[];
  rawTranscript: string;
  cleanedTranscript: string;
  model: string;
  drivePdfFileId?: string;
  drivePdfUrl?: string;
  driveJsonFileId?: string;
  storageSource?: "drive" | "local";
  createdAt: string;
  updatedAt: string;
}

export interface AppConfigStatus {
  geminiConfigured: boolean;
  googleDriveConfigured: boolean;
  metaSendApiConfigured: boolean;
  facebookAppIdConfigured: boolean;
  defaultModel: string;
  driveFolderName: string;
}

export interface ProcessMeetingResponse {
  minutes: Omit<
    MeetingMinutes,
    "id" | "durationSeconds" | "createdAt" | "updatedAt"
  >;
  model: string;
}
