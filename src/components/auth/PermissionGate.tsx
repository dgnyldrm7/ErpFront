"use client";

import type { ReactNode } from "react";
import { AccessDenied } from "@/components/shared/AccessDenied";
import { useAuth } from "@/features/auth/AuthContext";

export interface PermissionGateProps {
  permission?: string;
  anyOf?: string[];
  requireAdmin?: boolean;
  pageLevel?: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({
  permission,
  anyOf,
  requireAdmin = false,
  pageLevel = false,
  fallback = null,
  children,
}: PermissionGateProps) {
  const {
    can,
    canAny,
    isAdmin,
    isAuthenticated,
    isBootstrapping,
    manifestReady,
  } = useAuth();

  if (isBootstrapping || !manifestReady || !isAuthenticated) {
    return pageLevel ? null : <>{fallback}</>;
  }

  let allowed = true;
  if (requireAdmin && !isAdmin) allowed = false;
  if (allowed && permission && !can(permission)) allowed = false;
  if (allowed && anyOf && anyOf.length > 0 && !canAny(anyOf)) allowed = false;

  if (!allowed) {
    if (pageLevel) {
      return <AccessDenied />;
    }
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

