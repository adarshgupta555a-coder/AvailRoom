"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import { Controller, useForm } from "react-hook-form";
import { AppDialog } from "@/components/ui/AppDialog";
import {
  rejectPaymentFormSchema,
  type RejectPaymentFormValues,
} from "@/features/subscriptions/schemas/verifyPaymentSchema";

export interface RejectPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (rejectionReason: string) => void;
  isLoading?: boolean;
  amountLabel?: string;
}

export function RejectPaymentDialog({
  open,
  onClose,
  onSubmit,
  isLoading = false,
  amountLabel,
}: RejectPaymentDialogProps) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RejectPaymentFormValues>({
    resolver: zodResolver(rejectPaymentFormSchema),
    defaultValues: {
      rejectionReason: "",
    },
  });

  const handleClose = () => {
    if (isLoading) return;
    reset();
    onClose();
  };

  const handleFormSubmit = (values: RejectPaymentFormValues) => {
    onSubmit(values.rejectionReason);
    reset();
  };

  return (
    <AppDialog
      open={open}
      onClose={handleClose}
      title="Reject Subscription Payment"
      subtitle={amountLabel ? `Amount: ${amountLabel}` : undefined}
      actions={
        <>
          <Button onClick={handleClose} color="inherit" disabled={isLoading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="reject-payment-form"
            variant="contained"
            color="error"
            disabled={isLoading}
            startIcon={
              isLoading ? <CircularProgress size={16} color="inherit" /> : undefined
            }
          >
            {isLoading ? "Rejecting..." : "Reject Payment"}
          </Button>
        </>
      }
    >
      <Box
        id="reject-payment-form"
        component="form"
        onSubmit={handleSubmit(handleFormSubmit)}
        noValidate
      >
        <Controller
          name="rejectionReason"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Rejection Reason"
              placeholder="e.g. UTR reference not found in bank statement"
              multiline
              minRows={3}
              required
              autoFocus
              error={Boolean(errors.rejectionReason)}
              helperText={errors.rejectionReason?.message}
              disabled={isLoading}
            />
          )}
        />
      </Box>
    </AppDialog>
  );
}
