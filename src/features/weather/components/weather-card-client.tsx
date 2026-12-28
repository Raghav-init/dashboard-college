"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CloudRain, CloudSun, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
    <div className="flex h-full min-w-0 flex-col justify-center space-y-1.5 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-muted">Weather</p>
        {result.status === "ok" && result.weather.rainWarning ? (
          <CloudRain className="h-4 w-4 text-warning" aria-hidden="true" />
        ) : (
          <CloudSun className="h-4 w-4 text-accent" aria-hidden="true" />
        )}
      </div>

      {result.status === "ok" ? (
        <>
          <p className="text-lg font-semibold tracking-tight text-ink tabular-nums">
            {result.weather.temperatureC}°C{" "}
            <span className="text-sm font-normal text-ink-muted">
              {result.weather.conditionLabel}
            </span>
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {result.weather.locationLabel}
          </p>
          {result.weather.rainWarning ? (
            <Badge variant="warning" className="mt-0.5 w-fit">
              {result.weather.rainWarning}
            </Badge>
          ) : (
            <p className="text-xs text-ok">Clear for now</p>
          )}
        </>
      ) : result.status === "error" ? (
        <>
          <p className="text-base font-semibold text-ink">
            {isRetrying ? "Loading weather…" : "Weather unavailable"}
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {isRetrying
              ? "Fetching live weather from your browser…"
              : result.message}
          </p>
          {!isRetrying ? (
            <button
              type="button"
              onClick={() => void fetchFromBrowser()}
              className="mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-accent hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          ) : null}
        </>
      ) : (
        <>
          <p className="text-base font-semibold text-ink">No location saved</p>
          <p className="text-xs leading-relaxed text-ink-muted">
            <Link
              href="/settings"
              className="font-medium text-accent underline-offset-2 hover:underline"
            >
              Add your city in Settings
            </Link>{" "}
            for live weather.
          </p>
        </>
      )}
    </div>
  );
}
