import { cache } from "react";
import {
  analyzeOpenMeteoWeather,
  type OpenMeteoResponse,
} from "@/features/weather/logic";
import type {
  WeatherLoadResult,
  WeatherLocationInput,
} from "@/features/weather/types";

export const loadWeatherForLocation = cache(
  async (location: WeatherLocationInput): Promise<WeatherLoadResult> => {
    if (
      location.latitude === null ||
      location.longitude === null ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude)
    ) {
      return { status: "unconfigured" };
    }

    const params = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current: "temperature_2m,precipitation,rain,weather_code",
      hourly: "precipitation_probability,precipitation",
      forecast_days: "1",
      timezone: location.timezone?.trim() || "auto",
    });

    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
        {
          next: { revalidate: 900 },
          signal: AbortSignal.timeout(4000),
        },
      );

      if (!response.ok) {
        return {
          status: "error",
          message: "Weather service is temporarily unavailable.",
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
        message: "Could not reach Open-Meteo right now.",
      };
    }
  },
);
