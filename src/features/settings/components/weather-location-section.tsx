"use client";

import { useActionState, useState } from "react";
import { ChevronDown, CloudSun, MapPin, Search } from "lucide-react";
import { useToast } from "@/components/toast-provider";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import {
  saveWeatherSettingsAction,
  type ActionResult,
} from "@/features/settings/actions";
import type { UserSettingsData } from "@/features/settings/types";
import type { CitySearchResult } from "@/features/weather/types";
import { formatTimezoneLabel } from "@/lib/display-format";
import { cn } from "@/lib/utils";

interface WeatherLocationSectionProps {
  settings: UserSettingsData;
}

const initialResult: ActionResult = { ok: false };

export function WeatherLocationSection({
  settings,
}: WeatherLocationSectionProps) {
  const { showToast } = useToast();
  const [state, formAction, isPending] = useActionState(
    async (prev: ActionResult, formData: FormData) => {
      const res = await saveWeatherSettingsAction(prev, formData);
      if (res.ok) showToast(res.message ?? "Location & timezone saved.", "ok");
      else if (res.error) showToast(res.error, "error");
      return res;
    },
    initialResult,
  );

  const [label, setLabel] = useState(settings.weather_location_label ?? "");
  const [latitude, setLatitude] = useState(
    settings.weather_latitude !== null ? String(settings.weather_latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    settings.weather_longitude !== null ? String(settings.weather_longitude) : "",
  );
  const [timezone, setTimezone] = useState(settings.timezone ?? "");
  const [showCoords, setShowCoords] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CitySearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const displayTz = timezone.trim()
    ? formatTimezoneLabel(timezone, "full")
    : null;

  const detectBrowserTimezone = () => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      setTimezone(detected);
      showToast(`Detected ${formatTimezoneLabel(detected, "full")}.`, "info");
    }
  };

  const handleCitySearch = async () => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchError("Type at least 2 letters.");
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);

    try {
      let items: CitySearchResult[] | null = null;

      try {
        const response = await fetch(
          `/api/weather/search?q=${encodeURIComponent(query)}`,
        );
        if (response.ok) {
          const data = (await response.json()) as {
            results?: CitySearchResult[];
          };
          items = data.results ?? [];
        }
      } catch {
        // Fallback directly to Open-Meteo geocoding below
      }

      if (items === null) {
        const params = new URLSearchParams({
          name: query,
          count: "6",
          language: "en",
          format: "json",
        });
        const directRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (!directRes.ok) {
          setSearchError("City search failed. Edit coordinates manually.");
          return;
        }
        const directData = (await directRes.json()) as {
          results?: Array<{
            id: number;
            name: string;
            admin1?: string;
            country?: string;
            latitude: number;
            longitude: number;
            timezone?: string;
          }>;
        };
        items = (directData.results ?? []).map((item) => ({
          id: item.id,
          name: item.name,
          admin1: item.admin1 ?? null,
          country: item.country ?? null,
          label: [item.name, item.admin1, item.country]
            .filter(Boolean)
            .join(", "),
          latitude: item.latitude,
          longitude: item.longitude,
          timezone: item.timezone ?? null,
        }));
      }

      setSearchResults(items);
      if (items.length === 0) {
        setSearchError("No matching cities found.");
      }
    } catch {
      setSearchError("Could not search cities right now.");
    } finally {
      setIsSearching(false);
    }
  };

  const applyCity = (city: CitySearchResult) => {
    setLabel(city.label);
    setLatitude(String(city.latitude));
    setLongitude(String(city.longitude));
    if (city.timezone) {
      setTimezone(city.timezone);
    }
    setSearchResults([]);
    setSearchQuery("");
    setSearchError(null);
    showToast(`Selected ${city.label}. Click Save to apply.`, "info");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
            <CloudSun className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Location &amp; time</CardTitle>
            <CardDescription className="text-xs">
              Used for weather, live clock, and active class detection.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* City search */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5">
          <Label htmlFor="city-search">Search city</Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="city-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void handleCitySearch();
                }
              }}
              placeholder="Type your city name…"
              autoComplete="off"
              disabled={isSearching || isPending}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSearching || isPending}
              onClick={() => void handleCitySearch()}
              className="h-9 shrink-0"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSearching ? "Searching…" : "Search"}</span>
            </Button>
          </div>

          {searchError ? (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {searchError}
            </p>
          ) : null}

          {searchResults.length > 0 ? (
            <ul className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {searchResults.map((city) => (
                <li key={city.id}>
                  <button
                    type="button"
                    onClick={() => applyCity(city)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] transition-colors hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {city.label}
                      </span>
                    </span>
                    {city.timezone ? (
                      <span
                        translate="no"
                        className="type-t6 shrink-0 text-[11px] text-[var(--text-muted)]"
                      >
                        {formatTimezoneLabel(city.timezone, "full")}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <form action={formAction} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="weather-label">Display label</Label>
              <Input
                id="weather-label"
                name="label"
                placeholder="City or campus…"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="weather-timezone">Timezone</Label>
                <button
                  type="button"
                  onClick={detectBrowserTimezone}
                  className="text-xs font-medium text-[var(--accent)] hover:underline"
                >
                  Use device timezone
                </button>
              </div>
              <Input
                id="weather-timezone"
                name="timezone"
                placeholder="e.g. Asia/Kolkata"
                spellCheck={false}
                autoCapitalize="none"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                disabled={isPending}
              />
              {displayTz ? (
                <p className="type-t6 text-[11px] text-[var(--text-muted)]">
                  Displayed as {displayTz}
                </p>
              ) : null}
            </div>
          </div>

          {/* Collapsible manual coordinates toggle */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30">
            <button
              type="button"
              aria-expanded={showCoords}
              onClick={() => setShowCoords((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span>Edit coordinates manually</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  showCoords && "rotate-180",
                )}
                aria-hidden="true"
              />
            </button>

            <div
              className={cn(
                "grid gap-3 border-t border-[var(--border-subtle)] p-3.5 sm:grid-cols-2",
                !showCoords && "hidden",
              )}
            >
              <div className="space-y-1.5">
                <Label htmlFor="weather-lat">Latitude (-90 to 90)</Label>
                <Input
                  id="weather-lat"
                  name="latitude"
                  type="number"
                  step="any"
                  placeholder="Filled by city search…"
                  value={latitude}
                  onChange={(event) => setLatitude(event.target.value)}
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="weather-lon">Longitude (-180 to 180)</Label>
                <Input
                  id="weather-lon"
                  name="longitude"
                  type="number"
                  step="any"
                  placeholder="Filled by city search…"
                  value={longitude}
                  onChange={(event) => setLongitude(event.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>
          </div>

          {state.error ? (
            <Alert variant="error">
              <p aria-live="polite">{state.error}</p>
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save location & time"}
            </Button>
            {label || latitude || longitude ? (
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => {
                  setLabel("");
                  setLatitude("");
                  setLongitude("");
                }}
              >
                Clear location
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
