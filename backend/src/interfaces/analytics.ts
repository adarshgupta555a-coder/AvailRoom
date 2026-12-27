export type AnalyticsGranularity = "daily" | "weekly" | "monthly";

export interface TrackAnalyticsInput {
  type: "page_view" | "heartbeat" | "event";
  visitorId: string;
  sessionId: string;
  path: string;
  title?: string | undefined;
  eventName?: string | undefined;
  referrer?: string | undefined;
  utmSource?: string | undefined;
  utmMedium?: string | undefined;
  utmCampaign?: string | undefined;
  metadata?: Record<string, string | number | boolean> | undefined;
  country?: string | undefined;
  city?: string | undefined;
  deviceType?: string | undefined;
  browser?: string | undefined;
}

export interface TrackAnalyticsResult {
  recorded: boolean;
  sessionId: string;
  expiredAndRotated: boolean;
}

export interface AnalyticsOverviewQuery {
  days?: number | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
  granularity: AnalyticsGranularity;
}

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

export interface IAnalyticsRepository {
  recordActivity(
    input: TrackAnalyticsInput,
    now: Date,
    sessionTimeoutMs: number
  ): Promise<TrackAnalyticsResult>;
  getOverview(
    from: Date,
    to: Date,
    granularity: AnalyticsGranularity,
    liveSince: Date,
    retentionDays: number
  ): Promise<AnalyticsOverviewData>;
  getRealtime(liveSince: Date): Promise<AnalyticsRealtimeData>;
  purgeOlderThan(cutoff: Date): Promise<number>;
}

export interface IAnalyticsService {
  track(
    input: TrackAnalyticsInput,
    meta: {
      userAgent?: string | undefined;
      countryHeader?: string | undefined;
      cityHeader?: string | undefined;
    }
  ): Promise<TrackAnalyticsResult>;
  getOverview(query: AnalyticsOverviewQuery): Promise<AnalyticsOverviewData>;
  getRealtime(): Promise<AnalyticsRealtimeData>;
}
