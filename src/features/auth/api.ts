import { ensureEndpointUrl } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import type {
  ChangePasswordRequest,
  CurrentUserDto,
  GenericResult,
  LoginRequest,
  LoginResponse,
  RefreshTokenRequest,
} from "@/types/api";
import axios from "axios";

export async function loginApi(request: LoginRequest): Promise<LoginResponse> {
  const authUrl = await ensureEndpointUrl("auth");
  return unwrapResult(
    axios.post<GenericResult<LoginResponse>>(`${authUrl}/login`, request, {
      headers: { "Content-Type": "application/json" },
    }),
  );
}

export async function refreshApi(
  request: RefreshTokenRequest,
): Promise<LoginResponse> {
  const authUrl = await ensureEndpointUrl("auth");
  return unwrapResult(
    axios.post<GenericResult<LoginResponse>>(`${authUrl}/refresh`, request, {
      headers: { "Content-Type": "application/json" },
    }),
  );
}

export async function logoutApi(
  refreshToken?: string | null,
): Promise<boolean> {
  const authUrl = await ensureEndpointUrl("auth");
  return unwrapResult(
    http.post<GenericResult<boolean>>(
      `${authUrl}/logout`,
      refreshToken ? { refreshToken } : {},
    ),
  );
}

export async function getMeApi(): Promise<CurrentUserDto> {
  const authUrl = await ensureEndpointUrl("auth");
  return unwrapResult(http.get<GenericResult<CurrentUserDto>>(`${authUrl}/me`));
}

export async function changePasswordApi(
  request: ChangePasswordRequest,
): Promise<boolean> {
  const authUrl = await ensureEndpointUrl("auth");
  return unwrapResult(
    http.post<GenericResult<boolean>>(`${authUrl}/change-password`, request),
  );
}

