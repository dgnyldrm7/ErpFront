import * as signalR from "@microsoft/signalr";
import { localizeErrorMessage } from "@/lib/errors";
import type {
  ChatMessageDeletedDto,
  ChatMessageDto,
  ChatRoomDto,
  TypingStatusDto,
  UserPresenceDto,
} from "@/types/chat";

export type ChatConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface ChatClientHandlers {
  onMessage: (message: ChatMessageDto) => void;
  onMessageDeleted: (payload: ChatMessageDeletedDto) => void;
  onPresenceChanged: (presence: UserPresenceDto) => void;
  onTypingChanged: (typing: TypingStatusDto) => void;
  onRoomCreated: (room: ChatRoomDto) => void;
  onConnectionStateChange: (state: ChatConnectionState) => void;
  onReconnectedSync: () => Promise<void> | void;
}

export class ChatSignalRClient {
  private connection: signalR.HubConnection | null = null;
  private stopTypingTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private activeTypingRooms = new Set<string>();

  constructor(
    private readonly hubUrl: string,
    private readonly getAccessToken: () => string | null,
    private readonly handlers: ChatClientHandlers,
  ) {}

  async start(): Promise<void> {
    if (
      this.connection &&
      this.connection.state !== signalR.HubConnectionState.Disconnected
    ) {
      return;
    }

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        accessTokenFactory: () => this.getAccessToken() ?? "",
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(
        process.env.NODE_ENV === "development"
          ? signalR.LogLevel.Information
          : signalR.LogLevel.Warning,
      )
      .build();

    this.connection = connection;

    connection.on("ReceiveMessage", this.handlers.onMessage);
    connection.on("MessageDeleted", this.handlers.onMessageDeleted);
    connection.on("UserPresenceChanged", this.handlers.onPresenceChanged);
    connection.on("UserTypingChanged", this.handlers.onTypingChanged);
    connection.on("RoomCreated", this.handlers.onRoomCreated);

    connection.onreconnecting(() => {
      if (this.connection === connection) {
        this.handlers.onConnectionStateChange("reconnecting");
      }
    });

    connection.onreconnected(async () => {
      if (this.connection === connection) {
        this.handlers.onConnectionStateChange("connected");
        await this.handlers.onReconnectedSync();
      }
    });

    connection.onclose(() => {
      if (this.connection === connection) {
        this.clearAllTypingTimers();
        this.handlers.onConnectionStateChange("disconnected");
      }
    });

    this.handlers.onConnectionStateChange("connecting");
    try {
      await connection.start();
      if (this.connection === connection) {
        this.handlers.onConnectionStateChange("connected");
      }
    } catch (error) {
      if (this.connection === connection) {
        this.clearAllTypingTimers();
        this.connection = null;
        this.handlers.onConnectionStateChange("disconnected");
      }
      throw error;
    }
  }

  async stop(): Promise<void> {
    this.clearAllTypingTimers();
    if (this.connection) {
      const conn = this.connection;
      this.connection = null;
      await conn.stop().catch(() => undefined);
    }
    this.handlers.onConnectionStateChange("disconnected");
  }

  get isConnected(): boolean {
    return this.connection?.state === signalR.HubConnectionState.Connected;
  }

  getAccessibleRooms(): Promise<ChatRoomDto[]> {
    return this.ensureConnected().invoke<ChatRoomDto[]>("GetAccessibleRooms");
  }

  getOnlineUsers(): Promise<UserPresenceDto[]> {
    return this.ensureConnected().invoke<UserPresenceDto[]>("GetOnlineUsers");
  }

  joinRoom(roomKey: string): Promise<void> {
    return this.ensureConnected().invoke("JoinRoom", roomKey);
  }

  async leaveRoom(roomKey: string): Promise<void> {
    await this.notifyStopTyping(roomKey);
    await this.ensureConnected().invoke("LeaveRoom", roomKey);
  }

  async sendMessage(roomKey: string, content: string): Promise<ChatMessageDto> {
    await this.notifyStopTyping(roomKey);
    return this.ensureConnected().invoke<ChatMessageDto>(
      "SendMessage",
      roomKey,
      content,
    );
  }

  deleteMessage(messageId: string): Promise<ChatMessageDeletedDto> {
    return this.ensureConnected().invoke<ChatMessageDeletedDto>(
      "DeleteMessage",
      messageId,
    );
  }

  /** Input onChange içinde doğrudan çağrılabilir (otomatik debounce). */
  async notifyTyping(roomKey: string): Promise<void> {
    if (!this.isConnected || !this.connection) return;

    if (!this.activeTypingRooms.has(roomKey)) {
      this.activeTypingRooms.add(roomKey);
      this.connection.invoke("StartTyping", roomKey).catch(() => undefined);
    }

    const prevTimer = this.stopTypingTimers.get(roomKey);
    if (prevTimer) clearTimeout(prevTimer);

    const timer = setTimeout(() => {
      void this.notifyStopTyping(roomKey);
    }, 2500);

    this.stopTypingTimers.set(roomKey, timer);
  }

  async notifyStopTyping(roomKey: string): Promise<void> {
    const timer = this.stopTypingTimers.get(roomKey);
    if (timer) {
      clearTimeout(timer);
      this.stopTypingTimers.delete(roomKey);
    }

    if (
      this.activeTypingRooms.delete(roomKey) &&
      this.isConnected &&
      this.connection
    ) {
      await this.connection.invoke("StopTyping", roomKey).catch(() => undefined);
    }
  }

  private clearAllTypingTimers(): void {
    this.stopTypingTimers.forEach((t) => clearTimeout(t));
    this.stopTypingTimers.clear();
    this.activeTypingRooms.clear();
  }

  private ensureConnected(): signalR.HubConnection {
    if (!this.connection || !this.isConnected) {
      throw new Error("SignalR bağlantısı aktif değil.");
    }
    return this.connection;
  }
}

export function extractChatErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const maybeAxios = error as {
      status?: number;
      response?: {
        status?: number;
        data?: { detail?: string; errorMessage?: string };
      };
      detail?: string;
      message?: string;
    };
    const status = maybeAxios.response?.status ?? maybeAxios.status;
    const data = maybeAxios.response?.data;
    if (data?.detail) return localizeErrorMessage(data.detail, status);
    if (data?.errorMessage) return localizeErrorMessage(data.errorMessage, status);
    if (maybeAxios.detail) return localizeErrorMessage(maybeAxios.detail, status);

    const rawCandidate =
      error instanceof Error ? error.message : maybeAxios.message ?? "";
    const marker = "HubException:";
    const idx = rawCandidate.indexOf(marker);
    if (idx >= 0) {
      return localizeErrorMessage(
        rawCandidate.slice(idx + marker.length).trim(),
        status,
      );
    }

    if (rawCandidate || status) {
      return localizeErrorMessage(rawCandidate, status);
    }
  }

  const raw = error instanceof Error ? error.message : String(error ?? "");
  const marker = "HubException:";
  const idx = raw.indexOf(marker);
  if (idx >= 0) {
    return localizeErrorMessage(raw.slice(idx + marker.length).trim());
  }

  return localizeErrorMessage(raw || "Beklenmeyen bir sohbet hatası oluştu.");
}

