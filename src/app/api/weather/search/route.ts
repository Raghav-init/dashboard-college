import { NextResponse, type NextRequest } from "next/server";
import type { CitySearchResult } from "@/features/weather/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 },
    );
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) {
    return NextResponse.json({ results: [] as CitySearchResult[] });
  }

  const params = new URLSearchParams({
    name: query,
    count: "6",
    language: "en",
    format: "json",
  });

  try {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
      {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: "City search failed. Try entering coordinates manually." },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      results?: OpenMeteoGeocodingResult[];
    };

    const results: CitySearchResult[] = (data.results ?? []).map((item) => {
      const parts = [item.name, item.admin1, item.country].filter(Boolean);
      return {
        id: item.id,
        name: item.name,
        admin1: item.admin1 ?? null,
        country: item.country ?? null,
        label: parts.join(", "),
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone ?? null,
      };
    });

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json(
      { error: "Could not reach the city search service." },
      { status: 502 },
    );
  }
}
