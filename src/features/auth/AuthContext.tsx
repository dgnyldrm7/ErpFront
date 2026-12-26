"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getMeApi, loginApi, logoutApi } from "@/features/auth/api";
import { runBeforeLogoutHooks } from "@/lib/authLifecycle";
import { loadEndpointManifest } from "@/lib/endpoints";
import {
  can as rbacCan,
  canAccessAudit as rbacCanAccessAudit,
  canAccessMessaging as rbacCanAccessMessaging,
  canAccessSystemSettings as rbacCanAccessSystemSettings,
  canAll as rbacCanAll,
  canAny as rbacCanAny,
  canModerateChat as rbacCanModerateChat,
  isAdmin as rbacIsAdmin,
} from "@/lib/rbac";
import { tokenStore } from "@/lib/tokenStore";
import type { CurrentUserDto, LoginRequest } from "@/types/api";

interface AuthContextValue {
  user: CurrentUserDto | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  manifestReady: boolean;
  manifestError: string | null;
  retryManifest: () => Promise<void>;
  login: (request: LoginRequest, rememberMe?: boolean) => Promise<CurrentUserDto>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (permission: string) => boolean;
  canAny: (permissions: string[]) => boolean;
  canAll: (permissions: string[]) => boolean;
  isAdmin: boolean;
  canAccessAudit: boolean;
  canAccessSystemSettings: boolean;
  canAccessMessaging: boolean;
  canModerateChat: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUserDto | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [manifestReady, setManifestReady] = useState<boolean>(false);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const runBootstrap = useCallback(async (forceManifest: boolean, isInitial = false) => {
    if (!isInitial) {
      setIsBootstrapping(true);
      setManifestError(null);
    }

    try {
      await loadEndpointManifest(forceManifest);
      setManifestReady(true);
    } catch (error) {
      setManifestReady(false);
      setManifestError(
        error instanceof Error
          ? error.message
          : "API servisine bağlanılamadı.",
      );
      setUser(tokenStore.getUser());
      setIsBootstrapping(false);
      return;
    }

    const storedToken = tokenStore.getAccessToken();
    const storedUser = tokenStore.getUser();
    if (!storedToken) {
      setUser(null);
      setIsBootstrapping(false);
      return;
    }

    // Set optimistically while validating with /auth/me
    if (storedUser) {
      setUser(storedUser);
    }

    try {
      const freshUser = await getMeApi();
      tokenStore.setUser(freshUser);
      setUser(freshUser);
    } catch {
      // If refresh failed, interceptor already cleared tokenStore
      const stillHasSession = Boolean(tokenStore.getAccessToken());
      if (!stillHasSession) {
        setUser(null);
      }
    } finally {
      setIsBootstrapping(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        await loadEndpointManifest(false);
        if (cancelled) return;
        setManifestReady(true);
      } catch (error) {
        if (cancelled) return;
        setManifestReady(false);
        setManifestError(
          error instanceof Error
            ? error.message
            : "API servisine bağlanılamadı.",
        );
        setUser(tokenStore.getUser());
        setIsBootstrapping(false);
        return;
      }

      const storedToken = tokenStore.getAccessToken();
      const storedUser = tokenStore.getUser();
      if (!storedToken) {
        setUser(null);
        setIsBootstrapping(false);
        return;
      }

      if (storedUser) {
        setUser(storedUser);
      }

      try {
        const freshUser = await getMeApi();
        if (cancelled) return;
        tokenStore.setUser(freshUser);
        setUser(freshUser);
      } catch {
        if (cancelled) return;
        if (!tokenStore.getAccessToken()) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false);
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return tokenStore.subscribe((session) => {
      setUser(session?.user ?? null);
    });
  }, []);

  const retryManifest = useCallback(async () => {
    await runBootstrap(true, false);
  }, [runBootstrap]);

  const login = useCallback(
    async (request: LoginRequest, rememberMe = true) => {
      if (!manifestReady) {
        await loadEndpointManifest();
        setManifestReady(true);
        setManifestError(null);
      }
      const response = await loginApi(request);
      tokenStore.setSession(response, rememberMe);
      setUser(response.user);
      queryClient.clear();
      return response.user;
    },
    [manifestReady, queryClient],
  );

  const logout = useCallback(async () => {
    await runBeforeLogoutHooks();
    const refreshToken = tokenStore.getRefreshToken();
    try {
      if (tokenStore.getAccessToken()) {
        await logoutApi(refreshToken);
      }
    } catch {
      // Clear local session regardless of server logout failure
    } finally {
      tokenStore.clear();
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const refreshUser = useCallback(async () => {
    if (!tokenStore.getAccessToken()) return;
    const freshUser = await getMeApi();
    tokenStore.setUser(freshUser);
    setUser(freshUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user && tokenStore.getAccessToken()),
      isBootstrapping,
      manifestReady,
      manifestError,
      retryManifest,
      login,
      logout,
      refreshUser,
      can: (permission: string) => rbacCan(user, permission),
      canAny: (permissions: string[]) => rbacCanAny(user, permissions),
      canAll: (permissions: string[]) => rbacCanAll(user, permissions),
      isAdmin: rbacIsAdmin(user),
      canAccessAudit: rbacCanAccessAudit(user),
      canAccessSystemSettings: rbacCanAccessSystemSettings(user),
      canAccessMessaging: rbacCanAccessMessaging(user),
      canModerateChat: rbacCanModerateChat(user),
    }),
    [
      user,
      isBootstrapping,
      manifestReady,
      manifestError,
      retryManifest,
      login,
      logout,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth sadece AuthProvider içinde kullanılabilir.");
  }
  return ctx;
}

