"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckSquare,
  ChevronDown,
  ExternalLink,
  EyeOff,
  Mail,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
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
  confirmMailRuleAction,
  deleteMailAction,
  draftMailRuleAction,
  resortExistingMailsAction,
  restoreMailAction,
  retryWaitingMailsAction,
  runMailCleanupAction,
  saveMailFilterPromptAction,
  toggleMailReadAction,
} from "@/features/mails/actions";
import {
  DEFAULT_HACKATHON_TRACK,
  HACKATHON_TRACKS,
  MAIL_CATEGORIES,
  MAIL_TABS,
  type HackathonTrack,
  type MailCategory,
  type MailTab,
} from "@/features/mails/config";
import {
  applyRealtimeMailChange,
  formatMailDate,
  getEffectiveCategories,
  getEffectiveHackathonTrack,
  getHiddenDaysLeft,
  mailBelongsToCategory,
  mailHasUnmigratedCategory,
  shouldAutoHideMail,
  shouldPermanentlyDeleteHidden,
  sortMailsForTab,
} from "@/features/mails/logic";
import {
  extractGmailAccountIndex,
  getSafeGmailUrl,
} from "@/features/mails/privacy";
import type { MailItem, MailSyncStatus } from "@/features/mails/types";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface MailsWorkspaceProps {
  userId: string | null;
  userTimezone: string | null;
  initialEmails: MailItem[];
  initialSyncStatus: MailSyncStatus | null;
  courseCodes: string[];
  mailFilterPrompt: string;
  hasActiveSyncToken: boolean;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  migrationV2Missing: boolean;
}

interface PendingRuleDraft {
  intent: "move" | "hide";
  targetCategory?: MailCategory;
  targetHackathonTrack?: HackathonTrack | null;
  mailIds: string[];
  ruleText: string;
}

