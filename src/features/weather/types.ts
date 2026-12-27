export interface WeatherLocationInput {
  label: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
}

export interface WeatherSummary {
  locationLabel: string;
  temperatureC: number;
  weatherCode: number;
  conditionLabel: string;
  currentRainMm: number;
  maxRainChanceNext6h: number;
  rainWarning: string | null;
  fetchedAt: string;
}

export type WeatherLoadResult =
  | { status: "unconfigured" }
  | { status: "ok"; weather: WeatherSummary }
  | { status: "error"; message: string };

export interface CitySearchResult {
  id: number;
  name: string;
  admin1: string | null;
  country: string | null;
  label: string;
  latitude: number;
  longitude: number;
  timezone: string | null;
}
