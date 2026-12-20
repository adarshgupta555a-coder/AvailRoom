"use client";

import { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import FormControl from "@mui/material/FormControl";
import IconButton from "@mui/material/IconButton";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { StatusChip } from "@/features/admin/components/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateIst } from "@/lib/utils/format";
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

export default function AdminAuditLogsPage() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [action, setAction] = useState<"" | AuditAction>("");
  const [entityType, setEntityType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const logsQuery = useQuery({
    queryKey: [
      "admin",
      "audit-logs",
      action,
      entityType,
      fromDate,
      toDate,
      page + 1,
      rowsPerPage,
    ],
    queryFn: () =>
      adminService.listAuditLogs({
        ...(action ? { action } : {}),
        ...(entityType.trim() ? { entityType: entityType.trim() } : {}),
        ...(fromDate ? { fromDate } : {}),
        ...(toDate ? { toDate } : {}),
        page: page + 1,
        limit: rowsPerPage,
      }),
  });

  const logs = logsQuery.data?.items ?? [];
  const totalCount = logsQuery.data?.meta.total ?? logs.length;

  return (
    <PermissionGuard permission={PERMISSIONS.AUDIT_READ}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1">
            Audit Logs
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Platform-wide redacted security, RBAC, and financial audit trail.
          </Typography>
        </Box>

        <Card>
          <CardContent>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              sx={{ alignItems: { md: "center" } }}
            >
              <FormControl size="small" sx={{ minWidth: 150 }}>
                <InputLabel id="audit-action-label">Action</InputLabel>
                <Select
                  labelId="audit-action-label"
                  label="Action"
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value as "" | AuditAction);
                    setPage(0);
                  }}
                >
                  <MenuItem value="">All Actions</MenuItem>
                  {AUDIT_ACTIONS.map((item) => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField
                size="small"
                label="Entity Type"
                placeholder="e.g. SUBSCRIPTION_PAYMENT"
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(0);
                }}
                sx={{ minWidth: 220 }}
              />

              <TextField
                size="small"
                type="date"
                label="From Date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(0);
                }}
                slotProps={{ inputLabel: { shrink: true } }}
              />

              <TextField
                size="small"
                type="date"
                label="To Date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(0);
                }}
                slotProps={{ inputLabel: { shrink: true } }}
              />

              <Button
                size="small"
                onClick={() => {
                  setAction("");
                  setEntityType("");
                  setFromDate("");
                  setToDate("");
                  setPage(0);
                }}
              >
                Reset
              </Button>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ p: 0 }}>
            {logsQuery.isLoading ? (
              <LoadingState message="Loading audit logs..." />
            ) : logsQuery.isError ? (
              <ErrorState
                message={parseApiError(logsQuery.error).message}
                actionLabel="Retry"
                onAction={() => void logsQuery.refetch()}
              />
            ) : logs.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary">
                  No audit logs match the selected filters.
                </Typography>
              </Box>
            ) : (
              <>
                <TableContainer component={Paper} elevation={0}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Date</TableCell>
                        <TableCell>Action</TableCell>
                        <TableCell>Entity</TableCell>
                        <TableCell>Actor ID</TableCell>
                        <TableCell>Reason</TableCell>
                        <TableCell align="right">Details</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow key={log.id} hover>
                          <TableCell>{formatDateIst(log.createdAt)}</TableCell>
                          <TableCell>
                            <StatusChip status={log.action} />
                          </TableCell>
                          <TableCell>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 600 }}
                            >
                              {log.entityType}
                            </Typography>
                            {log.entityId ? (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ fontFamily: "monospace" }}
                              >
                                {log.entityId.slice(0, 8)}...
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell
                            sx={{ fontFamily: "monospace", fontSize: 12 }}
                          >
                            {log.actorId ? `${log.actorId.slice(0, 8)}...` : "System"}
                          </TableCell>
                          <TableCell>{log.reason ?? "—"}</TableCell>
                          <TableCell align="right">
                            <IconButton
                              size="small"
                              onClick={() => setSelectedLog(log)}
                              aria-label="Inspect audit entry"
                            >
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                <TablePagination
                  component="div"
                  count={totalCount}
                  page={page}
                  onPageChange={(_e, nextPage) => setPage(nextPage)}
                  rowsPerPage={rowsPerPage}
                  onRowsPerPageChange={(e) => {
                    setRowsPerPage(parseInt(e.target.value, 10));
                    setPage(0);
                  }}
                  rowsPerPageOptions={[10, 20, 50]}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Drawer
          anchor="right"
          open={Boolean(selectedLog)}
          onClose={() => setSelectedLog(null)}
          slotProps={{
            paper: { sx: { width: { xs: "100%", sm: 460 }, p: 3 } },
          }}
        >
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Audit Entry Detail
            </Typography>
            <IconButton
              onClick={() => setSelectedLog(null)}
              aria-label="Close audit detail"
            >
              <CloseIcon />
            </IconButton>
          </Stack>
          <Divider sx={{ mb: 2 }} />
          {selectedLog ? (
            <Stack spacing={2}>
              <Typography variant="body2">
                <strong>Action:</strong> {selectedLog.action} ·{" "}
                <strong>Entity:</strong> {selectedLog.entityType}
              </Typography>
              <Typography variant="body2">
                <strong>Entity ID:</strong> {selectedLog.entityId ?? "—"}
              </Typography>
              <Typography variant="body2">
                <strong>Actor ID:</strong> {selectedLog.actorId ?? "System"}
              </Typography>
              <Typography variant="body2">
                <strong>Reason:</strong> {selectedLog.reason ?? "—"}
              </Typography>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  Old Values
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{ p: 1.5, bgcolor: "background.default", overflow: "auto" }}
                >
                  <pre style={{ margin: 0, fontSize: 12 }}>
                    {JSON.stringify(selectedLog.oldValues ?? null, null, 2)}
                  </pre>
                </Paper>
              </Box>
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  New Values
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{ p: 1.5, bgcolor: "background.default", overflow: "auto" }}
                >
                  <pre style={{ margin: 0, fontSize: 12 }}>
                    {JSON.stringify(selectedLog.newValues ?? null, null, 2)}
                  </pre>
                </Paper>
              </Box>
            </Stack>
          ) : null}
        </Drawer>
      </Stack>
    </PermissionGuard>
  );
}
