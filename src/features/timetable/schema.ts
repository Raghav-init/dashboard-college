import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

function normalizeTime(value: string): string {
  return value.slice(0, 5);
}

export const timetableEntryInputSchema = z
  .object({
    day_of_week: z.coerce.number().int().min(0).max(6),
    start_time: z
      .string()
      .trim()
      .regex(timeRegex, "Use 24-hour HH:MM format (for example 09:30).")
      .transform(normalizeTime),
    end_time: z
      .string()
      .trim()
      .regex(timeRegex, "Use 24-hour HH:MM format (for example 10:30).")
      .transform(normalizeTime),
    subject: z
      .string()
      .trim()
      .min(1, "Enter a subject name.")
      .max(120, "Subject name is too long."),
    course_code: z
      .string()
      .trim()
      .max(40, "Course code is too long.")
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    room: z
      .string()
      .trim()
      .max(60, "Room is too long.")
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    teacher: z
      .string()
      .trim()
      .max(100, "Teacher name is too long.")
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    is_lab: z.boolean().default(false),
  })
  .refine((entry) => entry.end_time > entry.start_time, {
    message: "End time must be after start time.",
    path: ["end_time"],
  });

export type TimetableEntryInput = z.infer<typeof timetableEntryInputSchema>;

export const replaceTimetableSchema = z
  .array(timetableEntryInputSchema)
  .max(120, "Too many timetable entries (max 120).");

export const timetableOverrideInputSchema = z
  .object({
    override_date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date."),
    override_type: z.enum(["holiday", "follow_weekday"]),
    label: z
      .string()
      .trim()
      .max(120, "Label is too long.")
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
    follow_day_of_week: z
      .union([z.literal(""), z.null(), z.undefined(), z.coerce.number().int().min(0).max(6)])
      .transform((value) =>
        value === "" || value === null || value === undefined ? null : value,
      ),
  })
  .refine(
    (item) =>
      (item.override_type === "holiday" && item.follow_day_of_week === null) ||
      (item.override_type === "follow_weekday" &&
        item.follow_day_of_week !== null),
    {
      message: "Choose a weekday to follow when using 'Follow weekday'.",
      path: ["follow_day_of_week"],
    },
  );

export type TimetableOverrideInput = z.infer<
  typeof timetableOverrideInputSchema
>;
