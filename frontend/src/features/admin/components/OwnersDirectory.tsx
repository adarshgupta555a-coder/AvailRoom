"use client";

import { useMemo, useState } from "react";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SearchIcon from "@mui/icons-material/Search";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import type { GridColDef, GridPaginationModel } from "@mui/x-data-grid";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppDataGrid } from "@/components/ui/AppDataGrid";
import { StatusChip } from "@/components/ui/StatusChip";
import { AssignSubscriptionDialog } from "@/features/admin/components/AssignSubscriptionDialog";
import { OwnerDetailDrawer } from "@/features/admin/components/OwnerDetailDrawer";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatDateIST } from "@/lib/utils/date";
import type { AdminOwnerSummary } from "@/types/admin";

export function OwnersDirectory() {
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 20,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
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

  const filteredRows = useMemo(() => {
    const items = ownersQuery.data?.items ?? [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (owner) =>
        owner.name.toLowerCase().includes(term) ||
        (owner.email?.toLowerCase().includes(term) ?? false) ||
        owner.mobile_no.toLowerCase().includes(term)
    );
  }, [ownersQuery.data?.items, searchTerm]);

  const columns: GridColDef<AdminOwnerSummary>[] = [
    { field: "name", headerName: "Owner Name", flex: 1, minWidth: 160 },
    {
      field: "email",
      headerName: "Email",
      flex: 1,
      minWidth: 180,
      valueGetter: (_value, row) => row.email ?? "—",
    },
    { field: "mobile_no", headerName: "Mobile", width: 145 },
    {
      field: "propertyCount",
      headerName: "Properties",
      width: 105,
      type: "number",
    },
    {
      field: "roomCount",
      headerName: "Rooms",
      width: 90,
      type: "number",
    },
    {
      field: "subscription",
      headerName: "Live Subscription",
      width: 160,
      sortable: false,
      renderCell: (params) => {
        const sub = params.row.liveSubscription;
        if (!sub) {
          return <StatusChip status="NONE" label="FREE / EXPIRED" />;
        }
        return <StatusChip status={sub.state} />;
      },
    },
    {
      field: "createdAt",
      headerName: "Joined (IST)",
      width: 120,
      valueGetter: (_value, row) => formatDateIST(row.createdAt),
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Button
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOwnerId(params.row.id);
          }}
        >
          Details
        </Button>
      ),
    },
  ];

  return (
    <Stack spacing={3}>
      <PageHeader
        title="Owner Management"
        subtitle="Inspect registered property owners, property and room counts, and live subscription status."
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
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search current page by name, email, or mobile..."
          sx={{ maxWidth: 420 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      {ownersQuery.isError ? (
        <ErrorState
          title="Unable to load owners"
          message={parseApiError(ownersQuery.error).message}
          actionLabel="Retry"
          onAction={() => void ownersQuery.refetch()}
        />
      ) : (
        <AppDataGrid
          rows={filteredRows}
          columns={columns}
          loading={ownersQuery.isLoading}
          paginationMode="server"
          rowCount={ownersQuery.data?.meta.total ?? 0}
          paginationModel={paginationModel}
          onPaginationModelChange={setPaginationModel}
          onRowClick={(params) => setSelectedOwnerId(params.row.id)}
        />
      )}

      <OwnerDetailDrawer
        ownerId={selectedOwnerId}
        onClose={() => setSelectedOwnerId(null)}
        onAssignSubscription={(id, name) => setAssignTarget({ id, name })}
      />

      <AssignSubscriptionDialog
        open={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        ownerId={assignTarget?.id ?? null}
        ownerName={assignTarget?.name}
      />
    </Stack>
  );
}
