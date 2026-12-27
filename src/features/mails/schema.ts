import { z } from "zod";
import { MAIL_CATEGORIES } from "./types.ts";

export const mailCategorySchema = z.enum(MAIL_CATEGORIES);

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

export const aiSortedMailSchema = z.object({
  ignore: z.boolean().default(false),
  category: mailCategorySchema.default("Other"),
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
});

export const mailFilterPromptSchema = z
  .string()
  .trim()
  .max(2000, "Filter instructions must be 2,000 characters or fewer.");

export type IncomingEmail = z.infer<typeof incomingEmailSchema>;
export type AiSortedMail = z.infer<typeof aiSortedMailSchema>;
