"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useMutation } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AppDialog } from "@/components/ui/AppDialog";
import { authService } from "@/features/auth/services/authService";
import { parseApiError } from "@/lib/api/apiError";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .max(128),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match",
    path: ["confirmPassword"],
  });

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordDialog({
  open,
  onClose,
}: ChangePasswordDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: ChangePasswordValues) =>
      authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: (res) => {
      enqueueSnackbar(res.message, { variant: "success" });
      reset();
      setFormError(null);
      onClose();
    },
    onError: (err) => {
      setFormError(parseApiError(err).message);
    },
  });

  const handleClose = () => {
    reset();
    setFormError(null);
    onClose();
  };

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title="Change Password"
      maxWidth="xs"
      actions={
        <>
          <Button variant="outlined" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="contained"
            type="submit"
            form="change-password-form"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Updating..." : "Update Password"}
          </Button>
        </>
      }
    >
      <Stack
        id="change-password-form"
        component="form"
        spacing={2}
        onSubmit={handleSubmit((values) => {
          setFormError(null);
          mutation.mutate(values);
        })}
        noValidate
      >
        {formError ? <Alert severity="error">{formError}</Alert> : null}

        <Controller
          name="currentPassword"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Current Password"
              type="password"
              autoComplete="current-password"
              required
              error={Boolean(errors.currentPassword)}
              helperText={errors.currentPassword?.message}
              disabled={mutation.isPending}
            />
          )}
        />

        <Controller
          name="newPassword"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="New Password"
              type="password"
              autoComplete="new-password"
              required
              error={Boolean(errors.newPassword)}
              helperText={errors.newPassword?.message}
              disabled={mutation.isPending}
            />
          )}
        />

        <Controller
          name="confirmPassword"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              required
              error={Boolean(errors.confirmPassword)}
              helperText={errors.confirmPassword?.message}
              disabled={mutation.isPending}
            />
          )}
        />
      </Stack>
    </AppDialog>
  );
}
