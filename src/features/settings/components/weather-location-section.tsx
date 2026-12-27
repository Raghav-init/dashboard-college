"use client";

import { useActionState, useState } from "react";
import { CloudSun, MapPin, Search } from "lucide-react";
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

interface WeatherLocationSectionProps {
  settings: UserSettingsData;
}

const initialResult: ActionResult = { ok: false };

export function WeatherLocationSection({
  settings,
}: WeatherLocationSectionProps) {
  const [state, formAction, isPending] = useActionState(
    saveWeatherSettingsAction,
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

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CitySearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  const detectBrowserTimezone = () => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected) {
      setTimezone(detected);
    }
  };

  const handleCitySearch = async () => {
    const query = searchQuery.trim();
    if (query.length < 2) {
      setSearchError("Type at least 2 letters of your city name.");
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
        // Fall through to direct browser lookup below
      }

      // Fallback directly to Open-Meteo from the browser if the server IP is rate-limited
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
          setSearchError(
            "City search failed. Try entering coordinates manually.",
          );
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
        setSearchError("No matching cities found. Try another spelling.");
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
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <CloudSun className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle>Weather location &amp; timezone</CardTitle>
        </div>
        <CardDescription>
          Saved per user for live Open-Meteo weather, the home page clock, and
          current/next class detection. Search your city or enter values
          manually.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="space-y-2 rounded-lg border border-line bg-canvas/50 p-3.5">
          <Label htmlFor="city-search">Search your city</Label>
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
              disabled={isSearching || isPending}
              onClick={() => void handleCitySearch()}
              className="shrink-0"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSearching ? "Searching…" : "Search"}</span>
            </Button>
          </div>

          {searchError ? (
            <p role="alert" aria-live="polite" className="text-xs text-danger">
              {searchError}
            </p>
          ) : null}

          {searchResults.length > 0 ? (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {searchResults.map((city) => (
                <li key={city.id}>
                  <button
                    type="button"
                    onClick={() => applyCity(city)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-accent-soft/60 focus-visible:bg-accent-soft focus-visible:outline-none"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-ink">
                        {city.label}
                      </span>
                    </span>
                    {city.timezone ? (
                      <span
                        translate="no"
                        className="shrink-0 text-xs text-ink-muted"
                      >
                        {city.timezone}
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
              <Label htmlFor="weather-label">Location name</Label>
              <Input
                id="weather-label"
                name="label"
                placeholder="City or campus name…"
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
                  className="text-xs font-medium text-accent hover:text-accent-hover"
                >
                  Use device timezone
                </button>
              </div>
              <Input
                id="weather-timezone"
                name="timezone"
                placeholder="e.g. Asia/Kolkata…"
                spellCheck={false}
                autoCapitalize="none"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
                disabled={isPending}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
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

          {state.error ? (
            <Alert variant="error">
              <p aria-live="polite">{state.error}</p>
            </Alert>
          ) : null}
          {state.ok && state.message ? (
            <p role="status" aria-live="polite" className="text-xs text-ok">
              {state.message}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save location & timezone"}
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
