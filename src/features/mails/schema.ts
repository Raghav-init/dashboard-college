import { z } from "zod";
import {
  DEFAULT_HACKATHON_TRACK,
  HACKATHON_TRACKS,
  MAIL_CATEGORIES,
  type MailCategory,
} from "./config.ts";

export const mailCategorySchema = z.enum(MAIL_CATEGORIES);
export const hackathonTrackSchema = z.enum(HACKATHON_TRACKS);

const isoDateOrNull = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => {
    if (!value) return null;
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  });

export const incomingEmailSchema = z.object({
  gmail_message_id: z.string().trim().min(1).max(200),
  subject: z.string().trim().min(1).max(500),
  sender: z
    .string()
    .trim()
    .max(300)
    .nullable()
    .optional()
    .transform((value) => value || null),
  body: z.string().max(15000).optional().default(""),
  received_at: z.string().datetime({ offset: true }).optional(),
  gmail_url: z
    .string()
    .trim()
    .max(600)
    .nullable()
    .optional()
    .transform((value) => value || null),
});

export const incomingMailSyncSchema = z.object({
  emails: z.array(incomingEmailSchema).min(1).max(50),
});

export const aiSortedMailSchema = z
  .object({
    ignore: z.boolean().default(false),
    categories: z.array(mailCategorySchema).max(5).optional(),
    category: mailCategorySchema.optional(),
    hackathon_track: hackathonTrackSchema.nullable().optional(),
    course_code: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    summary: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    event_date: isoDateOrNull,
    deadline_date: isoDateOrNull,
    needs_review: z.boolean().default(false),
  })
  .transform((data) => {
    const rawList: MailCategory[] =
      data.categories && data.categories.length > 0
        ? data.categories
        : data.category
          ? [data.category]
          : ["Other"];
    const categories = Array.from(new Set(rawList));
    const hasHackathons = categories.includes("Hackathons");
    const hackathon_track = hasHackathons
      ? (data.hackathon_track ?? DEFAULT_HACKATHON_TRACK)
      : null;

    return {
      ignore: data.ignore,
      categories,
      category: categories[0] ?? "Other",
      hackathon_track,
      course_code: data.course_code,
      summary: data.summary,
      event_date: data.event_date,
      deadline_date: data.deadline_date,
      needs_review: data.needs_review,
    };
  });

export const mailFilterPromptSchema = z
  .string()
  .trim()
  .max(2000, "Filter instructions must be 2,000 characters or fewer.");

export const draftedRuleSchema = z.object({
  rule: z.string().trim().min(5).max(300),
});

export type IncomingEmail = z.infer<typeof incomingEmailSchema>;
export type AiSortedMail = z.infer<typeof aiSortedMailSchema>;
