"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { Controller, useForm } from "react-hook-form";
import { AppDialog } from "@/components/ui/AppDialog";
import {
  assignSubscriptionFormSchema,
  type AssignSubscriptionFormValues,
} from "@/features/admin/schemas/assignSubscriptionSchema";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatInr } from "@/lib/utils/currency";

export interface AssignSubscriptionDialogProps {
  open: boolean;
  onClose: () => void;
  ownerId: string | null;
  ownerName?: string;
}

export function AssignSubscriptionDialog({
  open,
  onClose,
  ownerId,
  ownerName,
}: AssignSubscriptionDialogProps) {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const plansQuery = useQuery({
    queryKey: ["subscriptions", "plans"],
    queryFn: () => adminService.listPlans(),
    enabled: open,
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssignSubscriptionFormValues>({
    resolver: zodResolver(assignSubscriptionFormSchema),
    defaultValues: {
      planId: "",
      state: "ACTIVE",
      startsAt: "",
      endsAt: "",
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: AssignSubscriptionFormValues) => {
      if (!ownerId) {
        throw new Error("Owner ID is required");
      }
      return adminService.assignOwnerSubscription(ownerId, {
        planId: values.planId,
        state: values.state,
        ...(values.startsAt
          ? { startsAt: new Date(`${values.startsAt}T00:00:00.000Z`).toISOString() }
          : {}),
        ...(values.endsAt
          ? { endsAt: new Date(`${values.endsAt}T23:59:59.000Z`).toISOString() }
          : {}),
      });
    },
    onSuccess: () => {
      enqueueSnackbar("Subscription assigned successfully", {
        variant: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "owners"] });
      reset();
      onClose();
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  const plans = plansQuery.data ?? [];

  return (
    <AppDialog
      open={open}
      onClose={mutation.isPending ? () => undefined : onClose}
      title="Assign Subscription"
      subtitle={ownerName ? `Owner: ${ownerName}` : undefined}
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
            form="assign-subscription-form"
            variant="contained"
            disabled={mutation.isPending || plansQuery.isLoading}
            startIcon={
              mutation.isPending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            {mutation.isPending ? "Assigning..." : "Assign Plan"}
          </Button>
        </>
      }
    >
      <Box
        id="assign-subscription-form"
        component="form"
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <Stack spacing={2.25}>
          {plansQuery.isError ? (
            <Alert severity="error">
              {parseApiError(plansQuery.error).message}
            </Alert>
          ) : null}

          <Controller
            name="planId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                select
                label="Subscription Plan"
                required
                error={Boolean(errors.planId)}
                helperText={errors.planId?.message}
                disabled={plansQuery.isLoading || mutation.isPending}
              >
                {plans.map((plan) => (
                  <MenuItem key={plan.id} value={plan.id}>
                    {plan.name} ({plan.code}) —{" "}
                    {plan.price ? formatInr(plan.price) : "Free"}
                  </MenuItem>
                ))}
              </TextField>
            )}
          />

          <Controller
            name="state"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                select
                label="Initial State"
                required
                error={Boolean(errors.state)}
                helperText={errors.state?.message}
                disabled={mutation.isPending}
              >
                <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                <MenuItem value="TRIAL">TRIAL</MenuItem>
              </TextField>
            )}
          />

          <Controller
            name="startsAt"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Start Date (Optional)"
                type="date"
                slotProps={{ inputLabel: { shrink: true } }}
                error={Boolean(errors.startsAt)}
                helperText={
                  errors.startsAt?.message ?? "Defaults to current date/time"
                }
                disabled={mutation.isPending}
              />
            )}
          />

          <Controller
            name="endsAt"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="End Date (Optional)"
                type="date"
                slotProps={{ inputLabel: { shrink: true } }}
                error={Boolean(errors.endsAt)}
                helperText={
                  errors.endsAt?.message ??
                  "Defaults to plan trial/billing interval"
                }
                disabled={mutation.isPending}
              />
            )}
          />
        </Stack>
      </Box>
    </AppDialog>
  );
}
