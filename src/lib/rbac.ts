import { PERMISSIONS } from "@/lib/constants";
import type { CurrentUserDto } from "@/types/api";

export function isAdmin(user: CurrentUserDto | null): boolean {
  if (!user) return false;
  return user.roles.includes("Admin");
}

export function can(user: CurrentUserDto | null, permission: string): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return user.permissions.includes(permission);
}

export function canAny(
  user: CurrentUserDto | null,
  permissions: string[],
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return permissions.some((p) => user.permissions.includes(p));
}

export function canAll(
  user: CurrentUserDto | null,
  permissions: string[],
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  return permissions.every((p) => user.permissions.includes(p));
}

export function canAccessAudit(user: CurrentUserDto | null): boolean {
  return isAdmin(user) && can(user, PERMISSIONS.AuditView);
}

export function canAccessSystemSettings(user: CurrentUserDto | null): boolean {
  return isAdmin(user) && can(user, PERMISSIONS.SystemSettingsManage);
}

export function canAccessMessaging(user: CurrentUserDto | null): boolean {
  return isAdmin(user) && can(user, PERMISSIONS.SystemMessagingManage);
}

export function canModerateChat(user: CurrentUserDto | null): boolean {
  return isAdmin(user) && can(user, PERMISSIONS.ChatModerate);
}

export function canAccessAnyExport(user: CurrentUserDto | null): boolean {
  return canAny(user, [
    PERMISSIONS.ExportDashboardView,
    PERMISSIONS.ExportOrdersView,
    PERMISSIONS.ExportCustomersView,
    PERMISSIONS.ExportLogisticsView,
    PERMISSIONS.ExportProductsView,
    PERMISSIONS.ExportStocksView,
    PERMISSIONS.ExportSamplesView,
    PERMISSIONS.ExportIbkbView,
    PERMISSIONS.ExportFinanceView,
  ]);
}

export function getFirstAdminRoute(user: CurrentUserDto | null): string | null {
  if (can(user, PERMISSIONS.UsersView)) return "/admin/users";
  if (can(user, PERMISSIONS.RolesView)) return "/admin/roles";
  if (canAccessAudit(user)) return "/admin/audit-logs";
  if (canAccessSystemSettings(user)) return "/admin/system-settings";
  if (canAccessMessaging(user)) return "/admin/messaging";
  return null;
}

export function getFirstExportRoute(user: CurrentUserDto | null): string | null {
  if (can(user, PERMISSIONS.ExportDashboardView)) return "/";
  if (can(user, PERMISSIONS.ExportOrdersView)) return "/export/kanban";
  if (can(user, PERMISSIONS.ExportCustomersView)) return "/export/customers";
  if (can(user, PERMISSIONS.ExportSamplesView)) return "/export/samples";
  if (can(user, PERMISSIONS.ExportLogisticsView)) return "/export/logistics";
  if (can(user, PERMISSIONS.ExportProductsView)) return "/export/products";
  if (can(user, PERMISSIONS.ExportStocksView)) return "/export/supplier-stocks";
  if (can(user, PERMISSIONS.ExportIbkbView)) return "/export/ibkb";
  if (can(user, PERMISSIONS.ExportFinanceView)) return "/export/exchange-rates";
  return null;
}

