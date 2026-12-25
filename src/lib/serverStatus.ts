export type ConnectivityStatus = "online" | "offline" | "server-unreachable";

export interface ServerStatusSnapshot {
  status: ConnectivityStatus;
  message: string | null;
  endpoint: string | null;
  updatedAt: number | null;
}

const SERVER_SNAPSHOT: ServerStatusSnapshot = {
  status: "online",
  message: null,
  endpoint: null,
  updatedAt: null,
};

let currentSnapshot: ServerStatusSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export const serverStatus = {
  getSnapshot(): ServerStatusSnapshot {
    return currentSnapshot;
  },

  getServerSnapshot(): ServerStatusSnapshot {
    return SERVER_SNAPSHOT;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  markOnline(): void {
    if (currentSnapshot.status === "online") return;
    currentSnapshot = SERVER_SNAPSHOT;
    emit();
  },

  markOffline(message?: string): void {
    const nextMessage =
      message ?? "İnternet bağlantınız kesildi. Lütfen ağ bağlantınızı kontrol edin.";
    if (
      currentSnapshot.status === "offline" &&
      currentSnapshot.message === nextMessage
    ) {
      return;
    }
    currentSnapshot = {
      status: "offline",
      message: nextMessage,
      endpoint: null,
      updatedAt: Date.now(),
    };
    emit();
  },

  markServerUnreachable(message: string, endpoint?: string | null): void {
    if (
      currentSnapshot.status === "server-unreachable" &&
      currentSnapshot.message === message &&
      currentSnapshot.endpoint === (endpoint ?? null)
    ) {
      return;
    }
    currentSnapshot = {
      status: "server-unreachable",
      message,
      endpoint: endpoint ?? null,
      updatedAt: Date.now(),
    };
    emit();
  },
};

