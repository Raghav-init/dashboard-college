import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CircleDot,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Lock,
  Star,
  XCircle,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { loadGitHubData } from "@/features/github/queries";
import { formatCompactDate } from "@/lib/display-format";

export const metadata: Metadata = {
  title: "GitHub",
};

export const dynamic = "force-dynamic";

export default async function GitHubPage() {
  const data = await loadGitHubData();

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="type-t2">GitHub</h1>
          <p className="type-t4">
            Repositories, commits, issues, and pull requests.
          </p>
        </div>

        {data.status === "ok" ? (
          <Badge variant="ok" translate="no">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            @{data.username}
          </Badge>
        ) : null}
      </section>

      {data.status === "missing_token" ? (
        <Card className="overflow-hidden">
          <CardContent className="flex flex-col items-center gap-6 px-6 py-12 text-center">
            <div className="space-y-2">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                <GitBranch className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="type-t3 text-base">Connect GitHub</h2>
              <p className="type-t4 mx-auto max-w-sm">
                Add a personal read-only token in Settings to stream your code
                activity here.
              </p>
            </div>

            <Link
              href="/settings?tab=api-keys"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--cta-primary-bg)] px-4 text-sm font-medium text-[var(--cta-primary-text)] shadow-xs transition-all duration-150 hover:bg-[var(--cta-primary-hover)] active:scale-[0.98]"
            >
              <span>Connect GitHub</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {/* Subtle preview skeleton */}
            <div
              aria-hidden="true"
              className="grid w-full max-w-2xl grid-cols-1 gap-3 pt-2 opacity-60 sm:grid-cols-3"
            >
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-left">
                <p className="type-t5">Repositories</p>
                <div className="skeleton-shimmer h-3 w-3/4 rounded" />
                <div className="skeleton-shimmer h-2.5 w-1/2 rounded" />
              </div>
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-left">
                <p className="type-t5">Recent commits</p>
                <div className="skeleton-shimmer h-3 w-5/6 rounded" />
                <div className="skeleton-shimmer h-2.5 w-2/3 rounded" />
              </div>
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 text-left">
                <p className="type-t5">Open PRs</p>
                <div className="skeleton-shimmer h-3 w-2/3 rounded" />
                <div className="skeleton-shimmer h-2.5 w-1/2 rounded" />
              </div>
            </div>
          </CardContent>
        </Card>
      ) : data.status === "error" ? (
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-rose-700 dark:text-rose-400">
              {data.title}
            </p>
            <p className="mt-0.5 text-[var(--text-secondary)]">
              {data.message}{" "}
              <Link
                href="/settings?tab=api-keys"
                className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              >
                Open Settings
              </Link>
            </p>
          </div>
        </Alert>
      ) : (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-t5">Repositories ({data.repos.length})</h2>
            </div>

            {data.repos.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center">
                  <p className="type-t4">No repositories found.</p>
                </CardContent>
              </Card>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.repos.map((repo) => (
                  <li key={repo.id}>
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="surface-card surface-card-interactive group flex h-full flex-col justify-between gap-3 rounded-xl p-4"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            translate="no"
                            className="inline-flex min-w-0 items-center gap-1.5 truncate text-[14px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]"
                          >
                            <span className="truncate">{repo.name}</span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0 opacity-60"
                              aria-hidden="true"
                            />
                          </span>
                          {repo.isPrivate ? (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                              aria-label="Private repository"
                            />
                          ) : null}
                        </div>
                        {repo.description ? (
                          <p className="type-t4 line-clamp-2 text-xs">
                            {repo.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="type-t6 flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-muted)]">
                        {repo.language ? <span>{repo.language}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3" aria-hidden="true" />
                          {repo.stars}
                        </span>
                        <span className="ml-auto">
                          {formatCompactDate(repo.updatedAt)}
                        </span>
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <GitCommitHorizontal
                  className="h-4 w-4 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <CardTitle>Recent commits</CardTitle>
              </div>
              <CardDescription className="text-xs">
                Latest commits across active repositories.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.commits.length === 0 ? (
                <p className="type-t4">No recent commits found.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {data.commits.map((commit) => (
                    <li
                      key={`${commit.repoName}-${commit.sha}`}
                      className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <a
                          href={commit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          {commit.message}
                        </a>
                        <p
                          className="type-t6 text-[11px] text-[var(--text-muted)]"
                          translate="no"
                        >
                          {commit.repoName} · {commit.sha}
                        </p>
                      </div>
                      <span className="type-t6 shrink-0 text-[11px] text-[var(--text-muted)]">
                        {formatCompactDate(commit.date)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CircleDot
                      className="h-4 w-4 text-emerald-500"
                      aria-hidden="true"
                    />
                    <CardTitle>Open issues</CardTitle>
                  </div>
                  <Badge variant="neutral">{data.openIssues.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {data.openIssues.length === 0 ? (
                  <p className="type-t4">No open issues.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)]">
                    {data.openIssues.map((issue) => (
                      <li key={issue.id} className="py-2 first:pt-0 last:pb-0">
                        <a
                          href={issue.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          {issue.title}
                        </a>
                        <p
                          className="type-t6 text-[11px] text-[var(--text-muted)]"
                          translate="no"
                        >
                          {issue.repoName}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GitPullRequest
                      className="h-4 w-4 text-[var(--accent)]"
                      aria-hidden="true"
                    />
                    <CardTitle>Open pull requests</CardTitle>
                  </div>
                  <Badge variant="neutral">{data.openPrs.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {data.openPrs.length === 0 ? (
                  <p className="type-t4">No open PRs.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-subtle)]">
                    {data.openPrs.map((pr) => (
                      <li key={pr.id} className="py-2 first:pt-0 last:pb-0">
                        <a
                          href={pr.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block truncate text-[13px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          {pr.title}
                        </a>
                        <p
                          className="type-t6 text-[11px] text-[var(--text-muted)]"
                          translate="no"
                        >
                          {pr.repoName}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
