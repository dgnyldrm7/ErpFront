import { loadEndpointManifest } from "@/lib/endpoints";
import { http, unwrapResult } from "@/lib/http";
import { cleanQueryParams } from "@/lib/queryParams";
import type {
  ChatMessageDeletedDto,
  ChatMessageDto,
  ChatMessagesQuery,
  ChatPresenceSnapshotDto,
  ChatRoomDto,
  CreateChatRoomRequest,
  GenericResult,
  PagedResult,
  SendChatMessageRequest,
} from "@/types/chat";

async function resolveChatUrl(): Promise<string> {
  const manifest = await loadEndpointManifest();
  const explicit = manifest.endpoints.chat?.url;
  if (explicit) return explicit.replace(/\/+$/, "");

  const base = manifest.baseUrl.replace(/\/+$/, "");
  const pathBase = manifest.pathBase
    ? `/${manifest.pathBase.replace(/^\/+|\/+$/g, "")}`
    : "";
  const prefix = manifest.routePrefix.replace(/^\/+|\/+$/g, "");
  return `${base}${pathBase}/${prefix}/chat`;
}

export async function resolveChatHubUrl(): Promise<string> {
  const manifest = await loadEndpointManifest();
  if (manifest.chatHubUrl) return manifest.chatHubUrl;

  const base = manifest.baseUrl.replace(/\/+$/, "");
  return `${base}/chathub`;
}

export async function getChatRooms(): Promise<ChatRoomDto[]> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.get<GenericResult<ChatRoomDto[]>>(`${url}/rooms`),
  );
}

export async function getChatRoomMessages(
  roomKey: string,
  query?: ChatMessagesQuery,
): Promise<PagedResult<ChatMessageDto>> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.get<GenericResult<PagedResult<ChatMessageDto>>>(
      `${url}/rooms/${encodeURIComponent(roomKey)}/messages`,
      { params: cleanQueryParams(query) },
    ),
  );
}

export async function sendChatMessageRest(
  roomKey: string,
  request: SendChatMessageRequest,
): Promise<ChatMessageDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.post<GenericResult<ChatMessageDto>>(
      `${url}/rooms/${encodeURIComponent(roomKey)}/messages`,
      request,
    ),
  );
}

export async function getChatPresence(): Promise<ChatPresenceSnapshotDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.get<GenericResult<ChatPresenceSnapshotDto>>(`${url}/presence`),
  );
}

export async function deleteChatMessageRest(
  messageId: string,
): Promise<ChatMessageDeletedDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.delete<GenericResult<ChatMessageDeletedDto>>(
      `${url}/messages/${encodeURIComponent(messageId)}`,
    ),
  );
}

export async function createChatRoom(
  request: CreateChatRoomRequest,
): Promise<ChatRoomDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.post<GenericResult<ChatRoomDto>>(`${url}/rooms`, request),
  );
}

export async function deleteChatRoom(roomKey: string): Promise<boolean> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.delete<GenericResult<boolean>>(
      `${url}/rooms/${encodeURIComponent(roomKey)}`,
    ),
  );
}

export async function openDirectChatRest(
  targetUserId: string,
): Promise<ChatRoomDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.post<GenericResult<ChatRoomDto>>(
      `${url}/direct/${encodeURIComponent(targetUserId)}`,
    ),
  );
}

export async function sendDirectMessageRest(
  targetUserId: string,
  request: SendChatMessageRequest,
): Promise<ChatMessageDto> {
  const url = await resolveChatUrl();
  return unwrapResult(
    http.post<GenericResult<ChatMessageDto>>(
      `${url}/direct/${encodeURIComponent(targetUserId)}/messages`,
      request,
    ),
  );
}

