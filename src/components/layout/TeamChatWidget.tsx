"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Avatar } from "primereact/avatar";
import { confirmDialog } from "primereact/confirmdialog";
import { InputText } from "primereact/inputtext";
import { Skeleton } from "primereact/skeleton";
import { useNavigationProgress } from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { getChatRoomMessages } from "@/features/chat/api";
import { CreateRoomDialog } from "@/features/chat/CreateRoomDialog";
import {
  useTeamChat,
  type TypingEntry,
} from "@/features/chat/useTeamChat";
import { extractChatErrorMessage } from "@/lib/chatClient";
import { BRAND_NAME } from "@/lib/constants";
import { getInitials } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import {
  CHAT_GENERAL_ROOM_KEY,
  type ChatMessageDto,
} from "@/types/chat";

const MAX_MESSAGE_LENGTH = 4000;
const GROUP_WINDOW_MS = 3 * 60 * 1000;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const todayKey = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (date.toDateString() === todayKey) return "Bugün";
  if (date.toDateString() === yesterday.toDateString()) return "Dün";
  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatLastSeen(iso: string | null): string {
  if (!iso) return "Çevrimdışı";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Çevrimdışı";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return `Son görülme ${formatTime(iso)}`;
  }
  return `Son görülme ${date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
  })} ${formatTime(iso)}`;
}

function formatTypingText(users: TypingEntry[]): string | null {
  if (users.length === 0) return null;
  if (users.length === 1) return `${users[0].fullName} yazıyor...`;
  if (users.length === 2) {
    return `${users[0].fullName} ve ${users[1].fullName} yazıyor...`;
  }
  return `${users.length} kişi yazıyor...`;
}

function getConnectionDotClass(
  state: "connecting" | "connected" | "reconnecting" | "disconnected",
): string {
  if (state === "connected") return "bg-emerald-400";
  if (state === "connecting" || state === "reconnecting") {
    return "bg-amber-400 animate-pulse";
  }
  return "bg-red-400";
}

function getConnectionLabel(
  state: "connecting" | "connected" | "reconnecting" | "disconnected",
): string {
  if (state === "connected") return "Canlı";
  if (state === "connecting") return "Bağlanıyor";
  if (state === "reconnecting") return "Yeniden bağlanıyor";
  return "Çevrimdışı";
}

function getConnectionBadgeClass(
  state: "connecting" | "connected" | "reconnecting" | "disconnected",
): string {
  if (state === "connected") {
    return "border-emerald-400/30 bg-emerald-500/15 text-emerald-200";
  }
  if (state === "connecting" || state === "reconnecting") {
    return "border-amber-400/30 bg-amber-500/15 text-amber-200";
  }
  return "border-red-400/30 bg-red-500/15 text-red-200";
}

function isSameMessageGroup(
  prev: ChatMessageDto | undefined,
  current: ChatMessageDto,
): boolean {
  if (!prev || prev.messageType !== "User" || current.messageType !== "User") {
    return false;
  }
  if (!prev.senderUserId || prev.senderUserId !== current.senderUserId) {
    return false;
  }
  const prevTime = Date.parse(prev.sentAtUtc);
  const currTime = Date.parse(current.sentAtUtc);
  if (Number.isNaN(prevTime) || Number.isNaN(currTime)) return false;
  return (
    new Date(prevTime).toDateString() === new Date(currTime).toDateString() &&
    currTime - prevTime < GROUP_WINDOW_MS
  );
}

interface SearchState {
  loading: boolean;
  items: ChatMessageDto[];
  error: string | null;
  query: string;
}

const EMPTY_SEARCH: SearchState = {
  loading: false,
  items: [],
  error: null,
  query: "",
};

