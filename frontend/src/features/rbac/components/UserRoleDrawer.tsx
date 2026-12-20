"use client";

import { useState } from "react";
import CloseIcon from "@mui/icons-material/Close";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { ErrorState } from "@/components/feedback/ErrorState";
import { LoadingState } from "@/components/feedback/LoadingState";
import { adminService } from "@/features/admin/services/adminService";
import { rbacService } from "@/features/rbac/services/rbacService";
import { parseApiError } from "@/lib/api/apiError";
import type { AccessRoleSummary } from "@/types/admin";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UserRoleDrawerProps {
  open: boolean;
  onClose: () => void;
  allRoles: readonly AccessRoleSummary[];
}

export function UserRoleDrawer({
  open,
  onClose,
  allRoles,
}: UserRoleDrawerProps) {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const [userIdInput, setUserIdInput] = useState("");
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [draftRoleIds, setDraftRoleIds] = useState<string[] | null>(null);

  const ownersQuery = useQuery({
    queryKey: ["admin", "owners", { page: 1, limit: 50 }],
    queryFn: () => adminService.listOwners({ page: 1, limit: 50 }),
    enabled: open,
  });

  const userRolesQuery = useQuery({
    queryKey: ["admin", "user-roles", activeUserId],
    queryFn: () => rbacService.getUserRoles(activeUserId as string),
    enabled: Boolean(activeUserId),
  });

  const selectedRoleIds =
    draftRoleIds ?? userRolesQuery.data?.roles.map((r) => r.id) ?? [];

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeUserId) throw new Error("User ID is required");
      return rbacService.replaceUserRoles(activeUserId, selectedRoleIds);
    },
    onSuccess: (updated) => {
      enqueueSnackbar("User role assignments updated", { variant: "success" });
      setDraftRoleIds(updated.roles.map((r) => r.id));
      void queryClient.invalidateQueries({
        queryKey: ["admin", "user-roles", activeUserId],
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const handleLoadUser = () => {
    const trimmed = userIdInput.trim();
    if (!UUID_REGEX.test(trimmed)) {
      enqueueSnackbar("Enter a valid User UUID", { variant: "warning" });
      return;
    }
    setDraftRoleIds(null);
    setActiveUserId(trimmed);
  };

  const compatibleRoles = userRolesQuery.data
    ? allRoles.filter(
        (role) => role.accountRole === userRolesQuery.data.accountRole && role.isActive
      )
    : [];

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: { width: { xs: "100%", sm: 500 }, p: 3 },
        },
      }}
    >
      <Stack spacing={2.5} sx={{ height: "100%" }}>
        <Stack
          direction="row"
          sx={{ justifyContent: "space-between", alignItems: "center" }}
        >
          <Typography variant="h6">User Role Assignment</Typography>
          <IconButton aria-label="Close drawer" onClick={onClose} size="small">
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>

        <Divider />

        <Stack spacing={2}>
          <TextField
            select
            label="Quick Select Owner (Optional)"
            value={
              ownersQuery.data?.items.some((o) => o.id === userIdInput)
                ? userIdInput
                : ""
            }
            onChange={(e) => {
              setUserIdInput(e.target.value);
              setDraftRoleIds(null);
              setActiveUserId(e.target.value);
            }}
          >
            {(ownersQuery.data?.items ?? []).map((owner) => (
              <MenuItem key={owner.id} value={owner.id}>
                {owner.name} ({owner.mobile_no})
              </MenuItem>
            ))}
          </TextField>

          <Stack direction="row" spacing={1}>
            <TextField
              label="User UUID"
              placeholder="Paste any SUPER_ADMIN, OWNER, or TENANT UUID"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
            />
            <Button variant="outlined" onClick={handleLoadUser}>
              Load
            </Button>
          </Stack>
        </Stack>

        {userRolesQuery.isLoading ? (
          <LoadingState message="Loading user roles..." />
        ) : userRolesQuery.isError ? (
          <ErrorState
            message={parseApiError(userRolesQuery.error).message}
          />
        ) : userRolesQuery.data ? (
          <Stack spacing={2} sx={{ overflowY: "auto", flexGrow: 1 }}>
            <Alert severity="info">
              Account Category: <strong>{userRolesQuery.data.accountRole}</strong>.
              Only active roles matching this category can be assigned.
            </Alert>

            <Stack spacing={0.5}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Assignable Roles ({compatibleRoles.length})
              </Typography>
              {compatibleRoles.map((role) => (
                <FormControlLabel
                  key={role.id}
                  control={
                    <Checkbox
                      checked={selectedRoleIds.includes(role.id)}
                      onChange={() =>
                        setDraftRoleIds((prev) => {
                          const current = prev ?? selectedRoleIds;
                          return current.includes(role.id)
                            ? current.filter((id) => id !== role.id)
                            : [...current, role.id];
                        })
                      }
                      disabled={saveMutation.isPending}
                    />
                  }
                  label={`${role.name}${role.isSystem ? " (System)" : ""}`}
                />
              ))}
            </Stack>

            <Box>
              <Button
                variant="contained"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                startIcon={
                  saveMutation.isPending ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : undefined
                }
              >
                {saveMutation.isPending ? "Saving..." : "Save Role Assignments"}
              </Button>
            </Box>

            <Divider />

            <Stack spacing={1}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Effective Permissions (
                {userRolesQuery.data.effectivePermissions.length})
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                {userRolesQuery.data.effectivePermissions.map((code) => (
                  <Chip key={code} label={code} size="small" variant="outlined" />
                ))}
              </Stack>
            </Stack>
          </Stack>
        ) : null}
      </Stack>
    </Drawer>
  );
}
