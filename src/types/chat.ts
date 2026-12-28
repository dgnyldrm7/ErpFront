import type { GenericResult, PagedResult } from "@/types/api";

export type { GenericResult, PagedResult };

export interface ApiProblemDetails {
  status: number;
  title: string;
  detail: string;
  extensions?: {
    errors?: Record<string, string[]>;
  };
}

// --- Chat Enum & Sabitler ---
export type ChatRoomType = "General" | "RoleBased" | "Direct";
export type ChatMessageType = "User" | "System";
export type SystemRole =
  | "Admin"
  | "ExportManager"
  | "ExportSpecialist"
  | "HrManager"
  | "HrSpecialist"
  | "DepartmentManager"
  | "Finance"
  | "Employee"
  | "Viewer";

export const CHAT_GENERAL_ROOM_KEY = "general" as const;

// --- Chat Modelleri ---
export interface ChatRoomDto {
  id: string;
  roomKey: string;
  name: string;
  description: string | null;
  roomType: ChatRoomType;
  requiredRole: string | null;
  isSystemDefault: boolean;
  messageCount: number;
  lastMessageAtUtc: string | null;
  // Yalnızca roomType === "Direct" için dolu gelir:
  peerUserId?: string | null;
  peerUserName?: string | null;
  peerFullName?: string | null;
  peerIsOnline?: boolean | null;
}

export interface ChatMessageDto {
  id: string;
  roomKey: string;
  senderUserId: string | null;
  senderUserName: string;
  senderFullName: string;
  senderRoles: string[];
  content: string;
  messageType: ChatMessageType;
  sentAtUtc: string;
}

export type ChatDeliveryStatus = "sending" | "queued" | "sent" | "failed";

export interface ChatUiMessage extends ChatMessageDto {
  deliveryStatus?: ChatDeliveryStatus;
  errorText?: string | null;
  targetPeerUserId?: string | null;
  isLocalOnly?: boolean;
}

export interface ChatMessageDeletedDto {
  messageId: string;
  roomKey: string;
  deletedBy: string;
  deletedAtUtc: string;
}

export interface UserPresenceDto {
  userId: string;
  userName: string;
  fullName: string;
  roles: string[];
  isOnline: boolean;
  activeConnections: number;
  lastSeenAtUtc: string | null;
}

export interface ChatPresenceSnapshotDto {
  onlineCount: number;
  totalUsersCount: number;
  users: UserPresenceDto[];
}

export interface TypingStatusDto {
  roomKey: string;
  userId: string;
  userName: string;
  fullName: string;
  isTyping: boolean;
  timestampUtc: string;
}

export interface SendChatMessageRequest {
  content: string;
}

export interface CreateChatRoomRequest {
  roomKey: string;
  name: string;
  description?: string | null;
  roomType: ChatRoomType;
  requiredRole?: string | null;
}

export interface ChatMessagesQuery {
  pageNumber?: number;
  pageSize?: number;
  search?: string;
}

// --- Admin Messaging & RabbitMQ ---
export type OutboxMessageStatus =
  | "Pending"
  | "Processing"
  | "Processed"
  | "Failed"
  | "DeadLettered";

export interface OutboxSummaryDto {
  pending: number;
  processing: number;
  processed: number;
  failed: number;
  deadLettered: number;
}

export interface MessageSubscriptionDto {
  eventType: string;
  consumerName: string;
  exchangeName: string;
  routingKey: string;
  queueName: string;
  retryQueueName: string;
  deadLetterQueueName: string;
  maxRetries: number;
  prefetchCount: number;
}

export interface MessagingStatusDto {
  enabled: boolean;
  provider: "RabbitMQ" | "InMemory";
  isBrokerConnected: boolean;
  hostName: string;
  port: number;
  virtualHost: string;
  useSsl: boolean;
  useQuorumQueues: boolean;
  settingsSource: "Database" | "AppSettings";
  outboxSummary: OutboxSummaryDto;
  subscriptions: MessageSubscriptionDto[];
}

export interface OutboxMessageDto {
  id: string;
  eventId: string;
  eventType: string;
  exchangeName: string;
  routingKey: string;
  correlationId: string | null;
  status: OutboxMessageStatus;
  attemptCount: number;
  maxAttempts: number;
  occurredOnUtc: string;
  nextRetryAtUtc: string | null;
  processedOnUtc: string | null;
  lastError: string | null;
}

export interface OutboxFilterQuery {
  status?: OutboxMessageStatus;
  eventType?: string;
  search?: string;
  pageNumber?: number;
  pageSize?: number;
}

export interface RabbitMqSettingsDto {
  enabled: boolean;
  provider: "RabbitMQ" | "InMemory";
  hostName: string;
  port: number;
  virtualHost: string;
  userName: string;
  hasPassword: boolean;
  maskedUrl: string;
  useSsl: boolean;
  useQuorumQueues: boolean;
  prefetchCount: number;
  servicePrefix: string;
  defaultExchange: string;
  notes: string | null;
  source: "Database" | "AppSettings";
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface UpdateRabbitMqSettingsRequest {
  enabled: boolean;
  provider: "RabbitMQ" | "InMemory";
  amqpUri?: string | null;
  hostName?: string | null;
  port?: number | null;
  virtualHost?: string | null;
  userName?: string | null;
  password?: string | null;
  useSsl?: boolean | null;
  useQuorumQueues: boolean;
  prefetchCount: number;
  servicePrefix?: string | null;
  defaultExchange?: string | null;
  notes?: string | null;
}

export interface TestRabbitMqConnectionRequest {
  amqpUri?: string | null;
  hostName?: string | null;
  port?: number | null;
  virtualHost?: string | null;
  userName?: string | null;
  password?: string | null;
  useSsl?: boolean | null;
}

export interface RabbitMqConnectionTestResultDto {
  isSuccess: boolean;
  hostName: string;
  port: number;
  virtualHost: string;
  useSsl: boolean;
  latencyMs: number;
  serverProduct: string | null;
  serverVersion: string | null;
  errorMessage: string | null;
}

export interface HealthCheckResponse {
  status: "Healthy" | "Degraded" | "Unhealthy";
  totalDurationMs: number;
  checks: Array<{
    name: string;
    status: "Healthy" | "Degraded" | "Unhealthy";
    description: string | null;
    durationMs: number;
    data: Record<string, unknown>;
    error: string | null;
  }>;
}

