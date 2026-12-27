import { badRequest } from "../errors/appError.js";
import type {
  AnalyticsOverviewData,
  AnalyticsOverviewQuery,
  AnalyticsRealtimeData,
  IAnalyticsRepository,
  IAnalyticsService,
  TrackAnalyticsInput,
  TrackAnalyticsResult,
} from "../interfaces/analytics.js";
import {
  parseBrowser,
  parseDeviceType,
  sanitizeGeoLabel,
} from "../utils/analyticsParser.js";

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes sliding window
const LIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes realtime window
const DEFAULT_RETENTION_DAYS = 90;

export interface AnalyticsServiceDeps {
  analyticsRepo: IAnalyticsRepository;
  retentionDays?: number | undefined;
}

export const createAnalyticsService = (
  deps: AnalyticsServiceDeps
): IAnalyticsService => {
  const retentionDays = deps.retentionDays ?? DEFAULT_RETENTION_DAYS;
  let lastPurgeAt = 0;

  return {
    async track(
      input: TrackAnalyticsInput,
      meta: {
        userAgent?: string | undefined;
        countryHeader?: string | undefined;
        cityHeader?: string | undefined;
      }
    ): Promise<TrackAnalyticsResult> {
      const now = new Date();

      // Best-effort periodic retention purge (at most once per hour)
      if (now.getTime() - lastPurgeAt > 60 * 60 * 1000) {
        lastPurgeAt = now.getTime();
        const cutoff = new Date(
          now.getTime() - retentionDays * 24 * 60 * 60 * 1000
        );
        void deps.analyticsRepo.purgeOlderThan(cutoff).catch(() => undefined);
      }

      return deps.analyticsRepo.recordActivity(
        {
          ...input,
          deviceType: parseDeviceType(meta.userAgent),
          browser: parseBrowser(meta.userAgent),
          country: sanitizeGeoLabel(meta.countryHeader, "Unknown"),
          city: sanitizeGeoLabel(meta.cityHeader, "Unknown"),
        },
        now,
        SESSION_TIMEOUT_MS
      );
    },

    async getOverview(
      query: AnalyticsOverviewQuery
    ): Promise<AnalyticsOverviewData> {
      const now = new Date();
      const to = query.to ?? now;
      const days = query.days ?? 30;
      const from =
        query.from ??
        new Date(to.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

      if (from > to) {
        throw badRequest("from date cannot be after to date");
      }

      const liveSince = new Date(now.getTime() - LIVE_WINDOW_MS);
      return deps.analyticsRepo.getOverview(
        from,
        to,
        query.granularity,
        liveSince,
        retentionDays
      );
    },

    async getRealtime(): Promise<AnalyticsRealtimeData> {
      const liveSince = new Date(Date.now() - LIVE_WINDOW_MS);
      return deps.analyticsRepo.getRealtime(liveSince);
    },
  };
};
