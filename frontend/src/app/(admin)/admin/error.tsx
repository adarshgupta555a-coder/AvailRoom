"use client";

import Stack from "@mui/material/Stack";
import { ErrorState } from "@/components/feedback/ErrorState";

export default function AdminErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Stack sx={{ py: 4 }}>
      <ErrorState
        title="Unable to render this admin view"
        message={error.message || "An unexpected error occurred."}
        actionLabel="Reload View"
        onAction={reset}
      />
    </Stack>
  );
}
