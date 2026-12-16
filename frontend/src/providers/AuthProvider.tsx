"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { authService } from "@/features/auth/services/authService";
import { registerUnauthorizedHandler } from "@/lib/api/apiClient";
import { ApiClientError } from "@/lib/api/apiError";
import { ROLES } from "@/lib/constants/roles";
import { APP_ROUTES } from "@/lib/constants/routes";
import type {
  AuthSessionData,
  LoginCredentials,
  PublicUser,
} from "@/types/auth";

export interface AuthContextValue {
  user: PublicUser | null;
  permissions: string[];
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  login: (credentials: LoginCredentials) => Promise<AuthSessionData>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AuthSessionData | null>;
  clearAuthError: () => void;
  hasPermission: (code: string) => boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const SUPER_ADMIN_ONLY_ERROR =
  "Access restricted to System Administrators (SUPER_ADMIN) only.";

export interface AuthProviderProps {
  children: ReactNode;
  initialSession?: AuthSessionData | null;
  initialSessionLoaded?: boolean;
}

export function AuthProvider({
  children,
  initialSession = null,
  initialSessionLoaded = false,
}: AuthProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const [session, setSession] = useState<AuthSessionData | null>(() => {
    if (initialSession && initialSession.user.role === ROLES.SUPER_ADMIN) {
      return initialSession;
    }
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(
    !initialSession && !initialSessionLoaded
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const resetClientSession = useCallback(
    (redirectToLogin = false) => {
      setSession(null);
      queryClient.clear();
      if (redirectToLogin && pathname !== APP_ROUTES.LOGIN) {
        router.replace(APP_ROUTES.LOGIN);
      }
    },
    [pathname, queryClient, router]
  );

  const refreshSession = useCallback(async (): Promise<AuthSessionData | null> => {
    setIsLoading(true);
    try {
      const data = await authService.me();
      if (data.user.role !== ROLES.SUPER_ADMIN) {
        await authService.logout().catch(() => undefined);
        setAuthError(SUPER_ADMIN_ONLY_ERROR);
        resetClientSession(true);
        return null;
      }
      setSession(data);
      setAuthError(null);
      return data;
    } catch {
      resetClientSession(false);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [resetClientSession]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      resetClientSession(true);
    });
    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [resetClientSession]);

  useEffect(() => {
    if (initialSessionLoaded) {
      return;
    }
    if (initialSession && initialSession.user.role === ROLES.SUPER_ADMIN) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const data = await authService.me();
        if (cancelled) return;
        if (data.user.role !== ROLES.SUPER_ADMIN) {
          await authService.logout().catch(() => undefined);
          if (!cancelled) {
            setAuthError(SUPER_ADMIN_ONLY_ERROR);
            resetClientSession(pathname.startsWith(APP_ROUTES.ADMIN_ROOT));
          }
          return;
        }
        setSession(data);
      } catch {
        if (!cancelled) {
          setSession(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialSession, initialSessionLoaded, pathname, resetClientSession]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<AuthSessionData> => {
      setAuthError(null);
      const result = await authService.login(credentials);

      if (result.user.role !== ROLES.SUPER_ADMIN) {
        await authService.logout().catch(() => undefined);
        setSession(null);
        queryClient.clear();
        setAuthError(SUPER_ADMIN_ONLY_ERROR);
        throw new ApiClientError(
          SUPER_ADMIN_ONLY_ERROR,
          403,
          "SUPER_ADMIN_REQUIRED"
        );
      }

      const nextSession: AuthSessionData = {
        user: result.user,
        permissions: result.permissions,
      };
      setSession(nextSession);
      return nextSession;
    },
    [queryClient]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } finally {
      setAuthError(null);
      resetClientSession(false);
      router.replace(APP_ROUTES.LOGIN);
      router.refresh();
    }
  }, [resetClientSession, router]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const permissionSet = useMemo(
    () => new Set(session?.permissions ?? []),
    [session?.permissions]
  );

  const hasPermission = useCallback(
    (code: string) => permissionSet.has(code),
    [permissionSet]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      permissions: session?.permissions ?? [],
      isAuthenticated: Boolean(session?.user),
      isSuperAdmin: session?.user.role === ROLES.SUPER_ADMIN,
      isLoading,
      authError,
      login,
      logout,
      refreshSession,
      clearAuthError,
      hasPermission,
    }),
    [
      authError,
      clearAuthError,
      hasPermission,
      isLoading,
      login,
      logout,
      refreshSession,
      session,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
