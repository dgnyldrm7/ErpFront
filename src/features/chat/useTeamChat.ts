"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import axios from "axios";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createChatRoom,
  deleteChatMessageRest,
  deleteChatRoom,
  getChatPresence,
  getChatRoomMessages,
  getChatRooms,
  openDirectChatRest,
  resolveChatHubUrl,
  sendChatMessageRest,
  sendDirectMessageRest,
} from "@/features/chat/api";
import { registerBeforeLogoutHook } from "@/lib/authLifecycle";
import {
  ChatSignalRClient,
  extractChatErrorMessage,
  type ChatConnectionState,
} from "@/lib/chatClient";
import {
  ensureChatAudioUnlocked,
  getChatSoundEnabled,
  playChatNotificationSound,
  setChatSoundEnabled,
  unlockAndPlayChatSound,
} from "@/lib/chatSound";
import { ensureEndpointUrl } from "@/lib/endpoints";
import { tokenStore } from "@/lib/tokenStore";
import { showGlobalToast } from "@/app/providers";
import type { GenericResult, LoginResponse } from "@/types/api";
import {
  CHAT_GENERAL_ROOM_KEY,
  type ChatMessageDto,
  type ChatRoomDto,
  type ChatUiMessage,
  type CreateChatRoomRequest,
  type TypingStatusDto,
  type UserPresenceDto,
} from "@/types/chat";

