"use client";

import { useCallback, useEffect, useState } from "react";

export type LandingTheme = "light" | "dark";

const STORAGE_KEY = "availrent-landing-theme";

function readStored(): LandingTheme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Theme for the landing page. Until hydration `theme` is null and CSS falls
 * back to `prefers-color-scheme`, so there is no flash of the wrong theme.
 */
export function useTheme() {
  const [theme, setTheme] = useState<LandingTheme | null>(null);

  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(readStored() ?? (system.matches ? "dark" : "light"));
    const onChange = (e: MediaQueryListEvent) => {
      if (!readStored()) setTheme(e.matches ? "dark" : "light");
    };
    system.addEventListener("change", onChange);
    return () => system.removeEventListener("change", onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: LandingTheme = current === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // storage unavailable — theme still applies for this visit
      }
      return next;
    });
  }, []);

  return { theme, toggle };
}
