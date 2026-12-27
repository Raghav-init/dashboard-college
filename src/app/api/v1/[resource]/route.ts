import { NextResponse, type NextRequest } from "next/server";
import { rowsToCsv } from "@/lib/csv";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { hashSyncToken, verifySyncTokenHash } from "@/lib/tokens";

export const dynamic = "force-dynamic";

const ALLOWED_RESOURCES = new Set([
  "timetable",
  "syllabus",
  "todos",
  "exams",
  "mails",
  "alerts",
]);

function extractBearerKey(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token && token.startsWith("cdk_") && token.length >= 20 ? token : null;
}

function respondWithFormat(
  resource: string,
  rows: Array<Record<string, unknown>>,
  format: string,
) {
  if (format === "csv") {
    const csv = rowsToCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${resource}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return NextResponse.json(
    { resource, count: rows.length, data: rows },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  const { resource } = await context.params;
  if (!ALLOWED_RESOURCES.has(resource)) {
    return NextResponse.json(
      {
        error: `Unknown resource "${resource}". Use one of: ${Array.from(ALLOWED_RESOURCES).join(", ")}.`,
      },
      { status: 404 },
    );
  }

  const rawKey = extractBearerKey(request.headers.get("authorization"));
  if (!rawKey) {
    return NextResponse.json(
      { error: "Missing or invalid Authorization Bearer cdk_ API key." },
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

  const tokenHash = hashSyncToken(rawKey);
  const { data: keyRow, error: keyError } = await admin
    .from("user_project_api_keys")
    .select("id, user_id, token_hash, revoked_at")
    .eq("token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (keyError || !keyRow || !verifySyncTokenHash(rawKey, keyRow.token_hash)) {
    return NextResponse.json(
      { error: "Invalid or revoked API key." },
      { status: 401 },
    );
  }

  const userId = keyRow.user_id;
  const format =
    request.nextUrl.searchParams.get("format")?.toLowerCase() === "csv"
      ? "csv"
      : "json";

  // Update last_used_at without blocking response
  void admin
    .from("user_project_api_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", keyRow.id);

  if (resource === "timetable") {
    const { data, error } = await admin
      .from("timetable_entries")
      .select(
        "id, day_of_week, start_time, end_time, subject, course_code, room, teacher, is_lab",
      )
      .eq("user_id", userId)
      .order("day_of_week", { ascending: true })
      .order("start_time", { ascending: true });
    if (error) {
      return NextResponse.json({ error: "Query failed." }, { status: 500 });
    }
    return respondWithFormat(
      resource,
      (data ?? []) as Array<Record<string, unknown>>,
      format,
    );
  }

  if (resource === "syllabus") {
    const [coursesRes, chaptersRes, subsRes] = await Promise.all([
      admin
        .from("syllabus_courses")
        .select("id, course_name, course_code")
        .eq("user_id", userId),
      admin
        .from("syllabus_chapters")
        .select("id, course_id, title, sort_order")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true }),
      admin
        .from("syllabus_subtopics")
        .select("id, chapter_id, title, is_completed, completed_at, sort_order")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true }),
    ]);

    if (coursesRes.error) {
      return NextResponse.json({ error: "Query failed." }, { status: 500 });
    }

    const courseById = new Map(
      (coursesRes.data ?? []).map((c) => [c.id, c]),
    );
    const chapterById = new Map(
      (chaptersRes.data ?? []).map((ch) => [ch.id, ch]),
    );

    const flatRows = (subsRes.data ?? []).map((sub) => {
      const ch = chapterById.get(sub.chapter_id);
      const course = ch ? courseById.get(ch.course_id) : undefined;
      return {
        course_name: course?.course_name ?? "",
        course_code: course?.course_code ?? "",
        chapter_title: ch?.title ?? "",
        subtopic_title: sub.title,
        is_completed: sub.is_completed,
        completed_at: sub.completed_at ?? "",
      };
    });

    return respondWithFormat(resource, flatRows, format);
  }

  if (resource === "todos") {
    const { data, error } = await admin
      .from("todos")
      .select("id, title, notes, due_date, priority, is_completed, completed_at")
      .eq("user_id", userId)
      .order("due_date", { ascending: true });
    if (error) {
      return NextResponse.json({ error: "Query failed." }, { status: 500 });
    }
    return respondWithFormat(
      resource,
      (data ?? []) as Array<Record<string, unknown>>,
      format,
    );
  }

  if (resource === "exams") {
    const { data, error } = await admin
      .from("exams")
      .select("id, title, exam_date, exam_time, room, syllabus_course_id")
      .eq("user_id", userId)
      .order("exam_date", { ascending: true });
    if (error) {
      return NextResponse.json({ error: "Query failed." }, { status: 500 });
    }
    return respondWithFormat(
      resource,
      (data ?? []) as Array<Record<string, unknown>>,
      format,
    );
  }

  if (resource === "mails") {
    const { data, error } = await admin
      .from("emails")
      .select(
        "id, subject, sender, summary, category, categories, hackathon_track, course_code, received_at, event_date, deadline_date, is_read, needs_review, gmail_url",
      )
      .eq("user_id", userId)
      .eq("is_hidden", false)
      .order("received_at", { ascending: false })
      .limit(500);
    if (error) {
      return NextResponse.json({ error: "Query failed." }, { status: 500 });
    }
    return respondWithFormat(
      resource,
      (data ?? []) as Array<Record<string, unknown>>,
      format,
    );
  }

  // alerts
  const { data, error } = await admin
    .from("app_alerts")
    .select("id, kind, severity, title, message, is_resolved, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    return NextResponse.json({ error: "Query failed." }, { status: 500 });
  }
  return respondWithFormat(
    resource,
    (data ?? []) as Array<Record<string, unknown>>,
    format,
  );
}
