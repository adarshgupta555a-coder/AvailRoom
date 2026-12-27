"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { clearAnalyticsIdentifiers } from "@/lib/analytics/publicTracker";
import type { CookieConsentState } from "@/types/analytics";

export const COOKIE_CONSENT_STORAGE_KEY = "availrent_cookie_consent_v1";

const DEFAULT_CONSENT: CookieConsentState = {
  necessary: true,
  analytics: false,
  decided: false,
  updatedAt: null,
};

const CONSENT_EVENT = "availrent:cookie-consent-change";

let cachedRaw: string | null = null;
let cachedParsed: CookieConsentState = DEFAULT_CONSENT;

function readConsentSnapshot(): CookieConsentState {
  if (typeof window === "undefined") return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = DEFAULT_CONSENT;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed.analytics === "boolean") {
      cachedParsed = {
        necessary: true,
        analytics: parsed.analytics,
        decided: Boolean(parsed.decided),
        updatedAt: parsed.updatedAt ?? null,
      };
      return cachedParsed;
    }
  } catch {
    // Ignore malformed stored consent
  }
  cachedParsed = DEFAULT_CONSENT;
  return cachedParsed;
}

function subscribeConsent(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(CONSENT_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CONSENT_EVENT, handler);
  };
}

const emptySubscribe = () => () => undefined;

export interface CookieConsentContextValue {
  consent: CookieConsentState;
  hydrated: boolean;
  preferencesOpen: boolean;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (analyticsEnabled: boolean) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | null>(
  null
);

function persistConsent(next: CookieConsentState): void {
  try {
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedParsed = next;
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage errors
  }
  if (!next.analytics) {
    clearAnalyticsIdentifiers();
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CONSENT_EVENT));
  }
}

export function CookieConsentProvider({
  children,
}: {
  children: ReactNode;
}) {
  const consent = useSyncExternalStore(
    subscribeConsent,
    readConsentSnapshot,
    () => DEFAULT_CONSENT
  );
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  const acceptAll = useCallback(() => {
    const next: CookieConsentState = {
      necessary: true,
      analytics: true,
      decided: true,
      updatedAt: new Date().toISOString(),
    };
    setPreferencesOpen(false);
    persistConsent(next);
  }, []);

  const rejectOptional = useCallback(() => {
    const next: CookieConsentState = {
      necessary: true,
      analytics: false,
      decided: true,
      updatedAt: new Date().toISOString(),
    };
    setPreferencesOpen(false);
    persistConsent(next);
  }, []);

  const savePreferences = useCallback((analyticsEnabled: boolean) => {
    const next: CookieConsentState = {
      necessary: true,
      analytics: analyticsEnabled,
      decided: true,
      updatedAt: new Date().toISOString(),
    };
    setPreferencesOpen(false);
    persistConsent(next);
  }, []);

  const openPreferences = useCallback(() => setPreferencesOpen(true), []);
  const closePreferences = useCallback(() => setPreferencesOpen(false), []);

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent,
      hydrated,
      preferencesOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
      openPreferences,
      closePreferences,
    }),
    [
      consent,
      hydrated,
      preferencesOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
      openPreferences,
      closePreferences,
    ]
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useOptionalCookieConsent(): CookieConsentContextValue | null {
  return useContext(CookieConsentContext);
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error(
      "useCookieConsent must be used within a CookieConsentProvider"
    );
  }
  return ctx;
}
