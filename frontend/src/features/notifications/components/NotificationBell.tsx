"use client";

import { useState } from "react";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { AppDialog } from "@/components/ui/AppDialog";
import { notificationService } from "@/features/notifications/services/notificationService";
import { usePermissions } from "@/hooks/usePermissions";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import { formatDateTimeIST } from "@/lib/utils/date";

export function NotificationBell() {
  const { hasPermission } = usePermissions();
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const canRead = hasPermission(PERMISSIONS.NOTIFICATION_READ);
  const canManage = hasPermission(PERMISSIONS.NOTIFICATION_MANAGE);

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);

  const [inAppEnabled, setInAppEnabled] = useState(true);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [reminderDays, setReminderDays] = useState(3);

  const notificationsQuery = useQuery({
    queryKey: ["notifications", { channel: "IN_APP", unreadOnly, limit: 15 }],
    queryFn: () =>
      notificationService.listNotifications({
        channel: "IN_APP",
        unreadOnly: unreadOnly ? "true" : "false",
        limit: 15,
      }),
    enabled: canRead,
    refetchInterval: 45_000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => notificationService.markAsRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => {
      enqueueSnackbar("All notifications marked as read", {
        variant: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const prefsQuery = useQuery({
    queryKey: ["notifications", "preferences"],
    queryFn: async () => {
      const prefs = await notificationService.getPreferences();
      setInAppEnabled(prefs.inAppEnabled);
      setEmailEnabled(prefs.emailEnabled);
      setPushEnabled(prefs.pushEnabled);
      setReminderDays(prefs.overdueReminderDays);
      return prefs;
    },
    enabled: canRead && prefsOpen,
  });

  const savePrefsMutation = useMutation({
    mutationFn: () =>
      notificationService.updatePreferences({
        inAppEnabled,
        emailEnabled,
        pushEnabled,
        overdueReminderDays: Math.min(60, Math.max(1, Number(reminderDays) || 3)),
      }),
    onSuccess: () => {
      enqueueSnackbar("Notification preferences saved", { variant: "success" });
      setPrefsOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["notifications", "preferences"],
      });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  if (!canRead) {
    return null;
  }

  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const items = notificationsQuery.data?.items ?? [];

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton
          aria-label="Open notifications"
          onClick={(e) => setAnchorEl(e.currentTarget)}
          size="small"
          sx={{
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 2,
            width: 36,
            height: 36,
          }}
        >
          <Badge
            badgeContent={unreadCount > 99 ? "99+" : unreadCount}
            color="error"
          >
            <NotificationsNoneOutlinedIcon fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: { width: { xs: 320, sm: 380 }, maxHeight: 480, mt: 1 },
          },
        }}
      >
        <Box sx={{ p: 2 }}>
          <Stack
            direction="row"
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Notifications
              </Typography>
              {unreadCount > 0 ? (
                <Typography
                  variant="caption"
                  sx={{
                    px: 1,
                    py: 0.25,
                    borderRadius: 99,
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                    fontWeight: 600,
                  }}
                >
                  {unreadCount} new
                </Typography>
              ) : null}
            </Stack>

            <Stack direction="row" spacing={0.5}>
              {canManage ? (
                <Tooltip title="Notification preferences">
                  <IconButton
                    size="small"
                    aria-label="Notification preferences"
                    onClick={() => {
                      setAnchorEl(null);
                      setPrefsOpen(true);
                    }}
                  >
                    <SettingsOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : null}
              {unreadCount > 0 ? (
                <Tooltip title="Mark all as read">
                  <IconButton
                    size="small"
                    aria-label="Mark all notifications as read"
                    disabled={markAllMutation.isPending}
                    onClick={() => markAllMutation.mutate()}
                  >
                    <DoneAllIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              ) : null}
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
            <Button
              size="small"
              variant={!unreadOnly ? "contained" : "text"}
              onClick={() => setUnreadOnly(false)}
            >
              All
            </Button>
            <Button
              size="small"
              variant={unreadOnly ? "contained" : "text"}
              onClick={() => setUnreadOnly(true)}
            >
              Unread
            </Button>
          </Stack>
        </Box>

        <Divider />

        {notificationsQuery.isLoading ? (
          <Box sx={{ py: 4, display: "flex", justifyContent: "center" }}>
            <CircularProgress size={24} />
          </Box>
        ) : items.length === 0 ? (
          <Box sx={{ py: 4, px: 2, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              {unreadOnly
                ? "You have no unread notifications."
                : "No notifications yet."}
            </Typography>
          </Box>
        ) : (
          <List dense sx={{ maxHeight: 340, overflowY: "auto", p: 0 }}>
            {items.map((item) => {
              const isUnread = !item.readAt;
              return (
                <ListItemButton
                  key={item.id}
                  onClick={() => {
                    if (isUnread) {
                      markReadMutation.mutate(item.id);
                    }
                  }}
                  sx={{
                    px: 2,
                    py: 1.25,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                    bgcolor: isUnread
                      ? "rgba(29, 78, 216, 0.04)"
                      : "transparent",
                  }}
                >
                  <ListItemText
                    slotProps={{
                      primary: { component: "div" },
                      secondary: { component: "div" },
                    }}
                    primary={
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography
                          variant="body2"
                          sx={{ fontWeight: isUnread ? 700 : 500 }}
                        >
                          {item.title}
                        </Typography>
                        {isUnread ? (
                          <Box
                            sx={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              bgcolor: "primary.main",
                              flexShrink: 0,
                            }}
                          />
                        ) : null}
                      </Stack>
                    }
                    secondary={
                      <Stack spacing={0.5} sx={{ mt: 0.25 }}>
                        <Typography variant="caption" color="text.secondary">
                          {item.body}
                        </Typography>
                        <Typography variant="caption" color="text.disabled">
                          {formatDateTimeIST(item.createdAt)}
                        </Typography>
                      </Stack>
                    }
                  />
                </ListItemButton>
              );
            })}
          </List>
        )}
      </Popover>

      <AppDialog
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        title="Notification Preferences"
        maxWidth="xs"
        actions={
          <>
            <Button onClick={() => setPrefsOpen(false)}>Cancel</Button>
            <Button
              variant="contained"
              disabled={savePrefsMutation.isPending || prefsQuery.isLoading}
              onClick={() => savePrefsMutation.mutate()}
            >
              {savePrefsMutation.isPending ? "Saving..." : "Save Preferences"}
            </Button>
          </>
        }
      >
        {prefsQuery.isLoading ? (
          <Box sx={{ py: 3, display: "flex", justifyContent: "center" }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <Stack spacing={1.5}>
            <FormControlLabel
              control={
                <Switch
                  checked={inAppEnabled}
                  onChange={(e) => setInAppEnabled(e.target.checked)}
                />
              }
              label="In-app notifications"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={emailEnabled}
                  onChange={(e) => setEmailEnabled(e.target.checked)}
                />
              }
              label="Email alerts"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={pushEnabled}
                  onChange={(e) => setPushEnabled(e.target.checked)}
                />
              }
              label="Push notifications"
            />
            <TextField
              label="Overdue Reminder Cadence (days)"
              type="number"
              value={reminderDays}
              onChange={(e) => setReminderDays(Number(e.target.value))}
              slotProps={{ htmlInput: { min: 1, max: 60 } }}
            />
          </Stack>
        )}
      </AppDialog>
    </>
  );
}
