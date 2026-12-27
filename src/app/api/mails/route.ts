import { NextResponse } from "next/server";
import { loadMailsData } from "@/features/mails/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const data = await loadMailsData();
  if (data.status === "error") {
    return NextResponse.json(
      { error: data.errorMessage ?? "Could not load emails." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    emails: data.emails,
    syncStatus: data.syncStatus,
    courseCodes: data.courseCodes,
  });
}
