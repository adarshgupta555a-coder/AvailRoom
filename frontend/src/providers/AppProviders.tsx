"use client";

import { useState, type ReactNode } from "react";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { QueryClientProvider } from "@tanstack/react-query";
import { SnackbarProvider } from "notistack";
import { createQueryClient } from "@/lib/query/queryClient";
import { AuthProvider } from "@/providers/AuthProvider";
import { adminTheme } from "@/theme/theme";
import type { AuthSessionData } from "@/types/auth";

export interface AppProvidersProps {
  children: ReactNode;
  initialSession?: AuthSessionData | null;
  initialSessionLoaded?: boolean;
}

export function AppProviders({
  children,
  initialSession,
  initialSessionLoaded = false,
}: AppProvidersProps) {
  const [queryClient] = useState(() => createQueryClient());

  return (
    <AppRouterCacheProvider options={{ enableCssLayer: true }}>
      <ThemeProvider theme={adminTheme}>
        <CssBaseline />
        <QueryClientProvider client={queryClient}>
          <SnackbarProvider
            maxSnack={3}
            autoHideDuration={4000}
            anchorOrigin={{ vertical: "top", horizontal: "right" }}
          >
            <AuthProvider
              initialSession={initialSession}
              initialSessionLoaded={initialSessionLoaded}
            >
              {children}
            </AuthProvider>
          </SnackbarProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
