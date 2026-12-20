"use client";

import Chip, { type ChipProps } from "@mui/material/Chip";

const STATUS_COLORS: Record<string, ChipProps["color"]> = {
  ACTIVE: "success",
  VERIFIED: "success",
  SUCCEEDED: "success",
  TRIAL: "info",
  PENDING: "warning",
  GRACE: "warning",
  EXPIRED: "error",
  REJECTED: "error",
  FAILED: "error",
  FREE: "default",
  PAID: "primary",
};

export interface StatusChipProps {
  status: string;
  size?: ChipProps["size"];
}

export function StatusChip({ status, size = "small" }: StatusChipProps) {
  return (
    <Chip
      label={status}
      size={size}
      color={STATUS_COLORS[status] ?? "default"}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  );
}
