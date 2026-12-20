"use client";

import Link from "next/link";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import HomeWorkOutlinedIcon from "@mui/icons-material/HomeWorkOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusChip } from "@/components/ui/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { auditService } from "@/features/audit/services/auditService";
import { JobsMonitorCard } from "@/features/dashboard/components/JobsMonitorCard";
import { KpiCard } from "@/features/dashboard/components/KpiCard";
import { SubscriptionBreakdownChart } from "@/features/dashboard/components/SubscriptionBreakdownChart";
import { usePermissions } from "@/hooks/usePermissions";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import { formatInr } from "@/lib/utils/currency";
import { formatDateIST, formatDateTimeIST } from "@/lib/utils/date";

export function DashboardOverview() {
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();

  const canVerifyPayments = hasPermission(PERMISSIONS.SUBSCRIPTION_VERIFY);
  const canReadAudit = hasPermission(PERMISSIONS.AUDIT_READ);
  const canManageJobs = hasPermission(PERMISSIONS.JOBS_MANAGE);

  const ownersQuery = useQuery({
    queryKey: ["admin", "owners", { page: 1, limit: 100 }],
    queryFn: () => adminService.listOwners({ page: 1, limit: 100 }),
  });

  const pendingPaymentsQuery = useQuery({
    queryKey: [
      "admin",
      "subscription-payments",
      { status: "PENDING", page: 1, limit: 5 },
    ],
    queryFn: () =>
      adminService.listSubscriptionPayments({
        status: "PENDING",
        page: 1,
        limit: 5,
      }),
    enabled: canVerifyPayments,
  });

  const auditLogsQuery = useQuery({
    queryKey: ["admin", "audit-logs", { page: 1, limit: 5 }],
    queryFn: () => auditService.listLogs({ page: 1, limit: 5 }),
    enabled: canReadAudit,
  });

  const owners = ownersQuery.data?.items ?? [];
  const totalOwners = ownersQuery.data?.meta.total ?? 0;
  const totalProperties = owners.reduce((sum, o) => sum + o.propertyCount, 0);
  const totalRooms = owners.reduce((sum, o) => sum + o.roomCount, 0);

  const subCounts = owners.reduce(
    (acc, owner) => {
      const state = owner.liveSubscription?.state;
      if (state === "ACTIVE") acc.ACTIVE += 1;
      else if (state === "TRIAL") acc.TRIAL += 1;
      else if (state === "GRACE") acc.GRACE += 1;
      else acc.NONE += 1;
      return acc;
    },
    { ACTIVE: 0, TRIAL: 0, GRACE: 0, NONE: 0 }
  );

  const liveSubsCount = subCounts.ACTIVE + subCounts.TRIAL + subCounts.GRACE;
  const pendingCount = pendingPaymentsQuery.data?.meta.total ?? 0;

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Platform Dashboard"
        subtitle="Real-time governance overview across owners, subscriptions, payment verifications, and automation."
        actions={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() =>
                void queryClient.invalidateQueries({ queryKey: ["admin"] })
              }
            >
              Refresh
            </Button>
            <Button
              component={Link}
              href={APP_ROUTES.ADMIN_OWNERS}
              variant="contained"
              size="small"
            >
              Manage Owners
            </Button>
          </Stack>
        }
      />

      {ownersQuery.isError ? (
        <ErrorState
          title="Unable to load owner summary"
          message={parseApiError(ownersQuery.error).message}
          actionLabel="Retry"
          onAction={() => void ownersQuery.refetch()}
        />
      ) : null}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Total Owners"
            value={totalOwners}
            subtitle={`${liveSubsCount} with live subscription`}
            icon={<BusinessOutlinedIcon fontSize="small" />}
            loading={ownersQuery.isLoading}
            tone="primary"
            href={APP_ROUTES.ADMIN_OWNERS}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Properties & Rooms"
            value={`${totalProperties} / ${totalRooms}`}
            subtitle="Registered across platform"
            icon={<HomeWorkOutlinedIcon fontSize="small" />}
            loading={ownersQuery.isLoading}
            tone="info"
            href={APP_ROUTES.ADMIN_OWNERS}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Active & Trial Plans"
            value={`${subCounts.ACTIVE} / ${subCounts.TRIAL}`}
            subtitle={`${subCounts.GRACE} in grace period`}
            icon={<VerifiedUserOutlinedIcon fontSize="small" />}
            loading={ownersQuery.isLoading}
            tone="success"
            href={
              canVerifyPayments ? APP_ROUTES.ADMIN_SUBSCRIPTIONS : undefined
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, lg: 3 }}>
          <KpiCard
            title="Pending Verifications"
            value={canVerifyPayments ? pendingCount : "Restricted"}
            subtitle={
              canVerifyPayments
                ? pendingCount > 0
                  ? "Requires manual review"
                  : "Queue is clear"
                : "Requires subscription.verify"
            }
            icon={<FactCheckOutlinedIcon fontSize="small" />}
            loading={canVerifyPayments && pendingPaymentsQuery.isLoading}
            tone={canVerifyPayments && pendingCount > 0 ? "warning" : "success"}
            href={
              canVerifyPayments
                ? APP_ROUTES.ADMIN_PAYMENT_VERIFICATION
                : undefined
            }
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 5 }}>
          <SubscriptionBreakdownChart
            title="Owner Subscription States"
            subtitle={
              totalOwners > owners.length
                ? `Showing first ${owners.length} of ${totalOwners} owners`
                : "Distribution across all owners"
            }
            loading={ownersQuery.isLoading}
            data={[
              {
                id: "active",
                label: "Active",
                value: subCounts.ACTIVE,
                color: "#15803d",
              },
              {
                id: "trial",
                label: "Trial",
                value: subCounts.TRIAL,
                color: "#0284c7",
              },
              {
                id: "grace",
                label: "Grace",
                value: subCounts.GRACE,
                color: "#d97706",
              },
              {
                id: "none",
                label: "Expired / Free",
                value: subCounts.NONE,
                color: "#64748b",
              },
            ]}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 7 }}>
          <Card sx={{ height: "100%" }}>
            <CardContent sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: "space-between", alignItems: "center" }}
                >
                  <Stack spacing={0.25}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                      Recent Audit Activity
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Latest platform-wide governance events
                    </Typography>
                  </Stack>
                  {canReadAudit ? (
                    <Button
                      component={Link}
                      href={APP_ROUTES.ADMIN_AUDIT_LOGS}
                      size="small"
                    >
                      View All
                    </Button>
                  ) : null}
                </Stack>

                {!canReadAudit ? (
                  <Alert severity="warning">
                    Missing <code>audit.read</code> permission.
                  </Alert>
                ) : auditLogsQuery.isError ? (
                  <ErrorState
                    message={parseApiError(auditLogsQuery.error).message}
                  />
                ) : (auditLogsQuery.data?.items.length ?? 0) === 0 ? (
                  <EmptyState title="No audit events yet" />
                ) : (
                  <Box sx={{ overflowX: "auto" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Action</TableCell>
                          <TableCell>Entity</TableCell>
                          <TableCell>Timestamp (IST)</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {auditLogsQuery.data?.items.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell>
                              <StatusChip status={log.action} />
                            </TableCell>
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                {log.entityType}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              <Typography variant="caption" color="text.secondary">
                                {formatDateTimeIST(log.createdAt)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {canVerifyPayments && (pendingPaymentsQuery.data?.items.length ?? 0) > 0 ? (
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Stack spacing={2}>
              <Stack
                direction="row"
                sx={{ justifyContent: "space-between", alignItems: "center" }}
              >
                <Stack spacing={0.25}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    Pending Payment Verifications
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Manual subscription payments awaiting review
                  </Typography>
                </Stack>
                <Button
                  component={Link}
                  href={APP_ROUTES.ADMIN_PAYMENT_VERIFICATION}
                  size="small"
                  variant="outlined"
                >
                  Open Queue
                </Button>
              </Stack>

              <Box sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Amount</TableCell>
                      <TableCell>Method</TableCell>
                      <TableCell>Reference</TableCell>
                      <TableCell>Paid On (IST)</TableCell>
                      <TableCell>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pendingPaymentsQuery.data?.items.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {formatInr(payment.amount)}
                        </TableCell>
                        <TableCell>{payment.method}</TableCell>
                        <TableCell>{payment.reference ?? "—"}</TableCell>
                        <TableCell>{formatDateIST(payment.paidOn)}</TableCell>
                        <TableCell>
                          <StatusChip status={payment.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      ) : null}

      <JobsMonitorCard canManageJobs={canManageJobs} />
    </Stack>
  );
}
