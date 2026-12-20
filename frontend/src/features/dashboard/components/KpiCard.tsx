"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { alpha } from "@mui/material/styles";
import Typography from "@mui/material/Typography";

export type KpiTone = "primary" | "success" | "info" | "warning" | "error";

const TONE_HEX: Record<KpiTone, string> = {
  primary: "#1d4ed8",
  success: "#15803d",
  info: "#0284c7",
  warning: "#d97706",
  error: "#dc2626",
};

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  loading?: boolean;
  tone?: KpiTone;
  href?: string;
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon,
  loading = false,
  tone = "primary",
  href,
}: KpiCardProps) {
  const accent = TONE_HEX[tone];

  const inner = (
    <CardContent sx={{ p: 2.5 }}>
      <Stack spacing={1.5}>
        <Stack
          direction="row"
          sx={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ fontWeight: 500 }}
          >
            {title}
          </Typography>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              bgcolor: alpha(accent, 0.1),
              color: accent,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {icon}
          </Box>
        </Stack>

        {loading ? (
          <Skeleton variant="text" width={88} height={38} />
        ) : (
          <Typography
            variant="h4"
            component="p"
            sx={{
              fontWeight: 700,
              lineHeight: 1.15,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {value}
          </Typography>
        )}

        {subtitle ? (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        ) : null}
      </Stack>
    </CardContent>
  );

  return (
    <Card
      sx={{
        height: "100%",
        transition: "border-color 150ms ease, box-shadow 150ms ease",
        ...(href
          ? {
              "&:hover": {
                borderColor: alpha(accent, 0.45),
                boxShadow: "0 4px 12px -2px rgba(15, 23, 42, 0.06)",
              },
            }
          : {}),
      }}
    >
      {href ? (
        <CardActionArea component={Link} href={href} sx={{ height: "100%" }}>
          {inner}
        </CardActionArea>
      ) : (
        inner
      )}
    </Card>
  );
}
