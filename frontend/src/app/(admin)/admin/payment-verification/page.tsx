"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { Controller, useForm } from "react-hook-form";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { StatusChip } from "@/features/admin/components/StatusChip";
import {
  rejectPaymentSchema,
  type RejectPaymentFormValues,
} from "@/features/admin/schemas/adminActionSchemas";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateIst, formatInr } from "@/lib/utils/format";
import type {
  SubscriptionPaymentRecord,
  SubscriptionPaymentStatus,
} from "@/types/admin";

type StatusTab = "ALL" | SubscriptionPaymentStatus;

export default function AdminPaymentVerificationPage() {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  const [tab, setTab] = useState<StatusTab>("PENDING");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [rejectTarget, setRejectTarget] =
    useState<SubscriptionPaymentRecord | null>(null);

  const paymentsQuery = useQuery({
    queryKey: ["admin", "subscription-payments", tab, page + 1, rowsPerPage],
    queryFn: () =>
      adminService.listSubscriptionPayments({
        ...(tab !== "ALL" ? { status: tab } : {}),
        page: page + 1,
        limit: rowsPerPage,
      }),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RejectPaymentFormValues>({
    resolver: zodResolver(rejectPaymentSchema),
    defaultValues: { rejectionReason: "" },
  });

  const verifyMutation = useMutation({
    mutationFn: (vars: {
      paymentId: string;
      decision: "VERIFIED" | "REJECTED";
      rejectionReason?: string;
    }) =>
      adminService.verifySubscriptionPayment(vars.paymentId, {
        decision: vars.decision,
        ...(vars.rejectionReason
          ? { rejectionReason: vars.rejectionReason }
          : {}),
      }),
    onSuccess: async (_res, vars) => {
      enqueueSnackbar(
        vars.decision === "VERIFIED"
          ? "Payment verified and subscription activated"
          : "Payment rejected",
        { variant: "success" }
      );
      setRejectTarget(null);
      reset({ rejectionReason: "" });
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin", "subscription-payments"],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin", "owners"] }),
      ]);
    },
    onError: (err) => {
      enqueueSnackbar(parseApiError(err).message, { variant: "error" });
    },
  });

  const payments = paymentsQuery.data?.items ?? [];
  const totalCount = paymentsQuery.data?.meta.total ?? payments.length;

  return (
    <PermissionGuard permission={PERMISSIONS.SUBSCRIPTION_VERIFY}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1">
            Payment Verification Queue
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Verify or reject manual subscription payment submissions from
            property owners.
          </Typography>
        </Box>

        <Card>
          <Tabs
            value={tab}
            onChange={(_e, next: StatusTab) => {
              setTab(next);
              setPage(0);
            }}
            sx={{ px: 2, borderBottom: 1, borderColor: "divider" }}
          >
            <Tab label="Pending" value="PENDING" />
            <Tab label="Verified" value="VERIFIED" />
            <Tab label="Rejected" value="REJECTED" />
            <Tab label="All" value="ALL" />
          </Tabs>

          <CardContent sx={{ p: 0 }}>
            {paymentsQuery.isLoading ? (
              <LoadingState message="Loading subscription payments..." />
            ) : paymentsQuery.isError ? (
              <ErrorState
                message={parseApiError(paymentsQuery.error).message}
                actionLabel="Retry"
                onAction={() => void paymentsQuery.refetch()}
              />
            ) : payments.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary">
                  No payments found in this queue.
                </Typography>
              </Box>
            ) : (
              <>
                <TableContainer component={Paper} elevation={0}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Payment ID</TableCell>
                        <TableCell>Owner ID</TableCell>
                        <TableCell>Amount</TableCell>
                        <TableCell>Method & Reference</TableCell>
                        <TableCell>Paid On</TableCell>
                        <TableCell>Status</TableCell>
                        <TableCell align="right">Actions</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {payments.map((pay) => (
                        <TableRow key={pay.id} hover>
                          <TableCell
                            sx={{ fontFamily: "monospace", fontSize: 12 }}
                          >
                            {pay.id.slice(0, 8)}...
                          </TableCell>
                          <TableCell
                            sx={{ fontFamily: "monospace", fontSize: 12 }}
                          >
                            {pay.ownerId.slice(0, 8)}...
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {formatInr(pay.amount)}
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2">{pay.method}</Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {pay.reference ?? "No reference"}
                            </Typography>
                          </TableCell>
                          <TableCell>{formatDateIst(pay.paidOn)}</TableCell>
                          <TableCell>
                            <StatusChip status={pay.status} />
                            {pay.rejectionReason ? (
                              <Typography
                                variant="caption"
                                color="error"
                                sx={{ display: "block", mt: 0.5 }}
                              >
                                {pay.rejectionReason}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell align="right">
                            {pay.status === "PENDING" ? (
                              <Stack
                                direction="row"
                                spacing={1}
                                sx={{ justifyContent: "flex-end" }}
                              >
                                <Button
                                  size="small"
                                  variant="contained"
                                  color="success"
                                  disabled={verifyMutation.isPending}
                                  onClick={() =>
                                    verifyMutation.mutate({
                                      paymentId: pay.id,
                                      decision: "VERIFIED",
                                    })
                                  }
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  color="error"
                                  disabled={verifyMutation.isPending}
                                  onClick={() => {
                                    reset({ rejectionReason: "" });
                                    setRejectTarget(pay);
                                  }}
                                >
                                  Reject
                                </Button>
                              </Stack>
                            ) : (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                              >
                                {pay.verifiedAt
                                  ? `Reviewed ${formatDateIst(pay.verifiedAt)}`
                                  : "Reviewed"}
                              </Typography>
                            )}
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

        <Dialog
          open={Boolean(rejectTarget)}
          onClose={() => setRejectTarget(null)}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>Reject Subscription Payment</DialogTitle>
          <form
            onSubmit={handleSubmit((values) => {
              if (!rejectTarget) return;
              verifyMutation.mutate({
                paymentId: rejectTarget.id,
                decision: "REJECTED",
                rejectionReason: values.rejectionReason,
              });
            })}
            noValidate
          >
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 0.5 }}>
                <Typography variant="body2" color="text.secondary">
                  Provide a clear rejection reason for payment{" "}
                  <strong>{formatInr(rejectTarget?.amount)}</strong>.
                </Typography>
                <Controller
                  name="rejectionReason"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      label="Rejection Reason"
                      multiline
                      minRows={3}
                      error={Boolean(errors.rejectionReason)}
                      helperText={errors.rejectionReason?.message}
                      fullWidth
                      autoFocus
                    />
                  )}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5 }}>
              <Button
                onClick={() => setRejectTarget(null)}
                disabled={verifyMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                color="error"
                disabled={verifyMutation.isPending}
              >
                {verifyMutation.isPending ? "Rejecting..." : "Confirm Reject"}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      </Stack>
    </PermissionGuard>
  );
}
