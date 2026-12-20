"use client";

import { useState } from "react";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import CreditCardOutlinedIcon from "@mui/icons-material/CreditCardOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import HomeWorkOutlinedIcon from "@mui/icons-material/HomeWorkOutlined";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import PeopleOutlineOutlinedIcon from "@mui/icons-material/PeopleOutlineOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import { alpha } from "@mui/material/styles";
import Tab from "@mui/material/Tab";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusChip } from "@/components/ui/StatusChip";
import { adminService } from "@/features/admin/services/adminService";
import { usePermissions } from "@/hooks/usePermissions";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatInr } from "@/lib/utils/currency";
import { formatDateIST } from "@/lib/utils/date";

export interface OwnerDetailDrawerProps {
  ownerId: string | null;
  onClose: () => void;
  onAssignSubscription: (ownerId: string, ownerName: string) => void;
}

type DrawerTab =
  | "tenants"
  | "properties"
  | "rooms"
  | "subscriptions"
  | "payments";

export function OwnerDetailDrawer({
  ownerId,
  onClose,
  onAssignSubscription,
}: OwnerDetailDrawerProps) {
  const { hasPermission } = usePermissions();
  const { enqueueSnackbar } = useSnackbar();
  const canAssignSub = hasPermission(PERMISSIONS.SUBSCRIPTION_VERIFY);
  const [activeTab, setActiveTab] = useState<DrawerTab>("tenants");

  const detailQuery = useQuery({
    queryKey: ["admin", "owners", ownerId],
    queryFn: () => adminService.getOwnerDetail(ownerId as string),
    enabled: Boolean(ownerId),
  });

  const owner = detailQuery.data;
  const tenants = owner?.tenants ?? [];
  const properties = owner?.properties ?? [];
  const rooms = owner?.rooms ?? [];

  const liveSub = owner?.subscriptions.find((sub) =>
    ["ACTIVE", "TRIAL", "GRACE"].includes(sub.state)
  );

  const initials = (owner?.name ?? "OW")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const handleCopyId = async () => {
    if (!ownerId || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(ownerId);
      enqueueSnackbar("Owner ID copied to clipboard", { variant: "info" });
    } catch {
      enqueueSnackbar("Unable to copy Owner ID", { variant: "error" });
    }
  };

  return (
    <Drawer
      anchor="right"
      open={Boolean(ownerId)}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100%", sm: 680 },
            bgcolor: "background.default",
          },
        },
      }}
    >
      <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
        {/* Sticky Top Header */}
        <Box
          sx={{
            px: 3,
            py: 2.25,
            bgcolor: "background.paper",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "flex-start" }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Avatar
                sx={{
                  width: 44,
                  height: 44,
                  bgcolor: alpha("#1d4ed8", 0.1),
                  color: "primary.main",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                }}
              >
                {initials}
              </Avatar>
              <Stack spacing={0.25}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography variant="h6" sx={{ lineHeight: 1.25 }}>
                    {owner?.name ?? "Owner Profile"}
                  </Typography>
                  {liveSub ? <StatusChip status={liveSub.state} /> : null}
                </Stack>
                {ownerId ? (
                  <Stack
                    direction="row"
                    spacing={0.5}
                    sx={{ alignItems: "center" }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontFamily: "monospace" }}
                    >
                      ID: {ownerId.slice(0, 8)}…{ownerId.slice(-4)}
                    </Typography>
                    <Tooltip title="Copy full Owner ID">
                      <IconButton
                        size="small"
                        aria-label="Copy Owner ID"
                        onClick={() => void handleCopyId()}
                        sx={{ p: 0.25 }}
                      >
                        <ContentCopyOutlinedIcon sx={{ fontSize: 13 }} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                ) : null}
              </Stack>
            </Stack>

            <IconButton
              aria-label="Close drawer"
              onClick={onClose}
              size="small"
              sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 2,
              }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
        </Box>

        {/* Scrollable Body */}
        <Box sx={{ p: 3, flexGrow: 1, overflowY: "auto" }}>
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
              {/* Contact & Plan Summary Card */}
              <Card>
                <CardContent sx={{ p: 2.5 }}>
                  <Stack spacing={2}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1.5}
                      sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: "flex-start", sm: "center" },
                      }}
                    >
                      <Stack spacing={0.25}>
                        <Typography variant="subtitle2" color="text.secondary">
                          Current Plan
                        </Typography>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center", flexWrap: "wrap" }}
                        >
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            {liveSub?.plan?.name ?? "Free / No Active Plan"}
                          </Typography>
                          {liveSub ? (
                            <Chip
                              size="small"
                              label={
                                liveSub.endsAt
                                  ? `Ends ${formatDateIST(liveSub.endsAt)}`
                                  : liveSub.trialEndsAt
                                    ? `Trial ends ${formatDateIST(liveSub.trialEndsAt)}`
                                    : liveSub.state
                              }
                              variant="outlined"
                              sx={{ fontSize: "0.72rem", height: 22 }}
                            />
                          ) : null}
                        </Stack>
                      </Stack>

                      {canAssignSub ? (
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() =>
                            onAssignSubscription(owner.id, owner.name)
                          }
                        >
                          Assign Subscription
                        </Button>
                      ) : null}
                    </Stack>

                    <Divider />

                    <Grid container spacing={1.5}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center" }}
                        >
                          <EmailOutlinedIcon fontSize="small" color="action" />
                          <Typography variant="body2" noWrap>
                            {owner.email ?? "Email not provided"}
                          </Typography>
                        </Stack>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center" }}
                        >
                          <PhoneOutlinedIcon fontSize="small" color="action" />
                          <Typography
                            variant="body2"
                            sx={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {owner.mobile_no}
                          </Typography>
                        </Stack>
                      </Grid>
                      <Grid size={{ xs: 12 }}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ alignItems: "center" }}
                        >
                          <CalendarTodayOutlinedIcon
                            fontSize="small"
                            color="action"
                          />
                          <Typography variant="body2" color="text.secondary">
                            Joined on {formatDateIST(owner.createdAt)}
                          </Typography>
                        </Stack>
                      </Grid>
                    </Grid>
                  </Stack>
                </CardContent>
              </Card>

              {/* 4-Column Metrics Strip */}
              <Grid container spacing={2}>
                <Grid size={{ xs: 6, sm: 3 }}>
                  <Card>
                    <CardContent sx={{ p: 2 }}>
                      <Stack spacing={0.75}>
                        <Stack
                          direction="row"
                          spacing={0.75}
                          sx={{ alignItems: "center", color: "text.secondary" }}
                        >
                          <HomeWorkOutlinedIcon sx={{ fontSize: 16 }} />
                          <Typography variant="caption" sx={{ fontWeight: 600 }}>
                            Properties
                          </Typography>
                        </Stack>
                        <Typography
                          variant="h5"
                          sx={{
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {owner.propertyCount}
                        </Typography>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                  <Card>
                    <CardContent sx={{ p: 2 }}>
                      <Stack spacing={0.75}>
                        <Stack
                          direction="row"
                          spacing={0.75}
                          sx={{ alignItems: "center", color: "text.secondary" }}
                        >
                          <MeetingRoomOutlinedIcon sx={{ fontSize: 16 }} />
                          <Typography variant="caption" sx={{ fontWeight: 600 }}>
                            Rooms
                          </Typography>
                        </Stack>
                        <Typography
                          variant="h5"
                          sx={{
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {owner.roomCount}
                        </Typography>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                  <Card>
                    <CardContent sx={{ p: 2 }}>
                      <Stack spacing={0.75}>
                        <Stack
                          direction="row"
                          spacing={0.75}
                          sx={{ alignItems: "center", color: "text.secondary" }}
                        >
                          <PeopleOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                          <Typography variant="caption" sx={{ fontWeight: 600 }}>
                            Tenants
                          </Typography>
                        </Stack>
                        <Typography
                          variant="h5"
                          sx={{
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {owner.tenantCount ?? tenants.length}
                        </Typography>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                  <Card>
                    <CardContent sx={{ p: 2 }}>
                      <Stack spacing={0.75}>
                        <Stack
                          direction="row"
                          spacing={0.75}
                          sx={{ alignItems: "center", color: "text.secondary" }}
                        >
                          <CreditCardOutlinedIcon sx={{ fontSize: 16 }} />
                          <Typography variant="caption" sx={{ fontWeight: 600 }}>
                            Payments
                          </Typography>
                        </Stack>
                        <Typography
                          variant="h5"
                          sx={{
                            fontWeight: 700,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {owner.payments.length}
                        </Typography>
                      </Stack>
                    </CardContent>
                  </Card>
                </Grid>
              </Grid>

              {/* Tabbed Details Card */}
              <Card>
                <Box sx={{ borderBottom: 1, borderColor: "divider", px: 1.5 }}>
                  <Tabs
                    value={activeTab}
                    onChange={(_e, val: DrawerTab) => setActiveTab(val)}
                    variant="scrollable"
                    scrollButtons="auto"
                  >
                    <Tab
                      value="tenants"
                      label={`Tenants (${owner.tenantCount ?? tenants.length})`}
                    />
                    <Tab
                      value="properties"
                      label={`Properties (${owner.propertyCount})`}
                    />
                    <Tab value="rooms" label={`Rooms (${owner.roomCount})`} />
                    <Tab
                      value="subscriptions"
                      label={`Subscriptions (${owner.subscriptions.length})`}
                    />
                    <Tab
                      value="payments"
                      label={`Payments (${owner.payments.length})`}
                    />
                  </Tabs>
                </Box>

                <CardContent sx={{ p: 0 }}>
                  {activeTab === "tenants" ? (
                    tenants.length === 0 ? (
                      <Box sx={{ p: 3 }}>
                        <EmptyState
                          title="No tenants found"
                          description="This owner has not added any tenants yet."
                        />
                      </Box>
                    ) : (
                      <Box sx={{ overflowX: "auto" }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Tenant</TableCell>
                              <TableCell>Mobile</TableCell>
                              <TableCell>Assigned Room</TableCell>
                              <TableCell>Portal</TableCell>
                              <TableCell>Status</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {tenants.map((tenant) => (
                              <TableRow key={tenant.id}>
                                <TableCell>
                                  <Stack spacing={0.25}>
                                    <Stack
                                      direction="row"
                                      spacing={0.5}
                                      sx={{ alignItems: "center" }}
                                    >
                                      <Typography
                                        variant="body2"
                                        sx={{ fontWeight: 600 }}
                                      >
                                        {tenant.name}
                                      </Typography>
                                      {tenant.isAadhaarVerified ? (
                                        <Tooltip title="Aadhaar Verified">
                                          <VerifiedOutlinedIcon
                                            color="success"
                                            sx={{ fontSize: 15 }}
                                          />
                                        </Tooltip>
                                      ) : null}
                                    </Stack>
                                    {tenant.email ? (
                                      <Typography
                                        variant="caption"
                                        color="text.secondary"
                                      >
                                        {tenant.email}
                                      </Typography>
                                    ) : null}
                                  </Stack>
                                </TableCell>
                                <TableCell>{tenant.mobile_no}</TableCell>
                                <TableCell>
                                  {tenant.activeTenancy?.roomNumber ? (
                                    <Stack spacing={0.25}>
                                      <Typography
                                        variant="body2"
                                        sx={{ fontWeight: 500 }}
                                      >
                                        Room {tenant.activeTenancy.roomNumber}
                                      </Typography>
                                      {tenant.activeTenancy.propertyName ? (
                                        <Typography
                                          variant="caption"
                                          color="text.secondary"
                                        >
                                          {tenant.activeTenancy.propertyName}
                                        </Typography>
                                      ) : null}
                                    </Stack>
                                  ) : (
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      No active room
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <StatusChip
                                    status={
                                      tenant.portalEnabled
                                        ? "ACTIVE"
                                        : "CANCELLED"
                                    }
                                    label={
                                      tenant.portalEnabled ? "ENABLED" : "OFF"
                                    }
                                  />
                                </TableCell>
                                <TableCell>
                                  <StatusChip status={tenant.recordState} />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    )
                  ) : activeTab === "properties" ? (
                    properties.length === 0 ? (
                      <Box sx={{ p: 3 }}>
                        <EmptyState
                          title="No properties found"
                          description="This owner has not created any properties yet."
                        />
                      </Box>
                    ) : (
                      <Box sx={{ overflowX: "auto" }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Property</TableCell>
                              <TableCell>Location</TableCell>
                              <TableCell>Rooms</TableCell>
                              <TableCell>Status</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {properties.map((prop) => (
                              <TableRow key={prop.id}>
                                <TableCell sx={{ fontWeight: 600 }}>
                                  {prop.name}
                                </TableCell>
                                <TableCell>
                                  {[prop.addressLine1, prop.city, prop.state]
                                    .filter(Boolean)
                                    .join(", ")}
                                </TableCell>
                                <TableCell>{prop.roomCount}</TableCell>
                                <TableCell>
                                  <StatusChip status={prop.recordState} />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    )
                  ) : activeTab === "rooms" ? (
                    rooms.length === 0 ? (
                      <Box sx={{ p: 3 }}>
                        <EmptyState
                          title="No rooms found"
                          description="This owner has not created any rooms yet."
                        />
                      </Box>
                    ) : (
                      <Box sx={{ overflowX: "auto" }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Room</TableCell>
                              <TableCell>Property</TableCell>
                              <TableCell>Asked Rent</TableCell>
                              <TableCell>Features</TableCell>
                              <TableCell>Status</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rooms.map((room) => (
                              <TableRow key={room.id}>
                                <TableCell sx={{ fontWeight: 600 }}>
                                  {room.number}
                                  {room.floor ? ` (Fl ${room.floor})` : ""}
                                </TableCell>
                                <TableCell>{room.propertyName}</TableCell>
                                <TableCell>
                                  {room.asked_rent
                                    ? formatInr(room.asked_rent)
                                    : "—"}
                                </TableCell>
                                <TableCell>
                                  {[
                                    room.isAc ? "AC" : null,
                                    room.attachedBathroom ? "Bath" : null,
                                    room.isFurnished ? "Furnished" : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") || "Standard"}
                                </TableCell>
                                <TableCell>
                                  <StatusChip status={room.recordState} />
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    )
                  ) : activeTab === "subscriptions" ? (
                    owner.subscriptions.length === 0 ? (
                      <Box sx={{ p: 3 }}>
                        <EmptyState
                          title="No subscriptions"
                          description="Owner has no subscription records yet."
                        />
                      </Box>
                    ) : (
                      <Box sx={{ overflowX: "auto" }}>
                        <Table size="small">
                          <TableHead>
                            <TableRow>
                              <TableCell>Plan</TableCell>
                              <TableCell>Price</TableCell>
                              <TableCell>State</TableCell>
                              <TableCell>Start</TableCell>
                              <TableCell>End / Trial</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {owner.subscriptions.map((sub) => (
                              <TableRow key={sub.id}>
                                <TableCell sx={{ fontWeight: 600 }}>
                                  {sub.plan?.name ?? sub.planId.slice(0, 8)}
                                </TableCell>
                                <TableCell>
                                  {sub.priceSnapshot
                                    ? formatInr(sub.priceSnapshot)
                                    : "Free"}
                                </TableCell>
                                <TableCell>
                                  <StatusChip status={sub.state} />
                                </TableCell>
                                <TableCell>
                                  {formatDateIST(sub.startsAt)}
                                </TableCell>
                                <TableCell>
                                  {formatDateIST(sub.endsAt ?? sub.trialEndsAt)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </Box>
                    )
                  ) : owner.payments.length === 0 ? (
                    <Box sx={{ p: 3 }}>
                      <EmptyState
                        title="No payment submissions"
                        description="Owner has not submitted manual subscription payments."
                      />
                    </Box>
                  ) : (
                    <Box sx={{ overflowX: "auto" }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Amount</TableCell>
                            <TableCell>Method</TableCell>
                            <TableCell>Reference</TableCell>
                            <TableCell>Paid On</TableCell>
                            <TableCell>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {owner.payments.map((payment) => (
                            <TableRow key={payment.id}>
                              <TableCell sx={{ fontWeight: 600 }}>
                                {formatInr(payment.amount)}
                              </TableCell>
                              <TableCell>{payment.method}</TableCell>
                              <TableCell>{payment.reference ?? "—"}</TableCell>
                              <TableCell>
                                {formatDateIST(payment.paidOn)}
                              </TableCell>
                              <TableCell>
                                <StatusChip status={payment.status} />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Stack>
          ) : null}
        </Box>
      </Box>
    </Drawer>
  );
}
