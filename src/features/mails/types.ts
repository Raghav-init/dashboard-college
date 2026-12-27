import type {
  HackathonTrack,
  MailCategory,
  MailTab,
} from "./config.ts";

export type { HackathonTrack, MailCategory, MailTab };
export { HACKATHON_TRACKS, MAIL_CATEGORIES, MAIL_TABS } from "./config.ts";

export type MailStatus = "waiting" | "sorted";
export type MailHiddenReason = "user_rule" | "cleanup" | "manual";

export interface MailItem {
  id: string;
  gmail_message_id: string;
  subject: string;
  sender: string | null;
  summary: string | null;
  category: string;
  categories: string[];
  hackathon_track: HackathonTrack | null;
  course_code: string | null;
  received_at: string;
  event_date: string | null;
  deadline_date: string | null;
  gmail_url: string | null;
  needs_review: boolean;
  status: MailStatus;
  is_read: boolean;
  read_at: string | null;
  is_hidden: boolean;
  hidden_at: string | null;
  hidden_reason: MailHiddenReason | null;
  prevent_auto_hide: boolean;
  tabs_manually_set: boolean;
  last_error: string | null;
}

export interface MailSyncStatus {
  last_success_at: string | null;
  last_attempt_at: string | null;
  last_synced_count: number;
  last_error: string | null;
}

export interface MailsPageData {
  status: "ok" | "error";
  errorTitle?: string;
  errorMessage?: string;
  userId: string | null;
  userTimezone: string | null;
  emails: MailItem[];
  syncStatus: MailSyncStatus | null;
  courseCodes: string[];
  mailFilterPrompt: string;
  hasActiveSyncToken: boolean;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  migrationV2Missing: boolean;
}
