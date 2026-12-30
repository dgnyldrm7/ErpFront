"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { confirmDialog } from "primereact/confirmdialog";
import { Skeleton } from "primereact/skeleton";
import { useNavigationProgress } from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { getChatRoomMessages } from "@/features/chat/api";
import { CreateRoomDialog } from "@/features/chat/CreateRoomDialog";
import { useTeamChat, type TypingEntry } from "@/features/chat/useTeamChat";
import { extractChatErrorMessage } from "@/lib/chatClient";
import { formatRoleLabel } from "@/lib/constants";
import { getInitials } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import {
  CHAT_GENERAL_ROOM_KEY,
  type ChatMessageDto,
  type ChatUiMessage,
} from "@/types/chat";

const MAX_MESSAGE_LENGTH = 4000;
const GROUP_WINDOW_MS = 3 * 60 * 1000;

const QUICK_EMOJIS = [
  "😊",
  "😂",
  "❤️",
  "👍",
  "🔥",
  "🎉",
  "🙏",
  "✅",
  "👏",
  "🤝",
  "👌",
  "🚀",
  "📦",
  "🚚",
  "💼",
  "⭐",
  "💪",
  "🙌",
];

const SENDER_NAME_COLORS = [
  "text-[#008069]",
  "text-[#027eb5]",
  "text-[#7c3aed]",
  "text-[#c2410c]",
  "text-[#be123c]",
  "text-[#0f766e]",
  "text-[#1d4ed8]",
  "text-[#a16207]",
];

