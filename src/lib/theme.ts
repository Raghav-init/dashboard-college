"use client";

import { useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "cd-theme";
const THEME_EVENT = "college-dashboard-theme-change";

function parseThemeMode(raw: string | null | undefined): ThemeMode {
  if (raw === "light" || raw === "dark" || raw === "system") {
    return raw;
  }
  return "system";
}

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function updateDomForMode(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const isDark = resolveIsDark(mode);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.dataset.themeMode = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", isDark ? "#09090B" : "#FAFAFA");
  }
}

export function getThemeModeSnapshot(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Ignore storage read errors in restricted browsers
  }
  return parseThemeMode(document.documentElement.dataset.themeMode);
}

function getServerSnapshot(): ThemeMode {
  return "system";
}

function subscribeThemeMode(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

  const handleCustom = () => onChange();
  const handleStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) {
      updateDomForMode(parseThemeMode(event.newValue));
      onChange();
    }
  };
  const handleMediaChange = () => {
    const currentMode = getThemeModeSnapshot();
    if (currentMode === "system") {
      updateDomForMode("system");
      onChange();
    }
  };

  window.addEventListener(THEME_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  mediaQuery.addEventListener("change", handleMediaChange);

  return () => {
    window.removeEventListener(THEME_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
    mediaQuery.removeEventListener("change", handleMediaChange);
  };
}

export function setThemeMode(mode: ThemeMode) {
  updateDomForMode(mode);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors in restricted browsers
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(THEME_EVENT));
  }
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(
    subscribeThemeMode,
    getThemeModeSnapshot,
    getServerSnapshot,
  );
}
