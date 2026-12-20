"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { Controller, useForm, useWatch } from "react-hook-form";
import { AppDialog } from "@/components/ui/AppDialog";
import {
  createRoleFormSchema,
  type CreateRoleFormValues,
} from "@/features/rbac/schemas/roleSchema";
import { rbacService } from "@/features/rbac/services/rbacService";
import { usePermissions } from "@/hooks/usePermissions";
import { parseApiError } from "@/lib/api/apiError";
import type { PermissionCatalogItem } from "@/types/admin";

export interface CreateRoleDialogProps {
  open: boolean;
  onClose: () => void;
  permissionsCatalog: readonly PermissionCatalogItem[];
}

export function CreateRoleDialog({
  open,
  onClose,
  permissionsCatalog,
}: CreateRoleDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateRoleFormValues>({
    resolver: zodResolver(createRoleFormSchema),
    defaultValues: {
      name: "",
      accountRole: "OWNER",
      description: "",
    },
  });

  const selectedAccountRole = useWatch({ control, name: "accountRole" });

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
    mutationFn: (values: CreateRoleFormValues) =>
      rbacService.createCustomRole({
        name: values.name,
        accountRole: values.accountRole,
        ...(values.description ? { description: values.description } : {}),
        permissionCodes: selectedCodes,
      }),
    onSuccess: () => {
      enqueueSnackbar("Custom role created successfully", {
        variant: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      setSelectedCodes([]);
      reset();
      onClose();
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const togglePermission = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code]
    );
  };

  return (
    <AppDialog
      open={open}
      onClose={mutation.isPending ? () => undefined : onClose}
      title="Create Custom Access Role"
      maxWidth="md"
      actions={
        <>
          <Button
            onClick={onClose}
            color="inherit"
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-role-form"
            variant="contained"
            disabled={mutation.isPending}
            startIcon={
              mutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            {mutation.isPending ? "Creating..." : "Create Role"}
          </Button>
        </>
      }
    >
      <Box
        id="create-role-form"
        component="form"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <Stack spacing={2.5}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Role Name"
                  placeholder="e.g. Support Verifier"
                  required
                  error={Boolean(errors.name)}
                  helperText={errors.name?.message}
                  disabled={mutation.isPending}
                />
              )}
            />
            <Controller
              name="accountRole"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  select
                  label="Account Category"
                  required
                  disabled={mutation.isPending}
                >
                  <MenuItem value="SUPER_ADMIN">SUPER_ADMIN</MenuItem>
                  <MenuItem value="OWNER">OWNER</MenuItem>
                  <MenuItem value="TENANT">TENANT</MenuItem>
                </TextField>
              )}
            />
          </Stack>

          <Controller
            name="description"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Description (Optional)"
                multiline
                minRows={2}
                error={Boolean(errors.description)}
                helperText={errors.description?.message}
                disabled={mutation.isPending}
              />
            )}
          />

          {selectedAccountRole === "SUPER_ADMIN" ? (
            <Alert severity="info">
              Anti-escalation rule: you can only grant permissions that your own{" "}
              <code>SUPER_ADMIN</code> session holds.
            </Alert>
          ) : null}

          <Stack spacing={1.5}>
            <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
              Permissions ({selectedCodes.length} selected)
            </Typography>
            <Stack spacing={1.5} sx={{ maxHeight: 320, overflowY: "auto", pr: 1 }}>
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
                        selectedAccountRole === "SUPER_ADMIN" &&
                        !hasPermission(perm.code);
                      return (
                        <FormControlLabel
                          key={perm.code}
                          control={
                            <Checkbox
                              size="small"
                              checked={selectedCodes.includes(perm.code)}
                              onChange={() => togglePermission(perm.code)}
                              disabled={
                                mutation.isPending || blockedEscalation
                              }
                            />
                          }
                          label={
                            <Typography variant="body2">
                              {perm.code}
                            </Typography>
                          }
                        />
                      );
                    })}
                  </Box>
                </Box>
              ))}
            </Stack>
          </Stack>
        </Stack>
      </Box>
    </AppDialog>
  );
}
