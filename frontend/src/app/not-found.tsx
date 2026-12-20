"use client";

import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { APP_ROUTES } from "@/lib/constants/routes";

export default function NotFoundPage() {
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
      <Card sx={{ maxWidth: 440, width: "100%" }}>
        <CardContent sx={{ p: 4, textAlign: "center" }}>
          <Stack spacing={2} sx={{ alignItems: "center" }}>
            <Typography variant="h3" color="primary.main" sx={{ fontWeight: 800 }}>
              404
            </Typography>
            <Typography variant="h5">Page not found</Typography>
            <Typography variant="body2" color="text.secondary">
              The page you requested does not exist or has been moved.
            </Typography>
            <Button
              component={Link}
              href={APP_ROUTES.ADMIN_DASHBOARD}
              variant="contained"
              sx={{ mt: 1 }}
            >
              Return to Dashboard
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
