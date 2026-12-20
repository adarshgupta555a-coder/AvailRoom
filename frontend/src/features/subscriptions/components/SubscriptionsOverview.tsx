"use client";

import { useMemo, useState } from "react";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppDataGrid } from "@/components/ui/AppDataGrid";
import { StatusChip } from "@/components/ui/StatusChip";
import { AssignSubscriptionDialog } from "@/features/admin/components/AssignSubscriptionDialog";
import { OwnerDetailDrawer } from "@/features/admin/components/OwnerDetailDrawer";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateIST } from "@/lib/utils/date";
import type { AdminOwnerSummary } from "@/types/admin";

type StateFilter = "ALL" | "TRIAL" | "ACTIVE" | "GRACE" | "NONE";

export function SubscriptionsOverview() {
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 20,
  });
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [detailOwnerId, setDetailOwnerId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const ownersQuery = useQuery({
    queryKey: [
      "admin",
      "owners",
      { page: paginationModel.page + 1, limit: paginationModel.pageSize },
    ],
    queryFn: () =>
      adminService.listOwners({
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      }),
  });

  const rows = useMemo(() => {
    const items = ownersQuery.data?.items ?? [];
    if (stateFilter === "ALL") return items;
    if (stateFilter === "NONE") {
      return items.filter((item) => !item.liveSubscription);
    }
    return items.filter((item) => item.liveSubscription?.state === stateFilter);
  }, [ownersQuery.data?.items, stateFilter]);

  const columns: GridColDef<AdminOwnerSummary>[] = [
    { field: "name", headerName: "Owner", flex: 1, minWidth: 160 },
    { field: "mobile_no", headerName: "Mobile", width: 140 },
    {
      field: "planName",
      headerName: "Current Plan",
      width: 170,
      valueGetter: (_value, row) =>
        row.liveSubscription?.plan?.name ?? "Free / No Live Plan",
    },
    {
      field: "state",
      headerName: "State",
      width: 130,
      renderCell: (params) => {
        const sub = params.row.liveSubscription;
        return sub ? (
          <StatusChip status={sub.state} />
        ) : (
          <StatusChip status="EXPIRED" label="NONE / FREE" />
        );
      },
    },
    {
      field: "startsAt",
      headerName: "Start (IST)",
      width: 120,
      valueGetter: (_value, row) =>
        formatDateIST(row.liveSubscription?.startsAt),
    },
    {
      field: "endsAt",
      headerName: "End / Trial (IST)",
      width: 135,
      valueGetter: (_value, row) =>
        formatDateIST(
          row.liveSubscription?.endsAt ?? row.liveSubscription?.trialEndsAt
        ),
    },
    {
      field: "graceEndsAt",
      headerName: "Grace Ends (IST)",
      width: 135,
      valueGetter: (_value, row) =>
        formatDateIST(row.liveSubscription?.graceEndsAt),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 210,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={1}>
          <Button
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              setDetailOwnerId(params.row.id);
            }}
          >
            History
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={(e) => {
              e.stopPropagation();
              setAssignTarget({ id: params.row.id, name: params.row.name });
            }}
          >
            Assign
          </Button>
        </Stack>
      ),
    },
  ];

  return (
    <PermissionGuard permission={PERMISSIONS.SUBSCRIPTION_VERIFY}>
      <Stack spacing={3}>
        <PageHeader
          title="Subscription Management"
          subtitle="Inspect owner subscription states, trial/grace windows, and manually assign plans."
          actions={
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => void ownersQuery.refetch()}
              disabled={ownersQuery.isFetching}
            >
              Refresh
            </Button>
          }
        />

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            select
            label="Subscription State"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value as StateFilter)}
            sx={{ width: { xs: "100%", sm: 240 } }}
          >
            <MenuItem value="ALL">All States</MenuItem>
            <MenuItem value="ACTIVE">ACTIVE</MenuItem>
            <MenuItem value="TRIAL">TRIAL</MenuItem>
            <MenuItem value="GRACE">GRACE</MenuItem>
            <MenuItem value="NONE">NONE / FREE</MenuItem>
          </TextField>
        </Stack>

        {ownersQuery.isError ? (
          <ErrorState
            title="Unable to load owner subscriptions"
            message={parseApiError(ownersQuery.error).message}
            actionLabel="Retry"
            onAction={() => void ownersQuery.refetch()}
          />
        ) : (
          <AppDataGrid
            rows={rows}
            columns={columns}
            loading={ownersQuery.isLoading}
            paginationMode="server"
            rowCount={ownersQuery.data?.meta.total ?? 0}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            onRowClick={(params) => setDetailOwnerId(params.row.id)}
          />
        )}

        <OwnerDetailDrawer
          ownerId={detailOwnerId}
          onClose={() => setDetailOwnerId(null)}
          onAssignSubscription={(id, name) => setAssignTarget({ id, name })}
        />

        <AssignSubscriptionDialog
          open={Boolean(assignTarget)}
          onClose={() => setAssignTarget(null)}
          ownerId={assignTarget?.id ?? null}
          ownerName={assignTarget?.name}
        />
      </Stack>
    </PermissionGuard>
  );
}
