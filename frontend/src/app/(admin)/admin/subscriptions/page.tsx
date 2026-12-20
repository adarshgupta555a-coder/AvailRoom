"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import FormControl from "@mui/material/FormControl";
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
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { AssignSubscriptionDialog } from "@/features/admin/components/AssignSubscriptionDialog";
import { StatusChip } from "@/features/admin/components/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateIst, formatInr } from "@/lib/utils/format";
import type { SubscriptionState } from "@/types/admin";

export default function AdminSubscriptionsPage() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [stateFilter, setStateFilter] = useState<"ALL" | SubscriptionState>(
    "ALL"
  );
  const [assignTarget, setAssignTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const ownersQuery = useQuery({
    queryKey: ["admin", "owners", page + 1, rowsPerPage],
    queryFn: () => adminService.listOwners(page + 1, rowsPerPage),
  });

  const rows = (ownersQuery.data?.items ?? []).filter((owner) => {
    if (stateFilter === "ALL") return true;
    return owner.liveSubscription?.state === stateFilter;
  });

  const totalCount = ownersQuery.data?.meta.total ?? rows.length;

  return (
    <PermissionGuard permission={PERMISSIONS.SUBSCRIPTION_VERIFY}>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", sm: "center" },
          }}
        >
          <Box>
            <Typography variant="h4" component="h1">
              Owner Subscriptions
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Inspect active, trial, grace, and expired owner subscriptions and
              assign plans.
            </Typography>
          </Box>
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <InputLabel id="sub-state-filter-label">State</InputLabel>
            <Select
              labelId="sub-state-filter-label"
              label="State"
              value={stateFilter}
              onChange={(e) =>
                setStateFilter(e.target.value as "ALL" | SubscriptionState)
              }
            >
              <MenuItem value="ALL">All States</MenuItem>
              <MenuItem value="ACTIVE">ACTIVE</MenuItem>
              <MenuItem value="TRIAL">TRIAL</MenuItem>
              <MenuItem value="GRACE">GRACE</MenuItem>
              <MenuItem value="EXPIRED">EXPIRED</MenuItem>
            </Select>
          </FormControl>
        </Stack>

        <Card>
          <CardContent sx={{ p: 0 }}>
            {ownersQuery.isLoading ? (
              <LoadingState message="Loading subscriptions..." />
            ) : ownersQuery.isError ? (
              <ErrorState
                message={parseApiError(ownersQuery.error).message}
                actionLabel="Retry"
                onAction={() => void ownersQuery.refetch()}
              />
            ) : rows.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary">
                  No subscriptions match the selected filter.
                </Typography>
              </Box>
            ) : (
              <>
                <TableContainer component={Paper} elevation={0}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Owner</TableCell>
                        <TableCell>Plan</TableCell>
                        <TableCell>State</TableCell>
                        <TableCell>Limits (Props / Rooms)</TableCell>
                        <TableCell>Price Snapshot</TableCell>
                        <TableCell>Period</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((owner) => {
                        const sub = owner.liveSubscription;
                        return (
                          <TableRow key={owner.id} hover>
                            <TableCell>
                              <Typography
                                variant="body2"
                                sx={{ fontWeight: 600 }}
                              >
                                {owner.name}
                              </Typography>
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {owner.mobile_no}
                              </Typography>
                            </TableCell>
                            <TableCell>
                              {sub?.plan?.name ?? (sub ? sub.planId : "—")}
                            </TableCell>
                            <TableCell>
                              {sub ? (
                                <StatusChip status={sub.state} />
                              ) : (
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                >
                                  None
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell>
                              {sub
                                ? `${sub.propertyLimitSnapshot ?? "∞"} / ${sub.roomLimitSnapshot ?? "∞"}`
                                : "—"}
                            </TableCell>
                            <TableCell>
                              {sub?.priceSnapshot
                                ? formatInr(sub.priceSnapshot)
                                : "Free"}
                            </TableCell>
                            <TableCell>
                              {sub
                                ? `${formatDateIst(sub.startsAt)} → ${formatDateIst(sub.endsAt)}`
                                : "—"}
                            </TableCell>
                            <TableCell align="right">
                              <Button
                                size="small"
                                variant="outlined"
                                onClick={() =>
                                  setAssignTarget({
                                    id: owner.id,
                                    name: owner.name,
                                  })
                                }
                              >
                                Assign / Renew
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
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

        <AssignSubscriptionDialog
          open={Boolean(assignTarget)}
          ownerId={assignTarget?.id ?? null}
          ownerName={assignTarget?.name ?? ""}
          onClose={() => setAssignTarget(null)}
        />
      </Stack>
    </PermissionGuard>
  );
}
