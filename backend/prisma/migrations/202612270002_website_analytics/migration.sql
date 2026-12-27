-- CreateTable
CREATE TABLE "visitor_session" (
    "id" UUID NOT NULL,
    "visitorId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'Direct',
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "referrerHost" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Unknown',
    "city" TEXT NOT NULL DEFAULT 'Unknown',
    "deviceType" TEXT NOT NULL DEFAULT 'desktop',
    "browser" TEXT NOT NULL DEFAULT 'Other',
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "pageViewCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "visitor_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_page_view" (
    "id" UUID NOT NULL,
    "sessionRecordId" UUID NOT NULL,
    "visitorId" UUID NOT NULL,
    "path" TEXT NOT NULL,
    "title" TEXT,
    "viewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_page_view_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visitor_event" (
    "id" UUID NOT NULL,
    "sessionRecordId" UUID NOT NULL,
    "visitorId" UUID NOT NULL,
    "eventName" TEXT NOT NULL,
    "path" TEXT,
    "metadata" JSONB,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "visitor_session_sessionId_key" ON "visitor_session"("sessionId");

-- CreateIndex
CREATE INDEX "visitor_session_startedAt_idx" ON "visitor_session"("startedAt");

-- CreateIndex
CREATE INDEX "visitor_session_lastSeenAt_idx" ON "visitor_session"("lastSeenAt");

-- CreateIndex
CREATE INDEX "visitor_session_visitorId_startedAt_idx" ON "visitor_session"("visitorId", "startedAt");

-- CreateIndex
CREATE INDEX "visitor_session_source_startedAt_idx" ON "visitor_session"("source", "startedAt");

-- CreateIndex
CREATE INDEX "visitor_session_country_city_idx" ON "visitor_session"("country", "city");

-- CreateIndex
CREATE INDEX "visitor_page_view_viewedAt_idx" ON "visitor_page_view"("viewedAt");

-- CreateIndex
CREATE INDEX "visitor_page_view_path_viewedAt_idx" ON "visitor_page_view"("path", "viewedAt");

-- CreateIndex
CREATE INDEX "visitor_page_view_sessionRecordId_idx" ON "visitor_page_view"("sessionRecordId");

-- CreateIndex
CREATE INDEX "visitor_event_eventName_occurredAt_idx" ON "visitor_event"("eventName", "occurredAt");

-- CreateIndex
CREATE INDEX "visitor_event_occurredAt_idx" ON "visitor_event"("occurredAt");

-- AddForeignKey
ALTER TABLE "visitor_page_view" ADD CONSTRAINT "visitor_page_view_sessionRecordId_fkey" FOREIGN KEY ("sessionRecordId") REFERENCES "visitor_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_event" ADD CONSTRAINT "visitor_event_sessionRecordId_fkey" FOREIGN KEY ("sessionRecordId") REFERENCES "visitor_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
