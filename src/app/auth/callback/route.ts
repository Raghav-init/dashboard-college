import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestOrigin } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/";

  const baseUrl = resolveRequestOrigin(request.headers, origin);

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/login?error=oauth`);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.redirect(`${baseUrl}/login?error=config`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${baseUrl}/login?error=oauth`);
  }

  return NextResponse.redirect(`${baseUrl}${safeNext}`);
}
