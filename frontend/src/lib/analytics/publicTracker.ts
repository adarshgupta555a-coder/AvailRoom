import { API_ENDPOINTS } from "@/lib/api/endpoints";

export const VISITOR_ID_KEY = "availrent_analytics_visitor_id";
export const SESSION_KEY = "availrent_analytics_session";
export const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

interface StoredSession {
  sessionId: string;
  lastActivityAt: number;
}

const PRIVATE_PREFIXES = ["/admin", "/owner", "/tenant", "/api"];

export function isAllowedPublicPath(pathname: string): boolean {
  if (!pathname.startsWith("/")) return false;
  const clean = pathname.split("?")[0]?.toLowerCase() ?? "";
  return !PRIVATE_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

export function clearAnalyticsIdentifiers(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(VISITOR_ID_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function generateUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getOrCreateVisitorId(): string {
  const existing = window.localStorage.getItem(VISITOR_ID_KEY);
  if (existing) return existing;
  const next = generateUuid();
  window.localStorage.setItem(VISITOR_ID_KEY, next);
  return next;
}

export function getOrRotateSessionId(nowMs = Date.now()): string {
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as StoredSession;
      if (
        parsed.sessionId &&
        typeof parsed.lastActivityAt === "number" &&
        nowMs - parsed.lastActivityAt <= SESSION_TIMEOUT_MS
      ) {
        window.localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({ sessionId: parsed.sessionId, lastActivityAt: nowMs })
        );
        return parsed.sessionId;
      }
    } catch {
      // Rotate invalid stored session
    }
  }
  const sessionId = generateUuid();
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ sessionId, lastActivityAt: nowMs })
  );
  return sessionId;
}

function getAttributionParams(): {
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
} {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const referrer = document.referrer || undefined;
  const utmSource = params.get("utm_source") || undefined;
  const utmMedium = params.get("utm_medium") || undefined;
  const utmCampaign = params.get("utm_campaign") || undefined;
  return {
    ...(referrer ? { referrer } : {}),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
  };
}

async function sendAnalyticsPayload(payload: Record<string, unknown>): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const res = await fetch(API_ENDPOINTS.ANALYTICS.TRACK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { sessionId?: string };
      };
      if (json.data?.sessionId) {
        window.localStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            sessionId: json.data.sessionId,
            lastActivityAt: Date.now(),
          })
        );
      }
    }
  } catch {
    // Analytics is strictly non-blocking
  }
}

export async function trackPublicPageView(
  pathname: string,
  title?: string
): Promise<void> {
  if (typeof window === "undefined" || !isAllowedPublicPath(pathname)) return;
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrRotateSessionId();
  await sendAnalyticsPayload({
    type: "page_view",
    visitorId,
    sessionId,
    path: pathname,
    ...(title ? { title } : {}),
    ...getAttributionParams(),
  });
}

export async function trackPublicHeartbeat(pathname: string): Promise<void> {
  if (typeof window === "undefined" || !isAllowedPublicPath(pathname)) return;
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrRotateSessionId();
  await sendAnalyticsPayload({
    type: "heartbeat",
    visitorId,
    sessionId,
    path: pathname,
  });
}

export async function trackPublicEvent(
  eventName: string,
  pathname = typeof window !== "undefined" ? window.location.pathname : "/",
  metadata?: Record<string, string | number | boolean>
): Promise<void> {
  if (typeof window === "undefined" || !isAllowedPublicPath(pathname)) return;
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrRotateSessionId();
  await sendAnalyticsPayload({
    type: "event",
    visitorId,
    sessionId,
    path: pathname,
    eventName,
    ...(metadata ? { metadata } : {}),
    ...getAttributionParams(),
  });
}
