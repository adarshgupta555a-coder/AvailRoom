"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { StatusChip } from "@/features/admin/components/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatInr } from "@/lib/utils/format";

export default function AdminPlansPage() {
  const plansQuery = useQuery({
    queryKey: ["admin", "plans"],
    queryFn: () => adminService.listPlans(),
  });

  const plans = plansQuery.data ?? [];

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" component="h1">
          Subscription Plans
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Active SaaS plan catalog with property/room quotas and grace rules.
        </Typography>
      </Box>

      {plansQuery.isLoading ? (
        <LoadingState message="Loading subscription plans..." />
      ) : plansQuery.isError ? (
        <ErrorState
          message={parseApiError(plansQuery.error).message}
          actionLabel="Retry"
          onAction={() => void plansQuery.refetch()}
        />
      ) : plans.length === 0 ? (
        <Card>
          <CardContent>
            <Typography variant="body2" color="text.secondary">
              No active plans configured.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={2.5}>
          {plans.map((plan) => (
            <Grid key={plan.id} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent>
                  <Stack spacing={2}>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {plan.name}
                      </Typography>
                      <StatusChip status={plan.tier} />
                    </Stack>

                    <Typography variant="h5" sx={{ fontWeight: 700 }}>
                      {plan.tier === "FREE"
                        ? "Free"
                        : `${formatInr(plan.price)}${
                            plan.billingInterval === "YEARLY"
                              ? " / yr"
                              : " / mo"
                          }`}
                    </Typography>

                    <Divider />

                    <Stack spacing={0.75}>
                      <Typography variant="body2" color="text.secondary">
                        Code: <strong>{plan.code}</strong>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Max Properties:{" "}
                        <strong>{plan.propertyLimit ?? "Unlimited"}</strong>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Max Rooms:{" "}
                        <strong>{plan.roomLimit ?? "Unlimited"}</strong>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Trial: <strong>{plan.trialDays} days</strong> · Grace:{" "}
                        <strong>{plan.graceDays} days</strong>
                      </Typography>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
