"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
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
import MuiLink from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Controller, useForm } from "react-hook-form";
import {
  registerFormSchema,
  type RegisterFormValues,
} from "@/features/auth/schemas/registerSchema";
import { authService } from "@/features/auth/services/authService";
import { parseApiError } from "@/lib/api/apiError";
import { APP_ROUTES } from "@/lib/constants/routes";

export function RegisterForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registeredOwner, setRegisteredOwner] = useState<{
    name: string;
    mobile_no: string;
    email: string | null;
  } | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: "",
      mobile_no: "",
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitError(null);
    setRegisteredOwner(null);

    try {
      const result = await authService.register({
        name: values.name,
        mobile_no: values.mobile_no,
        ...(values.email ? { email: values.email.toLowerCase() } : {}),
        password: values.password,
      });

      // Public registration creates an OWNER account; clear the OWNER cookie
      // immediately so it cannot linger inside the SUPER_ADMIN-only portal.
      await authService.logout().catch(() => undefined);

      setRegisteredOwner({
        name: result.user.name,
        mobile_no: result.user.mobile_no,
        email: result.user.email,
      });
      reset();
    } catch (error) {
      const parsed = parseApiError(error);
      setSubmitError(parsed.message);
    }
  };

  return (
    <Card sx={{ width: "100%", maxWidth: 440 }}>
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
              <PersonAddOutlinedIcon fontSize="small" />
            </Box>
            <Typography variant="h5" component="h1">
              Register Property Owner
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Create a new Property Owner (OWNER) account via the backend API.
            </Typography>
          </Stack>

          <Alert severity="info">
            This form registers an <strong>OWNER</strong> account. Only{" "}
            <strong>SUPER_ADMIN</strong> accounts can sign in to the Admin
            Dashboard.
          </Alert>

          {submitError ? (
            <Alert severity="error" role="alert">
              {submitError}
            </Alert>
          ) : null}

          {registeredOwner ? (
            <Alert severity="success" role="status">
              Owner account created for <strong>{registeredOwner.name}</strong>{" "}
              ({registeredOwner.mobile_no}
              {registeredOwner.email ? `, ${registeredOwner.email}` : ""}). Sign
              in as a SUPER_ADMIN to manage this owner.
            </Alert>
          ) : null}

          <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack spacing={2.25}>
              <Controller
                name="name"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Full Name"
                    placeholder="Ramesh Patel"
                    autoComplete="name"
                    autoFocus
                    required
                    error={Boolean(errors.name)}
                    helperText={errors.name?.message}
                    disabled={isSubmitting}
                  />
                )}
              />

              <Controller
                name="mobile_no"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Mobile Number"
                    placeholder="+919876543210"
                    autoComplete="tel"
                    required
                    error={Boolean(errors.mobile_no)}
                    helperText={errors.mobile_no?.message}
                    disabled={isSubmitting}
                  />
                )}
              />

              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Email (Optional)"
                    type="email"
                    placeholder="owner@example.com"
                    autoComplete="email"
                    error={Boolean(errors.email)}
                    helperText={errors.email?.message}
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
                    autoComplete="new-password"
                    required
                    error={Boolean(errors.password)}
                    helperText={
                      errors.password?.message ?? "Minimum 8 characters"
                    }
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
                {isSubmitting ? "Creating account..." : "Create Owner Account"}
              </Button>
            </Stack>
          </Box>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textAlign: "center" }}
          >
            Already have a Super Admin account?{" "}
            <MuiLink component={Link} href={APP_ROUTES.LOGIN} underline="hover">
              Sign in
            </MuiLink>
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  );
}
