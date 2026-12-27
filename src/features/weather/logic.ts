import type { WeatherLocationInput, WeatherSummary } from "./types.ts";

export interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
  };
  hourly?: {
    time?: string[];
    precipitation_probability?: Array<number | null>;
    precipitation?: Array<number | null>;
  };
}

export function parseCoordinateValue(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function buildOpenMeteoForecastUrl(
  location: WeatherLocationInput,
): string | null {
  const latitude = parseCoordinateValue(location.latitude);
  const longitude = parseCoordinateValue(location.longitude);

  if (latitude === null || longitude === null) {
    return null;
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,precipitation,rain,weather_code",
    hourly: "precipitation_probability,precipitation",
    forecast_days: "1",
    timezone: location.timezone?.trim() || "auto",
  });

  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export function getWeatherConditionLabel(code: number): string {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Unknown";
}

export function analyzeOpenMeteoWeather(
  data: OpenMeteoResponse,
  locationLabel: string,
  nowIso = new Date().toISOString(),
): WeatherSummary | null {
  const temperatureC = data.current?.temperature_2m;
  if (typeof temperatureC !== "number" || !Number.isFinite(temperatureC)) {
    return null;
  }

  const weatherCode =
    typeof data.current?.weather_code === "number"
      ? data.current.weather_code
      : 0;
  const currentRainMm = Math.max(
    typeof data.current?.rain === "number" ? data.current.rain : 0,
    typeof data.current?.precipitation === "number"
      ? data.current.precipitation
      : 0,
  );

  const chances = (data.hourly?.precipitation_probability ?? [])
    .slice(0, 6)
    .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const maxRainChanceNext6h = chances.length > 0 ? Math.max(...chances) : 0;

  let rainWarning: string | null = null;
  if (weatherCode >= 95) {
    rainWarning = "Thunderstorm reported. Carry rain gear and plan travel safely.";
  } else if (currentRainMm > 0 || (weatherCode >= 61 && weatherCode <= 67) || (weatherCode >= 80 && weatherCode <= 82)) {
    rainWarning = `Raining now (${currentRainMm.toFixed(1)} mm). Bring an umbrella.`;
  } else if (maxRainChanceNext6h >= 50) {
    rainWarning = `${maxRainChanceNext6h}% chance of rain in the next 6 hours.`;
  }

  return {
    locationLabel,
    temperatureC: Math.round(temperatureC * 10) / 10,
    weatherCode,
    conditionLabel: getWeatherConditionLabel(weatherCode),
    currentRainMm: Math.round(currentRainMm * 10) / 10,
    maxRainChanceNext6h,
    rainWarning,
    fetchedAt: nowIso,
  };
}