export function MailsWorkspace({
  userId,
  userTimezone,
  initialEmails,
  initialSyncStatus,
  courseCodes,
  mailFilterPrompt,
  hasActiveSyncToken,
  hasGeminiKey,
  hasGroqKey,
  migrationV2Missing,
}: MailsWorkspaceProps) {
  const [emails, setEmails] = useState<MailItem[]>(initialEmails);
  const [syncStatus, setSyncStatus] = useState<MailSyncStatus | null>(
    initialSyncStatus,
  );
  const [realtimeLive, setRealtimeLive] = useState(false);

  const [activeTab, setActiveTab] = useState<MailTab>("All");
  const [selectedCourseCode, setSelectedCourseCode] = useState<string>("all");
  const [activeHackathonTrack, setActiveHackathonTrack] =
    useState<HackathonTrack>(DEFAULT_HACKATHON_TRACK);
  const [viewMode, setViewMode] = useState<"tabs" | "review" | "hidden">("tabs");

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState<MailCategory>("Academic");
  const [bulkTrack, setBulkTrack] = useState<HackathonTrack>(
    DEFAULT_HACKATHON_TRACK,
  );
  const [ruleDraft, setRuleDraft] = useState<PendingRuleDraft | null>(null);

  const [filterRulesText, setFilterRulesText] = useState(mailFilterPrompt);
  const gmailAccountIndex = extractGmailAccountIndex(filterRulesText);
  const [rulesMessage, setRulesMessage] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isSavingRules, startSaveRules] = useTransition();
  const [isDraftingRule, startDraftRule] = useTransition();

  const refetchMails = useCallback(async () => {
    try {
      const response = await fetch("/api/mails", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as {
        emails?: MailItem[];
        syncStatus?: MailSyncStatus | null;
      };
      if (Array.isArray(data.emails)) {
        setEmails(data.emails);
      }
      if (data.syncStatus !== undefined) {
        setSyncStatus(data.syncStatus);
      }
    } catch {
      // Ignore transient offline refetch errors; Realtime or next focus retries
    }
  }, []);

  // Cross-device sync via Supabase Realtime (RLS limits events to the signed-in user's rows)
  useEffect(() => {
    if (!userId || migrationV2Missing) return;

    let supabase;
    try {
      supabase = createBrowserSupabaseClient();
    } catch {
      return;
    }

    const channel = supabase
      .channel(`emails-user-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "emails",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setEmails((prev) =>
            applyRealtimeMailChange(
              prev,
              payload.eventType as "INSERT" | "UPDATE" | "DELETE",
              (payload.new as Partial<MailItem> | null) ?? null,
              (payload.old as Partial<MailItem> | null) ?? null,
            ),
          );
        },
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeLive(false);
      void supabase.removeChannel(channel);
    };
  }, [userId, migrationV2Missing]);

  // Refetch whenever the tab/window becomes visible again (catches missed mobile wake events)
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void refetchMails();
      }
    };
    const onFocus = () => {
      void refetchMails();
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
    };
  }, [refetchMails]);

  const didAutoCleanupRef = useRef(false);

  // Automatically hide expired mails once on load when any are found (never touches Gmail or restored mails)
  useEffect(() => {
    if (migrationV2Missing || didAutoCleanupRef.current) return;
    const now = new Date();
    const hasExpired = initialEmails.some(
      (mail) =>
        shouldPermanentlyDeleteHidden(mail, now) ||
        shouldAutoHideMail(mail, now, userTimezone).hide,
    );
    if (!hasExpired) return;

    didAutoCleanupRef.current = true;
    void runMailCleanupAction().then((res) => {
      if (res.ok && res.message) {
        setFeedback(res.message);
        void refetchMails();
      }
    });
  }, [initialEmails, migrationV2Missing, userTimezone, refetchMails]);

  const activeMails = emails.filter((mail) => !mail.is_hidden);
  const hiddenMails = emails
    .filter((mail) => mail.is_hidden)
    .toSorted((a, b) => (b.hidden_at ?? "").localeCompare(a.hidden_at ?? ""));
  const waitingCount = activeMails.filter(
    (mail) => mail.status === "waiting",
  ).length;
  const reviewCount = activeMails.filter((mail) => mail.needs_review).length;
  const unmigratedCount = activeMails.filter(
    (mail) => !mail.tabs_manually_set && mailHasUnmigratedCategory(mail),
  ).length;

  const countByTab = new Map<MailTab, number>();
  countByTab.set("All", activeMails.length);
  for (const cat of MAIL_CATEGORIES) {
    countByTab.set(cat, 0);
  }
  for (const mail of activeMails) {
    for (const cat of getEffectiveCategories(mail)) {
      const typed = cat as MailTab;
      if (countByTab.has(typed)) {
        countByTab.set(typed, (countByTab.get(typed) ?? 0) + 1);
      }
    }
  }

  let visibleMails: MailItem[] = [];
  if (viewMode === "hidden") {
    visibleMails = hiddenMails;
  } else if (viewMode === "review") {
    visibleMails = activeMails.filter((mail) => mail.needs_review);
  } else if (activeTab === "All") {
    visibleMails = activeMails;
  } else {
    visibleMails = activeMails.filter((mail) =>
      mailBelongsToCategory(mail, activeTab),
    );
    if (activeTab === "Subjects" && selectedCourseCode !== "all") {
      visibleMails = visibleMails.filter(
        (mail) => mail.course_code === selectedCourseCode,
      );
    }
    if (activeTab === "Hackathons") {
      visibleMails = visibleMails.filter(
        (mail) => getEffectiveHackathonTrack(mail) === activeHackathonTrack,
      );
    }
  }

  if (viewMode !== "hidden") {
    visibleMails = sortMailsForTab(
      viewMode === "review" ? "Review" : activeTab,
      visibleMails,
    );
  }

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
    setRuleDraft(null);
  };

  const handleToggleRead = (mail: MailItem, nextRead: boolean) => {
    setError(null);
    // Optimistic update so clicking Read feels instant
    setEmails((prev) =>
      prev.map((item) =>
        item.id === mail.id
          ? {
              ...item,
              is_read: nextRead,
              read_at: nextRead ? new Date().toISOString() : null,
            }
          : item,
      ),
    );

    startTransition(async () => {
      const res = await toggleMailReadAction(mail.id, nextRead);
      if (!res.ok) {
        setError(res.error ?? "Could not update read status.");
        void refetchMails();
      }
    });
  };

  const handleCleanupNow = () => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await runMailCleanupAction();
      if (!res.ok) {
        setError(res.error ?? "Cleanup failed.");
        return;
      }
      setFeedback(res.message ?? "Cleanup finished.");
      void refetchMails();
    });
  };

  const handleRestore = (mailId: string) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await restoreMailAction(mailId);
      if (!res.ok) {
        setError(res.error ?? "Could not restore email.");
        return;
      }
      setFeedback(res.message ?? "Email restored.");
      void refetchMails();
    });
  };

  const handleDelete = (mail: MailItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Permanently delete "${mail.subject}" from your dashboard?`)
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
      void refetchMails();
    });
  };

  const handleStartRuleDraft = (intent: "move" | "hide") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setError(null);
    setFeedback(null);
    setRuleDraft(null);
    const targetCategory = intent === "move" ? bulkCategory : undefined;
    const targetHackathonTrack =
      intent === "move" && bulkCategory === "Hackathons" ? bulkTrack : null;

    startDraftRule(async () => {
      const res = await draftMailRuleAction(
        ids,
        intent,
        targetCategory,
        targetHackathonTrack,
      );
      if (!res.ok) {
        // Still allow user to type a rule manually even if AI drafting failed
        setError(res.error ?? "Could not draft a rule automatically. You can write one below.");
        setRuleDraft({
          intent,
          targetCategory,
          targetHackathonTrack,
          mailIds: ids,
          ruleText: "",
        });
        return;
      }
      setRuleDraft({
        intent,
        targetCategory,
        targetHackathonTrack,
        mailIds: ids,
        ruleText: res.rule ?? "",
      });
    });
  };

  const handleConfirmRule = () => {
    if (!ruleDraft) return;
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await confirmMailRuleAction({
        ruleText: ruleDraft.ruleText,
        mailIds: ruleDraft.mailIds,
        intent: ruleDraft.intent,
        targetCategory: ruleDraft.targetCategory,
        targetHackathonTrack: ruleDraft.targetHackathonTrack,
      });
      if (!res.ok) {
        setError(res.error ?? "Could not save rule.");
        return;
      }
      if (ruleDraft.ruleText.trim()) {
        const line = ruleDraft.ruleText.trim().startsWith("-")
          ? ruleDraft.ruleText.trim()
          : `- ${ruleDraft.ruleText.trim()}`;
        setFilterRulesText((prev) => (prev.trim() ? `${prev.trim()}\n${line}` : line));
      }
      setFeedback(res.message ?? "Rule saved.");
      exitSelectMode();
      void refetchMails();
    });
  };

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

  const handleResortExisting = (onlyUnmigrated: boolean) => {
    setError(null);
    setFeedback(null);
    startTransition(async () => {
      const res = await resortExistingMailsAction(onlyUnmigrated);
      if (!res.ok) {
        setError(res.error ?? "Re-sort failed.");
        return;
      }
      setFeedback(res.message ?? "Re-sort finished.");
      void refetchMails();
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
      void refetchMails();
    });
  };

  return (
    <div className="space-y-5">
      {migrationV2Missing ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="font-medium text-ink">
            supabase/migrations/0009_mail_tabs_v2.sql
          </code>{" "}
          in Supabase SQL Editor to enable multi-tab sorting, Read checkboxes,
          Hidden view, and live cross-device sync.
        </Alert>
      ) : null}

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

            <div className="flex flex-wrap items-center gap-2">
              {realtimeLive ? (
                <Badge variant="ok">Live sync</Badge>
              ) : null}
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
                  Your personal rules apply only to your own emails. Also use
                  Select below to draft rules from selected mails.
                </p>
              </div>
            </div>
            <ChevronDown
              className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="space-y-4 border-t border-line p-4">
            <form onSubmit={handleSaveRules} className="space-y-3">
              <p className="text-xs leading-relaxed text-ink-muted">
                Tip: Install the latest{" "}
                <code translate="no" className="text-ink">
                  Code.gs
                </code>{" "}
                inside your <strong className="text-ink">college Gmail</strong>{" "}
                so new mail links open the right account automatically on every
                device via{" "}
                <code translate="no" className="text-ink">
                  ?authuser=
                </code>
                . For older links without{" "}
                <code translate="no" className="text-ink">
                  ?authuser=
                </code>
                , pasting your Gmail URL (like{" "}
                <code translate="no" className="text-ink">
                  https://mail.google.com/mail/u/2/#inbox
                </code>
                ) below rewrites them to{" "}
                <code translate="no" className="text-ink">
                  /u/{gmailAccountIndex ?? "0"}/
                </code>
                {gmailAccountIndex ? " (detected and active)." : "."}
              </p>
              <textarea
                aria-label="Personal AI email filtering instructions"
                rows={4}
                value={filterRulesText}
                onChange={(event) => setFilterRulesText(event.target.value)}
                placeholder={
                  "Examples:\n- Hide marketing newsletters and course ads.\n- Put any mail offering OD attendance under OD.\n- Put club-run hackathons in both Club Events and Hackathons."
                }
                disabled={isSavingRules}
                className="flex w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs leading-relaxed text-ink placeholder:text-ink-muted/70 focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/30 disabled:opacity-50"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" size="sm" disabled={isSavingRules}>
                    {isSavingRules ? "Saving…" : "Save instructions"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending || (!hasGeminiKey && !hasGroqKey)}
                    onClick={() => handleResortExisting(false)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isPending ? "Re-sorting…" : "Re-sort existing mails"}</span>
                  </Button>
                </div>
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
          </div>
        </details>
      </Card>

      {unmigratedCount > 0 && !migrationV2Missing ? (
        <Alert
          variant="info"
          className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
        >
          <p className="text-xs text-ink">
            <strong>{unmigratedCount}</strong> existing email(s) still use old
            tab names. Re-sort uses subject, sender, and summary (skips tabs you
            changed by hand).
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending || (!hasGeminiKey && !hasGroqKey)}
            onClick={() => handleResortExisting(true)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPending ? "Re-sorting…" : "Re-sort old mails"}</span>
          </Button>
        </Alert>
      ) : null}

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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Email categories"
            className="-mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
          >
            {MAIL_TABS.map((tab) => {
              const count = countByTab.get(tab) ?? 0;
              const active = viewMode === "tabs" && activeTab === tab;
              return (
                <button
                  key={tab}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    setViewMode("tabs");
                    setActiveTab(tab);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    active
                      ? "border-accent-solid bg-accent-solid text-white"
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
                onClick={() =>
                  setViewMode((prev) => (prev === "review" ? "tabs" : "review"))
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  viewMode === "review"
                    ? "border-warning bg-warning text-white"
                    : "border-warning/40 bg-warning-soft text-warning hover:bg-warning/15",
                )}
              >
                <span>Needs review</span>
                <span className="tabular-nums">({reviewCount})</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() =>
                setViewMode((prev) => (prev === "hidden" ? "tabs" : "hidden"))
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                viewMode === "hidden"
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink",
              )}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hidden</span>
              {hiddenMails.length > 0 ? (
                <span className="tabular-nums">({hiddenMails.length})</span>
              ) : null}
            </button>
          </div>

          {viewMode !== "hidden" ? (
            <div className="flex flex-wrap items-center gap-2">
              {!migrationV2Missing ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={handleCleanupNow}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isPending ? "Cleaning…" : "Clean up expired"}</span>
                </Button>
              ) : null}
              <Button
                type="button"
                variant={selectMode ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  if (selectMode) exitSelectMode();
                  else setSelectMode(true);
                }}
              >
                {selectMode ? (
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{selectMode ? "Cancel select" : "Select"}</span>
              </Button>
            </div>
          ) : null}
        </div>

        {viewMode === "tabs" &&
        activeTab === "Subjects" &&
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

        {viewMode === "tabs" && activeTab === "Hackathons" ? (
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-line bg-surface p-2">
            {HACKATHON_TRACKS.map((track) => (
              <button
                key={track}
                type="button"
                onClick={() => setActiveHackathonTrack(track)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  activeHackathonTrack === track
                    ? "bg-accent-soft text-accent"
                    : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                {track}
              </button>
            ))}
          </div>
        ) : null}

        {selectMode && selectedIds.size > 0 ? (
          <Card className="border-accent/40 bg-accent-soft/30">
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {selectedIds.size} email(s) selected
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Target tab for selected emails"
                    value={bulkCategory}
                    onChange={(event) =>
                      setBulkCategory(event.target.value as MailCategory)
                    }
                    className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink"
                  >
                    {MAIL_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>

                  {bulkCategory === "Hackathons" ? (
                    <select
                      aria-label="Hackathon track for selected emails"
                      value={bulkTrack}
                      onChange={(event) =>
                        setBulkTrack(event.target.value as HackathonTrack)
                      }
                      className="h-8 rounded-md border border-line-strong bg-surface px-2 text-xs text-ink"
                    >
                      {HACKATHON_TRACKS.map((track) => (
                        <option key={track} value={track}>
                          {track}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  <Button
                    type="button"
                    size="sm"
                    disabled={isDraftingRule || isPending}
                    onClick={() => handleStartRuleDraft("move")}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isDraftingRule ? "Drafting…" : `Belongs in ${bulkCategory}`}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isDraftingRule || isPending}
                    onClick={() => handleStartRuleDraft("hide")}
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide mails like these</span>
                  </Button>
                </div>
              </div>

              {ruleDraft ? (
                <div className="space-y-2.5 rounded-lg border border-line bg-surface p-3">
                  <p className="text-xs font-medium text-ink">
                    Edit rule before adding to Filter rules (optional — leave
                    blank to only update these emails):
                  </p>
                  <textarea
                    rows={2}
                    value={ruleDraft.ruleText}
                    onChange={(event) =>
                      setRuleDraft({ ...ruleDraft, ruleText: event.target.value })
                    }
                    placeholder="Write a plain-English rule for future emails…"
                    className="flex w-full rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={handleConfirmRule}
                    >
                      {isPending ? "Saving…" : "Confirm & apply"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => setRuleDraft(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        {viewMode === "hidden" ? (
          <Alert variant="info" className="text-xs">
            Hidden mails (by personal rule or cleanup) are permanently deleted
            from this dashboard after <strong>7 days</strong>. Click{" "}
            <strong>Restore</strong> to keep a mail forever—restored mails are
            never auto-hidden again. Nothing is ever deleted in Gmail.
          </Alert>
        ) : null}
      </div>

      {visibleMails.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-muted">
            {viewMode === "hidden"
              ? "No hidden emails right now."
              : viewMode === "review"
                ? "No emails need review right now."
                : activeTab === "All"
                  ? "No synced emails yet."
                  : activeTab === "Hackathons"
                    ? `No ${activeHackathonTrack} hackathons right now.`
                    : `No emails in ${activeTab} yet.`}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visibleMails.map((mail) => {
            const safeUrl = getSafeGmailUrl(mail.gmail_url, gmailAccountIndex);
            const cats = getEffectiveCategories(mail);
            const isSelected = selectedIds.has(mail.id);

            return (
              <Card
                key={mail.id}
                className={cn(
                  "transition-opacity",
                  mail.is_read && viewMode !== "hidden" ? "opacity-60" : "",
                  isSelected ? "border-accent ring-1 ring-accent/30" : "",
                )}
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 items-start gap-3">
                      {selectMode && viewMode !== "hidden" ? (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          aria-label={`Select "${mail.subject}"`}
                          onChange={() => toggleSelectId(mail.id)}
                          className="mt-1 h-4 w-4 shrink-0 accent-accent"
                        />
                      ) : null}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="break-words text-sm font-semibold text-ink">
                            {mail.subject}
                          </p>
                          {cats.map((cat) => (
                            <Badge key={cat} variant="neutral">
                              {cat}
                            </Badge>
                          ))}
                          {cats.includes("Hackathons") ? (
                            <Badge variant="accent">
                              {getEffectiveHackathonTrack(mail)}
                            </Badge>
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
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {viewMode === "hidden" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleRestore(mail.id)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </Button>
                      ) : null}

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
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                      <label className="flex cursor-pointer items-center gap-1.5 text-ink">
                        <input
                          type="checkbox"
                          checked={mail.is_read}
                          disabled={migrationV2Missing}
                          onChange={(event) =>
                            handleToggleRead(mail, event.target.checked)
                          }
                          className="h-3.5 w-3.5 accent-accent"
                        />
                        <span>Read</span>
                      </label>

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
                      {viewMode === "hidden" ? (
                        <span className="font-medium text-danger">
                          Deletes in {getHiddenDaysLeft(mail.hidden_at)}d
                        </span>
                      ) : null}
                    </div>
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
