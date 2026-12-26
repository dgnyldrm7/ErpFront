import { loadEndpointManifest } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  GenericResult,
  HealthCheckResponse,
  MessagingStatusDto,
  OutboxFilterQuery,
  OutboxMessageDto,
  PagedResult,
  RabbitMqConnectionTestResultDto,
  RabbitMqSettingsDto,
  TestRabbitMqConnectionRequest,
  UpdateRabbitMqSettingsRequest,
} from "@/types/chat";

async function resolveAdminMessagingUrl(): Promise<string> {
  const manifest = await loadEndpointManifest();
  const explicit = manifest.endpoints.adminMessaging?.url;
  if (explicit) return explicit.replace(/\/+$/, "");

  const base = manifest.baseUrl.replace(/\/+$/, "");
  const pathBase = manifest.pathBase
    ? `/${manifest.pathBase.replace(/^\/+|\/+$/g, "")}`
    : "";
  const prefix = manifest.routePrefix.replace(/^\/+|\/+$/g, "");
  return `${base}${pathBase}/${prefix}/admin/messaging`;
}

export async function getMessagingStatus(): Promise<MessagingStatusDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.get<GenericResult<MessagingStatusDto>>(`${url}/status`),
  );
}

export async function getRabbitMqSettings(): Promise<RabbitMqSettingsDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.get<GenericResult<RabbitMqSettingsDto>>(`${url}/settings`),
  );
}

export async function updateRabbitMqSettings(
  request: UpdateRabbitMqSettingsRequest,
): Promise<RabbitMqSettingsDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.put<GenericResult<RabbitMqSettingsDto>>(`${url}/settings`, request),
  );
}

export async function testRabbitMqConnection(
  request: TestRabbitMqConnectionRequest = {},
): Promise<RabbitMqConnectionTestResultDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.post<GenericResult<RabbitMqConnectionTestResultDto>>(
      `${url}/settings/test-connection`,
      request,
    ),
  );
}

export async function resetRabbitMqSettings(): Promise<RabbitMqSettingsDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.post<GenericResult<RabbitMqSettingsDto>>(
      `${url}/settings/reset-defaults`,
    ),
  );
}

export async function getOutboxMessages(
  filter?: OutboxFilterQuery,
): Promise<PagedResult<OutboxMessageDto>> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.get<GenericResult<PagedResult<OutboxMessageDto>>>(`${url}/outbox`, {
      params: cleanQueryParams(filter),
    }),
  );
}

export async function requeueOutboxMessage(
  id: string,
): Promise<OutboxMessageDto> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.post<GenericResult<OutboxMessageDto>>(
      `${url}/outbox/${encodeURIComponent(id)}/requeue`,
    ),
  );
}

export async function requeueAllDeadLettered(): Promise<number> {
  const url = await resolveAdminMessagingUrl();
  return unwrapResult(
    http.post<GenericResult<number>>(`${url}/outbox/requeue-dead-lettered`),
  );
}

/**
 * Native fetch kullanır; /health 503 döndüğünde global "server unreachable"
 * banner'ını tetiklemeden RabbitMQ readiness JSON yanıtını güvenle okur.
 */
export async function getSystemHealth(): Promise<HealthCheckResponse> {
  const manifest = await loadEndpointManifest();
  const base = manifest.baseUrl.replace(/\/+$/, "");
  const pathBase = manifest.pathBase
    ? `/${manifest.pathBase.replace(/^\/+|\/+$/g, "")}`
    : "";

  const res = await fetch(`${base}${pathBase}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  const text = await res.text();
  if (!text) {
    throw new Error(`Sağlık kontrolü yanıtı boş (HTTP ${res.status}).`);
  }

  return JSON.parse(text) as HealthCheckResponse;
}

