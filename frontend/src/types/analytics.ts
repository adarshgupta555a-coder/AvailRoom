export interface CookieConsentState {
  necessary: true;
  analytics: boolean;
  decided: boolean;
  updatedAt: string | null;
}

export type AnalyticsGranularity = "daily" | "weekly" | "monthly";

export interface AnalyticsSummary {
  totalVisitors: number;
  uniqueVisitors: number;
  pageViews: number;
  avgSessionDurationSec: number;
  liveVisitors: number;
  registrations: number;
  conversionRate: number;
}

export interface AnalyticsTrafficPoint {
  bucket: string;
  visitors: number;
  uniqueVisitors: number;
  pageViews: number;
}

export interface AnalyticsTopPage {
  path: string;
  views: number;
  uniqueVisitors: number;
}

export interface AnalyticsLocationItem {
  country: string;
  city: string;
  visitors: number;
}

export interface AnalyticsBreakdownItem {
  label: string;
  visitors: number;
}

export interface AnalyticsOverviewData {
  range: {
    from: string;
    to: string;
    granularity: AnalyticsGranularity;
  };
  retentionDays: number;
  summary: AnalyticsSummary;
  trafficSeries: AnalyticsTrafficPoint[];
  topPages: AnalyticsTopPage[];
  locations: AnalyticsLocationItem[];
  devices: AnalyticsBreakdownItem[];
  browsers: AnalyticsBreakdownItem[];
  sources: AnalyticsBreakdownItem[];
}

export interface AnalyticsRealtimeData {
  windowMinutes: number;
  liveVisitors: number;
  activePages: Array<{ path: string; visitors: number }>;
  recentEvents: Array<{
    eventName: string;
    path: string | null;
    occurredAt: string;
  }>;
}
