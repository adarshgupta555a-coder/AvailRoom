"use client";

import ErrorOutlineOutlinedIcon from "@mui/icons-material/ErrorOutlineOutlined";
import LockPersonOutlinedIcon from "@mui/icons-material/LockPersonOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export interface ErrorStateProps {
  title?: string;
  message: string;
  variant?: "error" | "forbidden";
  actionLabel?: string;
  onAction?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  variant = "error",
  actionLabel,
  onAction,
}: ErrorStateProps) {
  const Icon =
    variant === "forbidden" ? LockPersonOutlinedIcon : ErrorOutlineOutlinedIcon;

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: 3,
        width: "100%",
      }}
      role="alert"
    >
      <Card sx={{ maxWidth: 460, width: "100%" }}>
        <CardContent sx={{ p: 3 }}>
          <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
            <Icon
              color={variant === "forbidden" ? "warning" : "error"}
              fontSize="medium"
            />
            <Typography variant="h6">{title}</Typography>
            <Typography variant="body2" color="text.secondary">
              {message}
            </Typography>
            {actionLabel && onAction ? (
              <Button variant="outlined" size="small" onClick={onAction}>
                {actionLabel}
              </Button>
            ) : null}
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
