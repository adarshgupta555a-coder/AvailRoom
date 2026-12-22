-- Create RoomCategory table for owner-scoped room types & default pricing
CREATE TABLE IF NOT EXISTS "room_category" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "defaultRent" DECIMAL(14,2) NOT NULL,
    "defaultMaxRes" INTEGER,
    "isAc" BOOLEAN NOT NULL DEFAULT false,
    "attachedBathroom" BOOLEAN NOT NULL DEFAULT false,
    "isFurnished" BOOLEAN NOT NULL DEFAULT false,
    "recordState" "RecordState" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "room_category_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "room_category_ownerId_name_key" ON "room_category"("ownerId", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "room_category_id_ownerId_key" ON "room_category"("id", "ownerId");
CREATE INDEX IF NOT EXISTS "room_category_ownerId_recordState_idx" ON "room_category"("ownerId", "recordState");

DO $$ BEGIN
  ALTER TABLE "room_category"
    ADD CONSTRAINT "room_category_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Link Room to RoomCategory with same-owner composite FK
ALTER TABLE "room" ADD COLUMN IF NOT EXISTS "categoryId" UUID;
CREATE INDEX IF NOT EXISTS "room_owner_id_categoryId_idx" ON "room"("owner_id", "categoryId");

DO $$ BEGIN
  ALTER TABLE "room"
    ADD CONSTRAINT "room_categoryId_owner_id_fkey"
    FOREIGN KEY ("categoryId", "owner_id") REFERENCES "room_category"("id", "ownerId") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