export function TeamChatWidget() {
  const { user, isAuthenticated, isBootstrapping, manifestError, canModerateChat } =
    useAuth();
  const { currentPath } = useNavigationProgress();

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [activeView, setActiveView] = useState<"chat" | "people">("chat");
  const [sidebarTab, setSidebarTab] = useState<"rooms" | "people">("rooms");
  const [activeRoomKey, setActiveRoomKey] = useState<string>(
    CHAT_GENERAL_ROOM_KEY,
  );
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [peopleSearch, setPeopleSearch] = useState("");
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  // In-room message search
  const [searchOpen, setSearchOpen] = useState(false);
  const [messageSearch, setMessageSearch] = useState("");
  const [searchState, setSearchState] = useState<SearchState>(EMPTY_SEARCH);

  const listRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isAtBottomRef = useRef(true);
  const prevScrollHeightRef = useRef<number | null>(null);
  const lastRoomRef = useRef<string>(activeRoomKey);
  const prevTickMessageIdRef = useRef<string | null>(null);

  const handleFallbackRoom = useCallback((roomKey: string) => {
    setActiveRoomKey(roomKey);
    setActiveView("chat");
  }, []);

  const chat = useTeamChat({
    isOpen: open,
    activeView: expanded ? "chat" : activeView,
    activeRoomKey,
    onFallbackRoom: handleFallbackRoom,
  });

  const activeRoom = useMemo(
    () =>
      chat.rooms.find((r) => r.roomKey === activeRoomKey) ?? {
        id: "default-general",
        roomKey: CHAT_GENERAL_ROOM_KEY,
        name: "Genel Sohbet",
        description: "Tüm şirket çalışanlarının ortak iletişim kanalı.",
        roomType: "General" as const,
        requiredRole: null,
        isSystemDefault: true,
        messageCount: 0,
        lastMessageAtUtc: null,
      },
    [chat.rooms, activeRoomKey],
  );

  const roomsList = chat.rooms.length > 0 ? chat.rooms : [activeRoom];

  const filteredPresence = useMemo(() => {
    const q = peopleSearch.trim().toLocaleLowerCase("tr-TR");
    if (!q) return chat.presenceUsers;
    return chat.presenceUsers.filter(
      (u) =>
        u.fullName.toLocaleLowerCase("tr-TR").includes(q) ||
        u.userName.toLocaleLowerCase("tr-TR").includes(q) ||
        u.roles.some((r) => r.toLocaleLowerCase("tr-TR").includes(q)),
    );
  }, [chat.presenceUsers, peopleSearch]);

  const typingText = useMemo(
    () => formatTypingText(chat.typingUsers),
    [chat.typingUsers],
  );

  const isSearching = searchOpen && messageSearch.trim().length > 0;
  const displayedItems = isSearching
    ? searchState.items
    : chat.activeBucket.items;

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isAtBottomRef.current = true;
    setHasNewBelow(false);
  }, []);

  // Debounced in-room message search
  useEffect(() => {
    if (!open || !searchOpen) return;
    const q = messageSearch.trim();
    if (!q) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchState({ loading: true, items: [], error: null, query: q });
      void getChatRoomMessages(activeRoomKey, {
        pageNumber: 1,
        pageSize: 30,
        search: q,
      })
        .then((page) => {
          if (cancelled) return;
          setSearchState({
            loading: false,
            items: page.items,
            error: null,
            query: q,
          });
        })
        .catch((error) => {
          if (cancelled) return;
          setSearchState({
            loading: false,
            items: [],
            error: extractChatErrorMessage(error),
            query: q,
          });
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, searchOpen, messageSearch, activeRoomKey]);

  // Clear copy checkmark after 1.5s
  useEffect(() => {
    if (!copiedMsgId) return;
    const timer = window.setTimeout(() => {
      setCopiedMsgId(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [copiedMsgId]);

  // Preserve scroll offset after loading older messages; auto-scroll on room change / initial load
  useEffect(() => {
    const el = listRef.current;
    if (!el || !open || (!expanded && activeView !== "chat") || isSearching) {
      return;
    }

    if (prevScrollHeightRef.current !== null) {
      const diff = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = Math.max(0, diff);
      prevScrollHeightRef.current = null;
      return;
    }

    if (lastRoomRef.current !== activeRoomKey) {
      lastRoomRef.current = activeRoomKey;
      const timer = window.setTimeout(() => scrollToBottom("auto"), 0);
      return () => window.clearTimeout(timer);
    }

    if (
      chat.activeBucket.loaded &&
      chat.activeBucket.items.length > 0 &&
      isAtBottomRef.current
    ) {
      const timer = window.setTimeout(() => scrollToBottom("auto"), 0);
      return () => window.clearTimeout(timer);
    }
  }, [
    open,
    expanded,
    activeView,
    activeRoomKey,
    isSearching,
    chat.activeBucket.loaded,
    chat.activeBucket.items.length,
    scrollToBottom,
  ]);

  // Show "↓ Yeni mesaj" pill if user scrolled up and another user's message arrives
  useEffect(() => {
    const tick = chat.lastIncomingTick;
    if (!tick || tick.messageId === prevTickMessageIdRef.current) return;
    prevTickMessageIdRef.current = tick.messageId;

    if (
      !open ||
      (!expanded && activeView !== "chat") ||
      tick.roomKey !== activeRoomKey ||
      isSearching
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (tick.isOwn || isAtBottomRef.current) {
        scrollToBottom("smooth");
      } else {
        setHasNewBelow(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    chat.lastIncomingTick,
    open,
    expanded,
    activeView,
    activeRoomKey,
    isSearching,
    scrollToBottom,
  ]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !createRoomOpen) {
        if (searchOpen) {
          setSearchOpen(false);
          setMessageSearch("");
          setSearchState(EMPTY_SEARCH);
          return;
        }
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, createRoomOpen, searchOpen]);

  const handleRoomSwitch = (nextRoomKey: string) => {
    if (
      nextRoomKey === activeRoomKey &&
      (expanded || activeView === "chat")
    ) {
      return;
    }
    chat.notifyStopTyping(activeRoomKey);
    setActiveRoomKey(nextRoomKey);
    setActiveView("chat");
    setInputError(null);
    setHasNewBelow(false);
    setMessageSearch("");
    setSearchState(EMPTY_SEARCH);
    isAtBottomRef.current = true;
  };

  const handleToggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setMessageSearch("");
      setSearchState(EMPTY_SEARCH);
      return;
    }
    setSearchOpen(true);
    setActiveView("chat");
    window.setTimeout(() => searchInputRef.current?.focus(), 40);
  };

  const handleMessageScroll = () => {
    if (isSearching) return;
    const el = listRef.current;
    if (!el) return;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 64;
    isAtBottomRef.current = atBottom;
    if (atBottom && hasNewBelow) {
      setHasNewBelow(false);
    }

    if (
      el.scrollTop < 48 &&
      chat.activeBucket.hasNextPage &&
      !chat.activeBucket.loadingMore &&
      !chat.activeBucket.loading
    ) {
      prevScrollHeightRef.current = el.scrollHeight;
      void chat.loadOlderMessages(activeRoomKey);
    }
  };

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setInputError("Mesaj içeriği boş olamaz.");
      return;
    }
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setInputError("Mesaj en fazla 4000 karakter olabilir.");
      return;
    }

    setInputError(null);
    setDraft("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    chat.notifyStopTyping(activeRoomKey);

    try {
      await chat.sendMessage(activeRoomKey, trimmed);
    } catch (error) {
      setDraft(trimmed);
      setInputError(extractChatErrorMessage(error));
    }
  };

  const handleCopyMessage = async (msg: ChatMessageDto) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMsgId(msg.id);
    } catch {
      showGlobalToast({
        severity: "warn",
        summary: "Kopyalanamadı",
        detail: "Tarayıcı pano erişimine izin vermedi.",
        life: 2500,
      });
    }
  };

  const handleDeleteMessage = (msg: ChatMessageDto) => {
    confirmDialog({
      header: "Mesajı Sil",
      message:
        "Bu mesaj tüm kullanıcılardan kalıcı olarak silinecek. Onaylıyor musunuz?",
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Sil",
      rejectLabel: "Vazgeç",
      acceptClassName: "p-button-danger",
      accept: () => {
        void chat
          .deleteMessage(msg)
          .then(() => {
            if (isSearching) {
              setSearchState((prev) => ({
                ...prev,
                items: prev.items.filter((item) => item.id !== msg.id),
              }));
            }
            showGlobalToast({
              severity: "success",
              summary: "Mesaj Silindi",
              detail: "Mesaj odadan kaldırıldı.",
              life: 2200,
            });
          })
          .catch((error) => {
            showGlobalToast({
              severity: "error",
              summary: "Silme Hatası",
              detail: extractChatErrorMessage(error),
              life: 4000,
            });
          });
      },
    });
  };

  const handleDeleteRoom = () => {
    if (
      activeRoom.isSystemDefault ||
      activeRoom.roomKey === CHAT_GENERAL_ROOM_KEY
    ) {
      return;
    }
    confirmDialog({
      header: "Odayı Sil",
      message: `"${activeRoom.name}" odası kalıcı olarak silinecek. Onaylıyor musunuz?`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Odayı Sil",
      rejectLabel: "Vazgeç",
      acceptClassName: "p-button-danger",
      accept: () => {
        void chat
          .removeRoom(activeRoom.roomKey)
          .then(() => {
            showGlobalToast({
              severity: "success",
              summary: "Oda Silindi",
              detail: `"${activeRoom.name}" odası kaldırıldı.`,
              life: 2500,
            });
          })
          .catch((error) => {
            showGlobalToast({
              severity: "error",
              summary: "Oda Silinemedi",
              detail: extractChatErrorMessage(error),
              life: 4000,
            });
          });
      },
    });
  };

  if (
    !isAuthenticated ||
    isBootstrapping ||
    Boolean(manifestError) ||
    currentPath === "/login"
  ) {
    return null;
  }

  const isSending = chat.sendingRoomKey === activeRoomKey;
  const charCount = draft.length;
  const isNearLimit = charCount > 3800;

  const renderPeopleDirectory = () => (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="border-b border-slate-100 p-3">
        <div className="relative">
          <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          <InputText
            value={peopleSearch}
            onChange={(e) => setPeopleSearch(e.target.value)}
            placeholder="İsim veya rol ara..."
            className="w-full pl-8 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-2 py-1.5">
        {filteredPresence.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Kullanıcı bulunamadı.
          </div>
        ) : (
          filteredPresence.map((person) => (
            <div
              key={person.userId}
              className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 transition-colors hover:bg-slate-50"
            >
              <div className="relative shrink-0">
                <Avatar
                  label={getInitials(person.fullName || person.userName)}
                  shape="circle"
                  className="h-9 w-9 bg-blue-50 text-xs font-semibold text-blue-700"
                />
                <span
                  className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${
                    person.isOnline ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="m-0 truncate text-xs font-semibold text-slate-800">
                    {person.fullName}
                    {person.userId === user?.id ? (
                      <span className="ml-1 text-[10px] font-normal text-slate-400">
                        (Siz)
                      </span>
                    ) : null}
                  </p>
                  <span
                    className={`shrink-0 text-[10px] font-medium ${
                      person.isOnline ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {person.isOnline ? "Çevrimiçi" : "Çevrimdışı"}
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1">
                  {person.roles.slice(0, 2).map((role) => (
                    <span
                      key={role}
                      className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                    >
                      {role}
                    </span>
                  ))}
                  {!person.isOnline ? (
                    <span className="text-[10px] text-slate-400">
                      {formatLastSeen(person.lastSeenAtUtc)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const renderConversationBody = () => (
    <div className="erp-chat-canvas relative flex min-h-0 flex-1 flex-col">
      {/* Oda İçi Mesaj Arama Çubuğu */}
      {searchOpen ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3.5 py-2.5">
          <div className="relative flex-1">
            <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <InputText
              ref={searchInputRef}
              value={messageSearch}
              onChange={(e) => {
                const next = e.target.value;
                setMessageSearch(next);
                if (!next.trim()) {
                  setSearchState(EMPTY_SEARCH);
                }
              }}
              placeholder="Bu odada mesaj ara..."
              aria-label="Bu odada mesaj ara"
              className="w-full pl-8 pr-8 text-xs"
            />
            {messageSearch ? (
              <button
                type="button"
                aria-label="Aramayı temizle"
                onClick={() => {
                  setMessageSearch("");
                  setSearchState(EMPTY_SEARCH);
                  searchInputRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0.5 text-slate-400 hover:text-slate-600"
              >
                <i className="pi pi-times text-xs" />
              </button>
            ) : null}
          </div>
          {isSearching && !searchState.loading ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
              {searchState.items.length} sonuç
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleToggleSearch}
            className="cursor-pointer rounded-lg border-0 bg-transparent px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            Kapat
          </button>
        </div>
      ) : null}

      <div
        ref={listRef}
        onScroll={handleMessageScroll}
        className="flex-1 overflow-y-auto px-4 py-4"
      >
        {!isSearching && chat.activeBucket.loadingMore ? (
          <div className="mb-3 flex items-center justify-center gap-2 py-1 text-[11px] text-slate-500">
            <i className="pi pi-spin pi-spinner text-[10px]" />
            <span>Eski mesajlar yükleniyor...</span>
          </div>
        ) : null}

        {(isSearching ? searchState.loading : chat.activeBucket.loading) ? (
          <div className="space-y-3 py-2" role="status" aria-busy="true">
            <div className="flex items-start gap-2">
              <Skeleton shape="circle" size="1.75rem" />
              <Skeleton width="66%" height="3.25rem" borderRadius="14px" />
            </div>
            <div className="flex justify-end">
              <Skeleton width="56%" height="2.75rem" borderRadius="14px" />
            </div>
            <div className="flex justify-center">
              <Skeleton width="42%" height="1.3rem" borderRadius="999px" />
            </div>
            <div className="flex items-start gap-2">
              <Skeleton shape="circle" size="1.75rem" />
              <Skeleton width="72%" height="3.5rem" borderRadius="14px" />
            </div>
            <div className="flex justify-end">
              <Skeleton width="60%" height="2.7rem" borderRadius="14px" />
            </div>
          </div>
        ) : (isSearching ? searchState.error : chat.activeBucket.error) &&
          displayedItems.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <i className="pi pi-exclamation-triangle text-lg" />
            </span>
            <p className="m-0 max-w-xs text-xs leading-relaxed text-slate-600">
              {isSearching ? searchState.error : chat.activeBucket.error}
            </p>
            {!isSearching ? (
              <button
                type="button"
                onClick={() => void chat.retryLoadRoom(activeRoomKey)}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50"
              >
                Tekrar Dene
              </button>
            ) : null}
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-white text-blue-600 shadow-xs">
              <i
                className={
                  isSearching
                    ? "pi pi-search text-lg"
                    : "pi pi-comments text-lg"
                }
              />
            </span>
            <p className="m-0 text-sm font-semibold text-slate-800">
              {isSearching ? "Eşleşen mesaj bulunamadı" : "Henüz mesaj yok"}
            </p>
            <p className="m-0 max-w-xs text-xs text-slate-500">
              {isSearching
                ? `"${messageSearch.trim()}" araması için bu odada sonuç çıkmadı.`
                : "Ekip arkadaşlarınızla iletişime geçmek için ilk mesajı gönderin."}
            </p>
          </div>
        ) : (
          displayedItems.map((msg, index) => {
            const prev = displayedItems[index - 1];
            const showDateDivider =
              !prev ||
              new Date(prev.sentAtUtc).toDateString() !==
                new Date(msg.sentAtUtc).toDateString();

            if (msg.messageType === "System") {
              return (
                <Fragment key={msg.id}>
                  {showDateDivider ? (
                    <div className="my-3 flex items-center gap-3">
                      <span className="h-px flex-1 bg-slate-200/80" />
                      <span className="rounded-full border border-slate-200/80 bg-white px-3 py-0.5 text-[10px] font-semibold text-slate-500 shadow-xs">
                        {formatDayLabel(msg.sentAtUtc)}
                      </span>
                      <span className="h-px flex-1 bg-slate-200/80" />
                    </div>
                  ) : null}
                  <div className="my-2 flex justify-center px-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/70 bg-slate-100/95 px-3 py-1 text-[11px] font-medium text-slate-600">
                      <i className="pi pi-info-circle text-[10px] text-slate-400" />
                      <span>{msg.content}</span>
                      <span className="text-[10px] text-slate-400 tabular-nums">
                        {formatTime(msg.sentAtUtc)}
                      </span>
                    </span>
                  </div>
                </Fragment>
              );
            }

            const isOwn = Boolean(user && msg.senderUserId === user.id);
            const grouped = !showDateDivider && isSameMessageGroup(prev, msg);

            return (
              <Fragment key={msg.id}>
                {showDateDivider ? (
                  <div className="my-3 flex items-center gap-3">
                    <span className="h-px flex-1 bg-slate-200/80" />
                    <span className="rounded-full border border-slate-200/80 bg-white px-3 py-0.5 text-[10px] font-semibold text-slate-500 shadow-xs">
                      {formatDayLabel(msg.sentAtUtc)}
                    </span>
                    <span className="h-px flex-1 bg-slate-200/80" />
                  </div>
                ) : null}

                <div
                  className={`group flex items-end gap-2 ${
                    grouped ? "mt-1" : "mt-3"
                  } ${isOwn ? "justify-end" : "justify-start"}`}
                >
                  {!isOwn ? (
                    grouped ? (
                      <span className="w-7 shrink-0" aria-hidden="true" />
                    ) : (
                      <Avatar
                        label={getInitials(
                          msg.senderFullName || msg.senderUserName,
                        )}
                        shape="circle"
                        className="mb-0.5 h-7 w-7 shrink-0 bg-slate-200 text-[10px] font-semibold text-slate-700"
                      />
                    )
                  ) : null}

                  {isOwn ? (
                    <div className="mb-1 flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(msg)}
                        aria-label="Mesajı kopyala"
                        title="Kopyala"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:bg-slate-50 hover:text-blue-600"
                      >
                        <i
                          className={
                            copiedMsgId === msg.id
                              ? "pi pi-check text-[10px] text-emerald-600"
                              : "pi pi-copy text-[10px]"
                          }
                        />
                      </button>
                      {canModerateChat ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg)}
                          aria-label="Mesajı sil"
                          title="Mesajı sil"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <i className="pi pi-trash text-[10px]" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <div
                    className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs ${
                      isOwn
                        ? "rounded-br-sm bg-blue-600 text-white"
                        : "rounded-bl-sm border border-slate-200/90 bg-white text-slate-800"
                    }`}
                  >
                    {!isOwn && !grouped ? (
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-blue-700">
                          {msg.senderFullName}
                        </span>
                        {msg.senderRoles[0] ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500">
                            {msg.senderRoles[0]}
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    <p className="m-0 whitespace-pre-wrap break-words leading-relaxed">
                      {msg.content}
                    </p>

                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] tabular-nums ${
                        isOwn ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      <span>{formatTime(msg.sentAtUtc)}</span>
                      {isOwn ? <i className="pi pi-check text-[9px]" /> : null}
                    </div>
                  </div>

                  {!isOwn ? (
                    <div className="mb-1 flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(msg)}
                        aria-label="Mesajı kopyala"
                        title="Kopyala"
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:bg-slate-50 hover:text-blue-600"
                      >
                        <i
                          className={
                            copiedMsgId === msg.id
                              ? "pi pi-check text-[10px] text-emerald-600"
                              : "pi pi-copy text-[10px]"
                          }
                        />
                      </button>
                      {canModerateChat ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg)}
                          aria-label="Mesajı sil"
                          title="Mesajı sil"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <i className="pi pi-trash text-[10px]" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </Fragment>
            );
          })
        )}
      </div>

      {hasNewBelow && !isSearching ? (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-24 left-1/2 -translate-x-1/2 cursor-pointer rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-md transition-colors hover:bg-blue-50"
        >
          ↓ Yeni mesaj
        </button>
      ) : null}

      {/* Yazıyor Şeridi */}
      {typingText ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-slate-200/70 bg-white/95 px-4 py-1.5 text-xs font-medium text-blue-700">
          <span className="inline-flex gap-0.5">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:0ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:120ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-600 [animation-delay:240ms]" />
          </span>
          <span className="truncate">{typingText}</span>
        </div>
      ) : null}

      {/* Kurumsal Mesaj Giriş Alanı */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 py-3">
        {inputError ? (
          <p className="m-0 mb-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
            <i className="pi pi-exclamation-circle text-xs" />
            <span>{inputError}</span>
          </p>
        ) : null}

        <div className="flex items-end gap-2.5">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            value={draft}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              if (inputError) setInputError(null);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
              if (next.trim().length > 0) {
                chat.notifyTyping(activeRoomKey);
              } else {
                chat.notifyStopTyping(activeRoomKey);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={`${activeRoom.name} odasına mesaj yazın...`}
            aria-label="Sohbet mesajı"
            className="max-h-30 min-h-[42px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-slate-800 outline-none transition-colors focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
          />

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={
              isSending ||
              draft.trim().length === 0 ||
              charCount > MAX_MESSAGE_LENGTH
            }
            aria-label="Mesaj gönder"
            className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            <i
              className={
                isSending ? "pi pi-spin pi-spinner text-xs" : "pi pi-send text-xs"
              }
            />
            <span className="hidden sm:inline">Gönder</span>
          </button>
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
          <span>Enter: Gönder · Shift + Enter: Yeni satır</span>
          {isNearLimit ? (
            <span
              className={`tabular-nums ${
                charCount >= MAX_MESSAGE_LENGTH
                  ? "font-semibold text-red-600"
                  : "text-amber-600"
              }`}
            >
              {charCount} / {MAX_MESSAGE_LENGTH}
            </span>
          ) : (
            <span className="truncate">{BRAND_NAME} · Güvenli İletişim</span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {open ? (
        <section
          role="dialog"
          aria-label="Şirket İçi Sohbet"
          className={`erp-fade-in flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl transition-[width,height] duration-200 ease-out ${
            expanded
              ? "h-[min(740px,calc(100vh-3.5rem))] w-[calc(100vw-2rem)] sm:w-[760px] lg:w-[880px]"
              : "h-[min(660px,calc(100vh-4.5rem))] w-[calc(100vw-2rem)] sm:w-[470px] lg:w-[510px]"
          }`}
        >
          {/* Üst Kurumsal Başlık */}
          <div className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-slate-900 to-slate-800 px-4 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-400/30 bg-blue-500/20 text-blue-200">
                <i
                  className={
                    !expanded && activeView === "people"
                      ? "pi pi-users text-base"
                      : activeRoom.roomType === "RoleBased"
                        ? "pi pi-lock text-base"
                        : "pi pi-comments text-base"
                  }
                />
                <span
                  title={getConnectionLabel(chat.connectionState)}
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 ${getConnectionDotClass(
                    chat.connectionState,
                  )}`}
                />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="m-0 truncate text-[15px] font-semibold text-white">
                    {!expanded && activeView === "people"
                      ? "Çevrimiçi Ekip"
                      : activeRoom.name}
                  </h2>
                  {activeRoom.requiredRole &&
                  (expanded || activeView === "chat") ? (
                    <span className="shrink-0 rounded-md border border-blue-300/25 bg-blue-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-blue-100">
                      {activeRoom.requiredRole}
                    </span>
                  ) : null}
                  <span
                    className={`hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold sm:inline-flex ${getConnectionBadgeClass(
                      chat.connectionState,
                    )}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${getConnectionDotClass(
                        chat.connectionState,
                      )}`}
                    />
                    {getConnectionLabel(chat.connectionState)}
                  </span>
                </div>
                <p className="m-0 mt-0.5 truncate text-[11px] text-slate-300">
                  {expanded || activeView === "chat"
                    ? activeRoom.description ||
                      `${chat.onlineCount} çevrimiçi · ${chat.totalUsersCount} kullanıcı`
                    : `${chat.onlineCount} çevrimiçi · ${chat.totalUsersCount} toplam çalışan`}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                title="Mesajlarda Ara"
                aria-label="Mesajlarda ara"
                onClick={handleToggleSearch}
                className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 transition-colors ${
                  searchOpen
                    ? "bg-blue-600 text-white"
                    : "bg-transparent text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <i className="pi pi-search text-xs" />
              </button>

              {!expanded ? (
                <button
                  type="button"
                  title="Kişiler"
                  aria-label="Kişiler listesini aç"
                  onClick={() => {
                    const next = activeView === "people" ? "chat" : "people";
                    setActiveView(next);
                    if (next === "people") {
                      chat.notifyStopTyping(activeRoomKey);
                      void chat.refreshPresence();
                    }
                  }}
                  className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 transition-colors ${
                    activeView === "people"
                      ? "bg-blue-600 text-white"
                      : "bg-transparent text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <i className="pi pi-users text-xs" />
                </button>
              ) : null}

              {canModerateChat ? (
                <button
                  type="button"
                  title="Yeni Oda Oluştur"
                  aria-label="Yeni oda oluştur"
                  onClick={() => setCreateRoomOpen(true)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <i className="pi pi-plus text-xs" />
                </button>
              ) : null}

              {canModerateChat &&
              (expanded || activeView === "chat") &&
              !activeRoom.isSystemDefault &&
              activeRoom.roomKey !== CHAT_GENERAL_ROOM_KEY ? (
                <button
                  type="button"
                  title="Bu Odayı Sil"
                  aria-label="Odayı sil"
                  onClick={handleDeleteRoom}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200"
                >
                  <i className="pi pi-trash text-xs" />
                </button>
              ) : null}

              <button
                type="button"
                title={expanded ? "Standart Boyuta Dön" : "Genişlet (İki Sütun)"}
                aria-label={expanded ? "Sohbeti daralt" : "Sohbeti genişlet"}
                onClick={() => {
                  setExpanded((prev) => !prev);
                  setActiveView("chat");
                }}
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-300 transition-colors hover:bg-white/10 hover:text-white sm:flex"
              >
                <i
                  className={
                    expanded
                      ? "pi pi-window-minimize text-xs"
                      : "pi pi-window-maximize text-xs"
                  }
                />
              </button>

              <button
                type="button"
                title="Küçült"
                aria-label="Sohbeti küçült"
                onClick={() => {
                  chat.notifyStopTyping(activeRoomKey);
                  setOpen(false);
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <i className="pi pi-minus text-xs" />
              </button>
            </div>
          </div>

          {/* Bağlantı Uyarı Şeridi */}
          {chat.connectionState === "reconnecting" ||
          chat.connectionState === "disconnected" ? (
            <div
              role="status"
              className={`flex shrink-0 items-center gap-2 border-b px-4 py-2 text-xs font-medium ${
                chat.connectionState === "reconnecting"
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              <i
                className={
                  chat.connectionState === "reconnecting"
                    ? "pi pi-spin pi-spinner text-xs"
                    : "pi pi-wifi text-xs"
                }
              />
              <span>
                {chat.connectionState === "reconnecting"
                  ? "Canlı bağlantı yenileniyor... Mesajlarınız REST yedek üzerinden iletilir."
                  : "Canlı bağlantı kesildi. Mesajlarınız REST yedek üzerinden iletilecek."}
              </span>
            </div>
          ) : null}

          {expanded ? (
            /* Genişletilmiş 2 Sütunlu Kurumsal Görünüm */
            <div className="flex min-h-0 flex-1">
              <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50/90">
                <div className="grid grid-cols-2 gap-1 border-b border-slate-200 p-2">
                  <button
                    type="button"
                    onClick={() => setSidebarTab("rooms")}
                    className={`cursor-pointer rounded-lg border-0 px-2 py-1.5 text-xs font-semibold transition-colors ${
                      sidebarTab === "rooms"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "bg-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Odalar ({roomsList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarTab("people");
                      void chat.refreshPresence();
                    }}
                    className={`cursor-pointer rounded-lg border-0 px-2 py-1.5 text-xs font-semibold transition-colors ${
                      sidebarTab === "people"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "bg-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Ekip ({chat.onlineCount})
                  </button>
                </div>

                {sidebarTab === "rooms" ? (
                  <div className="flex-1 space-y-1 overflow-y-auto p-2">
                    {roomsList.map((room) => {
                      const isSelected = room.roomKey === activeRoomKey;
                      const unread = chat.unreadByRoom[room.roomKey] ?? 0;
                      return (
                        <button
                          key={room.roomKey}
                          type="button"
                          onClick={() => handleRoomSwitch(room.roomKey)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                            isSelected
                              ? "border-blue-200 border-l-4 border-l-blue-600 bg-white text-blue-800 shadow-xs"
                              : "border-transparent bg-transparent text-slate-700 hover:bg-white/80"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <i
                                className={`text-[11px] ${
                                  room.roomType === "RoleBased"
                                    ? "pi pi-lock"
                                    : "pi pi-hashtag"
                                } ${
                                  isSelected
                                    ? "text-blue-600"
                                    : "text-slate-400"
                                }`}
                              />
                              <span className="truncate text-xs font-semibold">
                                {room.name}
                              </span>
                            </div>
                            {room.requiredRole ? (
                              <span className="mt-0.5 block truncate pl-4 text-[10px] text-slate-400">
                                {room.requiredRole}
                              </span>
                            ) : (
                              <span className="mt-0.5 block truncate pl-4 text-[10px] text-slate-400">
                                {room.messageCount} mesaj
                              </span>
                            )}
                          </div>
                          {unread > 0 && !isSelected ? (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white tabular-nums">
                              {unread > 99 ? "99+" : unread}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  renderPeopleDirectory()
                )}
              </aside>

              {renderConversationBody()}
            </div>
          ) : (
            /* Standart Geniş Tek Sütunlu Görünüm */
            <>
              <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2">
                {roomsList.map((room) => {
                  const isSelected =
                    activeView === "chat" && room.roomKey === activeRoomKey;
                  const unread = chat.unreadByRoom[room.roomKey] ?? 0;
                  return (
                    <button
                      key={room.roomKey}
                      type="button"
                      onClick={() => handleRoomSwitch(room.roomKey)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"
                      }`}
                    >
                      {room.roomType === "RoleBased" ? (
                        <i className="pi pi-lock text-[10px]" />
                      ) : null}
                      <span className="max-w-[135px] truncate">{room.name}</span>
                      {unread > 0 && !isSelected ? (
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white tabular-nums">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      ) : null}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    chat.notifyStopTyping(activeRoomKey);
                    setActiveView("people");
                    void chat.refreshPresence();
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    activeView === "people"
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Kişiler ({chat.onlineCount})</span>
                </button>
              </div>

              {activeView === "people"
                ? renderPeopleDirectory()
                : renderConversationBody()}
            </>
          )}
        </section>
      ) : null}

      {/* Açılır / Kapanır Kurumsal Sağ Alt Tetikleyici */}
      {open ? (
        <button
          type="button"
          onClick={() => {
            chat.notifyStopTyping(activeRoomKey);
            setOpen(false);
          }}
          aria-label="Ekip sohbetini küçült"
          aria-expanded={open}
          className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-slate-700/60 bg-slate-900 text-white shadow-lg transition-all hover:bg-slate-800 hover:shadow-xl"
        >
          <i className="pi pi-chevron-down text-sm" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Şirket içi sohbet panelini aç"
          aria-expanded={open}
          className="relative inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-700/60 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xl transition-all hover:bg-slate-800 hover:shadow-2xl"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-white">
            <i className="pi pi-comments text-xs" />
          </span>
          <span className="text-xs font-semibold tracking-wide">
            Ekip Sohbeti
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-100 tabular-nums">
            <span
              className={`h-1.5 w-1.5 rounded-full ${getConnectionDotClass(
                chat.connectionState,
              )}`}
            />
            {chat.onlineCount}
          </span>

          {chat.totalUnread > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-[10px] font-bold text-white shadow-sm tabular-nums">
              {chat.totalUnread > 99 ? "99+" : chat.totalUnread}
            </span>
          ) : null}
        </button>
      )}

      {canModerateChat ? (
        <CreateRoomDialog
          visible={createRoomOpen}
          onHide={() => setCreateRoomOpen(false)}
          onCreate={async (req) => {
            const created = await chat.addRoom(req);
            showGlobalToast({
              severity: "success",
              summary: "Oda Oluşturuldu",
              detail: `"${created.name}" sohbet odası açıldı.`,
              life: 2500,
            });
            handleRoomSwitch(created.roomKey);
            return created;
          }}
        />
      ) : null}
    </div>
  );
}
