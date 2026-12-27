import { cache } from "react";
import {
  analyzeOpenMeteoWeather,
  buildOpenMeteoForecastUrl,
  type OpenMeteoResponse,
} from "@/features/weather/logic";
import type {
  WeatherLoadResult,
  WeatherLocationInput,
} from "@/features/weather/types";

export const loadWeatherForLocation = cache(
  async (location: WeatherLocationInput): Promise<WeatherLoadResult> => {
    const url = buildOpenMeteoForecastUrl(location);
    if (!url) {
      return { status: "unconfigured" };
    }

    try {
      const response = await fetch(url, {
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        return {
          status: "error",
          message:
            response.status === 429
              ? "Weather service rate-limited the server. Retrying from your browser."
              : "Weather service is temporarily unavailable.",
        };
      }

      const data = (await response.json()) as OpenMeteoResponse;
      const summary = analyzeOpenMeteoWeather(
        data,
        location.label?.trim() || "Saved location",
      );

      if (!summary) {
        return {
          status: "error",
          message: "Weather data was incomplete. Try again shortly.",
        };
      }

      return { status: "ok", weather: summary };
    } catch {
      return {
        status: "error",
        message: "Could not reach Open-Meteo from the server right now.",
      };
    }
  },
);
