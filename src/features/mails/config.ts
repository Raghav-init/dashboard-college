/**
 * Single source of truth for all fixed Mail tabs, order, sub-tabs, and AI rules.
 * Reuse this config across UI, validation schemas, AI prompts, and tests.
 */

export const MAIL_CATEGORIES = [
  "Subjects",
  "Academic",
  "Club Recruitment",
  "Club Events",
  "Hackathons",
  "Placements & Internships",
  "OD",
  "Workshops & Talks",
  "Admin & Fees",
  "Other",
] as const;

export type MailCategory = (typeof MAIL_CATEGORIES)[number];

export const MAIL_TABS = ["All", ...MAIL_CATEGORIES] as const;
export type MailTab = (typeof MAIL_TABS)[number];

export const HACKATHON_TRACKS = ["Software", "Hardware"] as const;
export type HackathonTrack = (typeof HACKATHON_TRACKS)[number];
export const DEFAULT_HACKATHON_TRACK: HackathonTrack = "Software";

export const MAIL_CATEGORY_GUIDES: Record<MailCategory, string> = {
  Subjects:
    "Course-specific lectures, syllabus updates, assignments, class notices, or messages from professors tied to a subject.",
  Academic:
    "Exam schedules, results, registration notices, academic calendar, and official holidays.",
  "Club Recruitment":
    "Recruitments, auditions, core-team applications, or joining forms from ANY student club.",
  "Club Events":
    "Events, fests, cultural/technical programs, meetups, or club hackathons organized by ANY student club.",
  Hackathons:
    "Hackathons, CTFs, coding contests, and buildathons. Use hackathon_track 'Hardware' only for clearly hardware/IoT/robotics/embedded events; otherwise default to 'Software'.",
  "Placements & Internships":
    "Job drives, internships, pre-placement talks, interview shortlists, and career opportunities.",
  OD: "Any mail that offers, grants, or announces On Duty (OD) attendance.",
  "Workshops & Talks":
    "Workshops, guest lectures, seminars, bootcamps, and technical or non-technical talks.",
  "Admin & Fees":
    "Fee receipts, fee deadlines, hostel/ID/transport admin notices, and official circulars.",
  Other:
    "Any relevant college mail that does not fit the categories above.",
};

export const MAIL_CLEANUP_DAYS = 20;
export const MAIL_HIDDEN_RETENTION_DAYS = 7;
export const MAX_MAIL_SYNC_PROCESS_PER_CALL = 8;
export const MAX_MAIL_RESORT_BATCH = 8;
