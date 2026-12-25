import type { CurrentUserDto, LoginResponse } from "@/types/api";

const STORAGE_KEY = "msbalfa_erp_session";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  user: CurrentUserDto;
}

type SessionListener = (session: StoredSession | null) => void;

const listeners = new Set<SessionListener>();
let memorySession: StoredSession | null = null;
let hydrated = false;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function readFromStorage(): StoredSession | null {
  if (!isBrowser()) return null;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.user) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function ensureHydrated(): void {
  if (!hydrated && isBrowser()) {
    memorySession = readFromStorage();
    hydrated = true;
  }
}

function notify(): void {
  for (const listener of listeners) {
    listener(memorySession);
  }
}

function resolveCurrentStorage(): Storage | null {
  if (!isBrowser()) return null;
  if (window.sessionStorage.getItem(STORAGE_KEY) !== null) {
    return window.sessionStorage;
  }
  return window.localStorage;
}

export const tokenStore = {
  getSession(): StoredSession | null {
    ensureHydrated();
    return memorySession;
  },

  getAccessToken(): string | null {
    ensureHydrated();
    return memorySession?.accessToken ?? null;
  },

  getRefreshToken(): string | null {
    ensureHydrated();
    return memorySession?.refreshToken ?? null;
  },

  getUser(): CurrentUserDto | null {
    ensureHydrated();
    return memorySession?.user ?? null;
  },

  setSession(response: LoginResponse, rememberMe?: boolean): void {
    const session: StoredSession = {
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      accessTokenExpiresAt: response.accessTokenExpiresAt,
      refreshTokenExpiresAt: response.refreshTokenExpiresAt,
      user: response.user,
    };

    memorySession = session;
    hydrated = true;

    if (isBrowser()) {
      const targetStorage =
        rememberMe === undefined
          ? resolveCurrentStorage()
          : rememberMe
            ? window.localStorage
            : window.sessionStorage;

      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.sessionStorage.removeItem(STORAGE_KEY);
        targetStorage?.setItem(STORAGE_KEY, JSON.stringify(session));
      } catch {
        // Storage quota / privacy mode fallback to memory only
      }
    }

    notify();
  },

  setUser(user: CurrentUserDto): void {
    ensureHydrated();
    if (!memorySession) return;

    const updated: StoredSession = {
      ...memorySession,
      user,
    };
    memorySession = updated;

    if (isBrowser()) {
      try {
        const storage = resolveCurrentStorage();
        storage?.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
    }

    notify();
  },

  clear(): void {
    memorySession = null;
    hydrated = true;

    if (isBrowser()) {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }

    notify();
  },

  subscribe(listener: SessionListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

