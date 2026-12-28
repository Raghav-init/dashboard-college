"use client";

import { useActionState, useState, useTransition } from "react";
import { ExternalLink, Mail, Plus, Trash2, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { formatMailDate, getDateStringInTimezone } from "@/features/mails/logic";
import { getSafeGmailUrl } from "@/features/mails/privacy";
import {
  addTodoAction,
  deleteTodoAction,
  toggleTodoAction,
  type TodoActionResult,
} from "@/features/todo/actions";
import { getDueLabel, sortTodos } from "@/features/todo/logic";
import type {
  MailDeadlineItem,
  TodoItem,
  TodoPriority,
} from "@/features/todo/types";
import { cn } from "@/lib/utils";

interface TodoWorkspaceProps {
  todos: TodoItem[];
  mailDeadlines: MailDeadlineItem[];
  userTimezone: string | null;
}

const initialState: TodoActionResult = { ok: false };

const PRIORITY_BADGE: Record<TodoPriority, "neutral" | "accent" | "danger"> = {
  low: "neutral",
  medium: "accent",
  high: "danger",
};

export function TodoWorkspace({
  todos,
  mailDeadlines,
  userTimezone,
}: TodoWorkspaceProps) {
  const [filter, setFilter] = useState<"upcoming" | "all" | "completed">(
    "upcoming",
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [addState, addAction, isAdding] = useActionState(
    addTodoAction,
    initialState,
  );

  const todayStr = getDateStringInTimezone(new Date(), userTimezone);
  const sortedTodos = sortTodos(todos);
  const visibleTodos = sortedTodos.filter((item) => {
    if (filter === "upcoming") return !item.is_completed;
    if (filter === "completed") return item.is_completed;
    return true;
  });

  const handleToggle = (id: string, nextChecked: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleTodoAction(id, nextChecked);
      if (!res.ok) setActionError(res.error ?? "Could not update task.");
    });
  };

  const handleDelete = (todo: TodoItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete task "${todo.title}"?`)
    ) {
      return;
    }
    setActionError(null);
    startTransition(async () => {
      const res = await deleteTodoAction(todo.id);
      if (!res.ok) setActionError(res.error ?? "Could not delete task.");
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className={showAddForm ? "pb-3" : "p-4 sm:p-5"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <CardTitle>Add a task</CardTitle>
                {!showAddForm ? (
                  <p className="text-xs text-ink-muted">
                    Track personal tasks alongside deadlines from your emails.
                  </p>
                ) : null}
              </div>
            </div>
            <Button
              type="button"
              variant={showAddForm ? "outline" : "default"}
              size="sm"
              aria-expanded={showAddForm}
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New task</span>
                </>
              )}
            </Button>
          </div>
          {showAddForm ? (
            <CardDescription>
              Track personal tasks alongside deadlines found in your emails.
            </CardDescription>
          ) : null}
        </CardHeader>

        {showAddForm ? (
        <CardContent>
          <form action={addAction} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-6">
                <Label htmlFor="todo-title">Task</Label>
                <Input
                  id="todo-title"
                  name="title"
                  placeholder="Finish lab report…"
                  required
                  disabled={isAdding}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="todo-due">Due date (optional)</Label>
                <Input
                  id="todo-due"
                  name="due_date"
                  type="date"
                  disabled={isAdding}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="todo-priority">Priority</Label>
                <select
                  id="todo-priority"
                  name="priority"
                  defaultValue="medium"
                  disabled={isAdding}
                  className="flex h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="todo-notes">Notes (optional)</Label>
              <Input
                id="todo-notes"
                name="notes"
                placeholder="Any extra detail…"
                disabled={isAdding}
              />
            </div>

            {addState.error ? (
              <p role="alert" aria-live="polite" className="text-xs text-danger">
                {addState.error}
              </p>
            ) : null}
            {addState.ok && addState.message ? (
              <p role="status" aria-live="polite" className="text-xs text-ok">
                {addState.message}
              </p>
            ) : null}

            <Button type="submit" disabled={isAdding}>
              {isAdding ? "Adding…" : "Add task"}
            </Button>
          </form>
        </CardContent>
        ) : null}
      </Card>

      {actionError ? (
        <Alert variant="error">
          <p aria-live="polite">{actionError}</p>
        </Alert>
      ) : null}

      <section aria-labelledby="tasks-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="tasks-heading"
            className="scroll-mt-20 text-sm font-semibold text-ink"
          >
            Your tasks
          </h2>

          <div className="inline-flex rounded-lg border border-line bg-canvas p-1">
            {(["upcoming", "all", "completed"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors",
                  filter === item
                    ? "bg-surface text-ink shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {visibleTodos.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-ink-muted">
              {filter === "completed"
                ? "No completed tasks yet."
                : "No open tasks right now."}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {visibleTodos.map((todo) => {
              const due = getDueLabel(todo.due_date, todayStr);
              return (
                <Card
                  key={todo.id}
                  className={cn(
                    "transition-opacity",
                    todo.is_completed ? "opacity-60" : "",
                  )}
                >
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={todo.is_completed}
                        disabled={isPending}
                        onChange={(event) =>
                          handleToggle(todo.id, event.target.checked)
                        }
                        className="mt-1 h-4 w-4 shrink-0 accent-accent"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "break-words text-sm font-medium",
                              todo.is_completed
                                ? "text-ink-muted line-through"
                                : "text-ink",
                            )}
                          >
                            {todo.title}
                          </span>
                          <Badge
                            variant={PRIORITY_BADGE[todo.priority]}
                            className="capitalize"
                          >
                            {todo.priority}
                          </Badge>
                          {todo.due_date && !todo.is_completed ? (
                            <Badge variant={due.variant} className="tabular-nums">
                              {due.label} ({formatMailDate(todo.due_date)})
                            </Badge>
                          ) : null}
                        </div>
                        {todo.notes ? (
                          <p className="break-words text-xs text-ink-muted">
                            {todo.notes}
                          </p>
                        ) : null}
                      </div>
                    </label>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      aria-label={`Delete task ${todo.title}`}
                      onClick={() => handleDelete(todo)}
                    >
                      <Trash2
                        className="h-4 w-4 text-ink-muted hover:text-danger"
                        aria-hidden="true"
                      />
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="mail-deadlines-heading" className="space-y-3">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2
            id="mail-deadlines-heading"
            className="scroll-mt-20 text-sm font-semibold text-ink"
          >
            Deadlines from your emails ({mailDeadlines.length})
          </h2>
        </div>

        {mailDeadlines.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-ink-muted">
              No active email deadlines right now.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {mailDeadlines.map((item) => {
              const due = getDueLabel(item.deadline_date, todayStr);
              const safeUrl = getSafeGmailUrl(item.gmail_url);

              return (
                <Card key={item.id}>
                  <CardContent className="flex flex-col justify-between gap-2 p-4 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-medium text-ink">
                          {item.subject}
                        </p>
                        <Badge variant={due.variant} className="tabular-nums">
                          {due.label} ({formatMailDate(item.deadline_date)})
                        </Badge>
                        {item.course_code ? (
                          <Badge variant="neutral" translate="no">
                            {item.course_code}
                          </Badge>
                        ) : null}
                      </div>
                      {item.summary ? (
                        <p className="text-xs text-ink-muted">{item.summary}</p>
                      ) : null}
                    </div>

                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-muted"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gmail</span>
                      </a>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
