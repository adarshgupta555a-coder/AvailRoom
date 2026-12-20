"use client";

import type { ReactNode } from "react";
import { ErrorState } from "@/components/feedback/ErrorState";
import { usePermissions } from "@/hooks/usePermissions";
import { APP_ROUTES } from "@/lib/constants/routes";

export interface PermissionGuardProps {
  permission?: string;
  anyOf?: readonly string[];
  children: ReactNode;
  fallback?: ReactNode;
  hideOnDenied?: boolean;
}

export function PermissionGuard({
  permission,
  anyOf,
  children,
  fallback,
  hideOnDenied = false,
}: PermissionGuardProps) {
  const { hasPermission, hasAnyPermission } = usePermissions();

  const allowed = permission
    ? hasPermission(permission)
    : anyOf && anyOf.length > 0
      ? hasAnyPermission(anyOf)
      : true;

  if (!allowed) {
    if (hideOnDenied) {
      return null;
    }
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    const missingLabel = permission ?? anyOf?.join(", ") ?? "unknown";
    return (
      <ErrorState
        variant="forbidden"
        title="Access Restricted"
        message={`Your administrator role does not include the required permission (${missingLabel}) for this section.`}
        actionLabel="Return to Dashboard"
        onAction={() => {
          if (typeof window !== "undefined") {
            window.location.assign(APP_ROUTES.ADMIN_DASHBOARD);
          }
        }}
      />
    );
  }

  return <>{children}</>;
}
