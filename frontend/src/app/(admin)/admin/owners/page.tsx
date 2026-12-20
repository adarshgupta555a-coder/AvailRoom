"use client";

import { useState } from "react";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { AssignSubscriptionDialog } from "@/features/admin/components/AssignSubscriptionDialog";
import { OwnerDetailDrawer } from "@/features/admin/components/OwnerDetailDrawer";
import { StatusChip } from "@/features/admin/components/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatDateIst } from "@/lib/utils/format";

export default function AdminOwnersPage() {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState("");
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const ownersQuery = useQuery({
    queryKey: ["admin", "owners", page + 1, rowsPerPage],
    queryFn: () => adminService.listOwners(page + 1, rowsPerPage),
  });

  const normalizedSearch = search.trim().toLowerCase();
  const owners = (ownersQuery.data?.items ?? []).filter((owner) => {
    if (!normalizedSearch) return true;
    return (
      owner.name.toLowerCase().includes(normalizedSearch) ||
      owner.mobile_no.toLowerCase().includes(normalizedSearch) ||
      (owner.email ?? "").toLowerCase().includes(normalizedSearch)
    );
  });

  const totalCount = ownersQuery.data?.meta.total ?? owners.length;

  return (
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
            Property Owners
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage registered property owners, inspect usage, and assign plans.
          </Typography>
        </Box>
        <TextField
          size="small"
          label="Filter current page"
          placeholder="Name, mobile, or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: { xs: "100%", sm: 260 } }}
        />
      </Stack>

      <Card>
        <CardContent sx={{ p: 0 }}>
          {ownersQuery.isLoading ? (
            <LoadingState message="Loading owners..." />
          ) : ownersQuery.isError ? (
            <ErrorState
              message={parseApiError(ownersQuery.error).message}
              actionLabel="Retry"
              onAction={() => void ownersQuery.refetch()}
            />
          ) : owners.length === 0 ? (
            <Box sx={{ p: 4, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary">
                No property owners found.
              </Typography>
            </Box>
          ) : (
            <>
              <TableContainer component={Paper} elevation={0}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Owner</TableCell>
                      <TableCell>Contact</TableCell>
                      <TableCell align="right">Properties</TableCell>
                      <TableCell align="right">Rooms</TableCell>
                      <TableCell>Subscription</TableCell>
                      <TableCell>Joined</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {owners.map((owner) => (
                      <TableRow key={owner.id} hover>
                        <TableCell sx={{ fontWeight: 600 }}>
                          {owner.name}
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            {owner.mobile_no}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {owner.email ?? "No email"}
                          </Typography>
                        </TableCell>
                        <TableCell align="right">
                          {owner.propertyCount}
                        </TableCell>
                        <TableCell align="right">{owner.roomCount}</TableCell>
                        <TableCell>
                          {owner.liveSubscription ? (
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ alignItems: "center" }}
                            >
                              <Typography variant="body2">
                                {owner.liveSubscription.plan?.name ?? "Plan"}
                              </Typography>
                              <StatusChip
                                status={owner.liveSubscription.state}
                              />
                            </Stack>
                          ) : (
                            <Typography variant="body2" color="text.secondary">
                              None
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell>{formatDateIst(owner.createdAt)}</TableCell>
                        <TableCell align="right">
                          <Stack
                            direction="row"
                            spacing={0.5}
                            sx={{ justifyContent: "flex-end" }}
                          >
                            <Tooltip title="Inspect owner details">
                              <IconButton
                                size="small"
                                onClick={() => setSelectedOwnerId(owner.id)}
                                aria-label={`View ${owner.name}`}
                              >
                                <VisibilityOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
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
                              Assign Plan
                            </Button>
                          </Stack>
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

      <OwnerDetailDrawer
        ownerId={selectedOwnerId}
        onClose={() => setSelectedOwnerId(null)}
        onAssignSubscription={(id, name) => setAssignTarget({ id, name })}
      />

      <AssignSubscriptionDialog
        open={Boolean(assignTarget)}
        ownerId={assignTarget?.id ?? null}
        ownerName={assignTarget?.name ?? ""}
        onClose={() => setAssignTarget(null)}
      />
    </Stack>
  );
}
