import { enCatalog } from "./en.js";
import { guCatalog } from "./gu.js";
import { hiCatalog } from "./hi.js";

export type SupportedLang = "en" | "hi" | "gu";

const SUPPORTED_LANGS = new Set<SupportedLang>(["en", "hi", "gu"]);

interface NotificationTemplate {
  title: string;
  body: string;
}

interface TranslationCatalog {
  errors: Record<string, string>;
  notifications: Record<string, NotificationTemplate>;
}

const CATALOGS: Record<SupportedLang, TranslationCatalog> = {
  en: enCatalog,
  hi: hiCatalog,
  gu: guCatalog,
};

/**
 * Normalizes an Accept-Language header or language tag to `"en" | "hi" | "gu"`.
 * Defaults to `"en"` when missing or unsupported.
 */
export const normalizeLang = (raw?: string | string[] | null): SupportedLang => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "en";

  const tags = value
    .split(",")
    .map((part) => part.split(";")[0]?.trim().toLowerCase() ?? "")
    .filter(Boolean);

  for (const tag of tags) {
    const base = tag.split("-")[0] as SupportedLang;
    if (SUPPORTED_LANGS.has(base)) {
      return base;
    }
  }
  return "en";
};

export const interpolate = (
  template: string,
  params?: Record<string, string | number>
): string => {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = params[key];
    return val !== undefined ? String(val) : "";
  });
};

export const translateError = (
  lang: SupportedLang | undefined,
  key: string,
  fallback?: string
): string => {
  const resolved = lang ?? "en";
  return (
    CATALOGS[resolved].errors[key] ??
    CATALOGS.en.errors[key] ??
    fallback ??
    key
  );
};

export const renderNotificationTemplate = (
  lang: SupportedLang | undefined,
  eventType: string,
  params?: Record<string, string | number>
): NotificationTemplate | null => {
  const resolved = lang ?? "en";
  const tpl =
    CATALOGS[resolved].notifications[eventType] ??
    CATALOGS.en.notifications[eventType];
  if (!tpl) return null;

  return {
    title: interpolate(tpl.title, params),
    body: interpolate(tpl.body, params),
  };
};
