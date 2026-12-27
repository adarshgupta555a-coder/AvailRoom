import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type {
  AnalyticsBreakdownItem,
  AnalyticsGranularity,
  AnalyticsLocationItem,
  AnalyticsOverviewData,
  AnalyticsRealtimeData,
  AnalyticsTopPage,
  AnalyticsTrafficPoint,
  IAnalyticsRepository,
  TrackAnalyticsInput,
  TrackAnalyticsResult,
} from "../interfaces/analytics.js";
import { extractReferrerHost, normalizeTrafficSource } from "../utils/analyticsParser.js";

const DATE_TRUNC_UNIT: Record<AnalyticsGranularity, "day" | "week" | "month"> = {
  daily: "day",
  weekly: "week",
  monthly: "month",
};

export const createAnalyticsRepository = (
  prisma: PrismaClient
): IAnalyticsRepository => ({
  async recordActivity(
    input: TrackAnalyticsInput,
    now: Date,
    sessionTimeoutMs: number
  ): Promise<TrackAnalyticsResult> {
    const cleanPath = input.path.split("?")[0] || "/";
    const existing = await prisma.visitorSession.findUnique({
      where: { sessionId: input.sessionId },
    });

    const isExpired =
      existing !== null &&
      now.getTime() - existing.lastSeenAt.getTime() > sessionTimeoutMs;
    const effectiveSessionId =
      existing && !isExpired
        ? existing.sessionId
        : isExpired
          ? randomUUID()
          : input.sessionId;

    const sessionRecord =
      existing && !isExpired
        ? await prisma.visitorSession.update({
            where: { id: existing.id },
            data: {
              lastSeenAt: now,
              durationSec: Math.max(
                0,
                Math.round((now.getTime() - existing.startedAt.getTime()) / 1000)
              ),
              ...(input.type === "page_view"
                ? { pageViewCount: { increment: 1 } }
                : {}),
            },
          })
        : await prisma.visitorSession.create({
            data: {
              visitorId: input.visitorId,
              sessionId: effectiveSessionId,
              source: normalizeTrafficSource(input.utmSource, input.referrer),
              utmMedium: input.utmMedium ?? null,
              utmCampaign: input.utmCampaign ?? null,
              referrerHost: extractReferrerHost(input.referrer),
              country: input.country ?? "Unknown",
              city: input.city ?? "Unknown",
              deviceType: input.deviceType ?? "desktop",
              browser: input.browser ?? "Other",
              startedAt: now,
              lastSeenAt: now,
              durationSec: 0,
              pageViewCount: input.type === "page_view" ? 1 : 0,
            },
          });

    if (input.type === "page_view") {
      await prisma.visitorPageView.create({
        data: {
          sessionRecordId: sessionRecord.id,
          visitorId: input.visitorId,
          path: cleanPath,
          title: input.title ?? null,
          viewedAt: now,
        },
      });
    } else if (input.type === "event") {
      await prisma.visitorEvent.create({
        data: {
          sessionRecordId: sessionRecord.id,
          visitorId: input.visitorId,
          eventName: input.eventName ?? "custom",
          path: cleanPath,
          ...(input.metadata
            ? { metadata: input.metadata as Prisma.InputJsonValue }
            : {}),
          occurredAt: now,
        },
      });
    }

    return {
      recorded: true,
      sessionId: effectiveSessionId,
      expiredAndRotated: isExpired,
    };
  },

  async getOverview(
    from: Date,
    to: Date,
    granularity: AnalyticsGranularity,
    liveSince: Date,
    retentionDays: number
  ): Promise<AnalyticsOverviewData> {
    const truncUnit = DATE_TRUNC_UNIT[granularity];

    const [
      sessionAgg,
      uniqueRows,
      pageViewCount,
      liveRows,
      registrationCount,
      seriesRows,
      topPageRows,
      locationRows,
      deviceRows,
      browserRows,
      sourceRows,
    ] = await Promise.all([
      prisma.visitorSession.aggregate({
        where: { startedAt: { gte: from, lte: to } },
        _count: { _all: true },
        _avg: { durationSec: true },
      }),
      prisma.$queryRaw<Array<{ cnt: bigint }>>`
        SELECT COUNT(DISTINCT "visitorId") AS cnt
        FROM "visitor_session"
        WHERE "startedAt" >= ${from} AND "startedAt" <= ${to}
      `,
      prisma.visitorPageView.count({
        where: { viewedAt: { gte: from, lte: to } },
      }),
      prisma.$queryRaw<Array<{ cnt: bigint }>>`
        SELECT COUNT(DISTINCT "visitorId") AS cnt
        FROM "visitor_session"
        WHERE "lastSeenAt" >= ${liveSince}
      `,
      prisma.visitorEvent.count({
        where: {
          eventName: "registration_conversion",
          occurredAt: { gte: from, lte: to },
        },
      }),
      prisma.$queryRaw<
        Array<{
          bucket: Date;
          visitors: bigint;
          uniqueVisitors: bigint;
          pageViews: bigint;
        }>
      >`
        SELECT
          s.bucket,
          s.visitors,
          s."uniqueVisitors",
          COALESCE(pv."pageViews", 0) AS "pageViews"
        FROM (
          SELECT
            date_trunc(${truncUnit}, "startedAt") AS bucket,
            COUNT(*) AS visitors,
            COUNT(DISTINCT "visitorId") AS "uniqueVisitors"
          FROM "visitor_session"
          WHERE "startedAt" >= ${from} AND "startedAt" <= ${to}
          GROUP BY 1
        ) s
        LEFT JOIN (
          SELECT
            date_trunc(${truncUnit}, "viewedAt") AS bucket,
            COUNT(*) AS "pageViews"
          FROM "visitor_page_view"
          WHERE "viewedAt" >= ${from} AND "viewedAt" <= ${to}
          GROUP BY 1
        ) pv ON pv.bucket = s.bucket
        ORDER BY s.bucket ASC
      `,
      prisma.$queryRaw<
        Array<{ path: string; views: bigint; uniqueVisitors: bigint }>
      >`
        SELECT
          "path",
          COUNT(*) AS views,
          COUNT(DISTINCT "visitorId") AS "uniqueVisitors"
        FROM "visitor_page_view"
        WHERE "viewedAt" >= ${from} AND "viewedAt" <= ${to}
        GROUP BY "path"
        ORDER BY views DESC
        LIMIT 10
      `,
      prisma.visitorSession.groupBy({
        by: ["country", "city"],
        where: { startedAt: { gte: from, lte: to } },
        _count: { _all: true },
        orderBy: { _count: { country: "desc" } },
        take: 10,
      }),
      prisma.visitorSession.groupBy({
        by: ["deviceType"],
        where: { startedAt: { gte: from, lte: to } },
        _count: { _all: true },
        orderBy: { _count: { deviceType: "desc" } },
      }),
      prisma.visitorSession.groupBy({
        by: ["browser"],
        where: { startedAt: { gte: from, lte: to } },
        _count: { _all: true },
        orderBy: { _count: { browser: "desc" } },
      }),
      prisma.visitorSession.groupBy({
        by: ["source"],
        where: { startedAt: { gte: from, lte: to } },
        _count: { _all: true },
        orderBy: { _count: { source: "desc" } },
        take: 10,
      }),
    ]);

    const totalVisitors = sessionAgg._count._all;
    const uniqueVisitors = Number(uniqueRows[0]?.cnt ?? 0);
    const liveVisitors = Number(liveRows[0]?.cnt ?? 0);
    const avgSessionDurationSec = Math.round(sessionAgg._avg.durationSec ?? 0);
    const conversionRate =
      totalVisitors > 0
        ? Number(((registrationCount / totalVisitors) * 100).toFixed(2))
        : 0;

    const trafficSeries: AnalyticsTrafficPoint[] = seriesRows.map((row) => ({
      bucket: row.bucket.toISOString(),
      visitors: Number(row.visitors),
      uniqueVisitors: Number(row.uniqueVisitors),
      pageViews: Number(row.pageViews),
    }));

    const topPages: AnalyticsTopPage[] = topPageRows.map((row) => ({
      path: row.path,
      views: Number(row.views),
      uniqueVisitors: Number(row.uniqueVisitors),
    }));

    const locations: AnalyticsLocationItem[] = locationRows.map((row) => ({
      country: row.country,
      city: row.city,
      visitors: row._count._all,
    }));

    const devices: AnalyticsBreakdownItem[] = deviceRows.map((row) => ({
      label: row.deviceType,
      visitors: row._count._all,
    }));

    const browsers: AnalyticsBreakdownItem[] = browserRows.map((row) => ({
      label: row.browser,
      visitors: row._count._all,
    }));

    const sources: AnalyticsBreakdownItem[] = sourceRows.map((row) => ({
      label: row.source,
      visitors: row._count._all,
    }));

    return {
      range: {
        from: from.toISOString(),
        to: to.toISOString(),
        granularity,
      },
      retentionDays,
      summary: {
        totalVisitors,
        uniqueVisitors,
        pageViews: pageViewCount,
        avgSessionDurationSec,
        liveVisitors,
        registrations: registrationCount,
        conversionRate,
      },
      trafficSeries,
      topPages,
      locations,
      devices,
      browsers,
      sources,
    };
  },

  async getRealtime(liveSince: Date): Promise<AnalyticsRealtimeData> {
    const [liveRows, activePageRows, recentEventRows] = await Promise.all([
      prisma.$queryRaw<Array<{ cnt: bigint }>>`
        SELECT COUNT(DISTINCT "visitorId") AS cnt
        FROM "visitor_session"
        WHERE "lastSeenAt" >= ${liveSince}
      `,
      prisma.$queryRaw<Array<{ path: string; visitors: bigint }>>`
        SELECT
          "path",
          COUNT(DISTINCT "visitorId") AS visitors
        FROM "visitor_page_view"
        WHERE "viewedAt" >= ${liveSince}
        GROUP BY "path"
        ORDER BY visitors DESC
        LIMIT 8
      `,
      prisma.visitorEvent.findMany({
        where: { occurredAt: { gte: liveSince } },
        orderBy: { occurredAt: "desc" },
        take: 10,
        select: {
          eventName: true,
          path: true,
          occurredAt: true,
        },
      }),
    ]);

    return {
      windowMinutes: 5,
      liveVisitors: Number(liveRows[0]?.cnt ?? 0),
      activePages: activePageRows.map((row) => ({
        path: row.path,
        visitors: Number(row.visitors),
      })),
      recentEvents: recentEventRows.map((row) => ({
        eventName: row.eventName,
        path: row.path,
        occurredAt: row.occurredAt.toISOString(),
      })),
    };
  },

  async purgeOlderThan(cutoff: Date): Promise<number> {
    const result = await prisma.visitorSession.deleteMany({
      where: { startedAt: { lt: cutoff } },
    });
    return result.count;
  },
});
