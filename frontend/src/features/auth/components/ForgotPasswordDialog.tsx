"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AppDialog } from "@/components/ui/AppDialog";
import { authService } from "@/features/auth/services/authService";
import { parseApiError } from "@/lib/api/apiError";

const requestResetSchema = z.object({
  identifier: z.string().trim().min(1, "Email or mobile number is required"),
});

const confirmResetSchema = z.object({
  token: z.string().trim().min(16, "Valid reset token is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export interface ForgotPasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ForgotPasswordDialog({
  open,
  onClose,
}: ForgotPasswordDialogProps) {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestForm = useForm<z.infer<typeof requestResetSchema>>({
    resolver: zodResolver(requestResetSchema),
    defaultValues: { identifier: "" },
  });

  const resetForm = useForm<z.infer<typeof confirmResetSchema>>({
    resolver: zodResolver(confirmResetSchema),
    defaultValues: { token: "", newPassword: "" },
  });

  const handleClose = () => {
    setStep("request");
    setStatusMessage(null);
    setErrorMessage(null);
    requestForm.reset();
    resetForm.reset();
    onClose();
  };

  const onRequestSubmit = async (
    values: z.infer<typeof requestResetSchema>
  ) => {
    setErrorMessage(null);
    try {
      const res = await authService.forgotPassword(values);
      setStatusMessage(res.message);
      setStep("reset");
    } catch (err) {
      setErrorMessage(parseApiError(err).message);
    }
  };

  const onResetSubmit = async (values: z.infer<typeof confirmResetSchema>) => {
    setErrorMessage(null);
    try {
      const res = await authService.resetPassword(values);
      setStatusMessage(res.message);
      setStep("done");
    } catch (err) {
      setErrorMessage(parseApiError(err).message);
    }
  };

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title="Reset Password"
      maxWidth="xs"
      actions={
        step === "done" ? (
          <Button variant="contained" onClick={handleClose}>
            Back to Sign In
          </Button>
        ) : step === "request" ? (
          <>
            <Button variant="outlined" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              variant="contained"
              type="submit"
              form="forgot-request-form"
              disabled={requestForm.formState.isSubmitting}
            >
              {requestForm.formState.isSubmitting
                ? "Sending..."
                : "Send Reset Token"}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outlined" onClick={() => setStep("request")}>
              Back
            </Button>
            <Button
              variant="contained"
              type="submit"
              form="forgot-reset-form"
              disabled={resetForm.formState.isSubmitting}
            >
              {resetForm.formState.isSubmitting
                ? "Resetting..."
                : "Reset Password"}
            </Button>
          </>
        )
      }
    >
      {step === "done" ? (
        <Alert severity="success">
          {statusMessage ?? "Password has been reset. You can now sign in."}
        </Alert>
      ) : step === "request" ? (
        <Stack
          id="forgot-request-form"
          component="form"
          spacing={2}
          onSubmit={requestForm.handleSubmit(onRequestSubmit)}
          noValidate
        >
          <Typography variant="body2" color="text.secondary">
            Enter your administrator email or mobile number to request a
            password reset token.
          </Typography>
          {errorMessage ? <Alert severity="error">{errorMessage}</Alert> : null}
          <Controller
            name="identifier"
            control={requestForm.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Email or Mobile Number"
                required
                error={Boolean(requestForm.formState.errors.identifier)}
                helperText={requestForm.formState.errors.identifier?.message}
                disabled={requestForm.formState.isSubmitting}
              />
            )}
          />
          <Button
            variant="text"
            size="small"
            onClick={() => setStep("reset")}
            sx={{ alignSelf: "flex-start", px: 0 }}
          >
            Already have a reset token?
          </Button>
        </Stack>
      ) : (
        <Stack
          id="forgot-reset-form"
          component="form"
          spacing={2}
          onSubmit={resetForm.handleSubmit(onResetSubmit)}
          noValidate
        >
          {statusMessage ? (
            <Alert severity="info">{statusMessage}</Alert>
          ) : null}
          {errorMessage ? <Alert severity="error">{errorMessage}</Alert> : null}
          <Controller
            name="token"
            control={resetForm.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Reset Token"
                required
                error={Boolean(resetForm.formState.errors.token)}
                helperText={resetForm.formState.errors.token?.message}
                disabled={resetForm.formState.isSubmitting}
              />
            )}
          />
          <Controller
            name="newPassword"
            control={resetForm.control}
            render={({ field }) => (
              <TextField
                {...field}
                label="New Password"
                type="password"
                required
                error={Boolean(resetForm.formState.errors.newPassword)}
                helperText={resetForm.formState.errors.newPassword?.message}
                disabled={resetForm.formState.isSubmitting}
              />
            )}
          />
        </Stack>
      )}
    </AppDialog>
  );
}
