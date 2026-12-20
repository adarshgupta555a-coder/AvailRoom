"use client";

import { useState } from "react";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Grid from "@mui/material/Grid";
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
import { AuditLogDetailDialog } from "@/features/audit/components/AuditLogDetailDialog";
import {
  auditService,
  type AuditLogQuery,
} from "@/features/audit/services/auditService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateTimeIST } from "@/lib/utils/date";
import type { AuditAction, AuditLogRecord } from "@/types/admin";

const AUDIT_ACTIONS: readonly AuditAction[] = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "VIEW",
  "APPROVE",
  "REJECT",
  "REVERSE",
  "LOGIN",
  "LOGOUT",
];

export function AuditLogsViewer() {
  const [paginationModel, setPaginationModel] = useState<GridPaginationModel>({
    page: 0,
    pageSize: 20,
  });
  const [actionFilter, setActionFilter] = useState<"" | AuditAction>("");
  const [entityTypeFilter, setEntityTypeFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedFilters, setAppliedFilters] = useState<AuditLogQuery>({});
  const [filterError, setFilterError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const logsQuery = useQuery({
    queryKey: [
      "admin",
      "audit-logs",
      {
        ...appliedFilters,
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      },
    ],
    queryFn: () =>
      auditService.listLogs({
        ...appliedFilters,
        page: paginationModel.page + 1,
        limit: paginationModel.pageSize,
      }),
  });

  const handleApplyFilters = () => {
    setFilterError(null);
    if (fromDate && toDate && toDate < fromDate) {
      setFilterError("To Date must be on or after From Date.");
      return;
    }

    setAppliedFilters({
      ...(actionFilter ? { action: actionFilter } : {}),
      ...(entityTypeFilter.trim()
        ? { entityType: entityTypeFilter.trim() }
        : {}),
      ...(fromDate ? { fromDate } : {}),
      ...(toDate ? { toDate } : {}),
    });
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  };

  const handleClearFilters = () => {
    setActionFilter("");
    setEntityTypeFilter("");
    setFromDate("");
    setToDate("");
    setFilterError(null);
    setAppliedFilters({});
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  };

  const columns: GridColDef<AuditLogRecord>[] = [
    {
      field: "createdAt",
      headerName: "Timestamp (IST)",
      width: 185,
      valueGetter: (_value, row) => formatDateTimeIST(row.createdAt),
    },
    {
      field: "action",
      headerName: "Action",
      width: 120,
      renderCell: (params) => <StatusChip status={params.row.action} />,
    },
    { field: "entityType", headerName: "Entity", flex: 1, minWidth: 180 },
    {
      field: "actorId",
      headerName: "Source",
      width: 140,
      valueGetter: (_value, row) => (row.actorId ? "User / Admin" : "System"),
    },
    {
      field: "reason",
      headerName: "Reason",
      flex: 1,
      minWidth: 180,
      valueGetter: (_value, row) => row.reason ?? "—",
    },
    {
      field: "actions",
      headerName: "Details",
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <Button
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedLog(params.row);
          }}
        >
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <PermissionGuard permission={PERMISSIONS.AUDIT_READ}>
      <Stack spacing={3}>
        <PageHeader
          title="Audit Logs"
          subtitle="Immutable platform audit trail across authentication, subscriptions, and governance."
          actions={
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshOutlinedIcon />}
              onClick={() => void logsQuery.refetch()}
              disabled={logsQuery.isFetching}
            >
              Refresh
            </Button>
          }
        />

        <Card variant="outlined">
          <CardContent sx={{ p: 2 }}>
            <Grid container spacing={1.5} sx={{ alignItems: "center" }}>
              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <TextField
                  select
                  label="Action"
                  value={actionFilter}
                  onChange={(e) =>
                    setActionFilter(e.target.value as "" | AuditAction)
                  }
                >
                  <MenuItem value="">All Actions</MenuItem>
                  {AUDIT_ACTIONS.map((action) => (
                    <MenuItem key={action} value={action}>
                      {action}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <TextField
                  label="Entity Type"
                  placeholder="e.g. SUBSCRIPTION_PAYMENT"
                  value={entityTypeFilter}
                  onChange={(e) => setEntityTypeFilter(e.target.value)}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
                <TextField
                  label="From Date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6, md: 2.5 }}>
                <TextField
                  label="To Date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 2 }}>
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="contained"
                    onClick={handleApplyFilters}
                    fullWidth
                  >
                    Filter
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={handleClearFilters}
                    fullWidth
                  >
                    Reset
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          </CardContent>
        </Card>

        {filterError ? <Alert severity="error">{filterError}</Alert> : null}

        {logsQuery.isError ? (
          <ErrorState
            title="Unable to load audit logs"
            message={parseApiError(logsQuery.error).message}
            actionLabel="Retry"
            onAction={() => void logsQuery.refetch()}
          />
        ) : (
          <AppDataGrid
            rows={logsQuery.data?.items ?? []}
            columns={columns}
            loading={logsQuery.isLoading}
            paginationMode="server"
            rowCount={logsQuery.data?.meta.total ?? 0}
            paginationModel={paginationModel}
            onPaginationModelChange={setPaginationModel}
            onRowClick={(params) => setSelectedLog(params.row)}
          />
        )}

        <AuditLogDetailDialog
          log={selectedLog}
          onClose={() => setSelectedLog(null)}
        />
      </Stack>
    </PermissionGuard>
  );
}
