"use client";

import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { AppDialog } from "@/components/ui/AppDialog";
import { rbacService } from "@/features/rbac/services/rbacService";
import { usePermissions } from "@/hooks/usePermissions";
import { parseApiError } from "@/lib/api/apiError";
import type { AccessRoleSummary, PermissionCatalogItem } from "@/types/admin";

export interface RolePermissionsDialogProps {
  role: AccessRoleSummary | null;
  onClose: () => void;
  permissionsCatalog: readonly PermissionCatalogItem[];
}

export function RolePermissionsDialog({
  role,
  onClose,
  permissionsCatalog,
}: RolePermissionsDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [selectedCodes, setSelectedCodes] = useState<string[]>(
    () => role?.permissionCodes ?? []
  );

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionCatalogItem[]>();
    for (const perm of permissionsCatalog) {
      const list = groups.get(perm.module) ?? [];
      list.push(perm);
      groups.set(perm.module, list);
    }
    return [...groups.entries()];
  }, [permissionsCatalog]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!role) throw new Error("Role is required");
      return rbacService.replaceRolePermissions(role.id, selectedCodes);
    },
    onSuccess: () => {
      enqueueSnackbar("Role permissions updated", { variant: "success" });
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      onClose();
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const isReadOnly = Boolean(role?.isSystem);

  const toggleCode = (code: string) => {
    if (isReadOnly) return;
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  return (
    <AppDialog
      open={Boolean(role)}
      onClose={mutation.isPending ? () => undefined : onClose}
      title={role ? `Role Permissions: ${role.name}` : "Role Permissions"}
      subtitle={
        role
          ? `${role.accountRole} • ${role.isSystem ? "System Role (Read-Only)" : "Custom Role"}`
          : undefined
      }
      maxWidth="md"
      actions={
        <>
          <Button
            onClick={onClose}
            color="inherit"
            disabled={mutation.isPending}
          >
            Close
          </Button>
          {!isReadOnly ? (
            <Button
              variant="contained"
              onClick={() => mutation.mutate()}
              disabled={mutation.isPending}
              startIcon={
                mutation.isPending ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              {mutation.isPending ? "Saving..." : "Save Permissions"}
            </Button>
          ) : null}
        </>
      }
    >
      <Stack spacing={2}>
        {isReadOnly ? (
          <Alert severity="warning">
            Protected system roles cannot be modified. Create a custom role to
            customize permissions.
          </Alert>
        ) : null}

        <Typography variant="body2" color="text.secondary">
          {selectedCodes.length} of {permissionsCatalog.length} permissions
          assigned
        </Typography>

        <Stack spacing={1.5} sx={{ maxHeight: 380, overflowY: "auto", pr: 1 }}>
          {groupedPermissions.map(([moduleName, perms]) => (
            <Box
              key={moduleName}
              sx={{
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1.5,
                p: 1.5,
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontWeight: 700, textTransform: "uppercase" }}
              >
                {moduleName}
              </Typography>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                  gap: 0.5,
                  mt: 0.5,
                }}
              >
                {perms.map((perm) => {
                  const blockedEscalation =
                    role?.accountRole === "SUPER_ADMIN" &&
                    !hasPermission(perm.code);
                  return (
                    <FormControlLabel
                      key={perm.code}
                      control={
                        <Checkbox
                          size="small"
                          checked={selectedCodes.includes(perm.code)}
                          onChange={() => toggleCode(perm.code)}
                          disabled={
                            isReadOnly ||
                            mutation.isPending ||
                            blockedEscalation
                          }
                        />
                      }
                      label={<Typography variant="body2">{perm.code}</Typography>}
                    />
                  );
                })}
              </Box>
            </Box>
          ))}
        </Stack>
      </Stack>
    </AppDialog>
  );
}
