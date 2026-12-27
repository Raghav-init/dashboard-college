export const MAIL_CATEGORIES = [
  "Academics",
  "Placements & Opportunities",
  "Campus & Clubs",
  "Admin & Fees",
  "Other",
] as const;

export type MailCategory = (typeof MAIL_CATEGORIES)[number];
export type MailTab = "All" | MailCategory;
export type MailStatus = "waiting" | "sorted";

export interface MailItem {
  id: string;
  gmail_message_id: string;
  subject: string;
  sender: string | null;
  summary: string | null;
  category: MailCategory;
  course_code: string | null;
  received_at: string;
  event_date: string | null;
  deadline_date: string | null;
  gmail_url: string | null;
  needs_review: boolean;
  status: MailStatus;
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
  emails: MailItem[];
  syncStatus: MailSyncStatus | null;
  courseCodes: string[];
  mailFilterPrompt: string;
  hasActiveSyncToken: boolean;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}
