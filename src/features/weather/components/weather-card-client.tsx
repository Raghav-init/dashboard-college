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
              ? "Open-Meteo is busy. Try again shortly."
              : "Weather service unavailable.",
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
          message: "Weather data was incomplete.",
        });
        return;
      }

      setResult({ status: "ok", weather: summary });
    } catch {
      setResult({
        status: "error",
        message: "Could not reach Open-Meteo.",
      });
    } finally {
      setIsRetrying(false);
    }
  }, [location]);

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
    <div className="flex h-full min-w-0 flex-col justify-between gap-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="type-t5">Weather</p>
        {result.status === "ok" && result.weather.rainWarning ? (
          <CloudRain
            className="h-4 w-4 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
        ) : (
          <CloudSun
            className="h-4 w-4 text-[var(--text-muted)]"
            aria-hidden="true"
          />
        )}
      </div>

      {result.status === "ok" ? (
        <div className="space-y-1.5">
          <p className="type-t1">{result.weather.temperatureC}°</p>
          <p className="text-[13px] font-medium text-[var(--text-primary)]">
            {result.weather.conditionLabel}
          </p>
          <p className="truncate text-xs text-[var(--text-muted)]">
            {result.weather.locationLabel}
          </p>
          {result.weather.rainWarning ? (
            <Badge variant="warning" className="mt-1">
              {result.weather.rainWarning}
            </Badge>
          ) : null}
        </div>
      ) : result.status === "error" ? (
        <div className="space-y-1.5">
          <p className="type-t3">
            {isRetrying ? "Loading…" : "Unavailable"}
          </p>
          <p className="type-t4">
            {isRetrying ? "Fetching live weather…" : result.message}
          </p>
          {!isRetrying ? (
            <button
              type="button"
              onClick={() => void fetchFromBrowser()}
              className="mt-1 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="type-t3">No city set</p>
          <Link
            href="/settings?tab=location"
            className="inline-flex text-xs font-medium text-[var(--accent)] hover:underline"
          >
            Set location in Settings
          </Link>
        </div>
      )}
    </div>
  );
}
