"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ThemeId } from "@/types/club";
import { DEFAULT_THEME_ID, getThemeById, THEMES, type ThemeDefinition } from "@/lib/themes";

const STORAGE_KEY = "bookclub_theme_v1";

interface ThemeContextValue {
  themeId: ThemeId;
  theme: ThemeDefinition;
  themes: ThemeDefinition[];
  setThemeId: (next: ThemeId) => void;
  reducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue>({
  themeId: DEFAULT_THEME_ID,
  theme: THEMES[0],
  themes: THEMES,
  setThemeId: () => {},
  reducedMotion: false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>(DEFAULT_THEME_ID);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) as ThemeId | null;
      if (stored && THEMES.some((t) => t.id === stored)) {
        setThemeIdState(stored);
        document.documentElement.setAttribute("data-theme", stored);
      } else {
        document.documentElement.setAttribute("data-theme", DEFAULT_THEME_ID);
      }
    } catch {
      document.documentElement.setAttribute("data-theme", DEFAULT_THEME_ID);
    }

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mediaQuery.matches);
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mediaQuery.addEventListener("change", handler);
    return () => mediaQuery.removeEventListener("change", handler);
  }, []);

  const setThemeId = useCallback((next: ThemeId) => {
    setThemeIdState(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId,
      theme: getThemeById(themeId),
      themes: THEMES,
      setThemeId,
      reducedMotion,
    }),
    [themeId, setThemeId, reducedMotion]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
