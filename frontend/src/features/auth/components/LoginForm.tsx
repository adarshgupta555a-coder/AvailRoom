"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Controller, useForm } from "react-hook-form";
import { ForgotPasswordDialog } from "@/features/auth/components/ForgotPasswordDialog";
import {
  loginFormSchema,
  type LoginFormValues,
} from "@/features/auth/schemas/loginSchema";
import { useAuth } from "@/hooks/useAuth";
import { parseApiError } from "@/lib/api/apiError";
import { APP_ROUTES } from "@/lib/constants/routes";

export interface LoginFormProps {
  redirectTo?: string;
  initialError?: string | null;
}

function getSafeRedirectTarget(redirectTo?: string): string {
  if (
    redirectTo &&
    redirectTo.startsWith("/admin") &&
    !redirectTo.startsWith("//")
  ) {
    return redirectTo;
  }
  return APP_ROUTES.ADMIN_DASHBOARD;
}

export function LoginForm({ redirectTo, initialError = null }: LoginFormProps) {
  const router = useRouter();
  const { login, authError, clearAuthError } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(initialError);
  const [forgotOpen, setForgotOpen] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const activeError = submitError || authError;

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    clearAuthError();

    try {
      await login({
        identifier: values.identifier,
        password: values.password,
      });
      const target = getSafeRedirectTarget(redirectTo);
      router.replace(target);
      router.refresh();
    } catch (error) {
      const parsed = parseApiError(error);
      setSubmitError(parsed.message);
    }
  };

  return (
    <Card sx={{ width: "100%", maxWidth: 420 }}>
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3}>
          <Stack spacing={1}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <LockOutlinedIcon fontSize="small" />
            </Box>
            <Typography variant="h5" component="h1">
              AvailRoom Super Admin
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Sign in with your system administrator email or mobile number.
            </Typography>
          </Stack>

          {activeError ? (
            <Alert severity="error" role="alert">
              {activeError}
            </Alert>
          ) : null}

          <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2.25}>
              <Controller
                name="identifier"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email or Mobile Number"
                    placeholder="admin@availrent.local"
                    autoComplete="username"
                    autoFocus
                    required
                    error={Boolean(errors.identifier)}
                    helperText={errors.identifier?.message}
                    disabled={isSubmitting}
                  />
                )}
              />

              <Controller
                name="password"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    error={Boolean(errors.password)}
                    helperText={errors.password?.message}
                    disabled={isSubmitting}
                    slotProps={{
                      input: {
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              aria-label={
                                showPassword ? "Hide password" : "Show password"
                              }
                              onClick={() => setShowPassword((prev) => !prev)}
                              edge="end"
                              size="small"
                            >
                              {showPassword ? (
                                <VisibilityOff fontSize="small" />
                              ) : (
                                <Visibility fontSize="small" />
                              )}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                )}
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                fullWidth
                disabled={isSubmitting}
                startIcon={
                  isSubmitting ? (
                    <CircularProgress size={18} color="inherit" />
                  ) : undefined
                }
              >
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>

              <Button
                variant="text"
                size="small"
                onClick={() => setForgotOpen(true)}
                sx={{ alignSelf: "flex-end" }}
              >
                Forgot password?
              </Button>
            </Stack>
          </Box>

          <Typography variant="caption" color="text.secondary">
            Restricted to authorized System Administrators. Property owners and
            tenants must use the mobile application.
          </Typography>
        </Stack>
      </CardContent>

      <ForgotPasswordDialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
      />
    </Card>
  );
}
