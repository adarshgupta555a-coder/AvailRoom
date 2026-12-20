"use client";

import { useState } from "react";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import FormControlLabel from "@mui/material/FormControlLabel";
import Grid from "@mui/material/Grid";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSnackbar } from "notistack";
import { ErrorState } from "@/components/feedback/ErrorState";
import { AppDialog } from "@/components/ui/AppDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusChip } from "@/components/ui/StatusChip";
import { jobService } from "@/features/dashboard/services/jobService";
import { parseApiError } from "@/lib/api/apiError";
import { formatDateTimeIST } from "@/lib/utils/date";
import type { JobExecutionRecord, JobExecutionStatus } from "@/types/admin";

type JobType =
  | "monthly-billing"
  | "overdue-reminders"
  | "subscription-automation";

const JOB_LABELS: Record<JobType, { title: string; description: string }> = {
  "monthly-billing": {
    title: "Run Monthly Billing Job",
    description:
      "Generates idempotent monthly invoices for eligible active tenancies.",
  },
  "overdue-reminders": {
    title: "Run Overdue Reminders Job",
    description:
      "Evaluates overdue issued invoices and dispatches reminder notifications.",
  },
  "subscription-automation": {
    title: "Run Subscription Automation Job",
    description:
      "Processes TRIAL / ACTIVE / GRACE / EXPIRED subscription transitions.",
  },
};

function formatSummaryLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getSummaryEntries(summary: unknown): Array<[string, unknown]> {
  if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
    return [];
  }
  return Object.entries(summary as Record<string, unknown>);
}

export interface JobsMonitorCardProps {
  canManageJobs: boolean;
}