const AVATAR_BG_COLORS = [
  "bg-[#d9fdd3] text-[#075e54]",
  "bg-[#dbeafe] text-[#1d4ed8]",
  "bg-[#ede9fe] text-[#6d28d9]",
  "bg-[#ffedd5] text-[#c2410c]",
  "bg-[#ffe4e6] text-[#be123c]",
  "bg-[#ccfbf1] text-[#0f766e]",
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getSenderNameColor(key: string): string {
  return SENDER_NAME_COLORS[hashString(key) % SENDER_NAME_COLORS.length];
}

function getAvatarColor(key: string): string {
  return AVATAR_BG_COLORS[hashString(key) % AVATAR_BG_COLORS.length];
}

function formatRoomDisplayName(name: string): string {
  return name
    .replace(/\s*\((Admin|Viewer|Finance|ExportManager|ExportSpecialist)\)\s*/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function formatRoomDescription(desc: string | null): string | null {
  if (!desc) return null;
  return desc
    .replace(/\bAdmin\b/g, "Yönetici")
    .replace(/\bExportManager\b/g, "İhracat Müdürü")
    .replace(/\bExportSpecialist\b/g, "İhracat Uzmanı")
    .replace(/\bFinance\b/g, "Finans")
    .replace(/\bViewer\b/g, "İzleyici");
}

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
  if (state === "connected") return "bg-[#25d366]";
  if (state === "connecting" || state === "reconnecting") {
    return "bg-amber-300 animate-pulse";
  }
  return "bg-red-400";
}

function getConnectionLabel(
  state: "connecting" | "connected" | "reconnecting" | "disconnected",
): string {
  if (state === "connected") return "Çevrimiçi";
  if (state === "connecting") return "Bağlanıyor";
  if (state === "reconnecting") return "Yeniden bağlanıyor";
  return "Bağlantı yok";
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

function ChatAvatarCircle({
  label,
  sizeClass = "h-11 w-11 text-sm",
  colorClass,
  ringClass = "",
}: {
  label: string;
  sizeClass?: string;
  colorClass: string;
  ringClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold leading-none ${sizeClass} ${colorClass} ${ringClass}`}
    >
      {label}
    </span>
  );
}

function DoubleCheckIcon() {
  return (
    <svg
      viewBox="0 0 16 11"
      width="15"
      height="10"
      aria-hidden="true"
      className="shrink-0 fill-current text-[#53bdeb]"
    >
      <path d="M11.07.66 5.26 6.47 3.1 4.31l-.9.9 3.06 3.06L11.97 1.56l-.9-.9Zm3.6 0-5.81 5.81-.7-.7-.9.9 1.6 1.6 6.71-6.71-.9-.9Z" />
    </svg>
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
  const {
    user,
    isAuthenticated,
    isBootstrapping,
    manifestError,
    canModerateChat,
  } = useAuth();
  const { currentPath } = useNavigationProgress();

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [panelScreen, setPanelScreen] = useState<"list" | "chat">("list");
  const [directoryTab, setDirectoryTab] = useState<"rooms" | "people">("rooms");
  const [activeRoomKey, setActiveRoomKey] = useState<string>(
    CHAT_GENERAL_ROOM_KEY,
  );
  const [draft, setDraft] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [peopleSearch, setPeopleSearch] = useState("");
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [openingTarget, setOpeningTarget] = useState<{
    userId: string;
    fullName: string;
  } | null>(null);
  const [expandedSystemGroups, setExpandedSystemGroups] = useState<
    Record<string, boolean>
  >({});

  // Oda içi mesaj arama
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

  const isConversationVisible = open && (expanded || panelScreen === "chat");

  const handleFallbackRoom = useCallback((roomKey: string) => {
    setActiveRoomKey(roomKey);
    setPanelScreen("chat");
  }, []);

  const chat = useTeamChat({
    isOpen: open,
    activeView: expanded || panelScreen === "chat" ? "chat" : "people",
    activeRoomKey,
    onFallbackRoom: handleFallbackRoom,
  });

  const activeRoom = useMemo(
    () =>
      chat.rooms.find((r) => r.roomKey === activeRoomKey) ?? {
        id: "default-general",
        roomKey: CHAT_GENERAL_ROOM_KEY,
        name: "Genel Sohbet",
        description: "Tüm şirket çalışanlarının ortak sohbet kanalı.",
        roomType: "General" as const,
        requiredRole: null,
        isSystemDefault: true,
        messageCount: 0,
        lastMessageAtUtc: null,
      },
    [chat.rooms, activeRoomKey],
  );

  const isDirectRoom = activeRoom.roomType === "Direct";
  const directPeer = useMemo(() => {
    if (!isDirectRoom) return null;
    if (activeRoom.peerUserId) {
      return (
        chat.presenceUsers.find((u) => u.userId === activeRoom.peerUserId) ??
        null
      );
    }
    return null;
  }, [isDirectRoom, activeRoom.peerUserId, chat.presenceUsers]);

  const directPeerOnline = isDirectRoom
    ? (directPeer?.isOnline ?? Boolean(activeRoom.peerIsOnline))
    : false;
  const directPeerName =
    activeRoom.peerFullName || directPeer?.fullName || activeRoom.name;
  const activeRoomName = isDirectRoom
    ? directPeerName
    : formatRoomDisplayName(activeRoom.name);
  const activeRoomSubtitle = isDirectRoom
    ? directPeerOnline
      ? "Çevrimiçi · Özel Sohbet"
      : `${formatLastSeen(directPeer?.lastSeenAtUtc ?? null)} · Özel Sohbet`
    : `${chat.onlineCount} kişi çevrimiçi · ${
        formatRoomDescription(activeRoom.description) ||
        getConnectionLabel(chat.connectionState)
      }`;

  const roomsList = useMemo(
    () => (chat.rooms.length > 0 ? chat.rooms : [activeRoom]),
    [chat.rooms, activeRoom],
  );
  const groupRooms = useMemo(
    () => roomsList.filter((r) => r.roomType !== "Direct"),
    [roomsList],
  );
  const directRooms = useMemo(
    () => roomsList.filter((r) => r.roomType === "Direct"),
    [roomsList],
  );

  const handleOpenDirectChat = useCallback(
    async (targetUserId: string, fullName: string) => {
      if (openingTarget) return;
      if (user?.id === targetUserId) {
        showGlobalToast({
          severity: "warn",
          summary: "Özel Sohbet",
          detail: "Kendinize özel mesaj gönderemezsiniz.",
          life: 3000,
        });
        return;
      }

      setOpeningTarget({ userId: targetUserId, fullName });
      try {
        const room = await chat.openDirectChat(targetUserId);
        chat.notifyStopTyping(activeRoomKey);
        setActiveRoomKey(room.roomKey);
        setPanelScreen("chat");
        setDirectoryTab("rooms");
        setInputError(null);
        setHasNewBelow(false);
        setEmojiOpen(false);
        setSearchOpen(false);
        setMessageSearch("");
        setSearchState(EMPTY_SEARCH);
        window.setTimeout(
          () => document.getElementById("erp-chat-composer")?.focus(),
          80,
        );
      } catch (error) {
        showGlobalToast({
          severity: "error",
          summary: "Özel Sohbet Açılamadı",
          detail: extractChatErrorMessage(error),
          life: 4000,
        });
      } finally {
        setOpeningTarget(null);
      }
    },
    [openingTarget, user?.id, chat, activeRoomKey],
  );

  const filteredPresence = useMemo(() => {
    const q = peopleSearch.trim().toLocaleLowerCase("tr-TR");
    if (!q) return chat.presenceUsers;
    return chat.presenceUsers.filter(
      (u) =>
        u.fullName.toLocaleLowerCase("tr-TR").includes(q) ||
        u.userName.toLocaleLowerCase("tr-TR").includes(q) ||
        u.roles.some((r) =>
          formatRoleLabel(r).toLocaleLowerCase("tr-TR").includes(q),
        ),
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
  const isConversationLoading = isSearching
    ? searchState.loading
    : chat.activeBucket.loading ||
      (!chat.activeBucket.loaded && !chat.activeBucket.error);

  type DisplayEntry =
    | {
        kind: "system-group";
        key: string;
        dayKey: string;
        showDateDivider: boolean;
        items: ChatUiMessage[];
      }
    | {
        kind: "user";
        key: string;
        dayKey: string;
        showDateDivider: boolean;
        grouped: boolean;
        msg: ChatUiMessage;
      };

  const displayEntries = useMemo<DisplayEntry[]>(() => {
    const entries: DisplayEntry[] = [];
    let prevDayKey: string | null = null;
    let prevUserMsg: ChatMessageDto | undefined;

    for (const msg of displayedItems) {
      const dayKey = new Date(msg.sentAtUtc).toDateString();
      const showDateDivider = prevDayKey !== dayKey;

      if (msg.messageType === "System") {
        const last = entries[entries.length - 1];
        if (last && last.kind === "system-group" && last.dayKey === dayKey) {
          last.items.push(msg);
        } else {
          entries.push({
            kind: "system-group",
            key: `sys-${msg.id}`,
            dayKey,
            showDateDivider,
            items: [msg],
          });
        }
        prevUserMsg = undefined;
      } else {
        const grouped =
          !showDateDivider && isSameMessageGroup(prevUserMsg, msg);
        entries.push({
          kind: "user",
          key: msg.id,
          dayKey,
          showDateDivider,
          grouped,
          msg,
        });
        prevUserMsg = msg;
      }

      prevDayKey = dayKey;
    }

    return entries;
  }, [displayedItems]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isAtBottomRef.current = true;
    setHasNewBelow(false);
  }, []);

  // Oda içi mesaj arama (300ms gecikmeli)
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

  // Kopyalama tikini 1.5 sn sonra temizle
  useEffect(() => {
    if (!copiedMsgId) return;
    const timer = window.setTimeout(() => {
      setCopiedMsgId(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [copiedMsgId]);

  // Eski mesajlar yüklendiğinde kaydırma konumunu koru; oda değişiminde alta in
  useEffect(() => {
    const el = listRef.current;
    if (!el || !isConversationVisible || isSearching) {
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
      const frame = window.requestAnimationFrame(() => scrollToBottom("auto"));
      return () => window.cancelAnimationFrame(frame);
    }

    if (
      chat.activeBucket.loaded &&
      chat.activeBucket.items.length > 0 &&
      isAtBottomRef.current
    ) {
      const frame = window.requestAnimationFrame(() => scrollToBottom("auto"));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [
    isConversationVisible,
    activeRoomKey,
    isSearching,
    chat.activeBucket.loaded,
    chat.activeBucket.items.length,
    scrollToBottom,
  ]);

  // İlk yüklemeden sonra içerik ekranı doldurmuyorsa eski mesajları kaydırma beklemeden getir
  useEffect(() => {
    if (
      !isConversationVisible ||
      isSearching ||
      !chat.activeBucket.loaded ||
      chat.activeBucket.loading ||
      chat.activeBucket.loadingMore ||
      !chat.activeBucket.hasNextPage
    ) {
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      const el = listRef.current;
      if (!el) return;
      if (el.scrollHeight <= el.clientHeight + 48) {
        prevScrollHeightRef.current = el.scrollHeight;
        void chat.loadOlderMessages(activeRoomKey);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    isConversationVisible,
    isSearching,
    activeRoomKey,
    chat,
    chat.activeBucket.loaded,
    chat.activeBucket.loading,
    chat.activeBucket.loadingMore,
    chat.activeBucket.hasNextPage,
    chat.activeBucket.items.length,
  ]);

  // Yukarıdayken yeni mesaj gelirse "↓ Yeni mesaj" butonunu göster
  useEffect(() => {
    const tick = chat.lastIncomingTick;
    if (!tick || tick.messageId === prevTickMessageIdRef.current) return;
    prevTickMessageIdRef.current = tick.messageId;

    if (!isConversationVisible || tick.roomKey !== activeRoomKey || isSearching) {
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
    isConversationVisible,
    activeRoomKey,
    isSearching,
    scrollToBottom,
  ]);

  // Escape ile kapatma
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !createRoomOpen) {
        if (emojiOpen) {
          setEmojiOpen(false);
          return;
        }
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
  }, [open, createRoomOpen, searchOpen, emojiOpen]);

  const handleCloseWidget = () => {
    chat.notifyStopTyping(activeRoomKey);
    setEmojiOpen(false);
    setSearchOpen(false);
    setMessageSearch("");
    setSearchState(EMPTY_SEARCH);
    setOpen(false);
  };

  const handleRoomSwitch = (nextRoomKey: string) => {
    if (nextRoomKey !== activeRoomKey) {
      chat.notifyStopTyping(activeRoomKey);
    }
    setActiveRoomKey(nextRoomKey);
    setPanelScreen("chat");
    setInputError(null);
    setHasNewBelow(false);
    setEmojiOpen(false);
    setSearchOpen(false);
    setMessageSearch("");
    setSearchState(EMPTY_SEARCH);
    isAtBottomRef.current = true;
    window.setTimeout(() => scrollToBottom("auto"), 40);
  };

  const handleToggleSearch = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setMessageSearch("");
      setSearchState(EMPTY_SEARCH);
      return;
    }
    setSearchOpen(true);
    setPanelScreen("chat");
    setEmojiOpen(false);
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
      el.scrollHeight > el.clientHeight + 16 &&
      el.scrollTop < 48 &&
      chat.activeBucket.hasNextPage &&
      !chat.activeBucket.loadingMore &&
      !chat.activeBucket.loading
    ) {
      prevScrollHeightRef.current = el.scrollHeight;
      void chat.loadOlderMessages(activeRoomKey);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    setDraft((prev) =>
      prev.length + emoji.length <= MAX_MESSAGE_LENGTH ? prev + emoji : prev,
    );
    if (inputError) setInputError(null);
    chat.notifyTyping(activeRoomKey);
    document.getElementById("erp-chat-composer")?.focus();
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
    setEmojiOpen(false);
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
      message: `"${activeRoomName}" odası kalıcı olarak silinecek. Onaylıyor musunuz?`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Odayı Sil",
      rejectLabel: "Vazgeç",
      acceptClassName: "p-button-danger",
      accept: () => {
        void chat
          .removeRoom(activeRoom.roomKey)
          .then(() => {
            setPanelScreen("list");
            showGlobalToast({
              severity: "success",
              summary: "Oda Silindi",
              detail: `"${activeRoomName}" odası kaldırıldı.`,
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
  const canDeleteActiveRoom =
    canModerateChat &&
    !isDirectRoom &&
    !activeRoom.isSystemDefault &&
    activeRoom.roomKey !== CHAT_GENERAL_ROOM_KEY;

  const renderPeopleDirectory = () => (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
      <div className="shrink-0 border-b border-[#e9edef] bg-[#f8fafc] px-3 py-2.5">
        <div className="relative">
          <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#667781]" />
          <input
            type="text"
            value={peopleSearch}
            onChange={(e) => setPeopleSearch(e.target.value)}
            placeholder="Kişi veya görev ara..."
            aria-label="Kişi veya görev ara"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-[#111b21] outline-none placeholder:text-[#8696a0] focus:border-[#00a884] focus:ring-2 focus:ring-[#00a884]/20"
          />
          {peopleSearch ? (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setPeopleSearch("")}
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#667781] hover:bg-slate-100 hover:text-[#111b21]"
            >
              <i className="pi pi-times text-xs" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="erp-chat-scroll flex-1 divide-y divide-[#f0f2f5] overflow-y-auto px-2 py-1.5">
        {!chat.roomsLoaded && chat.presenceUsers.length === 0 ? (
          <div className="space-y-1.5 p-1.5" role="status" aria-busy="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl px-2 py-2.5"
              >
                <Skeleton shape="circle" size="2.75rem" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton width="62%" height="0.9rem" borderRadius="6px" />
                  <Skeleton width="42%" height="0.75rem" borderRadius="6px" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredPresence.length === 0 ? (
          <div className="px-4 py-14 text-center text-sm text-[#667781]">
            Aradığınız kişi bulunamadı.
          </div>
        ) : (
          filteredPresence.map((person) => {
            const isSelf = person.userId === user?.id;
            const isOpening = openingTarget?.userId === person.userId;

            if (isSelf) {
              return (
                <div
                  key={person.userId}
                  className="flex items-center gap-3 rounded-xl px-3 py-3"
                >
                  <div className="relative shrink-0">
                    <ChatAvatarCircle
                      label={getInitials(person.fullName || person.userName)}
                      colorClass={getAvatarColor(person.userId)}
                    />
                    <span
                      className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${
                        person.isOnline ? "bg-[#25d366]" : "bg-slate-300"
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="m-0 truncate text-[14.5px] font-semibold text-[#111b21]">
                        {person.fullName}
                        <span className="ml-1.5 text-xs font-normal text-[#667781]">
                          (Siz)
                        </span>
                      </p>
                      <span className="shrink-0 text-xs font-semibold text-[#00a884]">
                        Çevrimiçi
                      </span>
                    </div>
                    <p className="m-0 mt-0.5 truncate text-xs text-[#667781]">
                      {person.roles[0]
                        ? formatRoleLabel(person.roles[0])
                        : "Şirket Çalışanı"}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <button
                key={person.userId}
                type="button"
                disabled={Boolean(openingTarget)}
                onClick={() =>
                  void handleOpenDirectChat(person.userId, person.fullName)
                }
                title={`${person.fullName} ile özel sohbet başlat`}
                className="group flex w-full cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-3 py-3 text-left transition-colors hover:bg-[#f0f2f5] disabled:cursor-wait disabled:opacity-70"
              >
                <div className="relative shrink-0">
                  <ChatAvatarCircle
                    label={getInitials(person.fullName || person.userName)}
                    colorClass={getAvatarColor(person.userId)}
                  />
                  <span
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${
                      person.isOnline ? "bg-[#25d366]" : "bg-slate-300"
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="m-0 truncate text-[14.5px] font-semibold text-[#111b21]">
                      {person.fullName}
                    </p>
                    {isOpening ? (
                      <i className="pi pi-spin pi-spinner shrink-0 text-xs text-[#00a884]" />
                    ) : (
                      <span className="shrink-0 rounded-full bg-[#e7f8ee] px-2.5 py-0.5 text-[11px] font-semibold text-[#008069] transition-colors group-hover:bg-[#00a884] group-hover:text-white">
                        Mesaj Yaz
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-0.5 truncate text-xs text-[#667781]">
                    {person.roles[0] ? formatRoleLabel(person.roles[0]) : "Çalışan"}
                    {" · "}
                    <span
                      className={
                        person.isOnline ? "font-medium text-[#00a884]" : ""
                      }
                    >
                      {person.isOnline
                        ? "Çevrimiçi"
                        : formatLastSeen(person.lastSeenAtUtc)}
                    </span>
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  const renderDirectory = () => (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
      {/* Sade ve Büyük 2'li Sekme Çubuğu */}
      <div className="grid shrink-0 grid-cols-2 border-b border-[#e9edef] bg-white">
        <button
          type="button"
          onClick={() => setDirectoryTab("rooms")}
          className={`relative flex cursor-pointer items-center justify-center gap-2 border-0 bg-transparent px-3 py-3 text-sm font-semibold transition-colors ${
            directoryTab === "rooms"
              ? "text-[#008069]"
              : "text-[#667781] hover:bg-[#f8fafc] hover:text-[#111b21]"
          }`}
        >
          <i className="pi pi-comments text-sm" />
          <span>Sohbetler</span>
          {chat.totalUnread > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25d366] px-1.5 text-[11px] font-bold text-white tabular-nums">
              {chat.totalUnread > 99 ? "99+" : chat.totalUnread}
            </span>
          ) : null}
          {directoryTab === "rooms" ? (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[3px] bg-[#00a884]"
            />
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => {
            setDirectoryTab("people");
            void chat.refreshPresence();
          }}
          className={`relative flex cursor-pointer items-center justify-center gap-2 border-0 bg-transparent px-3 py-3 text-sm font-semibold transition-colors ${
            directoryTab === "people"
              ? "text-[#008069]"
              : "text-[#667781] hover:bg-[#f8fafc] hover:text-[#111b21]"
          }`}
        >
          <i className="pi pi-users text-sm" />
          <span>Kişiler ({chat.onlineCount})</span>
          {directoryTab === "people" ? (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[3px] bg-[#00a884]"
            />
          ) : null}
        </button>
      </div>

      {directoryTab === "rooms" ? (
        <div className="erp-chat-scroll flex-1 overflow-y-auto">
          {canModerateChat ? (
            <div className="border-b border-[#e9edef] bg-[#f8fafc] p-2.5">
              <button
                type="button"
                onClick={() => setCreateRoomOpen(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#00a884]/35 bg-white px-3 py-2 text-xs font-semibold text-[#008069] shadow-2xs transition-colors hover:bg-[#e7f8ee]"
              >
                <i className="pi pi-plus text-xs" />
                <span>Yeni Sohbet Odası Oluştur</span>
              </button>
            </div>
          ) : null}

          <div className="divide-y divide-[#f0f2f5]">
            {groupRooms.map((room) => {
              const isSelected = room.roomKey === activeRoomKey;
              const unread = chat.unreadByRoom[room.roomKey] ?? 0;
              const displayName = formatRoomDisplayName(room.name);
              const failed = chat.pendingStatusByRoom[room.roomKey]?.failed ?? 0;
              const queued = chat.pendingStatusByRoom[room.roomKey]?.queued ?? 0;

              return (
                <button
                  key={room.roomKey}
                  type="button"
                  onClick={() => handleRoomSwitch(room.roomKey)}
                  className={`flex w-full cursor-pointer items-center gap-3.5 border-0 px-3.5 py-3 text-left transition-colors ${
                    isSelected && expanded
                      ? "bg-[#e7f8ee]/70"
                      : "bg-white hover:bg-[#f5f6f6]"
                  }`}
                >
                  <ChatAvatarCircle
                    label={room.roomType === "General" ? "G" : "O"}
                    colorClass={
                      room.roomType === "General"
                        ? "bg-[#d9fdd3] text-[#008069]"
                        : "bg-[#e7f3ff] text-[#027eb5]"
                    }
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14.5px] font-semibold text-[#111b21]">
                        {displayName}
                      </span>
                      {room.lastMessageAtUtc ? (
                        <span
                          className={`shrink-0 text-[11px] tabular-nums ${
                            unread > 0
                              ? "font-semibold text-[#00a884]"
                              : "text-[#8696a0]"
                          }`}
                        >
                          {formatTime(room.lastMessageAtUtc)}
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1 truncate text-xs text-[#667781]">
                        {room.roomType === "RoleBased" ? (
                          <i className="pi pi-lock shrink-0 text-[10px]" />
                        ) : null}
                        <span className="truncate">
                          {room.requiredRole
                            ? `${formatRoleLabel(room.requiredRole)} odası`
                            : "Tüm ekip çalışanları"}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1.5">
                        {failed > 0 ? (
                          <i
                            title="İletilemeyen mesaj var"
                            className="pi pi-exclamation-circle text-xs text-red-600"
                          />
                        ) : queued > 0 ? (
                          <i
                            title="Kuyrukta bekleyen mesaj var"
                            className="pi pi-clock text-xs text-amber-600"
                          />
                        ) : null}
                        {unread > 0 ? (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25d366] px-1.5 text-[11px] font-bold text-white tabular-nums">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {directRooms.length > 0 ? (
            <div className="border-t border-[#e9edef]">
              <p className="m-0 bg-[#f8fafc] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#667781]">
                Özel Sohbetler ({directRooms.length})
              </p>
              <div className="divide-y divide-[#f0f2f5]">
                {directRooms.map((room) => {
                  const isSelected = room.roomKey === activeRoomKey;
                  const unread = chat.unreadByRoom[room.roomKey] ?? 0;
                  const peer = room.peerUserId
                    ? chat.presenceUsers.find(
                        (u) => u.userId === room.peerUserId,
                      )
                    : null;
                  const isOnline =
                    peer?.isOnline ?? Boolean(room.peerIsOnline);
                  const peerName =
                    room.peerFullName || peer?.fullName || room.name;
                  const failed =
                    chat.pendingStatusByRoom[room.roomKey]?.failed ?? 0;
                  const queued =
                    chat.pendingStatusByRoom[room.roomKey]?.queued ?? 0;

                  return (
                    <button
                      key={room.roomKey}
                      type="button"
                      onClick={() => handleRoomSwitch(room.roomKey)}
                      className={`flex w-full cursor-pointer items-center gap-3.5 border-0 px-3.5 py-3 text-left transition-colors ${
                        isSelected && expanded
                          ? "bg-[#e7f8ee]/70"
                          : "bg-white hover:bg-[#f5f6f6]"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <ChatAvatarCircle
                          label={getInitials(peerName)}
                          colorClass={getAvatarColor(
                            room.peerUserId ?? room.roomKey,
                          )}
                        />
                        <span
                          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${
                            isOnline ? "bg-[#25d366]" : "bg-slate-300"
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[14.5px] font-semibold text-[#111b21]">
                            {peerName}
                          </span>
                          {room.lastMessageAtUtc ? (
                            <span
                              className={`shrink-0 text-[11px] tabular-nums ${
                                unread > 0
                                  ? "font-semibold text-[#00a884]"
                                  : "text-[#8696a0]"
                              }`}
                            >
                              {formatTime(room.lastMessageAtUtc)}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs ${
                              isOnline
                                ? "font-medium text-[#00a884]"
                                : "text-[#667781]"
                            }`}
                          >
                            {isOnline ? "Çevrimiçi" : "Özel sohbet"}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {failed > 0 ? (
                              <i
                                title="İletilemeyen mesaj var"
                                className="pi pi-exclamation-circle text-xs text-red-600"
                              />
                            ) : queued > 0 ? (
                              <i
                                title="Kuyrukta bekleyen mesaj var"
                                className="pi pi-clock text-xs text-amber-600"
                              />
                            ) : null}
                            {unread > 0 ? (
                              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#25d366] px-1.5 text-[11px] font-bold text-white tabular-nums">
                                {unread > 99 ? "99+" : unread}
                              </span>
                            ) : null}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="border-t border-[#e9edef] bg-[#f8fafc] px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => {
                setDirectoryTab("people");
                void chat.refreshPresence();
              }}
              className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-[#008069] hover:underline"
            >
              Birebir yazmak için Kişiler listesini aç →
            </button>
          </div>
        </div>
      ) : (
        renderPeopleDirectory()
      )}
    </div>
  );

  const conversationBody = (
    <div className="erp-wa-canvas relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Oda İçi Mesaj Arama Çubuğu */}
      {searchOpen ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-[#e2dcd2] bg-white px-3.5 py-2.5 shadow-xs">
          <div className="relative min-w-0 flex-1">
            <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#667781]" />
            <input
              ref={searchInputRef}
              type="text"
              value={messageSearch}
              onChange={(e) => {
                const next = e.target.value;
                setMessageSearch(next);
                if (!next.trim()) {
                  setSearchState(EMPTY_SEARCH);
                }
              }}
              placeholder="Bu sohbette mesaj ara..."
              aria-label="Bu sohbette mesaj ara"
              className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2 pl-9 pr-8 text-sm text-[#111b21] outline-none placeholder:text-[#8696a0] focus:border-[#00a884] focus:bg-white focus:ring-2 focus:ring-[#00a884]/20"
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
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#667781] hover:bg-slate-200/70 hover:text-[#111b21]"
              >
                <i className="pi pi-times text-xs" />
              </button>
            ) : null}
          </div>
          {isSearching && !searchState.loading ? (
            <span className="shrink-0 rounded-full bg-[#e7f8ee] px-2.5 py-1 text-xs font-semibold text-[#008069] tabular-nums">
              {searchState.items.length} sonuç
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleToggleSearch}
            className="shrink-0 cursor-pointer rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-xs font-semibold text-[#54656f] hover:bg-[#f0f2f5] hover:text-[#111b21]"
          >
            Kapat
          </button>
        </div>
      ) : null}

      {openingTarget ? (
        <div
          role="status"
          aria-live="polite"
          className="erp-fade-in pointer-events-none absolute left-1/2 top-3 z-20 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#00a884]/25 bg-white/95 px-4 py-2 text-xs font-semibold text-[#008069] shadow-md backdrop-blur-xs"
        >
          <i className="pi pi-spin pi-spinner text-xs text-[#00a884]" />
          <span className="max-w-[240px] truncate">
            {openingTarget.fullName} ile sohbet açılıyor...
          </span>
        </div>
      ) : null}

      <div
        ref={listRef}
        onScroll={handleMessageScroll}
        className="erp-chat-scroll flex-1 overflow-y-auto px-3.5 py-4"
      >
        <div className="flex min-h-full min-w-0 flex-col justify-end">
          {!isSearching && chat.activeBucket.loadingMore ? (
            <div className="mb-3 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#54656f] shadow-xs">
                <i className="pi pi-spin pi-spinner text-xs text-[#00a884]" />
                Eski mesajlar yükleniyor...
              </span>
            </div>
          ) : !isSearching &&
            !isConversationLoading &&
            chat.activeBucket.hasNextPage ? (
            <div className="mb-3 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  const el = listRef.current;
                  if (el) prevScrollHeightRef.current = el.scrollHeight;
                  void chat.loadOlderMessages(activeRoomKey);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d1d7db] bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-[#008069] shadow-xs transition-colors hover:bg-white"
              >
                <i className="pi pi-history text-xs" />
                Eski mesajları yükle
              </button>
            </div>
          ) : null}

          {isConversationLoading ? (
            <div className="space-y-3 py-2" role="status" aria-busy="true">
              <div className="flex justify-center pb-1">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#54656f] shadow-xs">
                  <i className="pi pi-spin pi-spinner text-xs text-[#00a884]" />
                  Mesajlar yükleniyor...
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Skeleton shape="circle" size="2rem" />
                <Skeleton width="66%" height="3.2rem" borderRadius="14px" />
              </div>
              <div className="flex justify-end">
                <Skeleton width="56%" height="2.75rem" borderRadius="14px" />
              </div>
              <div className="flex justify-center">
                <Skeleton width="42%" height="1.5rem" borderRadius="999px" />
              </div>
              <div className="flex items-start gap-2">
                <Skeleton shape="circle" size="2rem" />
                <Skeleton width="72%" height="3.5rem" borderRadius="14px" />
              </div>
              <div className="flex justify-end">
                <Skeleton width="60%" height="2.7rem" borderRadius="14px" />
              </div>
            </div>
          ) : (isSearching ? searchState.error : chat.activeBucket.error) &&
            displayedItems.length === 0 ? (
            <div className="my-auto flex flex-col items-center justify-center gap-3 px-6 py-8 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-amber-600 shadow-xs">
                <i className="pi pi-exclamation-triangle text-lg" />
              </span>
              <p className="m-0 max-w-xs rounded-xl bg-white/95 px-4 py-2.5 text-sm leading-relaxed text-[#54656f] shadow-xs">
                {isSearching ? searchState.error : chat.activeBucket.error}
              </p>
              {!isSearching ? (
                <button
                  type="button"
                  onClick={() => void chat.retryLoadRoom(activeRoomKey)}
                  className="cursor-pointer rounded-full border-0 bg-[#00a884] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#008f72]"
                >
                  Tekrar Dene
                </button>
              ) : null}
            </div>
          ) : displayEntries.length === 0 ? (
            <div className="my-auto flex flex-col items-center justify-center gap-3 px-6 py-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#00a884] shadow-sm">
                <i
                  className={
                    isSearching
                      ? "pi pi-search text-xl"
                      : "pi pi-comments text-xl"
                  }
                />
              </span>
              <div className="rounded-xl bg-white/95 px-4 py-3 shadow-xs">
                <p className="m-0 text-[15px] font-semibold text-[#111b21]">
                  {isSearching ? "Eşleşen mesaj bulunamadı" : "Henüz mesaj yok"}
                </p>
                <p className="m-0 mt-1 max-w-xs text-xs text-[#667781]">
                  {isSearching
                    ? `"${messageSearch.trim()}" araması için sonuç çıkmadı.`
                    : "Aşağıdaki kutuya yazıp Gönder butonuna basarak sohbeti başlatabilirsiniz."}
                </p>
              </div>
            </div>
          ) : (
            displayEntries.map((entry) => {
              if (entry.kind === "system-group") {
                const isGroupExpanded = Boolean(
                  expandedSystemGroups[entry.key],
                );
                const latest = entry.items[entry.items.length - 1];
                const extraCount = entry.items.length - 1;
                const renderNoticeDot = (text: string) => {
                  const isJoin = text
                    .toLocaleLowerCase("tr-TR")
                    .includes("aktif");
                  return (
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isJoin ? "bg-[#00a884]/70" : "bg-[#8696a0]/70"
                      }`}
                    />
                  );
                };

                return (
                  <Fragment key={entry.key}>
                    {entry.showDateDivider ? (
                      <div className="my-3 flex justify-center">
                        <span className="rounded-lg bg-white/95 px-3 py-1 text-xs font-medium text-[#54656f] shadow-xs">
                          {formatDayLabel(latest.sentAtUtc)}
                        </span>
                      </div>
                    ) : null}

                    {extraCount === 0 ? (
                      <div className="my-1 flex justify-center px-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] px-2.5 py-0.5 text-[11px] text-[#667781]">
                          {renderNoticeDot(latest.content)}
                          <span>{latest.content}</span>
                          <span className="text-[10px] text-[#8696a0] tabular-nums">
                            {formatTime(latest.sentAtUtc)}
                          </span>
                        </span>
                      </div>
                    ) : (
                      <div className="my-1 flex flex-col items-center gap-1 px-2">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full bg-black/[0.045] px-2.5 py-0.5 text-[11px] text-[#667781]">
                          {renderNoticeDot(latest.content)}
                          <span>{latest.content}</span>
                          <span className="text-[10px] text-[#8696a0] tabular-nums">
                            {formatTime(latest.sentAtUtc)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSystemGroups((prev) => ({
                                ...prev,
                                [entry.key]: !prev[entry.key],
                              }))
                            }
                            className="cursor-pointer rounded-full border-0 bg-white/80 px-2 py-0.5 text-[10.5px] font-medium text-[#54656f] transition-colors hover:bg-white hover:text-[#008069]"
                          >
                            {isGroupExpanded
                              ? "gizle"
                              : `+${extraCount} hareket`}
                          </button>
                        </div>

                        {isGroupExpanded ? (
                          <div className="flex flex-col items-center gap-0.5 py-0.5">
                            {entry.items.slice(0, -1).map((sysMsg) => (
                              <span
                                key={sysMsg.id}
                                className="inline-flex items-center gap-1.5 text-[10.5px] text-[#667781]/90"
                              >
                                {renderNoticeDot(sysMsg.content)}
                                <span>{sysMsg.content}</span>
                                <span className="text-[10px] text-[#8696a0] tabular-nums">
                                  {formatTime(sysMsg.sentAtUtc)}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </Fragment>
                );
              }

              const { msg, showDateDivider, grouped } = entry;
              const isOwn = Boolean(user && msg.senderUserId === user.id);
              const senderKey = msg.senderUserId ?? msg.senderUserName;

              return (
                <Fragment key={entry.key}>
                  {showDateDivider ? (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-lg bg-white/95 px-3 py-1 text-xs font-medium text-[#54656f] shadow-xs">
                        {formatDayLabel(msg.sentAtUtc)}
                      </span>
                    </div>
                  ) : null}

                  <div
                    className={`erp-msg-pop group flex min-w-0 items-end gap-1.5 ${
                      grouped ? "mt-1" : "mt-2.5"
                    } ${isOwn ? "justify-end" : "justify-start"}`}
                  >
                    {!isOwn && !isDirectRoom ? (
                      grouped ? (
                        <span className="w-8 shrink-0" aria-hidden="true" />
                      ) : msg.senderUserId ? (
                        <button
                          type="button"
                          disabled={Boolean(openingTarget)}
                          onClick={() =>
                            void handleOpenDirectChat(
                              msg.senderUserId!,
                              msg.senderFullName,
                            )
                          }
                          title={`${msg.senderFullName} ile özel sohbet başlat`}
                          aria-label={`${msg.senderFullName} ile özel sohbet başlat`}
                          className="relative mb-0.5 shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 transition-transform hover:scale-105 disabled:cursor-wait"
                        >
                          <ChatAvatarCircle
                            label={getInitials(
                              msg.senderFullName || msg.senderUserName,
                            )}
                            sizeClass="h-8 w-8 text-[11px] shadow-xs"
                            colorClass={getAvatarColor(senderKey)}
                          />
                          {openingTarget?.userId === msg.senderUserId ? (
                            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/80">
                              <i className="pi pi-spin pi-spinner text-[10px] text-[#00a884]" />
                            </span>
                          ) : null}
                        </button>
                      ) : (
                        <ChatAvatarCircle
                          label={getInitials(
                            msg.senderFullName || msg.senderUserName,
                          )}
                          sizeClass="mb-0.5 h-8 w-8 text-[11px] shadow-xs"
                          colorClass={getAvatarColor(senderKey)}
                        />
                      )
                    ) : null}

                    {isOwn ? (
                      <div className="mb-1 flex shrink-0 items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg)}
                          aria-label="Mesajı kopyala"
                          title="Kopyala"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 text-[#54656f] shadow-xs hover:bg-white hover:text-[#008069]"
                        >
                          <i
                            className={
                              copiedMsgId === msg.id
                                ? "pi pi-check text-[11px] text-[#00a884]"
                                : "pi pi-copy text-[11px]"
                            }
                          />
                        </button>
                        {canModerateChat && !msg.isLocalOnly ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg)}
                            aria-label="Mesajı sil"
                            title="Mesajı sil"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 text-[#54656f] shadow-xs hover:bg-red-50 hover:text-red-600"
                          >
                            <i className="pi pi-trash text-[11px]" />
                          </button>
                        ) : null}
                      </div>
                    ) : null}

                    <div
                      className={`flex min-w-0 max-w-[82%] flex-col ${
                        isOwn ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-full min-w-0 rounded-2xl px-3.5 py-2 text-[14.5px] shadow-[0_1px_1px_rgba(11,20,26,0.1)] ${
                          isOwn
                            ? msg.deliveryStatus === "failed"
                              ? grouped
                                ? "border border-red-200 bg-red-50 text-[#111b21]"
                                : "rounded-tr-sm border border-red-200 bg-red-50 text-[#111b21]"
                              : msg.deliveryStatus === "queued"
                                ? grouped
                                  ? "bg-[#e7f7e3] text-[#111b21]"
                                  : "rounded-tr-sm bg-[#e7f7e3] text-[#111b21]"
                                : grouped
                                  ? "bg-[#d9fdd3] text-[#111b21]"
                                  : "rounded-tr-sm bg-[#d9fdd3] text-[#111b21]"
                            : grouped
                              ? "bg-white text-[#111b21]"
                              : "rounded-tl-sm bg-white text-[#111b21]"
                        }`}
                      >
                        {!isOwn && !grouped && !isDirectRoom ? (
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                            {msg.senderUserId ? (
                              <button
                                type="button"
                                disabled={Boolean(openingTarget)}
                                onClick={() =>
                                  void handleOpenDirectChat(
                                    msg.senderUserId!,
                                    msg.senderFullName,
                                  )
                                }
                                title={`${msg.senderFullName} ile özel sohbet başlat`}
                                className={`inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-left text-xs font-semibold hover:underline disabled:cursor-wait ${getSenderNameColor(
                                  senderKey,
                                )}`}
                              >
                                <span>{msg.senderFullName}</span>
                                {openingTarget?.userId === msg.senderUserId ? (
                                  <i className="pi pi-spin pi-spinner text-[10px] text-[#00a884]" />
                                ) : null}
                              </button>
                            ) : (
                              <span
                                className={`text-xs font-semibold ${getSenderNameColor(
                                  senderKey,
                                )}`}
                              >
                                {msg.senderFullName}
                              </span>
                            )}
                            {msg.senderRoles[0] ? (
                              <span className="rounded bg-[#f0f2f5] px-1.5 py-0.5 text-[10px] font-medium text-[#54656f]">
                                {formatRoleLabel(msg.senderRoles[0])}
                              </span>
                            ) : null}
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-end justify-end gap-x-2.5 gap-y-0.5">
                          <p className="m-0 min-w-0 flex-1 whitespace-pre-wrap leading-relaxed text-[#111b21] [overflow-wrap:anywhere]">
                            {msg.content}
                          </p>

                          <span className="inline-flex shrink-0 items-center gap-1 self-end pb-[2px] text-[11px] text-[#667781] tabular-nums">
                            <span>{formatTime(msg.sentAtUtc)}</span>
                            {isOwn ? (
                              msg.deliveryStatus === "sending" ? (
                                <i
                                  title="Gönderiliyor..."
                                  className="pi pi-clock animate-pulse text-[11px] text-[#667781]"
                                />
                              ) : msg.deliveryStatus === "queued" ? (
                                <i
                                  title={
                                    msg.errorText ||
                                    "Kuyrukta · Bağlantı gelince gönderilecek"
                                  }
                                  className="pi pi-clock text-[11px] text-amber-600"
                                />
                              ) : msg.deliveryStatus === "failed" ? (
                                <i
                                  title={msg.errorText || "İletilemedi"}
                                  className="pi pi-exclamation-circle text-[11px] text-red-600"
                                />
                              ) : (
                                <span title="İletildi" className="inline-flex">
                                  <DoubleCheckIcon />
                                </span>
                              )
                            ) : null}
                          </span>
                        </div>
                      </div>

                      {isOwn && msg.deliveryStatus === "failed" ? (
                        <div className="mt-1 flex flex-wrap items-center justify-end gap-2.5 pr-1 text-xs">
                          <span
                            title={msg.errorText ?? undefined}
                            className="font-medium text-red-600"
                          >
                            İletilemedi
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void chat.retryPendingMessage(msg.roomKey, msg.id)
                            }
                            className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-semibold text-[#008069] hover:underline"
                          >
                            <i className="pi pi-refresh text-[10px]" />
                            Tekrar Gönder
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              chat.discardPendingMessage(msg.roomKey, msg.id)
                            }
                            className="cursor-pointer border-0 bg-transparent p-0 text-[#667781] hover:text-red-600 hover:underline"
                          >
                            Sil
                          </button>
                        </div>
                      ) : isOwn && msg.deliveryStatus === "queued" ? (
                        <div className="mt-1 flex flex-wrap items-center justify-end gap-2.5 pr-1 text-[11px] text-[#667781]">
                          <span>Kuyrukta · Bağlantı bekleniyor</span>
                          <button
                            type="button"
                            onClick={() =>
                              void chat.retryPendingMessage(msg.roomKey, msg.id)
                            }
                            className="inline-flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 font-semibold text-[#008069] hover:underline"
                          >
                            <i className="pi pi-refresh text-[10px]" />
                            Şimdi Dene
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              chat.discardPendingMessage(msg.roomKey, msg.id)
                            }
                            className="cursor-pointer border-0 bg-transparent p-0 text-[#667781] hover:text-red-600 hover:underline"
                          >
                            İptal
                          </button>
                        </div>
                      ) : null}
                    </div>

                    {!isOwn ? (
                      <div className="mb-1 flex shrink-0 items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg)}
                          aria-label="Mesajı kopyala"
                          title="Kopyala"
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 text-[#54656f] shadow-xs hover:bg-white hover:text-[#008069]"
                        >
                          <i
                            className={
                              copiedMsgId === msg.id
                                ? "pi pi-check text-[11px] text-[#00a884]"
                                : "pi pi-copy text-[11px]"
                            }
                          />
                        </button>
                        {canModerateChat ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg)}
                            aria-label="Mesajı sil"
                            title="Mesajı sil"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-0 bg-white/95 text-[#54656f] shadow-xs hover:bg-red-50 hover:text-red-600"
                          >
                            <i className="pi pi-trash text-[11px]" />
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </Fragment>
              );
            })
          )}

          {/* Akış İçi Yazıyor Balonu */}
          {typingText && !isSearching ? (
            <div className="erp-msg-pop mt-2.5 flex items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm bg-white px-3.5 py-2 text-xs text-[#54656f] shadow-[0_1px_1px_rgba(11,20,26,0.1)]">
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#00a884] [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#00a884] [animation-delay:140ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#00a884] [animation-delay:280ms]" />
                </span>
                <span className="font-medium">{typingText}</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {hasNewBelow && !isSearching ? (
        <button
          type="button"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-[82px] right-4 cursor-pointer rounded-full border-0 bg-white px-4 py-2 text-xs font-semibold text-[#008069] shadow-md transition-transform hover:scale-105"
        >
          ↓ Yeni mesaj
        </button>
      ) : null}

      {/* Hızlı Emoji Seçici */}
      {emojiOpen ? (
        <div
          role="dialog"
          aria-label="Hızlı ifadeler"
          className="erp-fade-in absolute bottom-[78px] left-3 z-20 grid grid-cols-6 gap-1 rounded-2xl border border-[#e9edef] bg-white p-2 shadow-xl"
        >
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleInsertEmoji(emoji)}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border-0 bg-transparent text-xl transition-transform hover:scale-115 hover:bg-[#f0f2f5]"
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}

      {/* Ferah, Net ve Kullanışlı WhatsApp Mesaj Giriş Çubuğu */}
      <div className="shrink-0 border-t border-[#e2dcd2] bg-[#f0f2f5] px-3 py-3">
        {inputError ? (
          <p className="m-0 mb-2 flex items-center gap-1.5 px-2 text-xs font-medium text-red-600">
            <i className="pi pi-exclamation-circle text-xs" />
            <span>{inputError}</span>
          </p>
        ) : null}

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setEmojiOpen((prev) => !prev)}
            aria-label="İfade ekle"
            title="İfade ekle"
            className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 text-xl transition-colors ${
              emojiOpen
                ? "bg-[#d9fdd3] text-[#008069]"
                : "bg-transparent text-[#54656f] hover:bg-black/5"
            }`}
          >
            <span aria-hidden="true">😊</span>
          </button>

          <textarea
            id="erp-chat-composer"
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
            placeholder={
              isDirectRoom
                ? `${activeRoomName} kişisine mesaj yazın...`
                : "Mesajınızı buraya yazın..."
            }
            aria-label="Sohbet mesajı"
            className="max-h-30 min-h-[44px] min-w-0 flex-1 resize-none rounded-3xl border-0 bg-white px-4 py-2.5 text-[14.5px] leading-relaxed text-[#111b21] shadow-xs outline-none placeholder:text-[#8696a0] focus:ring-2 focus:ring-[#00a884]/35"
          />

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={
              draft.trim().length === 0 || charCount > MAX_MESSAGE_LENGTH
            }
            aria-label="Mesaj gönder"
            title={
              !chat.isBrowserOnline
                ? "Kuyruğa Ekle"
                : isSending
                  ? "Gönderiliyor..."
                  : "Gönder"
            }
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 bg-[#00a884] px-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#008f72] active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-white/85 disabled:shadow-none sm:px-4"
          >
            <i
              className={
                !chat.isBrowserOnline
                  ? "pi pi-clock text-sm"
                  : isSending
                    ? "pi pi-spin pi-spinner text-sm"
                    : "pi pi-send text-sm"
              }
            />
            <span className="hidden sm:inline">Gönder</span>
          </button>
        </div>

        {isNearLimit ? (
          <div className="mt-1 flex justify-end px-2 text-[11px] tabular-nums">
            <span
              className={
                charCount >= MAX_MESSAGE_LENGTH
                  ? "font-semibold text-red-600"
                  : "text-amber-600"
              }
            >
              {charCount} / {MAX_MESSAGE_LENGTH}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );

  const showRoomHeaderOnMobile = panelScreen === "chat";

  return (
    <>
      {/* Sağ Alt (Chat Üstü) Dikkat Çekici Mesaj Bildirimleri */}
      {chat.notifications.length > 0 ? (
        <div
          aria-live="assertive"
          aria-label="Yeni sohbet mesajları"
          className="pointer-events-none fixed bottom-20 right-4 z-[1300] flex w-[calc(100vw-2rem)] max-w-[360px] flex-col gap-2"
        >
          {chat.notifications.map((notif) => (
            <div
              key={notif.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setOpen(true);
                handleRoomSwitch(notif.roomKey);
                chat.dismissNotification(notif.id);
                window.setTimeout(
                  () => document.getElementById("erp-chat-composer")?.focus(),
                  80,
                );
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setOpen(true);
                  handleRoomSwitch(notif.roomKey);
                  chat.dismissNotification(notif.id);
                }
              }}
              className="erp-notif-in pointer-events-auto relative cursor-pointer overflow-hidden rounded-2xl border border-[#25d366]/45 border-l-4 border-l-[#00a884] bg-white shadow-[0_14px_38px_-10px_rgba(15,23,42,0.28)] transition-all hover:border-[#00a884] hover:shadow-[0_18px_42px_-10px_rgba(15,23,42,0.34)]"
            >
              <div className="flex items-start gap-3 px-3.5 py-3">
                <div className="relative mt-0.5 shrink-0">
                  <ChatAvatarCircle
                    label={getInitials(notif.senderFullName)}
                    sizeClass="h-10 w-10 text-xs shadow-xs"
                    colorClass={getAvatarColor(notif.senderKey)}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#25d366]"
                  />
                </div>

                <div className="min-w-0 flex-1 pr-5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-semibold text-[#111b21]">
                      {notif.senderFullName}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] ${
                        notif.isDirect
                          ? "bg-[#25d366]/20 font-semibold text-[#075e54]"
                          : "bg-[#e7f8ee] font-medium text-[#008069]"
                      }`}
                    >
                      {notif.isDirect ? (
                        <i className="pi pi-user text-[8px]" />
                      ) : null}
                      {formatRoomDisplayName(notif.roomName)}
                    </span>
                  </div>

                  <p className="m-0 mt-0.5 line-clamp-2 text-xs leading-snug text-[#3b4a54]">
                    {notif.content}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-[#667781]">
                    <span className="inline-flex items-center gap-1.5 truncate font-medium text-[#008069]">
                      <i className="pi pi-bell text-[10px]" />
                      <span>Yanıtlamak için tıklayın</span>
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          chat.toggleSound();
                        }}
                        className="cursor-pointer rounded border-0 bg-[#f0f2f5] px-1.5 py-0.5 text-[10px] font-semibold text-[#54656f] transition-colors hover:bg-amber-100 hover:text-amber-800"
                      >
                        Sessize Al
                      </button>
                      <span className="tabular-nums">
                        {formatTime(notif.sentAtUtc)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={(e) => {
                  e.stopPropagation();
                  chat.dismissNotification(notif.id);
                }}
                className="absolute right-2 top-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-[#8696a0] transition-colors hover:bg-[#f0f2f5] hover:text-[#111b21]"
              >
                <i className="pi pi-times text-[10px]" />
              </button>

              <div
                aria-hidden="true"
                className="erp-notif-progress h-[2.5px] w-full bg-[#25d366]"
              />
            </div>
          ))}
        </div>
      ) : null}

      <div
        className={`erp-chat-shell ${open ? "erp-chat-shell-open" : ""}`}
      >
        {open ? (
          <section
            role="dialog"
            aria-label="Ekip Sohbeti"
            className={`erp-fade-in flex flex-col overflow-hidden rounded-2xl border border-[#d1d7db] bg-white shadow-2xl ${
              expanded ? "erp-chat-panel-expanded" : "erp-chat-panel"
            }`}
          >
            {/* Sade & Okunaklı WhatsApp Başlığı */}
            <div className="relative flex shrink-0 items-center justify-between gap-2 bg-gradient-to-r from-[#075e54] to-[#0f766e] px-3.5 py-3 text-white">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {showRoomHeaderOnMobile ? (
                  <button
                    type="button"
                    onClick={() => {
                      chat.notifyStopTyping(activeRoomKey);
                      setSearchOpen(false);
                      setMessageSearch("");
                      setSearchState(EMPTY_SEARCH);
                      setEmojiOpen(false);
                      setPanelScreen("list");
                    }}
                    aria-label="Sohbetlere dön"
                    title="Geri"
                    className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-white/15 text-white transition-colors hover:bg-white/25 ${
                      expanded ? "md:hidden" : ""
                    }`}
                  >
                    <i className="pi pi-arrow-left text-sm" />
                  </button>
                ) : null}

                {/* Avatar */}
                {expanded || showRoomHeaderOnMobile ? (
                  isDirectRoom ? (
                    <div
                      className={`relative shrink-0 ${
                        !showRoomHeaderOnMobile ? "hidden md:block" : ""
                      }`}
                    >
                      <ChatAvatarCircle
                        label={getInitials(directPeerName)}
                        sizeClass="h-10 w-10 text-xs"
                        colorClass={getAvatarColor(
                          activeRoom.peerUserId ?? activeRoom.roomKey,
                        )}
                        ringClass="ring-2 ring-white/25"
                      />
                      <span
                        title={directPeerOnline ? "Çevrimiçi" : "Çevrimdışı"}
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#075e54] ${
                          directPeerOnline ? "bg-[#25d366]" : "bg-slate-300"
                        }`}
                      />
                    </div>
                  ) : (
                    <span
                      className={`relative h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20 ${
                        showRoomHeaderOnMobile ? "flex" : "hidden md:flex"
                      }`}
                    >
                      <i
                        className={
                          activeRoom.roomType === "RoleBased"
                            ? "pi pi-lock text-base"
                            : "pi pi-comments text-base"
                        }
                      />
                      <span
                        title={getConnectionLabel(chat.connectionState)}
                        className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#075e54] ${getConnectionDotClass(
                          chat.connectionState,
                        )}`}
                      />
                    </span>
                  )
                ) : (
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20">
                    <i className="pi pi-comments text-base" />
                    <span
                      title={getConnectionLabel(chat.connectionState)}
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#075e54] ${getConnectionDotClass(
                        chat.connectionState,
                      )}`}
                    />
                  </span>
                )}

                {expanded && !showRoomHeaderOnMobile ? (
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-white ring-2 ring-white/20 md:hidden">
                    <i className="pi pi-comments text-base" />
                    <span
                      className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[#075e54] ${getConnectionDotClass(
                        chat.connectionState,
                      )}`}
                    />
                  </span>
                ) : null}

                {/* Başlık ve Alt Bilgi */}
                <div className="min-w-0 flex-1">
                  {expanded && !showRoomHeaderOnMobile ? (
                    <>
                      <div className="md:hidden">
                        <h2 className="m-0 truncate text-[15px] font-semibold text-white">
                          Ekip Sohbeti
                        </h2>
                        <p className="m-0 mt-0.5 truncate text-xs text-emerald-100/90">
                          {chat.onlineCount} kişi çevrimiçi ·{" "}
                          {getConnectionLabel(chat.connectionState)}
                        </p>
                      </div>
                      <div className="hidden md:block">
                        <h2 className="m-0 truncate text-[15px] font-semibold text-white">
                          {activeRoomName}
                        </h2>
                        <p className="m-0 mt-0.5 truncate text-xs text-emerald-100/90">
                          {activeRoomSubtitle}
                        </p>
                      </div>
                    </>
                  ) : showRoomHeaderOnMobile ? (
                    <>
                      <h2 className="m-0 truncate text-[15px] font-semibold text-white">
                        {activeRoomName}
                      </h2>
                      <p className="m-0 mt-0.5 truncate text-xs text-emerald-100/90">
                        {activeRoomSubtitle}
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="m-0 truncate text-[15px] font-semibold text-white">
                        Ekip Sohbeti
                      </h2>
                      <p className="m-0 mt-0.5 truncate text-xs text-emerald-100/90">
                        {chat.onlineCount} kişi çevrimiçi ·{" "}
                        {getConnectionLabel(chat.connectionState)}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Sağ Üst Sade İkon Butonları */}
              <div className="flex shrink-0 items-center gap-0.5">
                {expanded || showRoomHeaderOnMobile ? (
                  <button
                    type="button"
                    title="Mesajlarda Ara"
                    aria-label="Mesajlarda ara"
                    onClick={handleToggleSearch}
                    className={`h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 transition-colors ${
                      showRoomHeaderOnMobile ? "flex" : "hidden md:flex"
                    } ${
                      searchOpen
                        ? "bg-white/25 text-white"
                        : "bg-transparent text-emerald-50 hover:bg-white/15"
                    }`}
                  >
                    <i className="pi pi-search text-sm" />
                  </button>
                ) : null}

                <button
                  type="button"
                  title={
                    chat.soundEnabled
                      ? "Mesaj ses ve bildirimlerini sessize al"
                      : "Mesaj ses ve bildirimlerini aç"
                  }
                  aria-label={
                    chat.soundEnabled
                      ? "Mesajları sessize al"
                      : "Mesaj sesini aç"
                  }
                  aria-pressed={!chat.soundEnabled}
                  onClick={chat.toggleSound}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-0 px-2.5 text-[11.5px] font-semibold transition-colors ${
                    chat.soundEnabled
                      ? "bg-white/12 text-emerald-50 hover:bg-white/22"
                      : "bg-amber-300 text-slate-900 shadow-xs hover:bg-amber-200"
                  }`}
                >
                  <i
                    className={
                      chat.soundEnabled
                        ? "pi pi-volume-up text-xs"
                        : "pi pi-volume-off text-xs"
                    }
                  />
                  <span className="hidden sm:inline">
                    {chat.soundEnabled ? "Sessize Al" : "Sessizde"}
                  </span>
                </button>

                {canDeleteActiveRoom && (expanded || showRoomHeaderOnMobile) ? (
                  <button
                    type="button"
                    title="Bu Odayı Sil"
                    aria-label="Odayı sil"
                    onClick={handleDeleteRoom}
                    className={`h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-red-200 transition-colors hover:bg-red-500/30 hover:text-white ${
                      showRoomHeaderOnMobile ? "flex" : "hidden md:flex"
                    }`}
                  >
                    <i className="pi pi-trash text-sm" />
                  </button>
                ) : null}

                <button
                  type="button"
                  title={expanded ? "Standart Boyuta Dön" : "Genişlet"}
                  aria-label={expanded ? "Sohbeti daralt" : "Sohbeti genişlet"}
                  onClick={() => setExpanded((prev) => !prev)}
                  className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-emerald-50 transition-colors hover:bg-white/15 md:flex"
                >
                  <i
                    className={
                      expanded
                        ? "pi pi-window-minimize text-sm"
                        : "pi pi-window-maximize text-sm"
                    }
                  />
                </button>

                <button
                  type="button"
                  title="Kapat"
                  aria-label="Sohbeti kapat"
                  onClick={handleCloseWidget}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-emerald-50 transition-colors hover:bg-white/15"
                >
                  <i className="pi pi-times text-sm" />
                </button>
              </div>

              {openingTarget ||
              (isConversationVisible && isConversationLoading) ||
              chat.connectionState === "connecting" ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] overflow-hidden bg-white/15"
                >
                  <div className="erp-indeterminate-bar h-full rounded-full bg-[#25d366]" />
                </div>
              ) : null}
            </div>

            {/* Sessize Alındı Bilgi Şeridi */}
            {!chat.soundEnabled ? (
              <div
                role="status"
                className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200/80 bg-amber-50/90 px-3.5 py-1.5 text-[11.5px] font-medium text-amber-900"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <i className="pi pi-volume-off shrink-0 text-xs text-amber-700" />
                  <span className="truncate">
                    Mesaj ses ve bildirimleri sessize alındı.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={chat.toggleSound}
                  className="shrink-0 cursor-pointer rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-amber-100"
                >
                  Sesi Aç
                </button>
              </div>
            ) : null}

            {/* İnternet / Kuyruk / Bağlantı Durum Şeritleri */}
            {!chat.isBrowserOnline ? (
              <div
                role="status"
                className="flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <i className="pi pi-wifi shrink-0 text-xs text-amber-600" />
                  <span className="truncate">
                    İnternet yok. Mesajlarınız bağlantı gelince gönderilir.
                  </span>
                </span>
                {chat.queuedCount > 0 ? (
                  <span className="shrink-0 rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
                    {chat.queuedCount} bekliyor
                  </span>
                ) : null}
              </div>
            ) : chat.failedCount > 0 ? (
              <div
                role="status"
                className="flex shrink-0 items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <i className="pi pi-exclamation-circle shrink-0 text-xs text-red-600" />
                  <span className="truncate">
                    {chat.failedCount} mesaj iletilemedi.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void chat.retryAllPending()}
                  className="shrink-0 cursor-pointer rounded-full border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                >
                  Tümünü Tekrar Gönder
                </button>
              </div>
            ) : chat.connectionState === "reconnecting" ||
              chat.connectionState === "disconnected" ? (
              <div
                role="status"
                className={`flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2 text-xs font-medium ${
                  chat.connectionState === "reconnecting"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <i
                    className={
                      chat.connectionState === "reconnecting"
                        ? "pi pi-spin pi-spinner shrink-0 text-xs"
                        : "pi pi-wifi shrink-0 text-xs"
                    }
                  />
                  <span className="truncate">
                    {chat.connectionState === "reconnecting"
                      ? "Canlı bağlantı yenileniyor. Mesajlarınız iletilir."
                      : "Canlı bağlantı kesildi. Mesajlarınız kuyruğa alınır."}
                  </span>
                </span>
                {chat.queuedCount > 0 ? (
                  <span className="shrink-0 rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
                    {chat.queuedCount} bekliyor
                  </span>
                ) : null}
              </div>
            ) : null}

            {/* Gövde: Tarayıcı ve Genişlik Uyumlu Liste + Sohbet */}
            <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
              <aside
                className={`min-h-0 min-w-0 shrink-0 flex-col border-r border-[#e9edef] bg-white ${
                  expanded
                    ? panelScreen === "list"
                      ? "flex w-full md:w-[290px]"
                      : "hidden md:flex md:w-[290px]"
                    : panelScreen === "list"
                      ? "flex w-full"
                      : "hidden"
                }`}
              >
                {renderDirectory()}
              </aside>

              <main
                className={`min-h-0 min-w-0 flex-1 flex-col ${
                  expanded
                    ? panelScreen === "chat"
                      ? "flex"
                      : "hidden md:flex"
                    : panelScreen === "chat"
                      ? "flex"
                      : "hidden"
                }`}
              >
                {conversationBody}
              </main>
            </div>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Ekip sohbetini aç"
            aria-expanded={open}
            className={`relative inline-flex cursor-pointer items-center gap-2.5 rounded-full border-0 bg-[#25d366] px-5 py-3 text-sm font-semibold text-white shadow-xl transition-all hover:scale-[1.03] hover:bg-[#1ebe5d] active:scale-[0.98] ${
              chat.totalUnread > 0 ? "erp-wa-pulse" : ""
            }`}
          >
            <i
              className={
                chat.totalUnread > 0
                  ? "pi pi-bell erp-bell-ring text-base"
                  : "pi pi-comments text-base"
              }
            />
            <span>Ekip Sohbeti</span>
            {!chat.soundEnabled ? (
              <i
                title="Mesaj bildirimleri sessizde"
                aria-label="Sessizde"
                className="pi pi-volume-off text-xs text-white/85"
              />
            ) : null}
            <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
              <span
                className={`h-2 w-2 rounded-full ${
                  chat.connectionState === "connected"
                    ? "bg-white"
                    : getConnectionDotClass(chat.connectionState)
                }`}
              />
              {chat.onlineCount}
            </span>

            {chat.totalUnread > 0 ? (
              <span className="absolute -right-1.5 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-[#ef4444] px-1.5 text-[11px] font-bold text-white shadow-sm tabular-nums">
                {chat.totalUnread > 99 ? "99+ yeni" : `${chat.totalUnread} yeni`}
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
                detail: `"${formatRoomDisplayName(created.name)}" sohbet odası açıldı.`,
                life: 2500,
              });
              handleRoomSwitch(created.roomKey);
              return created;
            }}
          />
        ) : null}
      </div>
    </>
  );
}
