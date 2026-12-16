"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/components/feedback/LoadingState";
import { useAuth } from "@/hooks/useAuth";
import { APP_ROUTES } from "@/lib/constants/routes";

export interface AuthGuardProps {
  children: ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const { isAuthenticated, isSuperAdmin, isLoading, logout } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace(APP_ROUTES.LOGIN);
      return;
    }

    if (!isSuperAdmin) {
      void logout();
    }
  }, [isAuthenticated, isLoading, isSuperAdmin, logout, router]);

  if (isLoading) {
    return <LoadingState fullScreen message="Verifying administrator session..." />;
  }

  if (!isAuthenticated || !isSuperAdmin) {
    return <LoadingState fullScreen message="Redirecting to login..." />;
  }

  return <>{children}</>;
}
