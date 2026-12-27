import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  CircleDot,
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
import { formatMailDate } from "@/features/mails/logic";

export const metadata: Metadata = {
  title: "GitHub",
};

export const dynamic = "force-dynamic";

export default async function GitHubPage() {
  const data = await loadGitHubData();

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
          GitHub
        </h1>
        <p className="text-sm text-ink-muted">
          Read-only view of your repositories, recent commits, open issues, and
          pull requests using your personal GitHub token.
        </p>
      </section>

      {data.status === "missing_token" ? (
        <Alert variant="warning">
          No GitHub personal access token saved yet. Add a read-only token in{" "}
          <Link
            href="/settings"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Settings
          </Link>{" "}
          to view your repositories and activity.
        </Alert>
      ) : data.status === "error" ? (
        <Alert variant="error" className="flex items-start gap-3">
          <XCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-danger"
            aria-hidden="true"
          />
          <div>
            <p className="font-medium text-danger">{data.title}</p>
            <p className="mt-0.5 text-ink-muted">
              {data.message}{" "}
              <Link
                href="/settings"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Open Settings
              </Link>
            </p>
          </div>
        </Alert>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <GitBranch className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <CardTitle>Repositories</CardTitle>
                    <CardDescription className="text-xs">
                      Signed in as{" "}
                      <span translate="no" className="font-medium text-ink">
                        @{data.username}
                      </span>
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="neutral" className="tabular-nums">
                  {data.repos.length} shown
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {data.repos.length === 0 ? (
                <p className="text-sm text-ink-muted">No repositories found.</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {data.repos.map((repo) => (
                    <li
                      key={repo.id}
                      className="flex flex-col justify-between gap-2 rounded-lg border border-line bg-canvas/40 p-3.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            translate="no"
                            className="inline-flex min-w-0 items-center gap-1.5 truncate text-sm font-semibold text-accent hover:underline"
                          >
                            <span className="truncate">{repo.name}</span>
                            <ExternalLink
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                          {repo.isPrivate ? (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                              aria-label="Private repository"
                            />
                          ) : null}
                        </div>
                        {repo.description ? (
                          <p className="line-clamp-2 text-xs text-ink-muted">
                            {repo.description}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted tabular-nums">
                        {repo.language ? <span>{repo.language}</span> : null}
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3" aria-hidden="true" />
                          {repo.stars}
                        </span>
                        <span>Updated {formatMailDate(repo.updatedAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <GitCommitHorizontal className="h-4 w-4" aria-hidden="true" />
                </span>
                <CardTitle>Recent commits</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {data.commits.length === 0 ? (
                <p className="text-sm text-ink-muted">No recent commits found.</p>
              ) : (
                <ul className="divide-y divide-line">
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
                          className="block truncate text-sm font-medium text-ink hover:text-accent"
                        >
                          {commit.message}
                        </a>
                        <p className="text-xs text-ink-muted" translate="no">
                          {commit.repoName} ({commit.sha})
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                        {formatMailDate(commit.date)}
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
                <div className="flex items-center gap-2">
                  <CircleDot className="h-4 w-4 text-ok" aria-hidden="true" />
                  <CardTitle>Open issues ({data.openIssues.length})</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {data.openIssues.length === 0 ? (
                  <p className="text-sm text-ink-muted">No open issues.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.openIssues.map((issue) => (
                      <li key={issue.id} className="text-sm">
                        <a
                          href={issue.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-ink hover:text-accent"
                        >
                          {issue.title}
                        </a>
                        <p className="text-xs text-ink-muted" translate="no">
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
                <div className="flex items-center gap-2">
                  <GitPullRequest
                    className="h-4 w-4 text-accent"
                    aria-hidden="true"
                  />
                  <CardTitle>Open pull requests ({data.openPrs.length})</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {data.openPrs.length === 0 ? (
                  <p className="text-sm text-ink-muted">No open PRs.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.openPrs.map((pr) => (
                      <li key={pr.id} className="text-sm">
                        <a
                          href={pr.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-ink hover:text-accent"
                        >
                          {pr.title}
                        </a>
                        <p className="text-xs text-ink-muted" translate="no">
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
