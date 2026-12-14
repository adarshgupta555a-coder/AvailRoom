-- Incremental index for property-scoped room listings by recordState.
CREATE INDEX "room_property_id_recordState_idx" ON "room"("property_id", "recordState");