function subscribeOnline(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOutboxStorageKey(userId: string): string {
  return `msbalfa_chat_outbox_${userId}`;
}

function readPersistedOutbox(userId: string): Record<string, ChatUiMessage[]> {
  try {
    const raw = window.localStorage.getItem(getOutboxStorageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ChatUiMessage[]>;
    if (!parsed || typeof parsed !== "object") return {};
    const normalized: Record<string, ChatUiMessage[]> = {};
    for (const [roomKey, list] of Object.entries(parsed)) {
      if (!Array.isArray(list) || list.length === 0) continue;
      normalized[roomKey] = list.map((item) => ({
        ...item,
        // Reset in-flight items from before page reload to queued so they auto-retry
        deliveryStatus:
          item.deliveryStatus === "sending" ? "queued" : item.deliveryStatus,
      }));
    }
    return normalized;
  } catch {
    return {};
  }
}

function writePersistedOutbox(
  userId: string,
  outbox: Record<string, ChatUiMessage[]>,
): void {
  try {
    const hasAny = Object.values(outbox).some((list) => list.length > 0);
    if (!hasAny) {
      window.localStorage.removeItem(getOutboxStorageKey(userId));
      return;
    }
    window.localStorage.setItem(
      getOutboxStorageKey(userId),
      JSON.stringify(outbox),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return true;
  }
  if (typeof error === "object" && error !== null) {
    const maybe = error as {
      isAxiosError?: boolean;
      response?: unknown;
      status?: number;
      code?: string;
    };
    if (maybe.isAxiosError && !maybe.response) return true;
    if (maybe.status === 0) return true;
    if (maybe.code === "ERR_NETWORK" || maybe.code === "ECONNABORTED") {
      return true;
    }
  }
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLocaleLowerCase("en-US");
  return (
    lower.includes("network error") ||
    lower.includes("failed to fetch") ||
    lower.includes("load failed") ||
    lower.includes("timeout") ||
    lower.includes("websocket closed") ||
    lower.includes("1006") ||
    lower.includes("bağlantı aktif değil") ||
    lower.includes("bağlanılamadı")
  );
}

function mergeUiMessages(
  serverItems: ChatMessageDto[],
  pendingItems: ChatUiMessage[],
): ChatUiMessage[] {
  if (pendingItems.length === 0) return serverItems;
  const combined: ChatUiMessage[] = [...serverItems, ...pendingItems];
  return combined.sort(
    (a, b) => Date.parse(a.sentAtUtc) - Date.parse(b.sentAtUtc),
  );
}

export interface RoomMessageBucket {
  items: ChatMessageDto[];
  pageNumber: number;
  hasNextPage: boolean;
  loaded: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

export interface TypingEntry {
  userId: string;
  userName: string;
  fullName: string;
  expiresAt: number;
}

export interface ChatNotificationItem {
  id: string;
  roomKey: string;
  roomName: string;
  isDirect: boolean;
  senderKey: string;
  senderFullName: string;
  senderRole: string | null;
  content: string;
  sentAtUtc: string;
}

const EMPTY_BUCKET: RoomMessageBucket = {
  items: [],
  pageNumber: 0,
  hasNextPage: false,
  loaded: false,
  loading: false,
  loadingMore: false,
  error: null,
};

const MESSAGE_PAGE_SIZE = 50;
const INITIAL_MIN_USER_MESSAGES = 15;
const INITIAL_MAX_PAGES = 4;
const TYPING_TTL_MS = 6_000;
const NOTIFICATION_DURATION_MS = 7_000;

function sortRooms(rooms: ChatRoomDto[]): ChatRoomDto[] {
  return [...rooms].sort((a, b) => {
    const aDirect = a.roomType === "Direct";
    const bDirect = b.roomType === "Direct";
    if (aDirect !== bDirect) return aDirect ? 1 : -1;

    if (aDirect && bDirect) {
      const aTime = a.lastMessageAtUtc ? Date.parse(a.lastMessageAtUtc) : 0;
      const bTime = b.lastMessageAtUtc ? Date.parse(b.lastMessageAtUtc) : 0;
      if (aTime !== bTime) return bTime - aTime;
      return (a.peerFullName || a.name).localeCompare(
        b.peerFullName || b.name,
        "tr-TR",
      );
    }

    if (a.roomKey === CHAT_GENERAL_ROOM_KEY) return -1;
    if (b.roomKey === CHAT_GENERAL_ROOM_KEY) return 1;
    if (a.isSystemDefault !== b.isSystemDefault) {
      return a.isSystemDefault ? -1 : 1;
    }
    return a.name.localeCompare(b.name, "tr-TR");
  });
}

function sortPresenceUsers(users: UserPresenceDto[]): UserPresenceDto[] {
  return [...users].sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
    return a.fullName.localeCompare(b.fullName, "tr-TR");
  });
}

function mergeMessages(
  existing: ChatMessageDto[],
  incoming: ChatMessageDto[],
): ChatMessageDto[] {
  const byId = new Map<string, ChatMessageDto>();
  for (const msg of existing) {
    byId.set(msg.id, msg);
  }
  for (const msg of incoming) {
    byId.set(msg.id, msg);
  }
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(a.sentAtUtc) - Date.parse(b.sentAtUtc),
  );
}

function isUserAllowedInRoom(
  room: ChatRoomDto,
  roles: string[],
  isAdmin: boolean,
): boolean {
  if (isAdmin) return true;
  if (room.roomType === "General") return true;
  if (!room.requiredRole) return true;
  return roles.includes(room.requiredRole);
}

function isHandshakeUnauthorized(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  return raw.includes("401") || raw.toLowerCase().includes("unauthorized");
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return null;
  try {
    const authUrl = await ensureEndpointUrl("auth");
    const { data } = await axios.post<GenericResult<LoginResponse>>(
      `${authUrl}/refresh`,
      { refreshToken },
      { headers: { "Content-Type": "application/json" } },
    );
    if (!data.isSuccess || !data.data) return null;
    tokenStore.setSession(data.data);
    return data.data.accessToken;
  } catch {
    return null;
  }
}

export interface UseTeamChatOptions {
  isOpen: boolean;
  activeView: "chat" | "people";
  activeRoomKey: string;
  onFallbackRoom: (roomKey: string) => void;
}

export function useTeamChat({
  isOpen,
  activeView,
  activeRoomKey,
  onFallbackRoom,
}: UseTeamChatOptions) {
  const { user, isAuthenticated, isBootstrapping, manifestError, isAdmin, canModerateChat } =
    useAuth();

  const shouldConnect =
    isAuthenticated && !isBootstrapping && !Boolean(manifestError);

  const isBrowserOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

  const [connectionState, setConnectionState] =
    useState<ChatConnectionState>("disconnected");
  const [rooms, setRooms] = useState<ChatRoomDto[]>([]);
  const [roomsLoaded, setRoomsLoaded] = useState(false);
  const [messagesByRoom, setMessagesByRoom] = useState<
    Record<string, RoomMessageBucket>
  >({});
  const [pendingByRoom, setPendingByRoom] = useState<
    Record<string, ChatUiMessage[]>
  >({});
  const [presenceUsers, setPresenceUsers] = useState<UserPresenceDto[]>([]);
  const [typingByRoom, setTypingByRoom] = useState<
    Record<string, TypingEntry[]>
  >({});
  const [unreadByRoom, setUnreadByRoom] = useState<Record<string, number>>({});
  const [notifications, setNotifications] = useState<ChatNotificationItem[]>(
    [],
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [sendingRoomKey, setSendingRoomKey] = useState<string | null>(null);
  const [lastIncomingTick, setLastIncomingTick] = useState<{
    roomKey: string;
    messageId: string;
    isOwn: boolean;
  } | null>(null);

  const clientRef = useRef<ChatSignalRClient | null>(null);
  const isOpenRef = useRef(isOpen);
  const activeViewRef = useRef(activeView);
  const activeRoomKeyRef = useRef(activeRoomKey);
  const roomsRef = useRef(rooms);
  const pendingByRoomRef = useRef(pendingByRoom);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef<boolean>(true);
  const flushInFlightRef = useRef(false);
  const userRef = useRef(user);
  const isAdminRef = useRef(isAdmin);
  const onFallbackRoomRef = useRef(onFallbackRoom);
  const notifTimersRef = useRef<Map<string, number>>(new Map());
  const messagesByRoomRef = useRef(messagesByRoom);
  const inFlightInitialRoomsRef = useRef<Set<string>>(new Set());
  const inFlightOlderRoomsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    messagesByRoomRef.current = messagesByRoom;
  }, [messagesByRoom]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  useEffect(() => {
    activeRoomKeyRef.current = activeRoomKey;
  }, [activeRoomKey]);

  useEffect(() => {
    roomsRef.current = rooms;
  }, [rooms]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = getChatSoundEnabled();
      setSoundEnabled(saved);
      soundEnabledRef.current = saved;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!shouldConnect) return;
    ensureChatAudioUnlocked();
  }, [shouldConnect]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      setChatSoundEnabled(next);
      if (next) {
        unlockAndPlayChatSound("group");
      } else {
        notifTimersRef.current.forEach((timer) => window.clearTimeout(timer));
        notifTimersRef.current.clear();
        setNotifications([]);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    pendingByRoomRef.current = pendingByRoom;
    const uid = user?.id;
    if (uid) {
      writePersistedOutbox(uid, pendingByRoom);
    }
  }, [pendingByRoom, user?.id]);

  // Restore queued/failed messages after reload (async to keep SSR hydration & React 19 clean)
  useEffect(() => {
    const uid = user?.id;
    if (!uid) return;
    const timer = window.setTimeout(() => {
      const saved = readPersistedOutbox(uid);
      if (Object.keys(saved).length > 0) {
        setPendingByRoom(saved);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user?.id]);

  useEffect(() => {
    userRef.current = user;
    isAdminRef.current = isAdmin;
  }, [user, isAdmin]);

  useEffect(() => {
    onFallbackRoomRef.current = onFallbackRoom;
  }, [onFallbackRoom]);

  const dismissNotification = useCallback((id: string) => {
    const timer = notifTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      notifTimersRef.current.delete(id);
    }
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const timers = notifTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const upsertMessageLocal = useCallback((message: ChatMessageDto) => {
    setMessagesByRoom((prev) => {
      const bucket = prev[message.roomKey] ?? EMPTY_BUCKET;
      const alreadyExists = bucket.items.some((m) => m.id === message.id);
      if (alreadyExists) return prev;
      return {
        ...prev,
        [message.roomKey]: {
          ...bucket,
          items: mergeMessages(bucket.items, [message]),
        },
      };
    });
  }, []);

  const updatePendingItem = useCallback(
    (
      roomKey: string,
      localId: string,
      patch: Partial<ChatUiMessage>,
    ) => {
      setPendingByRoom((prev) => {
        const list = prev[roomKey];
        if (!list) return prev;
        return {
          ...prev,
          [roomKey]: list.map((item) =>
            item.id === localId ? { ...item, ...patch } : item,
          ),
        };
      });
    },
    [],
  );

  const removePendingItem = useCallback((roomKey: string, localId: string) => {
    setPendingByRoom((prev) => {
      const list = prev[roomKey];
      if (!list) return prev;
      const filtered = list.filter((item) => item.id !== localId);
      if (filtered.length === 0) {
        const next = { ...prev };
        delete next[roomKey];
        return next;
      }
      return { ...prev, [roomKey]: filtered };
    });
  }, []);

  const deliverPendingItem = useCallback(
    async (item: ChatUiMessage): Promise<boolean> => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        updatePendingItem(item.roomKey, item.id, {
          deliveryStatus: "queued",
          errorText: "İnternet bağlantısı bekleniyor.",
        });
        return false;
      }

      updatePendingItem(item.roomKey, item.id, {
        deliveryStatus: "sending",
        errorText: null,
      });

      try {
        const client = clientRef.current;
        const sent =
          client && client.isConnected
            ? await client.sendMessage(item.roomKey, item.content)
            : item.targetPeerUserId
              ? await sendDirectMessageRest(item.targetPeerUserId, {
                  content: item.content,
                })
              : await sendChatMessageRest(item.roomKey, {
                  content: item.content,
                });

        removePendingItem(item.roomKey, item.id);
        upsertMessageLocal(sent);
        setLastIncomingTick({
          roomKey: sent.roomKey,
          messageId: sent.id,
          isOwn: true,
        });
        return true;
      } catch (error) {
        if (isNetworkFailure(error)) {
          updatePendingItem(item.roomKey, item.id, {
            deliveryStatus: "queued",
            errorText: "Bağlantı gelince otomatik gönderilecek.",
          });
        } else {
          updatePendingItem(item.roomKey, item.id, {
            deliveryStatus: "failed",
            errorText: extractChatErrorMessage(error),
          });
        }
        return false;
      }
    },
    [removePendingItem, updatePendingItem, upsertMessageLocal],
  );

  const flushQueuedMessages = useCallback(async () => {
    if (flushInFlightRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const queued: ChatUiMessage[] = [];
    for (const list of Object.values(pendingByRoomRef.current)) {
      for (const item of list) {
        if (item.deliveryStatus === "queued") {
          queued.push(item);
        }
      }
    }
    if (queued.length === 0) return;

    queued.sort((a, b) => Date.parse(a.sentAtUtc) - Date.parse(b.sentAtUtc));
    flushInFlightRef.current = true;
    try {
      for (const item of queued) {
        if (typeof navigator !== "undefined" && !navigator.onLine) break;
        await deliverPendingItem(item);
      }
    } finally {
      flushInFlightRef.current = false;
    }
  }, [deliverPendingItem]);

  const removeMessageLocal = useCallback(
    (roomKey: string, messageId: string) => {
      setMessagesByRoom((prev) => {
        const bucket = prev[roomKey];
        if (!bucket) return prev;
        return {
          ...prev,
          [roomKey]: {
            ...bucket,
            items: bucket.items.filter((m) => m.id !== messageId),
          },
        };
      });
    },
    [],
  );

  const loadRoomPage = useCallback(
    async (roomKey: string, pageNumber: number, mode: "initial" | "older" | "sync") => {
      if (mode === "initial") {
        if (inFlightInitialRoomsRef.current.has(roomKey)) return;
        inFlightInitialRoomsRef.current.add(roomKey);
      } else if (mode === "older") {
        if (inFlightOlderRoomsRef.current.has(roomKey)) return;
        inFlightOlderRoomsRef.current.add(roomKey);
      }

      setMessagesByRoom((prev) => {
        const bucket = prev[roomKey] ?? EMPTY_BUCKET;
        if (mode === "older" && (bucket.loadingMore || !bucket.hasNextPage)) {
          return prev;
        }
        return {
          ...prev,
          [roomKey]: {
            ...bucket,
            loading: mode === "initial",
            loadingMore: mode === "older",
            error: mode === "initial" ? null : bucket.error,
          },
        };
      });

      try {
        if (mode === "initial") {
          let currentPage = pageNumber;
          let accumulated: ChatMessageDto[] = [];
          let hasMore = false;

          while (currentPage <= INITIAL_MAX_PAGES) {
            const page = await getChatRoomMessages(roomKey, {
              pageNumber: currentPage,
              pageSize: MESSAGE_PAGE_SIZE,
            });

            accumulated = mergeMessages(accumulated, page.items);
            hasMore = Boolean(
              page.hasNextPage ?? page.totalPages > page.pageNumber,
            );

            const userMessageCount = accumulated.filter(
              (m) => m.messageType === "User",
            ).length;

            if (
              !hasMore ||
              userMessageCount >= INITIAL_MIN_USER_MESSAGES ||
              currentPage >= INITIAL_MAX_PAGES
            ) {
              break;
            }
            currentPage += 1;
          }

          setMessagesByRoom((prev) => {
            const bucket = prev[roomKey] ?? EMPTY_BUCKET;
            return {
              ...prev,
              [roomKey]: {
                items: mergeMessages(bucket.items, accumulated),
                pageNumber: currentPage,
                hasNextPage: hasMore,
                loaded: true,
                loading: false,
                loadingMore: false,
                error: null,
              },
            };
          });
          return;
        }

        const page = await getChatRoomMessages(roomKey, {
          pageNumber,
          pageSize: MESSAGE_PAGE_SIZE,
        });
        const hasMore = Boolean(
          page.hasNextPage ?? page.totalPages > page.pageNumber,
        );

        setMessagesByRoom((prev) => {
          const bucket = prev[roomKey] ?? EMPTY_BUCKET;
          return {
            ...prev,
            [roomKey]: {
              items: mergeMessages(bucket.items, page.items),
              pageNumber:
                mode === "sync"
                  ? Math.max(bucket.pageNumber, page.pageNumber)
                  : page.pageNumber,
              hasNextPage:
                mode === "sync" && bucket.loaded
                  ? bucket.hasNextPage
                  : hasMore,
              loaded: true,
              loading: false,
              loadingMore: false,
              error: null,
            },
          };
        });
      } catch (error) {
        const errMsg = extractChatErrorMessage(error);
        const status =
          typeof error === "object" && error !== null
            ? (error as { status?: number; response?: { status?: number } }).status ??
              (error as { response?: { status?: number } }).response?.status
            : undefined;

        setMessagesByRoom((prev) => {
          const bucket = prev[roomKey] ?? EMPTY_BUCKET;
          return {
            ...prev,
            [roomKey]: {
              ...bucket,
              loading: false,
              loadingMore: false,
              error: errMsg,
            },
          };
        });

        if (status === 403 && roomKey !== CHAT_GENERAL_ROOM_KEY) {
          showGlobalToast({
            severity: "warn",
            summary: "Oda Erişimi",
            detail: "Bu odaya erişim yetkiniz bulunmamaktadır.",
            life: 3500,
          });
          onFallbackRoomRef.current(CHAT_GENERAL_ROOM_KEY);
        }
      } finally {
        if (mode === "initial") {
          inFlightInitialRoomsRef.current.delete(roomKey);
        } else if (mode === "older") {
          inFlightOlderRoomsRef.current.delete(roomKey);
        }
      }
    },
    [],
  );

  // Presence + rooms + SignalR lifecycle
  useEffect(() => {
    if (!shouldConnect) {
      return;
    }

    let disposed = false;

    const refreshRoomsAndPresence = async () => {
      const [roomsRes, presenceRes] = await Promise.allSettled([
        getChatRooms(),
        getChatPresence(),
      ]);

      if (disposed) return;

      if (roomsRes.status === "fulfilled") {
        setRooms(sortRooms(roomsRes.value));
        setRoomsLoaded(true);
      } else {
        setRoomsLoaded(true);
      }

      if (presenceRes.status === "fulfilled") {
        setPresenceUsers(sortPresenceUsers(presenceRes.value.users));
      }
    };

    const handleIncomingMessage = (message: ChatMessageDto) => {
      if (disposed) return;

      const currentUserId = userRef.current?.id ?? null;
      const isOwn = Boolean(
        currentUserId && message.senderUserId === currentUserId,
      );

      // Synchronous dedup (safe with React 19 batched state updaters)
      const isDuplicate = seenMessageIdsRef.current.has(message.id);
      if (!isDuplicate) {
        seenMessageIdsRef.current.add(message.id);
        if (seenMessageIdsRef.current.size > 500) {
          const oldest = seenMessageIdsRef.current.values().next().value;
          if (oldest) seenMessageIdsRef.current.delete(oldest);
        }
      }

      setMessagesByRoom((prev) => {
        const bucket = prev[message.roomKey] ?? EMPTY_BUCKET;
        if (bucket.items.some((m) => m.id === message.id)) {
          return prev;
        }
        return {
          ...prev,
          [message.roomKey]: {
            ...bucket,
            items: mergeMessages(bucket.items, [message]),
          },
        };
      });

      // Remove matching optimistic pending bubble when server echoes our own message
      if (isOwn) {
        setPendingByRoom((prev) => {
          const list = prev[message.roomKey];
          if (!list || list.length === 0) return prev;
          const idx = list.findIndex(
            (item) =>
              item.deliveryStatus === "sending" &&
              item.content.trim() === message.content.trim(),
          );
          if (idx === -1) return prev;
          const nextList = list.filter((_, i) => i !== idx);
          if (nextList.length === 0) {
            const next = { ...prev };
            delete next[message.roomKey];
            return next;
          }
          return { ...prev, [message.roomKey]: nextList };
        });
      }

      // Clear typing state for sender when message arrives
      if (message.senderUserId) {
        setTypingByRoom((prev) => {
          const list = prev[message.roomKey];
          if (!list || !list.some((t) => t.userId === message.senderUserId)) {
            return prev;
          }
          return {
            ...prev,
            [message.roomKey]: list.filter(
              (t) => t.userId !== message.senderUserId,
            ),
          };
        });
      }

      // Update room summary counters (and add stub DM room if ReceiveMessage beat DirectRoomOpened)
      const matchedRoom = roomsRef.current.find(
        (r) => r.roomKey === message.roomKey,
      );
      const isDirect =
        message.roomKey.startsWith("dm:") ||
        matchedRoom?.roomType === "Direct";

      if (isDirect && !matchedRoom && !isOwn) {
        const stubRoom: ChatRoomDto = {
          id: message.roomKey,
          roomKey: message.roomKey,
          name: message.senderFullName,
          description: null,
          roomType: "Direct",
          requiredRole: null,
          isSystemDefault: false,
          messageCount: 1,
          lastMessageAtUtc: message.sentAtUtc,
          peerUserId: message.senderUserId,
          peerUserName: message.senderUserName,
          peerFullName: message.senderFullName,
          peerIsOnline: true,
        };
        setRooms((prev) =>
          prev.some((r) => r.roomKey === stubRoom.roomKey)
            ? prev
            : sortRooms([...prev, stubRoom]),
        );
      } else {
        setRooms((prev) =>
          sortRooms(
            prev.map((r) =>
              r.roomKey === message.roomKey
                ? {
                    ...r,
                    messageCount: r.messageCount + 1,
                    lastMessageAtUtc: message.sentAtUtc,
                  }
                : r,
            ),
          ),
        );
      }

      setLastIncomingTick({
        roomKey: message.roomKey,
        messageId: message.id,
        isOwn,
      });

      const isViewingThisRoom =
        isOpenRef.current &&
        activeViewRef.current === "chat" &&
        activeRoomKeyRef.current === message.roomKey;
      const isWindowUnfocused =
        typeof document !== "undefined" &&
        (document.visibilityState === "hidden" || !document.hasFocus());

      // Only user messages from others trigger unread badges, notifications, and sounds
      if (message.messageType === "User" && !isOwn && !isDuplicate) {
        if (!isViewingThisRoom) {
          setUnreadByRoom((prev) => ({
            ...prev,
            [message.roomKey]: (prev[message.roomKey] ?? 0) + 1,
          }));
        }

        // Ses/bildirim sessize alınmışsa pop-up, ses ve tarayıcı bildirimi gösterme
        if (soundEnabledRef.current) {
          if (!isViewingThisRoom || isWindowUnfocused) {
            const roomDisplayName = isDirect
              ? "Özel Mesaj"
              : matchedRoom?.name ?? "Genel Sohbet";
            const item: ChatNotificationItem = {
              id: message.id,
              roomKey: message.roomKey,
              roomName: roomDisplayName,
              isDirect,
              senderKey: message.senderUserId ?? message.senderUserName,
              senderFullName: message.senderFullName,
              senderRole: message.senderRoles[0] ?? null,
              content: message.content,
              sentAtUtc: message.sentAtUtc,
            };

            setNotifications((prev) => {
              if (prev.some((n) => n.id === item.id)) return prev;
              const next = [...prev, item];
              return next.length > 3 ? next.slice(next.length - 3) : next;
            });

            const existingTimer = notifTimersRef.current.get(item.id);
            if (existingTimer !== undefined) {
              window.clearTimeout(existingTimer);
            }
            const timer = window.setTimeout(() => {
              notifTimersRef.current.delete(item.id);
              setNotifications((prev) => prev.filter((n) => n.id !== item.id));
            }, NOTIFICATION_DURATION_MS);
            notifTimersRef.current.set(item.id, timer);

            playChatNotificationSound(isDirect ? "dm" : "group");

            if (
              isWindowUnfocused &&
              typeof Notification !== "undefined" &&
              Notification.permission === "granted"
            ) {
              try {
                const browserNotif = new Notification(
                  isDirect
                    ? `${message.senderFullName} (Özel Mesaj)`
                    : `${message.senderFullName} · ${roomDisplayName}`,
                  {
                    body: message.content,
                    tag: `erp-chat-${message.roomKey}`,
                  },
                );
                browserNotif.onclick = () => {
                  window.focus();
                  browserNotif.close();
                };
              } catch {
                // Ignore Notification constructor errors in restricted contexts
              }
            }
          } else {
            playChatNotificationSound("soft");
          }
        }
      }
    };

    const handleMessageDeleted = (payload: {
      messageId: string;
      roomKey: string;
    }) => {
      if (disposed) return;
      removeMessageLocal(payload.roomKey, payload.messageId);
    };

    const handlePresenceChanged = (presence: UserPresenceDto) => {
      if (disposed) return;
      setPresenceUsers((prev) => {
        const idx = prev.findIndex((u) => u.userId === presence.userId);
        const next =
          idx === -1
            ? [...prev, presence]
            : prev.map((u, i) => (i === idx ? presence : u));
        return sortPresenceUsers(next);
      });
      setRooms((prev) =>
        prev.map((room) =>
          room.roomType === "Direct" && room.peerUserId === presence.userId
            ? { ...room, peerIsOnline: presence.isOnline }
            : room,
        ),
      );
    };

    const handleTypingChanged = (typing: TypingStatusDto) => {
      if (disposed) return;
      const currentUserId = userRef.current?.id ?? null;
      if (currentUserId && typing.userId === currentUserId) return;

      setTypingByRoom((prev) => {
        const list = prev[typing.roomKey] ?? [];
        const withoutUser = list.filter((t) => t.userId !== typing.userId);
        if (!typing.isTyping) {
          return withoutUser.length === list.length
            ? prev
            : { ...prev, [typing.roomKey]: withoutUser };
        }
        return {
          ...prev,
          [typing.roomKey]: [
            ...withoutUser,
            {
              userId: typing.userId,
              userName: typing.userName,
              fullName: typing.fullName,
              expiresAt: Date.now() + TYPING_TTL_MS,
            },
          ],
        };
      });
    };

    const handleRoomCreated = (room: ChatRoomDto) => {
      if (disposed) return;
      const roles = userRef.current?.roles ?? [];
      if (!isUserAllowedInRoom(room, roles, isAdminRef.current)) return;

      setRooms((prev) => {
        if (prev.some((r) => r.roomKey === room.roomKey)) return prev;
        return sortRooms([...prev, room]);
      });

      void clientRef.current?.joinRoom(room.roomKey).catch(() => undefined);
    };

    const handleDirectRoomOpened = (room: ChatRoomDto) => {
      if (disposed) return;
      setRooms((prev) => {
        const idx = prev.findIndex((r) => r.roomKey === room.roomKey);
        if (idx === -1) {
          return sortRooms([...prev, room]);
        }
        const next = prev.map((r, i) => (i === idx ? { ...r, ...room } : r));
        return sortRooms(next);
      });
    };

    const startChat = async () => {
      await refreshRoomsAndPresence();
      if (disposed) return;

      const hubUrl = await resolveChatHubUrl();
      if (disposed) return;

      const client = new ChatSignalRClient(
        hubUrl,
        () => tokenStore.getAccessToken(),
        {
          onMessage: handleIncomingMessage,
          onMessageDeleted: handleMessageDeleted,
          onPresenceChanged: handlePresenceChanged,
          onTypingChanged: handleTypingChanged,
          onRoomCreated: handleRoomCreated,
          onDirectRoomOpened: handleDirectRoomOpened,
          onConnectionStateChange: (state) => {
            if (!disposed) setConnectionState(state);
          },
          onReconnectedSync: async () => {
            if (disposed) return;
            const currentClient = clientRef.current;
            if (!currentClient) return;

            const [roomsRes, presenceRes] = await Promise.allSettled([
              currentClient.getAccessibleRooms(),
              getChatPresence(),
            ]);

            if (disposed) return;

            if (roomsRes.status === "fulfilled") {
              const prevByKey = new Map(
                roomsRef.current.map((r) => [r.roomKey, r]),
              );
              const missedRooms: ChatRoomDto[] = [];
              for (const nextRoom of roomsRes.value) {
                const prevRoom = prevByKey.get(nextRoom.roomKey);
                if (!prevRoom) continue;
                const isViewingThis =
                  isOpenRef.current &&
                  activeViewRef.current === "chat" &&
                  activeRoomKeyRef.current === nextRoom.roomKey;
                if (isViewingThis) continue;

                const prevTs = prevRoom.lastMessageAtUtc
                  ? Date.parse(prevRoom.lastMessageAtUtc)
                  : 0;
                const nextTs = nextRoom.lastMessageAtUtc
                  ? Date.parse(nextRoom.lastMessageAtUtc)
                  : 0;
                if (
                  nextRoom.messageCount > prevRoom.messageCount ||
                  nextTs > prevTs
                ) {
                  missedRooms.push(nextRoom);
                }
              }

              if (missedRooms.length > 0) {
                setUnreadByRoom((prev) => {
                  const next = { ...prev };
                  for (const room of missedRooms) {
                    const prevRoom = prevByKey.get(room.roomKey);
                    const delta = prevRoom
                      ? Math.max(1, room.messageCount - prevRoom.messageCount)
                      : 1;
                    next[room.roomKey] = (next[room.roomKey] ?? 0) + delta;
                  }
                  return next;
                });
                if (soundEnabledRef.current) {
                  playChatNotificationSound("group");
                }
              }

              setRooms(sortRooms(roomsRes.value));
            }
            if (presenceRes.status === "fulfilled") {
              setPresenceUsers(sortPresenceUsers(presenceRes.value.users));
            }

            if (isOpenRef.current && activeViewRef.current === "chat") {
              await loadRoomPage(activeRoomKeyRef.current, 1, "sync");
            }
            await flushQueuedMessages();
          },
        },
      );

      clientRef.current = client;

      try {
        await client.start();
      } catch (err) {
        if (!disposed && isHandshakeUnauthorized(err)) {
          const newToken = await tryRefreshAccessToken();
          if (newToken && !disposed) {
            await client.start().catch(() => undefined);
          }
        }
      }

      if (!disposed && client.isConnected) {
        const [roomsRes, onlineRes] = await Promise.allSettled([
          client.getAccessibleRooms(),
          client.getOnlineUsers(),
        ]);
        if (disposed) return;

        if (roomsRes.status === "fulfilled" && roomsRes.value.length > 0) {
          setRooms(sortRooms(roomsRes.value));
          setRoomsLoaded(true);
        }
        if (onlineRes.status === "fulfilled" && onlineRes.value.length > 0) {
          setPresenceUsers((prev) => {
            const byId = new Map<string, UserPresenceDto>();
            for (const u of prev) byId.set(u.userId, u);
            for (const u of onlineRes.value) byId.set(u.userId, u);
            return sortPresenceUsers(Array.from(byId.values()));
          });
        }
      }
    };

    const unregisterLogout = registerBeforeLogoutHook(async () => {
      const uid = userRef.current?.id;
      if (uid) {
        try {
          window.localStorage.removeItem(getOutboxStorageKey(uid));
        } catch {
          // ignore
        }
      }
      setPendingByRoom({});
      const activeClient = clientRef.current;
      clientRef.current = null;
      if (activeClient) {
        await activeClient.stop();
      }
    });

    void startChat();

    return () => {
      disposed = true;
      unregisterLogout();
      const activeClient = clientRef.current;
      clientRef.current = null;
      if (activeClient) {
        void activeClient.stop();
      }
    };
  }, [shouldConnect, loadRoomPage, removeMessageLocal, flushQueuedMessages]);

  // Auto-flush queued messages when browser comes back online
  useEffect(() => {
    if (!shouldConnect || !isBrowserOnline) return;
    const timer = window.setTimeout(() => {
      void flushQueuedMessages();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [shouldConnect, isBrowserOnline, flushQueuedMessages]);

  // Typing TTL cleanup (6s failsafe so stale indicators vanish)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setTypingByRoom((prev) => {
        let changed = false;
        const next: Record<string, TypingEntry[]> = {};
        for (const [roomKey, list] of Object.entries(prev)) {
          const filtered = list.filter((entry) => entry.expiresAt > now);
          if (filtered.length !== list.length) {
            changed = true;
          }
          if (filtered.length > 0) {
            next[roomKey] = filtered;
          }
        }
        return changed ? next : prev;
      });
    }, 2000);

    return () => window.clearInterval(interval);
  }, []);

  // Preload active room when opening chat widget, and clear unread/notifications when viewing chat
  useEffect(() => {
    if (!shouldConnect || !isOpen) return;

    const bucket = messagesByRoomRef.current[activeRoomKey];
    if (
      (!bucket || (!bucket.loaded && !bucket.loading)) &&
      !inFlightInitialRoomsRef.current.has(activeRoomKey)
    ) {
      void loadRoomPage(activeRoomKey, 1, "initial");
    }

    if (activeView !== "chat") return;

    const timer = window.setTimeout(() => {
      setUnreadByRoom((prev) => {
        if (!prev[activeRoomKey]) return prev;
        const next = { ...prev };
        delete next[activeRoomKey];
        return next;
      });
      setNotifications((prev) => {
        if (!prev.some((n) => n.roomKey === activeRoomKey)) return prev;
        for (const n of prev) {
          if (n.roomKey === activeRoomKey) {
            const t = notifTimersRef.current.get(n.id);
            if (t !== undefined) {
              window.clearTimeout(t);
              notifTimersRef.current.delete(n.id);
            }
          }
        }
        return prev.filter((n) => n.roomKey !== activeRoomKey);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [shouldConnect, isOpen, activeView, activeRoomKey, loadRoomPage]);

  const loadOlderMessages = useCallback(
    async (roomKey: string) => {
      const bucket = messagesByRoomRef.current[roomKey];
      if (
        !bucket ||
        !bucket.hasNextPage ||
        bucket.loadingMore ||
        inFlightOlderRoomsRef.current.has(roomKey)
      ) {
        return;
      }
      await loadRoomPage(roomKey, bucket.pageNumber + 1, "older");
    },
    [loadRoomPage],
  );

  const retryLoadRoom = useCallback(
    async (roomKey: string) => {
      await loadRoomPage(roomKey, 1, "initial");
    },
    [loadRoomPage],
  );

  const sendMessage = useCallback(
    async (roomKey: string, rawContent: string): Promise<void> => {
      const content = rawContent.trim();
      if (!content) {
        throw new Error("Mesaj içeriği boş olamaz.");
      }
      if (content.length > 4000) {
        throw new Error("Mesaj en fazla 4000 karakter olabilir.");
      }

      const currentUser = userRef.current;
      const targetRoom = roomsRef.current.find((r) => r.roomKey === roomKey);
      const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const onlineNow =
        typeof navigator === "undefined" ? true : navigator.onLine;

      const optimisticMsg: ChatUiMessage = {
        id: localId,
        roomKey,
        senderUserId: currentUser?.id ?? null,
        senderUserName: currentUser?.userName ?? "",
        senderFullName: currentUser?.fullName ?? "",
        senderRoles: currentUser?.roles ?? [],
        content,
        messageType: "User",
        sentAtUtc: new Date().toISOString(),
        deliveryStatus: onlineNow ? "sending" : "queued",
        errorText: onlineNow ? null : "İnternet bağlantısı bekleniyor.",
        targetPeerUserId:
          targetRoom?.roomType === "Direct"
            ? targetRoom.peerUserId ?? null
            : null,
        isLocalOnly: true,
      };

      setPendingByRoom((prev) => ({
        ...prev,
        [roomKey]: [...(prev[roomKey] ?? []), optimisticMsg],
      }));
      setLastIncomingTick({
        roomKey,
        messageId: localId,
        isOwn: true,
      });

      if (!onlineNow) {
        return;
      }

      setSendingRoomKey(roomKey);
      try {
        await deliverPendingItem(optimisticMsg);
      } finally {
        setSendingRoomKey(null);
      }
    },
    [deliverPendingItem],
  );

  const retryPendingMessage = useCallback(
    async (roomKey: string, localId: string): Promise<void> => {
      const list = pendingByRoomRef.current[roomKey];
      const item = list?.find((m) => m.id === localId);
      if (!item) return;

      setSendingRoomKey(roomKey);
      try {
        await deliverPendingItem(item);
      } finally {
        setSendingRoomKey(null);
      }
    },
    [deliverPendingItem],
  );

  const retryAllPending = useCallback(async (): Promise<void> => {
    const items: ChatUiMessage[] = [];
    for (const list of Object.values(pendingByRoomRef.current)) {
      for (const item of list) {
        if (item.deliveryStatus === "failed" || item.deliveryStatus === "queued") {
          items.push(item);
        }
      }
    }
    items.sort((a, b) => Date.parse(a.sentAtUtc) - Date.parse(b.sentAtUtc));
    for (const item of items) {
      await deliverPendingItem(item);
    }
  }, [deliverPendingItem]);

  const discardPendingMessage = useCallback(
    (roomKey: string, localId: string) => {
      removePendingItem(roomKey, localId);
    },
    [removePendingItem],
  );

  const openDirectChat = useCallback(
    async (targetUserId: string): Promise<ChatRoomDto> => {
      if (userRef.current?.id === targetUserId) {
        throw new Error("Kendinize özel mesaj gönderemezsiniz.");
      }

      const client = clientRef.current;
      const room =
        client && client.isConnected
          ? await client.openDirectChat(targetUserId)
          : await openDirectChatRest(targetUserId);

      setRooms((prev) => {
        const idx = prev.findIndex((r) => r.roomKey === room.roomKey);
        if (idx === -1) {
          return sortRooms([...prev, room]);
        }
        const next = prev.map((r, i) => (i === idx ? { ...r, ...room } : r));
        return sortRooms(next);
      });

      return room;
    },
    [],
  );

  const deleteMessage = useCallback(
    async (message: ChatMessageDto): Promise<void> => {
      if (!canModerateChat) {
        throw new Error("Mesaj silme yetkisi yalnızca Admin rolüne aittir.");
      }

      try {
        const client = clientRef.current;
        if (client && client.isConnected) {
          await client.deleteMessage(message.id);
        } else {
          await deleteChatMessageRest(message.id);
        }
        removeMessageLocal(message.roomKey, message.id);
      } catch (error) {
        const msg = extractChatErrorMessage(error);
        const status =
          typeof error === "object" && error !== null
            ? (error as { status?: number; response?: { status?: number } }).status ??
              (error as { response?: { status?: number } }).response?.status
            : undefined;

        if (status === 404 || msg.toLowerCase().includes("bulunamadı")) {
          removeMessageLocal(message.roomKey, message.id);
          return;
        }
        throw new Error(msg);
      }
    },
    [canModerateChat, removeMessageLocal],
  );

  const notifyTyping = useCallback((roomKey: string) => {
    void clientRef.current?.notifyTyping(roomKey);
  }, []);

  const notifyStopTyping = useCallback((roomKey: string) => {
    void clientRef.current?.notifyStopTyping(roomKey);
  }, []);

  const addRoom = useCallback(
    async (request: CreateChatRoomRequest): Promise<ChatRoomDto> => {
      const created = await createChatRoom(request);
      setRooms((prev) => {
        if (prev.some((r) => r.roomKey === created.roomKey)) return prev;
        return sortRooms([...prev, created]);
      });
      if (clientRef.current?.isConnected) {
        await clientRef.current.joinRoom(created.roomKey).catch(() => undefined);
      }
      return created;
    },
    [],
  );

  const removeRoom = useCallback(
    async (roomKey: string): Promise<void> => {
      await deleteChatRoom(roomKey);
      setRooms((prev) => prev.filter((r) => r.roomKey !== roomKey));
      setMessagesByRoom((prev) => {
        const next = { ...prev };
        delete next[roomKey];
        return next;
      });
      setUnreadByRoom((prev) => {
        const next = { ...prev };
        delete next[roomKey];
        return next;
      });
      if (activeRoomKeyRef.current === roomKey) {
        onFallbackRoomRef.current(CHAT_GENERAL_ROOM_KEY);
      }
    },
    [],
  );

  const refreshPresence = useCallback(async () => {
    try {
      const snapshot = await getChatPresence();
      setPresenceUsers(sortPresenceUsers(snapshot.users));
    } catch {
      // Keep existing snapshot on transient error
    }
  }, []);

  const onlineCount = useMemo(
    () => presenceUsers.filter((u) => u.isOnline).length,
    [presenceUsers],
  );

  const totalUnread = useMemo(
    () => Object.values(unreadByRoom).reduce((sum, count) => sum + count, 0),
    [unreadByRoom],
  );

  const baseTitleRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (baseTitleRef.current === null) {
      baseTitleRef.current = document.title.replace(
        /^\(\d+\)\s+Yeni mesaj\s+•\s+/,
        "",
      );
    }
    const baseTitle = baseTitleRef.current;
    document.title =
      totalUnread > 0 ? `(${totalUnread}) Yeni mesaj • ${baseTitle}` : baseTitle;

    return () => {
      if (baseTitleRef.current !== null) {
        document.title = baseTitleRef.current;
      }
    };
  }, [totalUnread]);

  const pendingStats = useMemo(() => {
    let queued = 0;
    let failed = 0;
    const byRoom: Record<string, { queued: number; failed: number }> = {};

    for (const [roomKey, list] of Object.entries(pendingByRoom)) {
      let rq = 0;
      let rf = 0;
      for (const item of list) {
        if (item.deliveryStatus === "queued") {
          rq += 1;
          queued += 1;
        } else if (item.deliveryStatus === "failed") {
          rf += 1;
          failed += 1;
        }
      }
      if (rq > 0 || rf > 0) {
        byRoom[roomKey] = { queued: rq, failed: rf };
      }
    }

    return { queued, failed, byRoom };
  }, [pendingByRoom]);

  const activeBucket = useMemo(() => {
    const serverBucket = messagesByRoom[activeRoomKey] ?? EMPTY_BUCKET;
    const pendingItems = pendingByRoom[activeRoomKey] ?? [];
    if (pendingItems.length === 0) {
      return serverBucket as Omit<RoomMessageBucket, "items"> & {
        items: ChatUiMessage[];
      };
    }
    return {
      ...serverBucket,
      items: mergeUiMessages(serverBucket.items, pendingItems),
    };
  }, [messagesByRoom, pendingByRoom, activeRoomKey]);

  return {
    connectionState,
    isBrowserOnline,
    rooms,
    roomsLoaded,
    activeBucket,
    presenceUsers,
    onlineCount,
    totalUsersCount: presenceUsers.length,
    typingUsers: typingByRoom[activeRoomKey] ?? [],
    unreadByRoom,
    totalUnread,
    queuedCount: pendingStats.queued,
    failedCount: pendingStats.failed,
    pendingStatusByRoom: pendingStats.byRoom,
    notifications,
    dismissNotification,
    soundEnabled,
    toggleSound,
    sendingRoomKey,
    lastIncomingTick,
    loadOlderMessages,
    retryLoadRoom,
    sendMessage,
    retryPendingMessage,
    retryAllPending,
    discardPendingMessage,
    openDirectChat,
    deleteMessage,
    notifyTyping,
    notifyStopTyping,
    addRoom,
    removeRoom,
    refreshPresence,
  };
}

