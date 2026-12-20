"use client";

import CircleIcon from "@mui/icons-material/Circle";
import Chip from "@mui/material/Chip";
import Tooltip from "@mui/material/Tooltip";
import { alpha } from "@mui/material/styles";
import { useQuery } from "@tanstack/react-query";
import { healthService } from "@/features/dashboard/services/healthService";
import { formatDateTimeIST } from "@/lib/utils/date";

export function ApiHealthBadge() {
  const healthQuery = useQuery({
    queryKey: ["system", "health"],
    queryFn: () => healthService.checkHealth(),
    refetchInterval: 60_000,
    retry: 1,
  });

  const isHealthy = healthQuery.isSuccess && healthQuery.data?.success;
  const isError = healthQuery.isError;
  const colorHex = isError ? "#dc2626" : isHealthy ? "#15803d" : "#d97706";
  const label = isError
    ? "API Offline"
    : isHealthy
      ? "API Online"
      : "Checking API";

  const tooltipText = isError
    ? "Unable to reach backend /api/health endpoint"
    : isHealthy && healthQuery.data?.timestamp
      ? `Backend healthy · Last check: ${formatDateTimeIST(healthQuery.data.timestamp)}`
      : "Checking backend connectivity...";

  return (
    <Tooltip title={tooltipText}>
      <Chip
        size="small"
        icon={
          <CircleIcon
            sx={{
              fontSize: "8px !important",
              color: `${colorHex} !important`,
            }}
          />
        }
        label={label}
        variant="outlined"
        sx={{
          display: { xs: "none", sm: "inline-flex" },
          height: 26,
          fontSize: "0.72rem",
          fontWeight: 600,
          color: colorHex,
          bgcolor: alpha(colorHex, 0.08),
          borderColor: alpha(colorHex, 0.25),
        }}
      />
    </Tooltip>
  );
}
