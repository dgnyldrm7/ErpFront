import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  AuditLogDto,
  AuditLogFilterRequest,
  CreateRoleRequest,
  CreateUserRequest,
  GenericResult,
  PagedResult,
  PermissionDefinitionDto,
  RoleDto,
  UpdateRolePermissionsRequest,
  UpdateUserRequest,
  UserFilterRequest,
  UserListDto,
} from "@/types/api";

// --- Users ---
export async function getUsers(
  filter?: UserFilterRequest,
): Promise<PagedResult<UserListDto>> {
  const url = await ensureEndpointUrl("users");
  return unwrapResult(
    http.get<GenericResult<PagedResult<UserListDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function getUserById(id: string): Promise<UserListDto> {
  const url = await ensureEndpointUrl("users");
  return unwrapResult(http.get<GenericResult<UserListDto>>(`${url}/${id}`));
}

export async function createUser(
  request: CreateUserRequest,
): Promise<UserListDto> {
  const url = await ensureEndpointUrl("users");
  return unwrapResult(http.post<GenericResult<UserListDto>>(url, request));
}

export async function updateUser(
  id: string,
  request: UpdateUserRequest,
): Promise<UserListDto> {
  const url = await ensureEndpointUrl("users");
  return unwrapResult(
    http.put<GenericResult<UserListDto>>(`${url}/${id}`, request),
  );
}

export async function deleteUser(id: string): Promise<boolean> {
  const url = await ensureEndpointUrl("users");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${id}`));
}

// --- Roles & Permissions ---
export async function getRoles(): Promise<RoleDto[]> {
  const url = await ensureEndpointUrl("roles");
  return unwrapResult(http.get<GenericResult<RoleDto[]>>(url));
}

export async function getPermissions(): Promise<PermissionDefinitionDto[]> {
  const url = await ensureEndpointUrl("roles");
  return unwrapResult(
    http.get<GenericResult<PermissionDefinitionDto[]>>(`${url}/permissions`),
  );
}

export async function createRole(request: CreateRoleRequest): Promise<RoleDto> {
  const url = await ensureEndpointUrl("roles");
  return unwrapResult(http.post<GenericResult<RoleDto>>(url, request));
}

export async function updateRolePermissions(
  roleId: string,
  request: UpdateRolePermissionsRequest,
): Promise<RoleDto> {
  const url = await ensureEndpointUrl("roles");
  return unwrapResult(
    http.put<GenericResult<RoleDto>>(`${url}/${roleId}/permissions`, request),
  );
}

export async function deleteRole(roleId: string): Promise<boolean> {
  const url = await ensureEndpointUrl("roles");
  return unwrapResult(http.delete<GenericResult<boolean>>(`${url}/${roleId}`));
}

// --- Audit Logs ---
export async function getAuditLogs(
  filter?: AuditLogFilterRequest,
): Promise<PagedResult<AuditLogDto>> {
  const url = await ensureEndpointUrl("auditLogs");
  return unwrapResult(
    http.get<GenericResult<PagedResult<AuditLogDto>>>(url, {
      params: cleanQueryParams(filter),
    }),
  );
}

