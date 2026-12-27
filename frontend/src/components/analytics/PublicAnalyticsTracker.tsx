"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  isAllowedPublicPath,
  trackPublicHeartbeat,
  trackPublicPageView,
} from "@/lib/analytics/publicTracker";
import { useCookieConsent } from "@/providers/CookieConsentProvider";

const HEARTBEAT_INTERVAL_MS = 30_000;

export function PublicAnalyticsTracker() {
  const pathname = usePathname();
  const { consent, hydrated } = useCookieConsent();
  const lastTrackedPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !consent.analytics || !pathname) {
      lastTrackedPathRef.current = null;
      return;
    }

    if (!isAllowedPublicPath(pathname)) {
      return;
    }

    if (lastTrackedPathRef.current !== pathname) {
      lastTrackedPathRef.current = pathname;
      void trackPublicPageView(pathname, document.title);
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void trackPublicHeartbeat(pathname);
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [consent.analytics, hydrated, pathname]);

  return null;
}
