"use client";

import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { PieChart } from "@mui/x-charts/PieChart";
import { EmptyState } from "@/components/ui/EmptyState";

export interface BreakdownItem {
  id: string;
  label: string;
  value: number;
  color: string;
}

export interface SubscriptionBreakdownChartProps {
  title: string;
  subtitle: string;
  data: readonly BreakdownItem[];
  loading?: boolean;
}

export function SubscriptionBreakdownChart({
  title,
  subtitle,
  data,
  loading = false,
}: SubscriptionBreakdownChartProps) {
  const nonZero = data.filter((item) => item.value > 0);

  return (
    <Card sx={{ height: "100%" }}>
      <CardContent sx={{ p: 2.5 }}>
        <Stack spacing={2}>
          <Stack spacing={0.25}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {subtitle}
            </Typography>
          </Stack>

          {loading ? (
            <Skeleton variant="rounded" height={220} />
          ) : nonZero.length === 0 ? (
            <EmptyState
              title="No subscription data"
              description="No owner records available to chart."
            />
          ) : (
            <PieChart
              height={220}
              series={[
                {
                  data: nonZero.map((item) => ({
                    id: item.id,
                    value: item.value,
                    label: item.label,
                    color: item.color,
                  })),
                  innerRadius: 48,
                  outerRadius: 84,
                  paddingAngle: 2,
                },
              ]}
            />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
