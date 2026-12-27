"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ExternalLink,
  Mail,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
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
import {
  deleteMailAction,
  moveMailCategoryAction,
  retryWaitingMailsAction,
  saveMailFilterPromptAction,
} from "@/features/mails/actions";
import { formatMailDate, sortMailsForTab } from "@/features/mails/logic";
import { getSafeGmailUrl } from "@/features/mails/privacy";
import {
  MAIL_CATEGORIES,
  type MailItem,
  type MailSyncStatus,
  type MailTab,
} from "@/features/mails/types";
import { cn } from "@/lib/utils";

interface MailsWorkspaceProps {
  emails: MailItem[];
  syncStatus: MailSyncStatus | null;
  courseCodes: string[];
  mailFilterPrompt: string;
  hasActiveSyncToken: boolean;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
}

const ALL_TABS: MailTab[] = ["All", ...MAIL_CATEGORIES];

export function MailsWorkspace({
  emails,
  syncStatus,
  courseCodes,
  mailFilterPrompt,
  hasActiveSyncToken,
  hasGeminiKey,
  hasGroqKey,
}: MailsWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<MailTab>("All");
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>("all");
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [filterRulesText, setFilterRulesText] = useState(mailFilterPrompt);
  const [rulesMessage, setRulesMessage] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSavingRules, startSaveRules] = useTransition();

  const waitingCount = emails.filter((mail) => mail.status === "waiting").length;
  const reviewCount = emails.filter((mail) => mail.needs_review).length;

  const countByTab = new Map<MailTab, number>();
  countByTab.set("All", emails.length);
  for (const cat of MAIL_CATEGORIES) {
    countByTab.set(cat, 0);
  }
  for (const mail of emails) {
    countByTab.set(
      mail.category,
      (countByTab.get(mail.category) ?? 0) + 1,
    );
  }

  let visibleMails = emails.filter((mail) => {
    if (onlyNeedsReview) return mail.needs_review;
    if (activeTab === "All") return true;
    return mail.category === activeTab;
  });
  if (
    !onlyNeedsReview &&
    activeTab === "Academics" &&
    selectedCourseCode !== "all"
  ) {
    visibleMails = visibleMails.filter(
      (mail) => mail.course_code === selectedCourseCode,
    );
  }
  visibleMails = sortMailsForTab(
    onlyNeedsReview ? "Review" : activeTab,
    visibleMails,
  );

  const handleSaveRules = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRulesError(null);
    setRulesMessage(null);
    startSaveRules(async () => {
      const res = await saveMailFilterPromptAction(filterRulesText);
      if (!res.ok) {
        setRulesError(res.error ?? "Could not save instructions.");
        return;
      }
      setRulesMessage(res.message ?? "Saved.");
    });
  };

  const handleMove = (mailId: string, category: string) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await moveMailCategoryAction(mailId, category);
      if (!res.ok) {
        setError(res.error ?? "Could not move email.");
        return;
      }
      setFeedback(res.message ?? "Email moved.");
    });
  };

  const handleDelete = (mail: MailItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete "${mail.subject}" from your dashboard?`)
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteMailAction(mail.id);
      if (!res.ok) {
        setError(res.error ?? "Could not delete email.");
        return;
      }
      setFeedback(res.message ?? "Email deleted.");
    });
  };

  const handleRetryWaiting = () => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await retryWaitingMailsAction();
      if (!res.ok) {
        setError(res.error ?? "Retry failed.");
        return;
      }
      setFeedback(res.message ?? "Waiting emails retried.");
    });
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Gmail sync status</CardTitle>
                <CardDescription className="text-xs">
                  {syncStatus?.last_success_at
                    ? `Last synced ${formatMailDate(syncStatus.last_success_at)} (${syncStatus.last_synced_count} item${syncStatus.last_synced_count === 1 ? "" : "s"}).`
                    : "No emails synced yet."}
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant={hasActiveSyncToken ? "ok" : "neutral"}>
                {hasActiveSyncToken ? "Sync token active" : "No sync token"}
              </Badge>
              <Badge variant={hasGeminiKey || hasGroqKey ? "ok" : "warning"}>
                {hasGeminiKey
                  ? "Gemini ready"
                  : hasGroqKey
                    ? "Groq ready"
                    : "No AI key"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        {!hasActiveSyncToken || (!hasGeminiKey && !hasGroqKey) ? (
          <CardContent className="pt-0">
            <Alert variant="info" className="text-xs leading-relaxed">
              Create a personal sync token and add your Gemini (and optional
              Groq backup) key in{" "}
              <Link
                href="/settings"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Settings
              </Link>
              , then install{" "}
              <code translate="no" className="text-ink">
                integrations/gmail/Code.gs
              </code>{" "}
              in your Gmail.
            </Alert>
          </CardContent>
        ) : null}
      </Card>

      <Card>
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Filter rules (instructions for AI)
                </p>
                <p className="text-xs text-ink-muted">
                  Tell Gemini/Groq how to sort your emails and which ones to
                  hide.
                </p>
              </div>
            </div>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <form
            onSubmit={handleSaveRules}
            className="space-y-3 border-t border-line p-4"
          >
            <textarea
              aria-label="Personal AI email filtering instructions"
              rows={4}
              value={filterRulesText}
              onChange={(event) => setFilterRulesText(event.target.value)}
              placeholder={
                "Examples:\n- Ignore marketing newsletters, LinkedIn digests, and course ads.\n- Put anything mentioning hackathon or internship under Placements & Opportunities.\n- Put messages from faculty or exam cell under Academics."
              }
              disabled={isSavingRules}
              className="flex w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-muted/70 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="submit" size="sm" disabled={isSavingRules}>
                {isSavingRules ? "Saving…" : "Save instructions"}
              </Button>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {filterRulesText.length}/2000
              </span>
            </div>
            {rulesError ? (
              <p role="alert" aria-live="polite" className="text-xs text-danger">
                {rulesError}
              </p>
            ) : null}
            {rulesMessage ? (
              <p role="status" aria-live="polite" className="text-xs text-ok">
                {rulesMessage}
              </p>
            ) : null}
          </form>
        </details>
      </Card>

      {waitingCount > 0 ? (
        <Alert
          variant="warning"
          className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
        >
          <p className="text-sm text-ink">
            <strong>{waitingCount}</strong> email(s) are waiting for AI sorting.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={handleRetryWaiting}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPending ? "Sorting…" : "Retry waiting"}</span>
          </Button>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="error">
          <p aria-live="polite">{error}</p>
        </Alert>
      ) : null}
      {feedback ? (
        <Alert variant="ok">
          <p aria-live="polite">{feedback}</p>
        </Alert>
      ) : null}

      <div className="space-y-3">
        <div
          role="tablist"
          aria-label="Email categories"
          className="flex flex-wrap gap-1.5"
        >
          {ALL_TABS.map((tab) => {
            const count = countByTab.get(tab) ?? 0;
            const active = !onlyNeedsReview && activeTab === tab;
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setOnlyNeedsReview(false);
                  setActiveTab(tab);
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  active
                    ? "border-accent bg-accent text-white"
                    : "border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <span>{tab}</span>
                {count > 0 ? (
                  <span
                    className={cn(
                      "rounded px-1 text-[10px] tabular-nums",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-surface-muted text-ink-muted",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}

          {reviewCount > 0 ? (
            <button
              type="button"
              onClick={() => setOnlyNeedsReview((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                onlyNeedsReview
                  ? "border-warning bg-warning text-white"
                  : "border-warning/40 bg-warning-soft text-warning hover:bg-warning/15",
              )}
            >
              <span>Needs review</span>
              <span className="tabular-nums">({reviewCount})</span>
            </button>
          ) : null}
        </div>

        {!onlyNeedsReview &&
        activeTab === "Academics" &&
        courseCodes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface p-2">
            <button
              type="button"
              onClick={() => setSelectedCourseCode("all")}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium",
                selectedCourseCode === "all"
                  ? "bg-accent-soft text-accent"
                  : "text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              All courses
            </button>
            {courseCodes.map((code) => (
              <button
                key={code}
                type="button"
                translate="no"
                onClick={() => setSelectedCourseCode(code)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium",
                  selectedCourseCode === code
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                {code}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {visibleMails.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-muted">
            {onlyNeedsReview
              ? "No emails need review right now."
              : activeTab === "All"
                ? "No synced emails yet."
                : `No emails in ${activeTab} yet.`}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleMails.map((mail) => {
            const safeUrl = getSafeGmailUrl(mail.gmail_url);
            return (
              <Card key={mail.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-semibold text-ink">
                          {mail.subject}
                        </p>
                        {activeTab === "All" ? (
                          <Badge variant="neutral">{mail.category}</Badge>
                        ) : null}
                        {mail.needs_review ? (
                          <Badge variant="warning">Needs review</Badge>
                        ) : null}
                        {mail.status === "waiting" ? (
                          <Badge variant="neutral">Waiting</Badge>
                        ) : null}
                        {mail.course_code ? (
                          <Badge variant="accent" translate="no">
                            {mail.course_code}
                          </Badge>
                        ) : null}
                      </div>
                      {mail.sender ? (
                        <p className="truncate text-xs text-ink-muted">
                          From {mail.sender}
                        </p>
                      ) : null}
                      {mail.summary ? (
                        <p className="text-xs leading-relaxed text-ink">
                          {mail.summary}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-muted"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Gmail</span>
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        aria-label={`Delete ${mail.subject}`}
                        onClick={() => handleDelete(mail)}
                      >
                        <Trash2
                          className="h-3.5 w-3.5 text-ink-muted hover:text-danger"
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-2.5 text-xs text-ink-muted">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                      <span>Received {formatMailDate(mail.received_at)}</span>
                      {mail.event_date ? (
                        <span className="font-medium text-accent">
                          Event {formatMailDate(mail.event_date)}
                        </span>
                      ) : null}
                      {mail.deadline_date ? (
                        <span className="font-medium text-warning">
                          Deadline {formatMailDate(mail.deadline_date)}
                        </span>
                      ) : null}
                    </div>

                    <label className="flex items-center gap-2">
                      <span>Move:</span>
                      <select
                        value={mail.category}
                        disabled={isPending}
                        aria-label={`Move "${mail.subject}" to category`}
                        onChange={(event) =>
                          handleMove(mail.id, event.target.value)
                        }
                        className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink"
                      >
                        {MAIL_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
