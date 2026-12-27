import { z } from "zod";
import { TODO_PRIORITIES } from "./types.ts";

export const todoPrioritySchema = z.enum(TODO_PRIORITIES);

export const todoInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a task title.")
    .max(200, "Task title is too long."),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes are too long.")
    .nullable()
    .optional()
    .transform((value) => (value ? value : null)),
  due_date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => {
      if (!value) return null;
      return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "__invalid__";
    })
    .refine((value) => value !== "__invalid__", "Choose a valid due date."),
  priority: todoPrioritySchema.default("medium"),
});

export type TodoInput = z.infer<typeof todoInputSchema>;
