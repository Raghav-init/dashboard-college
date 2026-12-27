"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CloudRain, CloudSun, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import {
  analyzeOpenMeteoWeather,
  buildOpenMeteoForecastUrl,
  type OpenMeteoResponse,
} from "@/features/weather/logic";
import type {
  WeatherLoadResult,
  WeatherLocationInput,
} from "@/features/weather/types";

interface WeatherCardClientProps {
  location: WeatherLocationInput;
  initialResult: WeatherLoadResult;
}

export function WeatherCardClient({
  location,
  initialResult,
}: WeatherCardClientProps) {
  const [result, setResult] = useState<WeatherLoadResult>(initialResult);
  const [isRetrying, setIsRetrying] = useState(false);
  const autoTriedRef = useRef(false);

  const fetchFromBrowser = useCallback(async () => {
    const url = buildOpenMeteoForecastUrl(location);
    if (!url) return;

    setIsRetrying(true);
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) {
        setResult({
          status: "error",
          message:
            response.status === 429
              ? "Open-Meteo is busy right now. Try again in a moment."
              : "Weather service is temporarily unavailable.",
        });
        return;
      }

      const data = (await response.json()) as OpenMeteoResponse;
      const summary = analyzeOpenMeteoWeather(
        data,
        location.label?.trim() || "Saved location",
      );
      if (!summary) {
        setResult({
          status: "error",
          message: "Weather data was incomplete. Try again shortly.",
        });
        return;
      }

      setResult({ status: "ok", weather: summary });
    } catch {
      setResult({
        status: "error",
        message: "Could not reach Open-Meteo right now.",
      });
    } finally {
      setIsRetrying(false);
    }
  }, [location]);

  // If the server (e.g. Render's shared IP) could not reach or was rate-limited by Open-Meteo,
  // automatically fetch directly from the user's browser once.
  useEffect(() => {
    if (
      initialResult.status === "error" &&
      !autoTriedRef.current &&
      buildOpenMeteoForecastUrl(location)
    ) {
      autoTriedRef.current = true;
      void fetchFromBrowser();
    }
  }, [fetchFromBrowser, initialResult.status, location]);

  return (
    <Card className="bg-surface">
      <CardHeader className="space-y-1.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-ink-muted">
            Weather &amp; rain warning
          </p>
          {result.status === "ok" && result.weather.rainWarning ? (
            <CloudRain className="h-4 w-4 text-warning" aria-hidden="true" />
          ) : (
            <CloudSun className="h-4 w-4 text-accent" aria-hidden="true" />
          )}
        </div>

        {result.status === "ok" ? (
          <>
            <p className="text-base font-semibold text-ink tabular-nums">
              {result.weather.temperatureC}°C, {result.weather.conditionLabel}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {result.weather.locationLabel}
            </p>
            {result.weather.rainWarning ? (
              <Badge variant="warning" className="mt-1 w-fit">
                {result.weather.rainWarning}
              </Badge>
            ) : (
              <p className="text-xs text-ok">No rain warning right now.</p>
            )}
          </>
        ) : result.status === "error" ? (
          <>
            <p className="text-base font-semibold text-ink">
              {isRetrying ? "Loading weather…" : "Weather unavailable"}
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              {isRetrying
                ? "Fetching live weather directly from your browser."
                : result.message}
            </p>
            {!isRetrying ? (
              <button
                type="button"
                onClick={() => void fetchFromBrowser()}
                className="mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
          </>
        ) : (
          <>
            <p className="text-base font-semibold text-ink">
              No location saved
            </p>
            <p className="text-xs leading-relaxed text-ink-muted">
              <Link
                href="/settings"
                className="font-medium text-accent underline-offset-2 hover:underline"
              >
                Search your city in Settings
              </Link>{" "}
              to enable live weather.
            </p>
          </>
        )}
      </CardHeader>
    </Card>
  );
}
