"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { todoInputSchema } from "@/features/todo/schema";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Invalid task ID.");

export interface TodoActionResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export async function addTodoAction(
  _prevState: TodoActionResult,
  formData: FormData,
): Promise<TodoActionResult> {
  void _prevState;
  const parsed = todoInputSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    notes: String(formData.get("notes") ?? "") || null,
    due_date: String(formData.get("due_date") ?? "") || null,
    priority: String(formData.get("priority") ?? "medium"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the task fields.",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to add tasks." };
  }

  const { error } = await supabase.from("todos").insert({
    user_id: user.id,
    ...parsed.data,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    return {
      ok: false,
      error:
        "Could not add task. Confirm migration 0010_stage5_todo_exams.sql has been run.",
    };
  }

  revalidatePath("/todo");
  revalidatePath("/");
  return { ok: true, message: "Task added." };
}

export async function toggleTodoAction(
  todoId: string,
  nextCompleted: boolean,
): Promise<TodoActionResult> {
  const idCheck = uuidSchema.safeParse(todoId);
  if (!idCheck.success) {
    return { ok: false, error: "Invalid task ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to update tasks." };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("todos")
    .update({
      is_completed: Boolean(nextCompleted),
      completed_at: nextCompleted ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not update task." };
  }

  revalidatePath("/todo");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteTodoAction(
  todoId: string,
): Promise<TodoActionResult> {
  const idCheck = uuidSchema.safeParse(todoId);
  if (!idCheck.success) {
    return { ok: false, error: "Invalid task ID." };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ok: false, error: "Supabase is not configured." };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return { ok: false, error: "Sign in again to delete tasks." };
  }

  const { error } = await supabase
    .from("todos")
    .delete()
    .eq("id", idCheck.data)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete task." };
  }

  revalidatePath("/todo");
  revalidatePath("/");
  return { ok: true, message: "Task deleted." };
}
