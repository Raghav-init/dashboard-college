import { z } from "zod";

export const syllabusChapterInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a chapter title.")
    .max(180, "Chapter title is too long."),
  subtopics: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Subtopic cannot be empty.")
        .max(240, "Subtopic is too long."),
    )
    .max(80, "Too many subtopics in one chapter."),
});

export const syllabusDocumentSchema = z.object({
  course_name: z
    .string()
    .trim()
    .min(1, "Enter a course name.")
    .max(140, "Course name is too long."),
  course_code: z
    .string()
    .trim()
    .max(40, "Course code is too long.")
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  chapters: z
    .array(syllabusChapterInputSchema)
    .min(1, "Add at least one chapter.")
    .max(60, "Too many chapters (max 60)."),
});

export type SyllabusChapterInput = z.infer<typeof syllabusChapterInputSchema>;
export type SyllabusDocumentInput = z.infer<typeof syllabusDocumentSchema>;
