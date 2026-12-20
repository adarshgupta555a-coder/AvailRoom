"use client";

import Chip, { type ChipProps } from "@mui/material/Chip";
import { alpha } from "@mui/material/styles";

type ChipColor = ChipProps["color"];

const STATUS_COLOR_MAP: Record<string, ChipColor> = {
  ACTIVE: "success",
  VERIFIED: "success",
  SUCCEEDED: "success",
  SENT: "success",
  APPROVE: "success",
  TRIAL: "info",
  SCHEDULED: "info",
  RUNNING: "info",
  LOGIN: "info",
  PENDING: "warning",
  GRACE: "warning",
  SKIPPED: "warning",
  UPDATE: "warning",
  REVERSE: "warning",
  REJECTED: "error",
  FAILED: "error",
  EXPIRED: "error",
  DELETE: "error",
  REJECT: "error",
  CANCELLED: "default",
  LOGOUT: "default",
  VIEW: "default",
  CREATE: "primary",
};

const PALETTE_HEX: Record<string, string> = {
  success: "#15803d",
  info: "#0284c7",
  warning: "#d97706",
  error: "#dc2626",
  primary: "#1d4ed8",
  default: "#475569",
};

export interface StatusChipProps {
  status: string;
  label?: string;
  size?: "small" | "medium";
}

export function StatusChip({ status, label, size = "small" }: StatusChipProps) {
  const normalized = status.toUpperCase();
  const color = STATUS_COLOR_MAP[normalized] ?? "default";
  const hex = PALETTE_HEX[color ?? "default"] ?? PALETTE_HEX.default;

  return (
    <Chip
      label={label ?? normalized}
      color={color}
      size={size}
      variant="outlined"
      sx={{
        fontWeight: 600,
        fontSize: "0.71rem",
        letterSpacing: "0.02em",
        height: size === "small" ? 24 : 28,
        bgcolor: alpha(hex, 0.08),
        borderColor: alpha(hex, 0.28),
        color: hex,
      }}
    />
  );
}
