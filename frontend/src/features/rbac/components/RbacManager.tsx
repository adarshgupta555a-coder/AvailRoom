"use client";

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import type { GridColDef } from "@mui/x-data-grid";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { ErrorState } from "@/components/feedback/ErrorState";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppDataGrid } from "@/components/ui/AppDataGrid";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatusChip } from "@/components/ui/StatusChip";
import { CreateRoleDialog } from "@/features/rbac/components/CreateRoleDialog";
import { RolePermissionsDialog } from "@/features/rbac/components/RolePermissionsDialog";
import { UserRoleDrawer } from "@/features/rbac/components/UserRoleDrawer";
import { rbacService } from "@/features/rbac/services/rbacService";
import { parseApiError } from "@/lib/api/apiError";
import { PERMISSIONS } from "@/lib/constants/roles";
import type { AccessRoleSummary } from "@/types/admin";
import type { Roles } from "@/types/auth";

export function RbacManager() {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const [accountRoleFilter, setAccountRoleFilter] = useState<"ALL" | Roles>(
    "ALL"
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [userDrawerOpen, setUserDrawerOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AccessRoleSummary | null>(
    null
  );
  const [disableTarget, setDisableTarget] = useState<AccessRoleSummary | null>(
    null
  );

  const permissionsQuery = useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: () => rbacService.listPermissions(),
  });

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles", { accountRole: accountRoleFilter }],
    queryFn: () =>
      rbacService.listRoles({
        ...(accountRoleFilter !== "ALL"
          ? { accountRole: accountRoleFilter }
          : {}),
        includeSystem: "true",
      }),
  });

  const disableMutation = useMutation({
    mutationFn: (roleId: string) => rbacService.disableCustomRole(roleId),
    onSuccess: () => {
      enqueueSnackbar("Custom role disabled", { variant: "success" });
      setDisableTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const columns: GridColDef<AccessRoleSummary>[] = [
    { field: "name", headerName: "Role Name", flex: 1, minWidth: 160 },
    { field: "accountRole", headerName: "Category", width: 135 },
    {
      field: "isSystem",
      headerName: "Type",
      width: 120,
      renderCell: (params) => (
        <StatusChip
          status={params.row.isSystem ? "CREATE" : "ACTIVE"}
          label={params.row.isSystem ? "SYSTEM" : "CUSTOM"}
        />
      ),
    },
    {
      field: "isActive",
      headerName: "Status",
      width: 110,
      renderCell: (params) => (
        <StatusChip
          status={params.row.isActive ? "ACTIVE" : "CANCELLED"}
          label={params.row.isActive ? "ACTIVE" : "DISABLED"}
        />
      ),
    },
    {
      field: "permissionCount",
      headerName: "Permissions",
      width: 110,
      valueGetter: (_value, row) => row.permissionCodes.length,
    },
    {
      field: "assignedUserCount",
      headerName: "Users",
      width: 90,
      type: "number",
    },
    {
      field: "actions",
      headerName: "Actions",
      width: 220,
      sortable: false,
      renderCell: (params) => (
        <Stack direction="row" spacing={1}>
          <Button size="small" onClick={() => setSelectedRole(params.row)}>
            {params.row.isSystem ? "View Perms" : "Edit Perms"}
          </Button>
          {!params.row.isSystem && params.row.isActive ? (
            <Button
              size="small"
              color="error"
              onClick={() => setDisableTarget(params.row)}
            >
              Disable
            </Button>
          ) : null}
        </Stack>
      ),
    },
  ];

  const roles = rolesQuery.data ?? [];
  const permissionsCatalog = permissionsQuery.data ?? [];

  return (
    <PermissionGuard permission={PERMISSIONS.RBAC_MANAGE}>
      <Stack spacing={3}>
        <PageHeader
          title="Roles & RBAC Management"
          subtitle="Inspect system roles, create custom access roles, manage permissions, and assign user roles."
          actions={
            <>
              <Button
                variant="outlined"
                size="small"
                startIcon={<RefreshOutlinedIcon />}
                onClick={() => {
                  void rolesQuery.refetch();
                  void permissionsQuery.refetch();
                }}
                disabled={rolesQuery.isFetching}
              >
                Refresh
              </Button>
              <Button
                variant="outlined"
                startIcon={<ManageAccountsOutlinedIcon />}
                onClick={() => setUserDrawerOpen(true)}
              >
                Assign User Roles
              </Button>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setCreateOpen(true)}
              >
                New Custom Role
              </Button>
            </>
          }
        />

        <Stack direction="row" spacing={2}>
          <TextField
            select
            label="Filter by Category"
            value={accountRoleFilter}
            onChange={(e) =>
              setAccountRoleFilter(e.target.value as "ALL" | Roles)
            }
            sx={{ width: { xs: "100%", sm: 220 } }}
          >
            <MenuItem value="ALL">All Categories</MenuItem>
            <MenuItem value="SUPER_ADMIN">SUPER_ADMIN</MenuItem>
            <MenuItem value="OWNER">OWNER</MenuItem>
            <MenuItem value="TENANT">TENANT</MenuItem>
          </TextField>
        </Stack>

        {rolesQuery.isError || permissionsQuery.isError ? (
          <ErrorState
            title="Unable to load RBAC roles"
            message={
              parseApiError(rolesQuery.error ?? permissionsQuery.error).message
            }
            actionLabel="Retry"
            onAction={() => {
              void rolesQuery.refetch();
              void permissionsQuery.refetch();
            }}
          />
        ) : (
          <AppDataGrid
            rows={roles}
            columns={columns}
            loading={rolesQuery.isLoading || permissionsQuery.isLoading}
          />
        )}

        <CreateRoleDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          permissionsCatalog={permissionsCatalog}
        />

        <RolePermissionsDialog
          key={selectedRole?.id ?? "none"}
          role={selectedRole}
          onClose={() => setSelectedRole(null)}
          permissionsCatalog={permissionsCatalog}
        />

        <UserRoleDrawer
          open={userDrawerOpen}
          onClose={() => setUserDrawerOpen(false)}
          allRoles={roles}
        />

        <ConfirmDialog
          open={Boolean(disableTarget)}
          onClose={() => setDisableTarget(null)}
          onConfirm={() => {
            if (disableTarget) disableMutation.mutate(disableTarget.id);
          }}
          title="Disable Custom Role"
          message={
            disableTarget
              ? `Disable custom role "${disableTarget.name}"? Assigned users will lose permissions granted only by this role.`
              : ""
          }
          confirmLabel="Disable Role"
          confirmColor="error"
          isLoading={disableMutation.isPending}
        />
      </Stack>
    </PermissionGuard>
  );
}
