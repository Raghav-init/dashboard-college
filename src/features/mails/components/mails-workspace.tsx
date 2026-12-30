"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckSquare,
  ExternalLink,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  cleanSubjectDisplay,
  formatCompactDate,
  parseSenderDisplay,
} from "@/lib/display-format";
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
  const { showToast } = useToast();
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
  const [searchQuery, setSearchQuery] = useState("");
  const [rulesDrawerOpen, setRulesDrawerOpen] = useState(false);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState<MailCategory>("Academic");
  const [bulkTrack, setBulkTrack] = useState<HackathonTrack>(
    DEFAULT_HACKATHON_TRACK,
  );
  const [ruleDraft, setRuleDraft] = useState<PendingRuleDraft | null>(null);

  const [filterRulesText, setFilterRulesText] = useState(mailFilterPrompt);
  const gmailAccountIndex = extractGmailAccountIndex(filterRulesText);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [rulesMessage, setRulesMessage] = useState<string | null>(null);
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
      // Ignore transient offline refetch errors; Realtime or focus retries
    }
  }, []);

  // Supabase Realtime sync (RLS limits events to signed-in user)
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

  // Refetch on tab wake/focus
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

  // Close drawer on Esc
  useEffect(() => {
    if (!rulesDrawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRulesDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rulesDrawerOpen]);

  const didAutoCleanupRef = useRef(false);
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
        showToast(res.message, "info");
        void refetchMails();
      }
    });
  }, [initialEmails, migrationV2Missing, userTimezone, refetchMails, showToast]);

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

  const countByTab = useMemo(() => {
    const map = new Map<MailTab, number>();
    map.set("All", activeMails.length);
    for (const cat of MAIL_CATEGORIES) map.set(cat, 0);
    for (const mail of activeMails) {
      for (const cat of getEffectiveCategories(mail)) {
        const typed = cat as MailTab;
        if (map.has(typed)) {
          map.set(typed, (map.get(typed) ?? 0) + 1);
        }
      }
    }
    return map;
  }, [activeMails]);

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

  const normalizedQuery = searchQuery.trim().toLowerCase();
  if (normalizedQuery) {
    visibleMails = visibleMails.filter((mail) => {
      const haystack = [
        mail.subject,
        mail.sender,
        mail.summary,
        mail.course_code,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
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
        showToast(res.error ?? "Could not update read status.", "error");
        void refetchMails();
      } else {
        showToast(nextRead ? "Marked as read." : "Marked as unread.", "ok");
      }
    });
  };

  const handleCleanupNow = () => {
    setError(null);
    startTransition(async () => {
      const res = await runMailCleanupAction();
      if (!res.ok) {
        setError(res.error ?? "Cleanup failed.");
        showToast(res.error ?? "Cleanup failed.", "error");
        return;
      }
      showToast(res.message ?? "Cleanup finished.", "ok");
      void refetchMails();
    });
  };

  const handleRestore = (mailId: string) => {
    setError(null);
    startTransition(async () => {
      const res = await restoreMailAction(mailId);
      if (!res.ok) {
        setError(res.error ?? "Could not restore email.");
        showToast(res.error ?? "Could not restore email.", "error");
        return;
      }
      showToast(res.message ?? "Email restored.", "ok");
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
    startTransition(async () => {
      const res = await deleteMailAction(mail.id);
      if (!res.ok) {
        setError(res.error ?? "Could not delete email.");
        showToast(res.error ?? "Could not delete email.", "error");
        return;
      }
      showToast("Email deleted.", "ok");
      void refetchMails();
    });
  };

  const handleStartRuleDraft = (intent: "move" | "hide") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    setError(null);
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
        setError(res.error ?? "Could not draft rule automatically.");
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
        showToast(res.error ?? "Could not save rule.", "error");
        return;
      }
      if (ruleDraft.ruleText.trim()) {
        const line = ruleDraft.ruleText.trim().startsWith("-")
          ? ruleDraft.ruleText.trim()
          : `- ${ruleDraft.ruleText.trim()}`;
        setFilterRulesText((prev) =>
          prev.trim() ? `${prev.trim()}\n${line}` : line,
        );
      }
      showToast(res.message ?? "Rule applied.", "ok");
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
        showToast(res.error ?? "Could not save instructions.", "error");
        return;
      }
      setRulesMessage(res.message ?? "Saved.");
      showToast("AI filter rules saved.", "ok");
    });
  };

  const handleResortExisting = (onlyUnmigrated: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await resortExistingMailsAction(onlyUnmigrated);
      if (!res.ok) {
        setError(res.error ?? "Re-sort failed.");
        showToast(res.error ?? "Re-sort failed.", "error");
        return;
      }
      showToast(res.message ?? "Re-sort finished.", "ok");
      void refetchMails();
    });
  };

  const handleRetryWaiting = () => {
    setError(null);
    startTransition(async () => {
      const res = await retryWaitingMailsAction();
      if (!res.ok) {
        setError(res.error ?? "Retry failed.");
        showToast(res.error ?? "Retry failed.", "error");
        return;
      }
      showToast(res.message ?? "Waiting emails retried.", "ok");
      void refetchMails();
    });
  };

  const syncPillText = syncStatus?.last_success_at
    ? `Synced · ${formatCompactDate(syncStatus.last_success_at)}`
    : hasActiveSyncToken
      ? "Token active"
      : "Not synced";

  const isSyncedOk = Boolean(syncStatus?.last_success_at) || realtimeLive;

  return (
    <div className="space-y-5">
      {/* Compact Header with Sync Pill & Filter Rules Drawer trigger */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <h1 className="type-t2">Mails</h1>
          <p className="type-t4">AI-sorted college inbox with live sync.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            title={
              syncStatus?.last_success_at
                ? `${syncStatus.last_synced_count} item(s) synced${realtimeLive ? " · Realtime active" : ""}`
                : "Set up Apps Script in Settings → Gmail Sync"
            }
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 font-mono text-[11px] font-medium tabular-nums",
              isSyncedOk
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-400"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]",
            )}
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                isSyncedOk
                  ? "bg-emerald-500"
                  : "bg-zinc-400 dark:bg-zinc-600",
              )}
            />
            <span>{syncPillText}</span>
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRulesDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filter rules</span>
          </Button>
        </div>
      </div>

      {migrationV2Missing ? (
        <Alert variant="warning">
          Run{" "}
          <code translate="no" className="font-mono text-[var(--text-primary)]">
            supabase/migrations/0009_mail_tabs_v2.sql
          </code>{" "}
          in Supabase SQL Editor to enable multi-tab sorting, Read state, Hidden
          view, and live sync.
        </Alert>
      ) : null}

      {!hasActiveSyncToken || (!hasGeminiKey && !hasGroqKey) ? (
        <Alert variant="info" className="text-xs leading-relaxed">
          Add your sync token and Gemini (or Groq) key in{" "}
          <Link
            href="/settings?tab=gmail"
            className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
          >
            Settings
          </Link>{" "}
          to activate automatic sorting.
        </Alert>
      ) : null}

      {unmigratedCount > 0 && !migrationV2Missing ? (
        <Alert
          variant="info"
          className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
        >
          <p className="text-xs">
            <strong>{unmigratedCount}</strong> email(s) use legacy tab names.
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
          <p className="text-xs">
            <strong>{waitingCount}</strong> email(s) waiting for AI sorting.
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

      {/* Search + Right-aligned utility controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search subject, sender, course…"
            aria-label="Search emails"
            className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors hover:border-[var(--border-hover)] focus-visible:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--accent)]/25"
          />
        </div>

        {viewMode !== "hidden" ? (
          <div className="flex shrink-0 items-center gap-2">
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
              <span>{selectMode ? "Cancel" : "Select"}</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Single-row horizontally scrollable category pills with edge fade */}
      <div
        role="tablist"
        aria-label="Email categories"
        className="no-scrollbar scroll-fade-right flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 pr-6"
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
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]",
                active
                  ? "border-[var(--cta-primary-bg)] bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]",
              )}
            >
              <span>{tab}</span>
              {count > 0 ? (
                <span
                  className={cn(
                    "font-mono text-[10px] tabular-nums",
                    active ? "opacity-75" : "text-[var(--text-muted)]",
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
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
              viewMode === "review"
                ? "border-amber-600 bg-amber-600 text-white"
                : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-400",
            )}
          >
            <span>Needs review</span>
            <span className="font-mono text-[10px] tabular-nums">{reviewCount}</span>
          </button>
        ) : null}

        <button
          type="button"
          onClick={() =>
            setViewMode((prev) => (prev === "hidden" ? "tabs" : "hidden"))
          }
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
            viewMode === "hidden"
              ? "border-[var(--cta-primary-bg)] bg-[var(--cta-primary-bg)] text-[var(--cta-primary-text)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]",
          )}
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hidden</span>
          {hiddenMails.length > 0 ? (
            <span className="font-mono text-[10px] tabular-nums">
              {hiddenMails.length}
            </span>
          ) : null}
        </button>
      </div>

      {/* Course sub-filter for Subjects tab */}
      {viewMode === "tabs" &&
      activeTab === "Subjects" &&
      courseCodes.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
          <button
            type="button"
            onClick={() => setSelectedCourseCode("all")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              selectedCourseCode === "all"
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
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
                "rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors",
                selectedCourseCode === code
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
              )}
            >
              {code}
            </button>
          ))}
        </div>
      ) : null}

      {/* Track sub-filter for Hackathons tab */}
      {viewMode === "tabs" && activeTab === "Hackathons" ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
          {HACKATHON_TRACKS.map((track) => (
            <button
              key={track}
              type="button"
              onClick={() => setActiveHackathonTrack(track)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                activeHackathonTrack === track
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]",
              )}
            >
              {track}
            </button>
          ))}
        </div>
      ) : null}

      {/* Bulk Select + AI Rule Drafter */}
      {selectMode && selectedIds.size > 0 ? (
        <Card className="border-[var(--accent)]/40 bg-[var(--accent-soft)]/50">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                {selectedIds.size} selected
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Target tab for selected emails"
                  value={bulkCategory}
                  onChange={(event) =>
                    setBulkCategory(event.target.value as MailCategory)
                  }
                  className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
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
                    className="h-8 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]"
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
                    {isDraftingRule ? "Drafting…" : `Move to ${bulkCategory}`}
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
                  <span>Hide similar</span>
                </Button>
              </div>
            </div>

            {ruleDraft ? (
              <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Optional rule for future emails:
                </p>
                <textarea
                  rows={2}
                  value={ruleDraft.ruleText}
                  onChange={(event) =>
                    setRuleDraft({ ...ruleDraft, ruleText: event.target.value })
                  }
                  placeholder="Write a plain-English rule…"
                  className="flex w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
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
          Hidden mails are auto-deleted after <strong>7 days</strong>. Restore
          keeps a mail permanently. Gmail is never modified.
        </Alert>
      ) : null}

      {/* Email List */}
      {visibleMails.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <p className="type-t3">No emails found</p>
            <p className="type-t4 mt-1">
              {normalizedQuery
                ? "Try clearing your search term."
                : viewMode === "hidden"
                  ? "Hidden emails will appear here."
                  : viewMode === "review"
                    ? "All caught up on reviews."
                    : activeTab === "All"
                      ? "Sync emails via Apps Script to see them here."
                      : `No emails in ${activeTab} yet.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {visibleMails.map((mail) => {
            const safeUrl = getSafeGmailUrl(mail.gmail_url, gmailAccountIndex);
            const cats = getEffectiveCategories(mail);
            const isSelected = selectedIds.has(mail.id);
            const cleanedSubject = cleanSubjectDisplay(mail.subject);
            const sender = parseSenderDisplay(mail.sender);

            return (
              <div
                key={mail.id}
                className={cn(
                  "group surface-card rounded-xl px-4 py-3.5 transition-all duration-150",
                  mail.is_read && viewMode !== "hidden"
                    ? "bg-[var(--bg-surface)]/65 opacity-80"
                    : "hover:border-[var(--border-hover)]",
                  isSelected && "border-[var(--accent)] ring-1 ring-[var(--accent)]/30",
                )}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    {/* Left control: selection checkbox OR Indigo unread dot toggle */}
                    {selectMode && viewMode !== "hidden" ? (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        aria-label={`Select "${mail.subject}"`}
                        onChange={() => toggleSelectId(mail.id)}
                        className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                      />
                    ) : (
                      <button
                        type="button"
                        disabled={migrationV2Missing}
                        onClick={() => handleToggleRead(mail, !mail.is_read)}
                        aria-label={
                          mail.is_read ? "Mark as unread" : "Mark as read"
                        }
                        title={
                          mail.is_read
                            ? "Read — click to mark unread"
                            : "Unread — click to mark read"
                        }
                        className="mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:opacity-40"
                      >
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full transition-colors",
                            mail.is_read
                              ? "border border-[var(--border-hover)] bg-transparent"
                              : "bg-[var(--accent)] shadow-[0_0_0_3px_rgba(99,102,241,0.18)]",
                          )}
                        />
                      </button>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          title={mail.subject}
                          className={cn(
                            "break-words text-[15px] leading-snug tracking-[-0.01em]",
                            mail.is_read && viewMode !== "hidden"
                              ? "font-medium text-[var(--text-secondary)]"
                              : "font-semibold text-[var(--text-primary)]",
                          )}
                        >
                          {cleanedSubject}
                        </p>
                      </div>

                      {mail.sender ? (
                        <p
                          title={sender.raw}
                          className="truncate text-xs text-[var(--text-muted)]"
                        >
                          {sender.displayName}
                        </p>
                      ) : null}

                      {mail.summary ? (
                        <p className="type-t4 line-clamp-2">{mail.summary}</p>
                      ) : null}

                      {/* Metadata & date pills */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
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
                        <span className="type-t6 px-1 text-[11px] text-[var(--text-muted)]">
                          {formatCompactDate(mail.received_at)}
                        </span>
                        {mail.event_date ? (
                          <Badge variant="accent">
                            Event {formatCompactDate(mail.event_date)}
                          </Badge>
                        ) : null}
                        {mail.deadline_date ? (
                          <Badge variant="warning">
                            Due {formatCompactDate(mail.deadline_date)}
                          </Badge>
                        ) : null}
                        {viewMode === "hidden" ? (
                          <Badge variant="danger">
                            Deletes in {getHiddenDaysLeft(mail.hidden_at)}d
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Right actions */}
                  <div className="flex shrink-0 items-center gap-1.5 self-start pl-7 sm:pl-0">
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
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hover)] hover:bg-[var(--bg-elevated)]"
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
                      aria-label={`Delete ${mail.subject}`}
                      onClick={() => handleDelete(mail)}
                      className="hover-reveal-action text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Frosted Slide-Over Drawer for AI Filter Rules */}
      {rulesDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close filter rules"
            onClick={() => setRulesDrawerOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-md"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="AI filter rules"
            className="pt-safe pb-safe relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-hover)] bg-[var(--bg-surface)]/95 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="space-y-0.5">
                <h2 className="type-t3">Filter rules</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Personal instructions sent to your AI sorter.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close filter rules"
                onClick={() => setRulesDrawerOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSaveRules}
              className="flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-5"
            >
              <Alert variant="info" className="text-xs leading-relaxed">
                Install{" "}
                <code translate="no" className="font-mono text-[var(--text-primary)]">
                  Code.gs
                </code>{" "}
                inside your college Gmail for automatic{" "}
                <code translate="no" className="font-mono text-[var(--text-primary)]">
                  ?authuser=
                </code>{" "}
                links. For older links, paste your Gmail URL (e.g.{" "}
                <code translate="no" className="font-mono text-[var(--text-primary)]">
                  .../mail/u/2/
                </code>
                ) below
                {gmailAccountIndex ? ` (active: /u/${gmailAccountIndex}/)` : ""}.
              </Alert>

              <div className="flex flex-1 flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="filter-rules-textarea"
                    className="text-xs font-medium text-[var(--text-primary)]"
                  >
                    Instructions
                  </label>
                  <span className="type-t6 text-[11px] text-[var(--text-muted)]">
                    {filterRulesText.length}/2000
                  </span>
                </div>
                <textarea
                  id="filter-rules-textarea"
                  aria-label="Personal AI email filtering instructions"
                  rows={10}
                  value={filterRulesText}
                  onChange={(event) => setFilterRulesText(event.target.value)}
                  placeholder={
                    "Examples:\n- Hide marketing newsletters and course ads.\n- Put OD attendance emails under OD.\n- Put club-run hackathons in both Club Events and Hackathons."
                  }
                  disabled={isSavingRules}
                  className="flex min-h-[200px] w-full flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-2.5 text-xs leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[var(--accent)]/25 disabled:opacity-50"
                />
              </div>

              {rulesError ? (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                  {rulesError}
                </p>
              ) : null}
              {rulesMessage ? (
                <p role="status" className="text-xs text-emerald-600 dark:text-emerald-400">
                  {rulesMessage}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
                <Button type="submit" disabled={isSavingRules}>
                  {isSavingRules ? "Saving…" : "Save instructions"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending || (!hasGeminiKey && !hasGroqKey)}
                  onClick={() => handleResortExisting(false)}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isPending ? "Re-sorting…" : "Re-sort mails"}</span>
                </Button>
              </div>
            </form>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
