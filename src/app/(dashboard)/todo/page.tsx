import type { Metadata } from "next";
import { XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { TodoWorkspace } from "@/features/todo/components/todo-workspace";
import { loadTodoData } from "@/features/todo/queries";

export const metadata: Metadata = {
  title: "To-do",
};

export const dynamic = "force-dynamic";

export default async function TodoPage() {
  const data = await loadTodoData();

  if (data.status === "error") {
    return (
      <div className="space-y-6">
        <h1 className="type-t2">To-do</h1>
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-rose-700 dark:text-rose-400">
              {data.errorTitle}
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {data.errorMessage}
            </p>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <TodoWorkspace
      todos={data.todos}
      mailDeadlines={data.mailDeadlines}
      userTimezone={data.userTimezone}
    />
  );
}
