"use client";

import { useState } from "react";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppDataGrid } from "@/components/ui/AppDataGrid";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatusChip } from "@/components/ui/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { RejectPaymentDialog } from "@/features/subscriptions/components/RejectPaymentDialog";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatInr } from "@/lib/utils/currency";
import { formatDateIST } from "@/lib/utils/date";
import type {
  SubscriptionPaymentRecord,
  SubscriptionPaymentStatus,
} from "@/types/admin";

type TabStatus = "ALL" | SubscriptionPaymentStatus;

export function PaymentVerificationQueue() {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const [statusTab, setStatusTab] = useState<TabStatus>("PENDING");
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 20,
  });
  const [verifyTarget, setVerifyTarget] =
    useState<SubscriptionPaymentRecord | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<SubscriptionPaymentRecord | null>(null);

  const paymentsQuery = useQuery({
    queryKey: [
      "admin",
      "subscription-payments",
      {
        status: statusTab === "ALL" ? undefined : statusTab,
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      },
    ],
    queryFn: () =>
      adminService.listSubscriptionPayments({
        ...(statusTab !== "ALL" ? { status: statusTab } : {}),
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      }),
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      decision: "VERIFIED" | "REJECTED";
      rejectionReason?: string;
    }) =>
      adminService.verifySubscriptionPayment(payload.id, {
        decision: payload.decision,
        ...(payload.rejectionReason
          ? { rejectionReason: payload.rejectionReason }
          : {}),
      }),
    onSuccess: (_data, variables) => {
      enqueueSnackbar(
        variables.decision === "VERIFIED"
          ? "Payment verified and subscription activated"
          : "Payment rejected",
        { variant: "success" }
      );
      setVerifyTarget(null);
      setRejectTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "subscription-payments"],
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "owners"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const columns: GridColDef<SubscriptionPaymentRecord>[] = [
    {
      field: "amount",
      headerName: "Amount",
      width: 125,
      valueGetter: (_value, row) => formatInr(row.amount),
    },
    { field: "method", headerName: "Method", width: 130 },
    {
      field: "reference",
      headerName: "Reference ID",
      flex: 1,
      minWidth: 160,
      valueGetter: (_value, row) => row.reference ?? "—",
    },
    {
      field: "paidOn",
      headerName: "Paid On (IST)",
      width: 125,
      valueGetter: (_value, row) => formatDateIST(row.paidOn),
    },
    {
      field: "status",
      headerName: "Status",
      width: 120,
      renderCell: (params) => <StatusChip status={params.row.status} />,
    },
    {
      field: "rejectionReason",
      headerName: "Notes / Reason",
      flex: 1,
      minWidth: 160,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary">
          {params.row.rejectionReason ??
            (params.row.verifiedAt
              ? `Verified ${formatDateIST(params.row.verifiedAt)}`
              : "—")}
        </Typography>
      ),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 185,
      sortable: false,
      renderCell: (params) =>
        params.row.status === "PENDING" ? (
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => setVerifyTarget(params.row)}
            >
              Verify
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={() => setRejectTarget(params.row)}
            >
              Reject
            </Button>
          </Stack>
        ) : (
          <Typography variant="caption" color="text.secondary">
            Processed
          </Typography>
        ),
    },
  ];

  return (
    <PermissionGuard permission={PERMISSIONS.SUBSCRIPTION_VERIFY}>
      <Stack spacing={3}>
        <PageHeader
          title="Payment Verification"
          subtitle="Review manual owner subscription payments and verify or reject requests."
          actions={
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => void paymentsQuery.refetch()}
              disabled={paymentsQuery.isFetching}
            >
              Refresh
            </Button>
          }
        />

        <Card variant="outlined">
          <Box sx={{ px: 2 }}>
            <Tabs
              value={statusTab}
              onChange={(_e, next: TabStatus) => {
                setStatusTab(next);
                setPaginationModel((prev) => ({ ...prev, page: 0 }));
              }}
            >
              <Tab value="PENDING" label="Pending" />
              <Tab value="VERIFIED" label="Verified" />
              <Tab value="REJECTED" label="Rejected" />
              <Tab value="ALL" label="All" />
            </Tabs>
          </Box>
        </Card>

        {paymentsQuery.isError ? (
          <ErrorState
            title="Unable to load subscription payments"
            message={parseApiError(paymentsQuery.error).message}
            actionLabel="Retry"
            onAction={() => void paymentsQuery.refetch()}
          />
        ) : (
          <AppDataGrid
            rows={paymentsQuery.data?.items ?? []}
            columns={columns}
            loading={paymentsQuery.isLoading}
            paginationMode="server"
            rowCount={paymentsQuery.data?.meta.total ?? 0}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
          />
        )}

        <ConfirmDialog
          open={Boolean(verifyTarget)}
          onClose={() => setVerifyTarget(null)}
          onConfirm={() => {
            if (verifyTarget) {
              verifyMutation.mutate({
                id: verifyTarget.id,
                decision: "VERIFIED",
              });
            }
          }}
          title="Verify Subscription Payment"
          message={
            verifyTarget
              ? `Verify payment of ${formatInr(verifyTarget.amount)} (${verifyTarget.method}${verifyTarget.reference ? `, Ref: ${verifyTarget.reference}` : ""}) and activate the requested subscription plan?`
              : ""
          }
          confirmLabel="Verify & Activate"
          confirmColor="success"
          isLoading={verifyMutation.isPending}
        />

        <RejectPaymentDialog
          open={Boolean(rejectTarget)}
          onClose={() => setRejectTarget(null)}
          amountLabel={
            rejectTarget ? formatInr(rejectTarget.amount) : undefined
          }
          isLoading={verifyMutation.isPending}
          onSubmit={(rejectionReason) => {
            if (rejectTarget) {
              verifyMutation.mutate({
                id: rejectTarget.id,
                decision: "REJECTED",
                rejectionReason,
              });
            }
          }}
        />
      </Stack>
    </PermissionGuard>
  );
}
