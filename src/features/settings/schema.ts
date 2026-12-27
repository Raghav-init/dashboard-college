import { z } from "zod";
import { API_KEY_PROVIDERS } from "./types.ts";

export const apiKeyProviderSchema = z.enum(API_KEY_PROVIDERS);

export const saveApiKeySchema = z.object({
  provider: apiKeyProviderSchema,
  apiKey: z
    .string()
    .trim()
    .min(8, "That key looks too short. Paste the full API key.")
    .max(512, "That key looks too long."),
});

const optionalCoord = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || (Number.isFinite(value) && value >= min && value <= max),
      `${label} must be a number between ${min} and ${max}.`,
    );

export const weatherSettingsSchema = z
  .object({
    label: z
      .string()
      .trim()
      .max(120, "Location name must be 120 characters or fewer.")
      .transform((value) => (value === "" ? null : value)),
    latitude: optionalCoord(-90, 90, "Latitude"),
    longitude: optionalCoord(-180, 180, "Longitude"),
    timezone: z
      .string()
      .optional()
      .default("")
      .transform((value) => {
        const trimmed = value.trim();
        return trimmed === "" ? null : trimmed;
      })
      .refine((value) => {
        if (value === null) return true;
        try {
          new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
          return true;
        } catch {
          return false;
        }
      }, "Enter a valid IANA timezone (for example Asia/Kolkata or Europe/London)."),
  })
  .refine(
    (data) => (data.latitude === null) === (data.longitude === null),
    "Enter both latitude and longitude, or leave both blank.",
  );

export const deleteAccountSchema = z.object({
  confirmation: z
    .string()
    .trim()
    .refine(
      (value) => value === "DELETE",
      'Type "DELETE" in capital letters to confirm account deletion.',
    ),
});