export function JobsMonitorCard({ canManageJobs }: JobsMonitorCardProps) {
  const { enqueueSnackbar } = useSnackbar();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<"ALL" | JobExecutionStatus>(
    "ALL"
  );
  const [confirmJob, setConfirmJob] = useState<JobType | null>(null);
  const [selectedExecution, setSelectedExecution] =
    useState<JobExecutionRecord | null>(null);

  const now = new Date();
  const [billingYear, setBillingYear] = useState<string>(
    String(now.getFullYear())
  );
  const [billingMonth, setBillingMonth] = useState<string>(
    String(now.getMonth() + 1)
  );
  const [autoIssue, setAutoIssue] = useState(true);
  const [asOfDate, setAsOfDate] = useState("");
  const [notifyWithinDays, setNotifyWithinDays] = useState("7");

  const jobsQuery = useQuery({
    queryKey: [
      "admin",
      "jobs",
      "executions",
      { status: statusFilter === "ALL" ? undefined : statusFilter, page: 1, limit: 8 },
    ],
    queryFn: () =>
      jobService.listExecutions({
        ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
        page: 1,
        limit: 8,
      }),
    enabled: canManageJobs,
  });

  const runJobMutation = useMutation({
    mutationFn: async (job: JobType) => {
      if (job === "monthly-billing") {
        const y = Number(billingYear);
        const m = Number(billingMonth);
        return jobService.runMonthlyBilling({
          ...(Number.isInteger(y) && y >= 2000 ? { billingYear: y } : {}),
          ...(Number.isInteger(m) && m >= 1 && m <= 12
            ? { billingMonth: m }
            : {}),
          autoIssue,
        });
      }
      if (job === "overdue-reminders") {
        return jobService.runOverdueReminders({
          ...(asOfDate ? { asOfDate } : {}),
        });
      }
      const days = Number(notifyWithinDays);
      return jobService.runSubscriptionAutomation({
        ...(Number.isInteger(days) && days >= 1 ? { notifyWithinDays: days } : {}),
      });
    },
    onSuccess: () => {
      enqueueSnackbar("Background job executed successfully", {
        variant: "success",
      });
      setConfirmJob(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] });
    },
    onError: (error) => {
      enqueueSnackbar(parseApiError(error).message, { variant: "error" });
    },
  });

  return (
    <>
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={1.5}
              sx={{
                justifyContent: "space-between",
                alignItems: { xs: "flex-start", md: "center" },
              }}
            >
              <Stack spacing={0.25}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Background Automation Jobs
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Monitor execution health and trigger idempotent automation runs.
                </Typography>
              </Stack>

              {canManageJobs ? (
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: "wrap", alignItems: "center" }}
                >
                  <TextField
                    select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(
                        e.target.value as "ALL" | JobExecutionStatus
                      )
                    }
                    sx={{ width: 130 }}
                  >
                    <MenuItem value="ALL">All Status</MenuItem>
                    <MenuItem value="SUCCEEDED">Succeeded</MenuItem>
                    <MenuItem value="FAILED">Failed</MenuItem>
                    <MenuItem value="RUNNING">Running</MenuItem>
                    <MenuItem value="SKIPPED">Skipped</MenuItem>
                  </TextField>

                  <Tooltip title="Refresh executions">
                    <IconButton
                      size="small"
                      aria-label="Refresh job executions"
                      onClick={() => void jobsQuery.refetch()}
                      disabled={jobsQuery.isFetching}
                    >
                      <RefreshOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>

                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PlayArrowOutlinedIcon />}
                    onClick={() => setConfirmJob("monthly-billing")}
                  >
                    Monthly Billing
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PlayArrowOutlinedIcon />}
                    onClick={() => setConfirmJob("overdue-reminders")}
                  >
                    Overdue Reminders
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PlayArrowOutlinedIcon />}
                    onClick={() => setConfirmJob("subscription-automation")}
                  >
                    Subscription Sync
                  </Button>
                </Stack>
              ) : null}
            </Stack>

            {!canManageJobs ? (
              <Alert severity="info">
                Background job history and manual triggers require the{" "}
                <code>jobs.manage</code> permission.
              </Alert>
            ) : jobsQuery.isError ? (
              <ErrorState
                message={parseApiError(jobsQuery.error).message}
                actionLabel="Retry"
                onAction={() => void jobsQuery.refetch()}
              />
            ) : (jobsQuery.data?.items.length ?? 0) === 0 ? (
              <EmptyState
                title="No job executions recorded"
                description="Triggered or scheduled background job runs will appear here."
              />
            ) : (
              <Box sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Job Name</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Attempts</TableCell>
                      <TableCell>Started (IST)</TableCell>
                      <TableCell>Finished (IST)</TableCell>
                      <TableCell align="right">Details</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {jobsQuery.data?.items.map((job) => (
                      <TableRow
                        key={job.id}
                        hover
                        onClick={() => setSelectedExecution(job)}
                        sx={{ cursor: "pointer" }}
                      >
                        <TableCell sx={{ fontWeight: 500 }}>
                          {job.jobName}
                        </TableCell>
                        <TableCell>
                          <StatusChip status={job.status} />
                        </TableCell>
                        <TableCell>{job.attempts}</TableCell>
                        <TableCell>{formatDateTimeIST(job.startedAt)}</TableCell>
                        <TableCell>
                          {job.finishedAt
                            ? formatDateTimeIST(job.finishedAt)
                            : "—"}
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedExecution(job);
                            }}
                          >
                            Inspect
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}
          </Stack>
        </CardContent>
      </Card>

      <AppDialog
        open={Boolean(confirmJob)}
        onClose={() => setConfirmJob(null)}
        title={confirmJob ? JOB_LABELS[confirmJob].title : ""}
        maxWidth="xs"
        actions={
          <>
            <Button onClick={() => setConfirmJob(null)}>Cancel</Button>
            <Button
              variant="contained"
              disabled={runJobMutation.isPending}
              onClick={() => {
                if (confirmJob) runJobMutation.mutate(confirmJob);
              }}
            >
              {runJobMutation.isPending ? "Running..." : "Run Job"}
            </Button>
          </>
        }
      >
        {confirmJob ? (
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              {JOB_LABELS[confirmJob].description}
            </Typography>

            {confirmJob === "monthly-billing" ? (
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1.5}>
                  <TextField
                    label="Year"
                    type="number"
                    value={billingYear}
                    onChange={(e) => setBillingYear(e.target.value)}
                  />
                  <TextField
                    label="Month (1-12)"
                    type="number"
                    value={billingMonth}
                    onChange={(e) => setBillingMonth(e.target.value)}
                    slotProps={{ htmlInput: { min: 1, max: 12 } }}
                  />
                </Stack>
                <FormControlLabel
                  control={
                    <Switch
                      checked={autoIssue}
                      onChange={(e) => setAutoIssue(e.target.checked)}
                    />
                  }
                  label="Auto-issue generated invoices"
                />
              </Stack>
            ) : null}

            {confirmJob === "overdue-reminders" ? (
              <TextField
                label="As-of Date (Optional)"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            ) : null}

            {confirmJob === "subscription-automation" ? (
              <TextField
                label="Notify Within Days"
                type="number"
                value={notifyWithinDays}
                onChange={(e) => setNotifyWithinDays(e.target.value)}
                slotProps={{ htmlInput: { min: 1, max: 30 } }}
              />
            ) : null}
          </Stack>
        ) : null}
      </AppDialog>

      <AppDialog
        open={Boolean(selectedExecution)}
        onClose={() => setSelectedExecution(null)}
        title={
          selectedExecution
            ? formatSummaryLabel(selectedExecution.jobName)
            : ""
        }
        maxWidth="sm"
        actions={
          <Button variant="contained" onClick={() => setSelectedExecution(null)}>
            Close
          </Button>
        }
      >
        {selectedExecution ? (
          <Stack spacing={2.5}>
            <Card variant="outlined">
              <CardContent sx={{ p: 2 }}>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">
                      Status
                    </Typography>
                    <Box sx={{ mt: 0.5 }}>
                      <StatusChip status={selectedExecution.status} />
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography variant="caption" color="text.secondary">
                      Attempts
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        mt: 0.5,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {selectedExecution.attempts}
                    </Typography>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography variant="caption" color="text.secondary">
                      Started (IST)
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ mt: 0.5, fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatDateTimeIST(selectedExecution.startedAt)}
                    </Typography>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {selectedExecution.error ? (
              <Alert severity="error">{selectedExecution.error}</Alert>
            ) : null}

            <Card variant="outlined">
              <Box
                sx={{
                  px: 2,
                  py: 1.25,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  bgcolor: "#f8fafc",
                }}
              >
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  Execution Summary
                </Typography>
              </Box>
              {getSummaryEntries(selectedExecution.summary).length === 0 ? (
                <Box sx={{ p: 3 }}>
                  <EmptyState
                    title="No summary metrics"
                    description="This job run did not record summary counters."
                  />
                </Box>
              ) : (
                <Table size="small">
                  <TableBody>
                    {getSummaryEntries(selectedExecution.summary).map(
                      ([key, val]) => (
                        <TableRow key={key}>
                          <TableCell sx={{ fontWeight: 600, width: "55%" }}>
                            {formatSummaryLabel(key)}
                          </TableCell>
                          <TableCell sx={{ fontVariantNumeric: "tabular-nums" }}>
                            {typeof val === "boolean" ? (
                              <StatusChip
                                status={val ? "ACTIVE" : "CANCELLED"}
                                label={val ? "Yes" : "No"}
                              />
                            ) : val === null || val === undefined ? (
                              "—"
                            ) : typeof val === "object" ? (
                              Array.isArray(val) ? `${val.length} items` : "—"
                            ) : (
                              String(val)
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    )}
                  </TableBody>
                </Table>
              )}
            </Card>
          </Stack>
        ) : null}
      </AppDialog>
    </>
  );
}
