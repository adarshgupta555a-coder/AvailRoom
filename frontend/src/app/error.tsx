"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Box
      component="main"
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        px: 2,
      }}
    >
      <Card sx={{ maxWidth: 460, width: "100%" }}>
        <CardContent sx={{ p: 4, textAlign: "center" }}>
          <Stack spacing={2} sx={{ alignItems: "center" }}>
            <Typography variant="h5" color="error.main">
              Something went wrong
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {error.message || "An unexpected error occurred."}
            </Typography>
            <Button variant="contained" onClick={reset}>
              Try Again
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
