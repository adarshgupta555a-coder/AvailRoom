"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { Controller, useForm } from "react-hook-form";
import {
  assignSubscriptionSchema,
  type AssignSubscriptionFormValues,
} from "@/features/admin/schemas/assignSubscriptionSchema";
import { adminService } from "@/features/admin/services/adminService";
import { parseApiError } from "@/lib/api/apiError";
import { formatInr } from "@/lib/utils/format";

export interface AssignSubscriptionDialogProps {
  open: boolean;
  ownerId: string | null;
  ownerName: string;
  onClose: () => void;
}

export function AssignSubscriptionDialog({
  open,
  ownerId,
  ownerName,
  onClose,
}: AssignSubscriptionDialogProps) {
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();

  const plansQuery = useQuery({
    queryKey: ["admin", "plans"],
    queryFn: () => adminService.listPlans(),
    enabled: open,
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AssignSubscriptionFormValues>({
    resolver: zodResolver(assignSubscriptionSchema),
    defaultValues: {
      planId: "",
      state: "ACTIVE",
      startsAtDate: "",
      endsAtDate: "",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        planId: plansQuery.data?.[0]?.id ?? "",
        state: "ACTIVE",
        startsAtDate: "",
        endsAtDate: "",
      });
    }
  }, [open, plansQuery.data, reset]);

  const mutation = useMutation({
    mutationFn: async (values: AssignSubscriptionFormValues) => {
      if (!ownerId) throw new Error("Missing ownerId");
      return adminService.assignOwnerSubscription(ownerId, {
        planId: values.planId,
        state: values.state,
        ...(values.startsAtDate
          ? { startsAt: `${values.startsAtDate}T00:00:00.000Z` }
          : {}),
        ...(values.endsAtDate
          ? { endsAt: `${values.endsAtDate}T23:59:59.000Z` }
          : {}),
      });
    },
    onSuccess: async () => {
      enqueueSnackbar(`Subscription assigned to ${ownerName}`, {
        variant: "success",
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "owners"] }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "owner", ownerId],
        }),
      ]);
      onClose();
    },
    onError: (err) => {
      enqueueSnackbar(parseApiError(err).message, { variant: "error" });
    },
  });

  const onSubmit = (values: AssignSubscriptionFormValues) => {
    mutation.mutate(values);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Assign Subscription — {ownerName}</DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 0.5 }}>
            {plansQuery.isError ? (
              <Alert severity="error">
                {parseApiError(plansQuery.error).message}
              </Alert>
            ) : null}

            <FormControl fullWidth error={Boolean(errors.planId)}>
              <InputLabel id="assign-plan-label">Plan</InputLabel>
              <Controller
                name="planId"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    labelId="assign-plan-label"
                    label="Plan"
                    disabled={plansQuery.isLoading}
                  >
                    {(plansQuery.data ?? []).map((plan) => (
                      <MenuItem key={plan.id} value={plan.id}>
                        {plan.name} ({plan.tier}
                        {plan.price ? ` · ${formatInr(plan.price)}` : ""})
                      </MenuItem>
                    ))}
                  </Select>
                )}
              />
              {errors.planId ? (
                <FormHelperText>{errors.planId.message}</FormHelperText>
              ) : null}
            </FormControl>

            <FormControl fullWidth error={Boolean(errors.state)}>
              <InputLabel id="assign-state-label">State</InputLabel>
              <Controller
                name="state"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    labelId="assign-state-label"
                    label="State"
                  >
                    <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                    <MenuItem value="TRIAL">TRIAL</MenuItem>
                  </Select>
                )}
              />
              {errors.state ? (
                <FormHelperText>{errors.state.message}</FormHelperText>
              ) : null}
            </FormControl>

            <Controller
              name="startsAtDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="date"
                  label="Start Date (optional)"
                  slotProps={{ inputLabel: { shrink: true } }}
                  error={Boolean(errors.startsAtDate)}
                  helperText={errors.startsAtDate?.message}
                  fullWidth
                />
              )}
            />

            <Controller
              name="endsAtDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  type="date"
                  label="End Date (optional)"
                  slotProps={{ inputLabel: { shrink: true } }}
                  error={Boolean(errors.endsAtDate)}
                  helperText={errors.endsAtDate?.message}
                  fullWidth
                />
              )}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={mutation.isPending || plansQuery.isLoading}
          >
            {mutation.isPending ? "Assigning..." : "Assign Plan"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
