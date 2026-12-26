"use client";

import { useActionState } from "react";
import { CloudSun } from "lucide-react";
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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <CloudSun className="h-4 w-4" aria-hidden="true" />
          </span>
          <CardTitle>Weather location</CardTitle>
        </div>
        <CardDescription>
          Saved per user for the Open-Meteo weather and rain warning card
          (Stage 2). Leave blank if you prefer not to set a location yet.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form action={formAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="weather-label">Location name</Label>
            <Input
              id="weather-label"
              name="label"
              placeholder="e.g. Campus city"
              defaultValue={settings.weather_location_label ?? ""}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="weather-lat">Latitude (-90 to 90)</Label>
              <Input
                id="weather-lat"
                name="latitude"
                type="number"
                step="any"
                placeholder="e.g. 28.6139"
                defaultValue={
                  settings.weather_latitude !== null
                    ? String(settings.weather_latitude)
                    : ""
                }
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
                placeholder="e.g. 77.2090"
                defaultValue={
                  settings.weather_longitude !== null
                    ? String(settings.weather_longitude)
                    : ""
                }
                disabled={isPending}
              />
            </div>
          </div>

          {state.error ? (
            <p role="alert" aria-live="polite" className="text-xs text-danger">
              {state.error}
            </p>
          ) : null}
          {state.ok && state.message ? (
            <p role="status" aria-live="polite" className="text-xs text-ok">
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving…" : "Save location"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
