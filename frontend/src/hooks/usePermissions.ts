"use client";

import { useAuth } from "@/hooks/useAuth";

export function usePermissions() {
  const { permissions, hasPermission, isSuperAdmin } = useAuth();

  return {
    permissions,
    isSuperAdmin,
    hasPermission,
    hasAnyPermission: (codes: readonly string[]) =>
      codes.some((code) => hasPermission(code)),
  };
}
