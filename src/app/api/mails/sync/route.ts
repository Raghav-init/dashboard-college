import { NextResponse, type NextRequest } from "next/server";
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

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token && token.length >= 16 ? token : null;
}

export async function POST(request: NextRequest) {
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
  const nowIso = new Date().toISOString();

  // Record token usage, load user's course codes, and load user's AI filter rules in parallel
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
      .select("mail_filter_prompt")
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

  const acknowledgedIds: string[] = [];
  let sortedCount = 0;
  let waitingCount = 0;
  let ignoredCount = 0;
  let skippedSensitiveCount = 0;
  let lastAiErrorCode: "missing_key" | "rate_limit" | "failed" | null = null;

  for (const incoming of parsed.data.emails) {
    // Hard privacy rule: always skip OTP/password emails before AI or storage
    if (isOtpOrPasswordEmail(incoming.subject, incoming.body)) {
      skippedSensitiveCount += 1;
      acknowledgedIds.push(incoming.gmail_message_id);
      continue;
    }

    const sanitizedBody = sanitizeEmailText(incoming.body);
    const receivedAt = incoming.received_at ?? nowIso;
    const safeUrl = getSafeGmailUrl(incoming.gmail_url);

    const { data: existing } = await admin
      .from("emails")
      .select("id, status")
      .eq("user_id", userId)
      .eq("gmail_message_id", incoming.gmail_message_id)
      .maybeSingle();

    if (existing?.status === "sorted") {
      acknowledgedIds.push(incoming.gmail_message_id);
      continue;
    }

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
      // Honor the user's personal "do not show / ignore" rule without cluttering the DB
      if (sortResult.result.ignore) {
        ignoredCount += 1;
        acknowledgedIds.push(incoming.gmail_message_id);
        continue;
      }

      const { error: saveError } = await admin.from("emails").upsert(
        {
          user_id: userId,
          gmail_message_id: incoming.gmail_message_id,
          subject: incoming.subject,
          sender: incoming.sender,
          summary: sortResult.result.summary,
          category: sortResult.result.category,
          course_code: sortResult.result.course_code,
          received_at: receivedAt,
          event_date: sortResult.result.event_date,
          deadline_date: sortResult.result.deadline_date,
          gmail_url: safeUrl,
          needs_review: sortResult.result.needs_review,
          status: "sorted",
          // Discard sanitized body after sorting to keep the database small and fast
          body_sanitized: null,
          last_error: null,
          updated_at: nowIso,
        },
        { onConflict: "user_id,gmail_message_id" },
      );

      if (!saveError) {
        sortedCount += 1;
        acknowledgedIds.push(incoming.gmail_message_id);
      }
    } else {
      lastAiErrorCode = sortResult.code;
      const { error: waitError } = await admin.from("emails").upsert(
        {
          user_id: userId,
          gmail_message_id: incoming.gmail_message_id,
          subject: incoming.subject,
          sender: incoming.sender,
          category: "Other",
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

  await admin.from("mail_sync_status").upsert(
    {
      user_id: userId,
      last_attempt_at: nowIso,
      last_success_at: nowIso,
      last_synced_count: sortedCount + waitingCount,
      last_error:
        waitingCount > 0 ? "Some emails are waiting for AI sorting." : null,
      updated_at: nowIso,
    },
    { onConflict: "user_id" },
  );

  if (waitingCount > 0) {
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
        : `${waitingCount} email(s) are queued as waiting because your AI key hit a limit or failed. Retry from Mails once ready.`;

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
    waiting: waitingCount,
    ignored: ignoredCount,
    skipped_sensitive: skippedSensitiveCount,
  });
}
