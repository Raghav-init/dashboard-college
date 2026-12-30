"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ExternalLink,
  EyeOff,
  Mail,
  Plus,
  Trash2,
} from "lucide-react";
import { SegmentedControl } from "@/components/segmented-control";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  hideMailsAction,
  toggleMailReadAction,
} from "@/features/mails/actions";
import { getDateStringInTimezone } from "@/features/mails/logic";
import { getSafeGmailUrl } from "@/features/mails/privacy";
import {
  addTodoAction,
  deleteTodoAction,
  toggleTodoAction,
  type TodoActionResult,
} from "@/features/todo/actions";
import { diffDateDays, sortTodos } from "@/features/todo/logic";
import type {
  MailDeadlineItem,
  TodoItem,
  TodoPriority,
} from "@/features/todo/types";
import {
  cleanSubjectDisplay,
  formatCompactDate,
} from "@/lib/display-format";
import { getCompactDueLabel, getUrgencyBadgeClass } from "@/lib/urgency";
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
  const { showToast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [filter, setFilter] = useState<"upcoming" | "all" | "completed">(
    "upcoming",
  );
  const [showOptions, setShowOptions] = useState(false);
  const [hiddenMailIds, setHiddenMailIds] = useState<string[]>([]);
  const [readOverride, setReadOverride] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [addState, addAction, isAdding] = useActionState(
    async (prev: TodoActionResult, formData: FormData) => {
      const res = await addTodoAction(prev, formData);
      if (res.ok) {
        formRef.current?.reset();
        setShowOptions(false);
        showToast("Task added.", "ok");
      } else if (res.error) {
        showToast(res.error, "error");
      }
      return res;
    },
    initialState,
  );

  const todayStr = getDateStringInTimezone(new Date(), userTimezone);
  const sortedTodos = sortTodos(todos);
  const visibleTodos = sortedTodos.filter((item) => {
    if (filter === "upcoming") return !item.is_completed;
    if (filter === "completed") return item.is_completed;
    return true;
  });

  const visibleMailDeadlines = mailDeadlines.filter(
    (item) => !hiddenMailIds.includes(item.id),
  );

  const existingTaskKeys = new Set(
    todos.map(
      (t) => `${cleanSubjectDisplay(t.title).toLowerCase()}::${t.due_date ?? ""}`,
    ),
  );

  const handleToggle = (id: string, nextChecked: boolean) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleTodoAction(id, nextChecked);
      if (!res.ok) {
        setActionError(res.error ?? "Could not update task.");
        showToast(res.error ?? "Could not update task.", "error");
        return;
      }
      showToast(nextChecked ? "Task completed." : "Task reopened.", "ok");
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
      if (!res.ok) {
        setActionError(res.error ?? "Could not delete task.");
        showToast(res.error ?? "Could not delete task.", "error");
        return;
      }
      showToast("Task deleted.", "ok");
    });
  };

  const handleToggleMailRead = (mail: MailDeadlineItem, nextRead: boolean) => {
    setActionError(null);
    setReadOverride((prev) => ({ ...prev, [mail.id]: nextRead }));
    startTransition(async () => {
      const res = await toggleMailReadAction(mail.id, nextRead);
      if (!res.ok) {
        setReadOverride((prev) => ({ ...prev, [mail.id]: !nextRead }));
        setActionError(res.error ?? "Could not update email read state.");
        showToast(res.error ?? "Could not update email.", "error");
        return;
      }
      showToast(nextRead ? "Marked email read." : "Marked email unread.", "ok");
    });
  };

  const handleHideMail = (mail: MailDeadlineItem) => {
    setActionError(null);
    setHiddenMailIds((prev) => [...prev, mail.id]);
    startTransition(async () => {
      const res = await hideMailsAction([mail.id], "manual");
      if (!res.ok) {
        setHiddenMailIds((prev) => prev.filter((id) => id !== mail.id));
        setActionError(res.error ?? "Could not hide email.");
        showToast(res.error ?? "Could not hide email.", "error");
        return;
      }
      showToast("Moved email to Hidden.", "ok");
    });
  };

  const handlePromoteMail = (mail: MailDeadlineItem) => {
    const cleaned = cleanSubjectDisplay(mail.subject);
    setActionError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("title", cleaned);
      fd.set("due_date", mail.deadline_date);
      fd.set("priority", "medium");
      if (mail.summary) fd.set("notes", mail.summary);

      const res = await addTodoAction(initialState, fd);
      if (!res.ok) {
        setActionError(res.error ?? "Could not add to your tasks.");
        showToast(res.error ?? "Could not promote email.", "error");
        return;
      }
      showToast("Added to your tasks.", "ok");
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="type-t2">To-do</h1>
          <p className="type-t4">
            Personal tasks and email deadlines.
          </p>
        </div>

        <SegmentedControl
          ariaLabel="Filter tasks"
          value={filter}
          onChange={setFilter}
          options={[
            {
              value: "upcoming",
              label: "Open",
              count: todos.filter((t) => !t.is_completed).length,
            },
            { value: "all", label: "All", count: todos.length },
            {
              value: "completed",
              label: "Done",
              count: todos.filter((t) => t.is_completed).length,
            },
          ]}
        />
      </div>

      {/* Inline Quick-Add Bar */}
      <form
        ref={formRef}
        action={addAction}
        className="surface-card space-y-2.5 rounded-xl p-2.5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Plus
              className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <label htmlFor="todo-title" className="sr-only">
              Add a task
            </label>
            <input
              id="todo-title"
              name="title"
              type="text"
              required
              disabled={isAdding}
              placeholder="Add a task and press Enter…"
              className="h-9 w-full rounded-lg bg-transparent pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--accent)]/40 disabled:opacity-50"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <label htmlFor="todo-due" className="sr-only">
              Due date
            </label>
            <input
              id="todo-due"
              name="due_date"
              type="date"
              disabled={isAdding}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 font-mono text-xs text-[var(--text-primary)] disabled:opacity-50"
            />

            <button
              type="button"
              aria-expanded={showOptions}
              onClick={() => setShowOptions((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
            >
              <span>Options</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  showOptions && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            <Button type="submit" size="sm" className="h-9" disabled={isAdding}>
              {isAdding ? "Adding…" : "Add"}
            </Button>
          </div>
        </div>

        {showOptions ? (
          <div className="grid gap-2.5 border-t border-[var(--border-subtle)] pt-2.5 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label htmlFor="todo-priority" className="sr-only">
                Priority
              </label>
              <select
                id="todo-priority"
                name="priority"
                defaultValue="medium"
                disabled={isAdding}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 text-xs text-[var(--text-primary)]"
              >
                <option value="low">Low priority</option>
                <option value="medium">Medium priority</option>
                <option value="high">High priority</option>
              </select>
            </div>
            <div className="sm:col-span-9">
              <label htmlFor="todo-notes" className="sr-only">
                Notes
              </label>
              <input
                id="todo-notes"
                name="notes"
                placeholder="Optional note…"
                disabled={isAdding}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>
        ) : (
          <input type="hidden" name="priority" value="medium" />
        )}

        {addState.error ? (
          <p role="alert" className="px-2 text-xs text-rose-600 dark:text-rose-400">
            {addState.error}
          </p>
        ) : null}
      </form>

      {actionError ? (
        <Alert variant="error">
          <p aria-live="polite">{actionError}</p>
        </Alert>
      ) : null}

      {/* Personal Tasks */}
      <section aria-labelledby="tasks-heading" className="space-y-3">
        <h2 id="tasks-heading" className="type-t5 scroll-mt-20">
          My tasks ({visibleTodos.length})
        </h2>

        {visibleTodos.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="type-t3">
                {filter === "completed" ? "Nothing completed yet" : "All caught up"}
              </p>
              <p className="type-t4 mt-1">
                {filter === "completed"
                  ? "Finished tasks appear here."
                  : "Type above to add your next task."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {visibleTodos.map((todo) => {
                const daysLeft = todo.due_date
                  ? diffDateDays(todo.due_date, todayStr)
                  : null;
                return (
                  <li
                    key={todo.id}
                    className={cn(
                      "group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-elevated)]/40",
                      todo.is_completed && "opacity-60",
                    )}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={todo.is_completed}
                        disabled={isPending}
                        onChange={(event) =>
                          handleToggle(todo.id, event.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p
                          className={cn(
                            "break-words text-[14px] font-medium",
                            todo.is_completed
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]",
                          )}
                        >
                          {todo.title}
                        </p>
                        {todo.notes ? (
                          <p className="type-t4 truncate text-xs">{todo.notes}</p>
                        ) : null}
                      </div>
                    </label>

                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={PRIORITY_BADGE[todo.priority]}
                        className="hidden capitalize sm:inline-flex"
                      >
                        {todo.priority}
                      </Badge>

                      {todo.due_date && !todo.is_completed && daysLeft !== null ? (
                        <span
                          className={cn(
                            "type-t6 w-[92px] rounded-md border px-2 py-0.5 text-center text-[11px] whitespace-nowrap",
                            getUrgencyBadgeClass(daysLeft),
                          )}
                        >
                          {getCompactDueLabel(daysLeft)} ·{" "}
                          {formatCompactDate(todo.due_date)}
                        </span>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        aria-label={`Delete task ${todo.title}`}
                        onClick={() => handleDelete(todo)}
                        className="hover-reveal-action text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      {/* Actionable Email Deadlines (2b: read checkbox + Promote + Hide + Gmail) */}
      <section aria-labelledby="mail-deadlines-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="mail-deadlines-heading"
            className="type-t5 inline-flex scroll-mt-20 items-center gap-1.5"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Email deadlines ({visibleMailDeadlines.length})</span>
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            Checkbox marks email as read
          </span>
        </div>

        {visibleMailDeadlines.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="type-t3">No active email deadlines</p>
              <p className="type-t4 mt-1">Synced due dates appear here.</p>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {visibleMailDeadlines.map((item) => {
                const daysLeft = diffDateDays(item.deadline_date, todayStr);
                const safeUrl = getSafeGmailUrl(item.gmail_url);
                const cleaned = cleanSubjectDisplay(item.subject);
                const isRead = readOverride[item.id] ?? Boolean(item.is_read);
                const promoted = existingTaskKeys.has(
                  `${cleaned.toLowerCase()}::${item.deadline_date}`,
                );

                return (
                  <li
                    key={item.id}
                    className={cn(
                      "group flex flex-col justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-elevated)]/40 sm:flex-row sm:items-center",
                      isRead && "opacity-65",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isRead}
                        disabled={isPending}
                        aria-label={`Mark "${cleaned}" email as read`}
                        title="Mark email as read"
                        onChange={(event) =>
                          handleToggleMailRead(item, event.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            title={item.subject}
                            className={cn(
                              "min-w-0 break-words text-[14px] font-medium",
                              isRead
                                ? "text-[var(--text-secondary)] line-through"
                                : "text-[var(--text-primary)]",
                            )}
                          >
                            {cleaned}
                          </p>
                          {item.course_code ? (
                            <Badge variant="neutral" translate="no">
                              {item.course_code}
                            </Badge>
                          ) : null}
                        </div>
                        {item.summary ? (
                          <p className="type-t4 line-clamp-1 text-xs">
                            {item.summary}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {/* Fixed right-aligned badge & action column */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 pl-7 sm:flex-nowrap sm:pl-0">
                      <span
                        className={cn(
                          "type-t6 inline-flex min-w-[96px] items-center justify-center rounded-md border px-2 py-1 text-[11px] whitespace-nowrap",
                          getUrgencyBadgeClass(daysLeft),
                        )}
                      >
                        {getCompactDueLabel(daysLeft)} ·{" "}
                        {formatCompactDate(item.deadline_date)}
                      </span>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending || promoted}
                        onClick={() => handlePromoteMail(item)}
                        title={
                          promoted
                            ? "Already in My tasks"
                            : "Promote to My tasks"
                        }
                      >
                        {promoted ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span className="hidden lg:inline">
                          {promoted ? "Added" : "Promote"}
                        </span>
                      </Button>

                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)]"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>Gmail</span>
                        </a>
                      ) : null}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        aria-label={`Hide "${cleaned}"`}
                        title="Move email to Hidden"
                        onClick={() => handleHideMail(item)}
                        className="hover-reveal-action text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}
