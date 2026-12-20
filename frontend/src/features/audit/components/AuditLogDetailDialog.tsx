"use client";

import { useMemo } from "react";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import { alpha } from "@mui/material/styles";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { AppDialog } from "@/components/ui/AppDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusChip } from "@/components/ui/StatusChip";
import { formatDateTimeIST } from "@/lib/utils/date";
import type { AuditLogRecord } from "@/types/admin";

export interface AuditLogDetailDialogProps {
  log: AuditLogRecord | null;
  onClose: () => void;
}

const NOISY_INTERNAL_KEYS = new Set([
  "id",
  "userId",
  "ownerId",
  "actorId",
  "subscriptionId",
  "requestedPlanId",
  "verifiedById",
  "createdAt",
  "updatedAt",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatFieldLabel(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function flattenObject(
  input: unknown,
  prefix = ""
): Record<string, unknown> {
  if (!isPlainObject(input)) {
    return prefix ? { [prefix]: input } : {};
  }
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    const nextKey = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(val) && Object.keys(val).length > 0) {
      Object.assign(result, flattenObject(val, nextKey));
    } else {
      result[nextKey] = val;
    }
  }
  return result;
}

function renderReadableValue(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return (
      <Typography variant="body2" color="text.disabled">
        —
      </Typography>
    );
  }
  if (value === "[REDACTED]") {
    return (
      <Chip
        size="small"
        icon={<LockOutlinedIcon sx={{ fontSize: "13px !important" }} />}
        label="REDACTED"
        variant="outlined"
        sx={{
          height: 22,
          fontSize: "0.7rem",
          fontWeight: 600,
          color: "text.secondary",
          bgcolor: "rgba(100, 116, 139, 0.08)",
        }}
      />
    );
  }
  if (typeof value === "boolean") {
    return (
      <StatusChip
        status={value ? "ACTIVE" : "CANCELLED"}
        label={value ? "Yes" : "No"}
      />
    );
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return (
        <Typography variant="body2" color="text.disabled">
          None
        </Typography>
      );
    }
    return (
      <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap" }}>
        {value.map((item, idx) => (
          <Chip
            key={idx}
            size="small"
            label={typeof item === "object" ? JSON.stringify(item) : String(item)}
            variant="outlined"
            sx={{ height: 22, fontSize: "0.72rem" }}
          />
        ))}
      </Stack>
    );
  }
  if (typeof value === "string") {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
      return (
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>
          {formatDateTimeIST(value)}
        </Typography>
      );
    }
    return (
      <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
        {value}
      </Typography>
    );
  }
  if (typeof value === "number") {
    return (
      <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>
        {value}
      </Typography>
    );
  }
  return (
    <Typography variant="body2" sx={{ wordBreak: "break-word" }}>
      {String(value)}
    </Typography>
  );
}

export function AuditLogDetailDialog({
  log,
  onClose,
}: AuditLogDetailDialogProps) {
  const diffRows = useMemo(() => {
    if (!log) return [];
    const oldMap = flattenObject(log.oldValues);
    const newMap = flattenObject(log.newValues);
    const allKeys = Array.from(
      new Set([...Object.keys(oldMap), ...Object.keys(newMap)])
    );
    const meaningfulKeys = allKeys.filter(
      (k) => !NOISY_INTERNAL_KEYS.has(k.split(".").pop() ?? k)
    );
    const keys = meaningfulKeys.length > 0 ? meaningfulKeys : allKeys;

    return keys.map((key) => {
      const oldVal = oldMap[key];
      const newVal = newMap[key];
      const changed =
        JSON.stringify(oldVal ?? null) !== JSON.stringify(newVal ?? null);
      return { key, oldVal, newVal, changed };
    });
  }, [log]);

  const hasOld = log?.oldValues !== null && log?.oldValues !== undefined;
  const hasNew = log?.newValues !== null && log?.newValues !== undefined;

  return (
    <AppDialog
      open={Boolean(log)}
      onClose={onClose}
      title="Audit Event Details"
      maxWidth="md"
      actions={
        <Button onClick={onClose} variant="contained">
          Close
        </Button>
      }
    >
      {log ? (
        <Stack spacing={2.5}>
          <Card variant="outlined">
            <CardContent sx={{ p: 2 }}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Action
                  </Typography>
                  <Box sx={{ mt: 0.5 }}>
                    <StatusChip status={log.action} />
                  </Box>
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Entity
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
                    {log.entityType}
                  </Typography>
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <Typography variant="caption" color="text.secondary">
                    Timestamp (IST)
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 500,
                      mt: 0.25,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {formatDateTimeIST(log.createdAt)}
                  </Typography>
                </Grid>

                {log.reason ? (
                  <Grid size={{ xs: 12 }}>
                    <Typography variant="caption" color="text.secondary">
                      Reason
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.25 }}>
                      {log.reason}
                    </Typography>
                  </Grid>
                ) : null}
              </Grid>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <Box
              sx={{
                px: 2,
                py: 1.5,
                borderBottom: "1px solid",
                borderColor: "divider",
                bgcolor: "#f8fafc",
              }}
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Details
              </Typography>
            </Box>

            {diffRows.length === 0 ? (
              <Box sx={{ p: 3 }}>
                <EmptyState
                  title="No changes recorded"
                  description="No field-level details were recorded for this event."
                />
              </Box>
            ) : (
              <Box sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ width: "30%" }}>Field</TableCell>
                      {hasOld ? <TableCell>Previous</TableCell> : null}
                      {hasNew ? <TableCell>Updated</TableCell> : null}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {diffRows.map((row) => (
                      <TableRow
                        key={row.key}
                        sx={
                          hasOld && hasNew && row.changed
                            ? { bgcolor: alpha("#0284c7", 0.04) }
                            : undefined
                        }
                      >
                        <TableCell sx={{ fontWeight: 600 }}>
                          {formatFieldLabel(row.key)}
                        </TableCell>
                        {hasOld ? (
                          <TableCell>
                            {renderReadableValue(row.oldVal)}
                          </TableCell>
                        ) : null}
                        {hasNew ? (
                          <TableCell>
                            {renderReadableValue(row.newVal)}
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Box>
            )}
          </Card>
        </Stack>
      ) : null}
    </AppDialog>
  );
}
