import { NextResponse, type NextRequest } from "next/server";
import { MAX_MAIL_SYNC_PROCESS_PER_CALL } from "@/features/mails/config";
import {
  shouldAutoHideMail,
  shouldPermanentlyDeleteHidden,
} from "@/features/mails/logic";
import {
  getSafeGmailUrl,
  isOtpOrPasswordEmail,
  sanitizeEmailText,
} from "@/features/mails/privacy";
import { incomingMailSyncSchema } from "@/features/mails/schema";
import { sortEmailWithUserAi } from "@/lib/ai/sort-email";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { hashSyncToken, verifySyncTokenHash } from "@/lib/tokens";

export const dynamic = "force-dynamic";

const SYNC_TIME_BUDGET_MS = 20_000;

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token && token.length >= 16 ? token : null;
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const rawToken = extractBearerToken(request.headers.get("authorization"));
  if (!rawToken) {
    return NextResponse.json(
      { error: "Missing or invalid Authorization Bearer sync token." },
      { status: 401 },
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server is missing SUPABASE_SERVICE_ROLE_KEY." },
      { status: 503 },
    );
  }

  // Look up active token strictly by SHA-256 hash
  const tokenHash = hashSyncToken(rawToken);
  const { data: tokenRow, error: tokenError } = await admin
    .from("user_sync_tokens")
    .select("id, user_id, token_hash, revoked_at")
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (
    tokenError ||
    !tokenRow ||
    !verifySyncTokenHash(rawToken, tokenRow.token_hash)
  ) {
    return NextResponse.json(
      { error: "Invalid or revoked sync token." },
      { status: 401 },
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = incomingMailSyncSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid email payload format." },
      { status: 400 },
    );
  }

  const userId = tokenRow.user_id;
  const now = new Date();
  const nowIso = now.toISOString();

  // Record token usage, load user's course codes, and load user's filter rules + timezone in parallel
  const [, timetableRes, settingsRes] = await Promise.all([
    admin
      .from("user_sync_tokens")
      .update({ last_used_at: nowIso })
      .eq("id", tokenRow.id),
    admin
      .from("timetable_entries")
      .select("course_code, is_lab")
      .eq("user_id", userId),
    admin
      .from("user_settings")
      .select("mail_filter_prompt, timezone")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const courseCodes = Array.from(
    new Set(
      (timetableRes.data ?? [])
        .filter((row) => !row.is_lab && row.course_code)
        .map((row) => String(row.course_code).trim()),
    ),
  );

  const userFilterPrompt = settingsRes.error
    ? null
    : ((settingsRes.data?.mail_filter_prompt as string | null | undefined) ??
      null);
  const userTimezone = settingsRes.error
    ? null
    : ((settingsRes.data?.timezone as string | null | undefined) ?? null);

  const acknowledgedIds: string[] = [];
  let sortedCount = 0;
  let hiddenByRuleCount = 0;
  let waitingCount = 0;
  let deferredCount = 0;
  let skippedSensitiveCount = 0;
  let processedAiCount = 0;
  let hitRateLimit = false;
  let lastAiErrorCode: "missing_key" | "rate_limit" | "failed" | null = null;

  for (const incoming of parsed.data.emails) {
    // Hard privacy rule: always skip OTP/password emails before AI or storage
    if (isOtpOrPasswordEmail(incoming.subject, incoming.body)) {
      skippedSensitiveCount += 1;
      acknowledgedIds.push(incoming.gmail_message_id);
      continue;
    }

    // Check if already stored (avoid re-processing or duplicating)
    const { data: existing } = await admin
      .from("emails")
      .select("id, status, is_hidden")
      .eq("user_id", userId)
      .eq("gmail_message_id", incoming.gmail_message_id)
      .maybeSingle();

    if (existing?.status === "sorted" || existing?.is_hidden) {
      acknowledgedIds.push(incoming.gmail_message_id);
      continue;
    }

    // Stop before timeouts or rate-limit storms; leave remaining mails UNACKNOWLEDGED so Apps Script retries them later
    if (
      hitRateLimit ||
      processedAiCount >= MAX_MAIL_SYNC_PROCESS_PER_CALL ||
      Date.now() - startedAt >= SYNC_TIME_BUDGET_MS
    ) {
      deferredCount += 1;
      continue;
    }

    const sanitizedBody = sanitizeEmailText(incoming.body);
    const receivedAt = incoming.received_at ?? nowIso;
    const safeUrl = getSafeGmailUrl(incoming.gmail_url);

    processedAiCount += 1;
    const sortResult = await sortEmailWithUserAi({
      userId,
      subject: incoming.subject,
      sender: incoming.sender,
      sanitizedBody,
      receivedAt,
      courseCodes,
      userFilterPrompt,
      supabaseOverride: admin,
    });

    if (sortResult.ok) {
      const hiddenByRule = sortResult.result.ignore;
      const { error: saveError } = await admin.from("emails").upsert(
        {
          user_id: userId,
          gmail_message_id: incoming.gmail_message_id,
          subject: incoming.subject,
          sender: incoming.sender,
          summary: sortResult.result.summary,
          category: sortResult.result.category,
          categories: sortResult.result.categories,
          hackathon_track: sortResult.result.hackathon_track,
          course_code: sortResult.result.course_code,
          received_at: receivedAt,
          event_date: sortResult.result.event_date,
          deadline_date: sortResult.result.deadline_date,
          gmail_url: safeUrl,
          needs_review: hiddenByRule ? false : sortResult.result.needs_review,
          status: "sorted",
          is_hidden: hiddenByRule,
          hidden_at: hiddenByRule ? nowIso : null,
          hidden_reason: hiddenByRule ? "user_rule" : null,
          // Discard sanitized body after sorting to keep the database small and fast
          body_sanitized: null,
          last_error: null,
          updated_at: nowIso,
        },
        { onConflict: "user_id,gmail_message_id" },
      );

      if (!saveError) {
        if (hiddenByRule) {
          hiddenByRuleCount += 1;
        } else {
          sortedCount += 1;
        }
        acknowledgedIds.push(incoming.gmail_message_id);
      }
    } else if (sortResult.code === "rate_limit") {
      // Leave rate-limited mails unacknowledged so Apps Script retries them later (never lost)
      hitRateLimit = true;
      lastAiErrorCode = "rate_limit";
      deferredCount += 1;
    } else {
      lastAiErrorCode = sortResult.code;
      const { error: waitError } = await admin.from("emails").upsert(
        {
          user_id: userId,
          gmail_message_id: incoming.gmail_message_id,
          subject: incoming.subject,
          sender: incoming.sender,
          category: "Other",
          categories: ["Other"],
          received_at: receivedAt,
          gmail_url: safeUrl,
          needs_review: true,
          status: "waiting",
          body_sanitized: sanitizedBody,
          last_error: sortResult.error.slice(0, 280),
          updated_at: nowIso,
        },
        { onConflict: "user_id,gmail_message_id" },
      );

      if (!waitError) {
        waitingCount += 1;
        acknowledgedIds.push(incoming.gmail_message_id);
      }
    }
  }

  // Run per-user automatic cleanup (NEVER touches Gmail)
  let cleanupHiddenCount = 0;
  let cleanupDeletedCount = 0;

  const { data: userMails } = await admin
    .from("emails")
    .select(
      "id, is_hidden, hidden_at, prevent_auto_hide, deadline_date, event_date, received_at",
    )
    .eq("user_id", userId);

  const idsToHide: string[] = [];
  const idsToDelete: string[] = [];

  for (const row of userMails ?? []) {
    if (shouldPermanentlyDeleteHidden(row, now)) {
      idsToDelete.push(row.id);
      continue;
    }
    const check = shouldAutoHideMail(row, now, userTimezone);
    if (check.hide) {
      idsToHide.push(row.id);
    }
  }

  if (idsToHide.length > 0) {
    const { error: hideErr } = await admin
      .from("emails")
      .update({
        is_hidden: true,
        hidden_at: nowIso,
        hidden_reason: "cleanup",
        updated_at: nowIso,
      })
      .eq("user_id", userId)
      .in("id", idsToHide);
    if (!hideErr) cleanupHiddenCount = idsToHide.length;
  }

  if (idsToDelete.length > 0) {
    const { error: delErr } = await admin
      .from("emails")
      .delete()
      .eq("user_id", userId)
      .in("id", idsToDelete);
    if (!delErr) cleanupDeletedCount = idsToDelete.length;
  }

  await admin.from("mail_sync_status").upsert(
    {
      user_id: userId,
      last_attempt_at: nowIso,
      last_success_at: nowIso,
      last_synced_count: sortedCount + hiddenByRuleCount + waitingCount,
      last_error:
        waitingCount > 0 || deferredCount > 0
          ? `${waitingCount} waiting, ${deferredCount} deferred for retry.`
          : null,
      updated_at: nowIso,
    },
    { onConflict: "user_id" },
  );

  if (waitingCount > 0 || hitRateLimit) {
    const alertKind =
      lastAiErrorCode === "missing_key"
        ? "missing_api_key"
        : lastAiErrorCode === "rate_limit"
          ? "ai_limit"
          : "mails_waiting";

    const alertTitle =
      alertKind === "missing_api_key"
        ? "Add an AI key to sort waiting emails"
        : alertKind === "ai_limit"
          ? "AI limit reached while sorting emails"
          : "Emails waiting to be sorted";

    const alertMessage =
      alertKind === "missing_api_key"
        ? `${waitingCount} email(s) arrived and are waiting. Add your Gemini key (and optional Groq backup) in Settings, then click Retry on Mails.`
        : alertKind === "ai_limit"
          ? `AI hit its limit during sync. Unprocessed email(s) remain unlabeled in Gmail and will retry automatically on the next sync.`
          : `${waitingCount} email(s) are queued as waiting. Retry from Mails once ready.`;

    const { data: existingAlert } = await admin
      .from("app_alerts")
      .select("id")
      .eq("user_id", userId)
      .eq("kind", alertKind)
      .eq("is_resolved", false)
      .limit(1)
      .maybeSingle();

    if (!existingAlert) {
      await admin.from("app_alerts").insert({
        user_id: userId,
        kind: alertKind,
        severity: "warning",
        title: alertTitle,
        message: alertMessage,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    acknowledged_ids: acknowledgedIds,
    sorted: sortedCount,
    hidden: hiddenByRuleCount,
    waiting: waitingCount,
    deferred: deferredCount,
    skipped_sensitive: skippedSensitiveCount,
    cleanup_hidden: cleanupHiddenCount,
    cleanup_deleted: cleanupDeletedCount,
  });
}
