import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { TodoWorkspace } from "@/features/todo/components/todo-workspace";
import { loadTodoData } from "@/features/todo/queries";

export const metadata: Metadata = {
  title: "To-do",
};

export const dynamic = "force-dynamic";

export default async function TodoPage() {
  const data = await loadTodoData();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </Link>
      </div>

      <section className="space-y-1">
        <h1 className="text-balance text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          To-do
        </h1>
        <p className="text-sm text-ink-muted">
          Your personal tasks plus upcoming deadlines pulled from your emails.
        </p>
      </section>

      {data.status === "error" ? (
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-danger">{data.errorTitle}</p>
            <p className="mt-0.5 text-ink-muted">{data.errorMessage}</p>
          </div>
        </Alert>
      ) : (
        <TodoWorkspace
          todos={data.todos}
          mailDeadlines={data.mailDeadlines}
          userTimezone={data.userTimezone}
        />
      )}
    </div>
  );
}
