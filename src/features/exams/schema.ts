import { z } from "zod";

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const examInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter an exam name.")
    .max(160, "Exam name is too long."),
  exam_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid exam date."),
  exam_time: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => {
      if (!value) return null;
      return /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.test(value)
        ? value.slice(0, 5)
        : "__invalid__";
    })
    .refine((value) => value !== "__invalid__", "Use valid HH:MM time."),
  room: z
    .string()
    .trim()
    .max(60, "Room name is too long.")
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  syllabus_course_id: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => (value ? value : null))
    .refine(
      (value) => value === null || uuidRegex.test(value),
      "Invalid linked course.",
    ),
  covered_chapter_ids: z
    .array(z.string().trim().regex(uuidRegex, "Invalid chapter ID."))
    .max(60)
    .optional()
    .default([]),
});

export type ExamInput = z.infer<typeof examInputSchema>;
