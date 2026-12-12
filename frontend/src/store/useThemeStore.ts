"use client";

import { create } from "zustand";

export type ThemeMode = "dark" | "light";

export const THEME_STORAGE_KEY = "algoverse_theme";

interface ThemeState {
  theme: ThemeMode;
  hydrated: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  hydrateTheme: () => void;
}

export function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("dark", "light");
  root.classList.add(theme);
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write errors in restricted browser modes
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme: "dark",
  hydrated: false,

  setTheme: (theme) => {
    applyThemeToDom(theme);
    set({ theme, hydrated: true });
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === "dark" ? "light" : "dark";
    applyThemeToDom(next);
    set({ theme: next, hydrated: true });
  },

  hydrateTheme: () => {
    if (typeof window === "undefined") return;
    let resolved: ThemeMode = document.documentElement.classList.contains("light")
      ? "light"
      : "dark";
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") {
        resolved = stored;
      }
    } catch {
      // Ignore storage access errors
    }
    applyThemeToDom(resolved);
    set({ theme: resolved, hydrated: true });
  },
}));
