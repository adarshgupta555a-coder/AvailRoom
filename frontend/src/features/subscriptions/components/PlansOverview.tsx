"use client";

import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusChip } from "@/components/ui/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatInr } from "@/lib/utils/currency";

export function PlansOverview() {
  const plansQuery = useQuery({
    queryKey: ["subscriptions", "plans"],
    queryFn: () => adminService.listPlans(),
  });

  const plans = plansQuery.data ?? [];

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Subscription Plans"
        subtitle="Active SaaS plan catalog, entitlement limits, trial periods, and grace policies."
        actions={
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Chip
              label="Read-Only Catalog"
              size="small"
              variant="outlined"
              color="secondary"
            />
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => void plansQuery.refetch()}
              disabled={plansQuery.isFetching}
            >
              Refresh
            </Button>
          </Stack>
        }
      />

      {plansQuery.isError ? (
        <ErrorState
          title="Unable to load plans"
          message={parseApiError(plansQuery.error).message}
          actionLabel="Retry"
          onAction={() => void plansQuery.refetch()}
        />
      ) : plansQuery.isLoading ? (
        <Grid container spacing={2.5}>
          {[1, 2, 3].map((item) => (
            <Grid key={item} size={{ xs: 12, md: 4 }}>
              <Skeleton variant="rounded" height={260} />
            </Grid>
          ))}
        </Grid>
      ) : plans.length === 0 ? (
        <EmptyState
          title="No active plans found"
          description="Run backend database seeding to populate default plans."
        />
      ) : (
        <Grid container spacing={2.5}>
          {plans.map((plan) => (
            <Grid key={plan.id} size={{ xs: 12, md: 4 }}>
              <Card
                sx={{
                  height: "100%",
                  borderColor:
                    plan.tier === "PAID" ? "primary.light" : "divider",
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Stack spacing={2.25}>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                      }}
                    >
                      <Stack spacing={0.25}>
                        <Typography variant="h6">{plan.name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Code: <code>{plan.code}</code>
                        </Typography>
                      </Stack>
                      <StatusChip
                        status={plan.isActive ? "ACTIVE" : "CANCELLED"}
                        label={plan.tier}
                      />
                    </Stack>

                    <Typography variant="h4" sx={{ fontWeight: 700 }}>
                      {plan.price ? formatInr(plan.price) : "Free"}
                      {plan.billingInterval ? (
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                          sx={{ ml: 0.75, fontWeight: 500 }}
                        >
                          / {plan.billingInterval.toLowerCase()}
                        </Typography>
                      ) : null}
                    </Typography>

                    <Divider />

                    <Stack spacing={1.25}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <CheckCircleOutlineIcon
                          fontSize="small"
                          color="primary"
                        />
                        <Typography variant="body2">
                          Properties:{" "}
                          <strong>
                            {plan.propertyLimit === null
                              ? "Unlimited"
                              : plan.propertyLimit}
                          </strong>
                        </Typography>
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <CheckCircleOutlineIcon
                          fontSize="small"
                          color="primary"
                        />
                        <Typography variant="body2">
                          Rooms:{" "}
                          <strong>
                            {plan.roomLimit === null
                              ? "Unlimited"
                              : plan.roomLimit}
                          </strong>
                        </Typography>
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <CheckCircleOutlineIcon
                          fontSize="small"
                          color="primary"
                        />
                        <Typography variant="body2">
                          Trial Period: <strong>{plan.trialDays} days</strong>
                        </Typography>
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <CheckCircleOutlineIcon
                          fontSize="small"
                          color="primary"
                        />
                        <Typography variant="body2">
                          Grace Period: <strong>{plan.graceDays} days</strong>
                        </Typography>
                      </Stack>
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
