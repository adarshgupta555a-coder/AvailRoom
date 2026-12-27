/**
 * Privacy-preserving parsers for coarse device/browser/source/location extraction.
 * Never logs or persists raw IP addresses or full User-Agent fingerprints.
 */

export const parseDeviceType = (
  userAgent?: string | undefined
): "mobile" | "tablet" | "desktop" => {
  if (!userAgent) return "desktop";
  const ua = userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return "tablet";
  }
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
};

export const parseBrowser = (userAgent?: string | undefined): string => {
  if (!userAgent) return "Other";
  const ua = userAgent.toLowerCase();
  if (ua.includes("edg/") || ua.includes("edge/")) return "Edge";
  if (ua.includes("opr/") || ua.includes("opera")) return "Opera";
  if (ua.includes("chrome/") && !ua.includes("edg/")) return "Chrome";
  if (ua.includes("firefox/")) return "Firefox";
  if (ua.includes("safari/") && !ua.includes("chrome/")) return "Safari";
  return "Other";
};

export const extractReferrerHost = (
  referrer?: string | undefined
): string | null => {
  if (!referrer) return null;
  try {
    const parsed = new URL(referrer);
    return parsed.hostname.toLowerCase().replace(/^www\./, "") || null;
  } catch {
    return null;
  }
};

export const normalizeTrafficSource = (
  utmSource?: string | undefined,
  referrer?: string | undefined
): string => {
  const raw = (utmSource?.trim() || extractReferrerHost(referrer) || "").toLowerCase();
  if (!raw) return "Direct";
  if (raw.includes("instagram") || raw === "ig") return "Instagram";
  if (raw.includes("google")) return "Google";
  if (raw.includes("facebook") || raw === "fb") return "Facebook";
  if (raw.includes("whatsapp") || raw === "wa") return "WhatsApp";
  if (raw.includes("youtube") || raw === "yt") return "YouTube";
  if (raw.includes("linkedin")) return "LinkedIn";
  if (raw.includes("twitter") || raw === "x.com" || raw === "t.co") return "X / Twitter";
  if (raw.includes("bing")) return "Bing";
  return utmSource?.trim() ? utmSource.trim().slice(0, 40) : raw.slice(0, 40);
};

export const sanitizeGeoLabel = (
  raw?: string | string[] | undefined,
  fallback = "Unknown"
): string => {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) return fallback;
  try {
    const decoded = decodeURIComponent(val).trim();
    return decoded ? decoded.slice(0, 80) : fallback;
  } catch {
    const trimmed = val.trim();
    return trimmed ? trimmed.slice(0, 80) : fallback;
  }
};
