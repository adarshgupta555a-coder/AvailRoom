"use client";

import CloseIcon from "@mui/icons-material/Close";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { StatusChip } from "@/features/admin/components/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatDateIst, formatInr } from "@/lib/utils/format";

export interface OwnerDetailDrawerProps {
  ownerId: string | null;
  onClose: () => void;
  onAssignSubscription: (ownerId: string, ownerName: string) => void;
}

export function OwnerDetailDrawer({
  ownerId,
  onClose,
  onAssignSubscription,
}: OwnerDetailDrawerProps) {
  const detailQuery = useQuery({
    queryKey: ["admin", "owner", ownerId],
    queryFn: () => adminService.getOwnerDetail(ownerId!),
    enabled: Boolean(ownerId),
  });

  const owner = detailQuery.data;

  return (
    <Drawer
      anchor="right"
      open={Boolean(ownerId)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { width: { xs: "100%", sm: 460 }, p: 3 },
        },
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
          Owner Details
        </Typography>
        <IconButton onClick={onClose} aria-label="Close drawer">
          <CloseIcon />
        </IconButton>
      </Stack>

      <Divider sx={{ mb: 2.5 }} />

      {detailQuery.isLoading ? (
        <LoadingState message="Loading owner profile..." />
      ) : detailQuery.isError ? (
        <ErrorState
          message={parseApiError(detailQuery.error).message}
          actionLabel="Retry"
          onAction={() => void detailQuery.refetch()}
        />
      ) : owner ? (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Stack spacing={1}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {owner.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Mobile: {owner.mobile_no}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Email: {owner.email ?? "—"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Joined: {formatDateIst(owner.createdAt)}
              </Typography>
              <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Properties: {owner.propertyCount}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Rooms: {owner.roomCount}
                </Typography>
              </Stack>
            </Stack>
          </Paper>

          <Box>
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                mb: 1.5,
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Subscriptions ({owner.subscriptions.length})
              </Typography>
              <Button
                size="small"
                variant="contained"
                onClick={() => onAssignSubscription(owner.id, owner.name)}
              >
                Assign Plan
              </Button>
            </Stack>
            {owner.subscriptions.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No subscriptions recorded.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {owner.subscriptions.map((sub) => (
                  <Paper key={sub.id} variant="outlined" sx={{ p: 1.5 }}>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {sub.plan?.name ?? sub.planId}
                      </Typography>
                      <StatusChip status={sub.state} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateIst(sub.startsAt)} →{" "}
                      {formatDateIst(sub.endsAt)} · Limits:{" "}
                      {sub.propertyLimitSnapshot ?? "∞"} properties /{" "}
                      {sub.roomLimitSnapshot ?? "∞"} rooms
                    </Typography>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>

          <Box>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 700, mb: 1.5 }}
            >
              Subscription Payments ({owner.payments.length})
            </Typography>
            {owner.payments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No payment submissions.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {owner.payments.map((pay) => (
                  <Paper key={pay.id} variant="outlined" sx={{ p: 1.5 }}>
                    <Stack
                      direction="row"
                      sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {formatInr(pay.amount)} ({pay.method})
                      </Typography>
                      <StatusChip status={pay.status} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      Paid on {formatDateIst(pay.paidOn)}
                      {pay.reference ? ` · Ref: ${pay.reference}` : ""}
                    </Typography>
                    {pay.rejectionReason ? (
                      <Typography
                        variant="caption"
                        color="error"
                        sx={{ display: "block", mt: 0.5 }}
                      >
                        Reason: {pay.rejectionReason}
                      </Typography>
                    ) : null}
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>
      ) : null}
    </Drawer>
  );
}
