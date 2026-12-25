"use client";

import {
  Suspense,
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

interface NavState {
  active: boolean;
  fromPath: string;
  targetPath: string;
  targetLabel: string | null;
}

interface BarState {
  visible: boolean;
  percent: number;
  completing: boolean;
}

interface NavigationProgressValue {
  currentPath: string;
  isNavigating: boolean;
  targetPath: string | null;
  targetLabel: string | null;
  startNavigation: (href: string, label?: string) => void;
}

const IDLE_NAV: NavState = {
  active: false,
  fromPath: "",
  targetPath: "",
  targetLabel: null,
};

const NavigationProgressContext =
  createContext<NavigationProgressValue | null>(null);

function normalizePathname(href: string): string {
  try {
    const base =
      typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const parsed = new URL(href, base);
    return parsed.pathname;
  } catch {
    return href.split(/[?#]/)[0] || href;
  }
}

function PathnameSync({
  onPathChange,
}: {
  onPathChange: (pathname: string) => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onPathChange(pathname);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [onPathChange, pathname]);

  return null;
}

export function NavigationProgressProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [currentPath, setCurrentPath] = useState<string>("");
  const [navState, setNavState] = useState<NavState>(IDLE_NAV);
  const [bar, setBar] = useState<BarState>({
    visible: false,
    percent: 0,
    completing: false,
  });

  const trickleTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const prevPathnameRef = useRef<string>("");
  const activeFlagRef = useRef<boolean>(false);

  const clearProgressTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const completeBar = useCallback(() => {
    clearProgressTimers();
    activeFlagRef.current = false;
    setNavState(IDLE_NAV);
    setBar({ visible: true, percent: 100, completing: true });

    finishTimerRef.current = window.setTimeout(() => {
      setBar({ visible: false, percent: 0, completing: false });
      finishTimerRef.current = null;
    }, 240);
  }, [clearProgressTimers]);

  const startNavigation = useCallback(
    (href: string, label?: string) => {
      const fromPath =
        typeof window !== "undefined" ? window.location.pathname : currentPath;
      const targetPathname = normalizePathname(href);
      if (targetPathname === fromPath) return;

      clearProgressTimers();
      activeFlagRef.current = true;

      setNavState({
        active: true,
        fromPath,
        targetPath: targetPathname,
        targetLabel: label ?? null,
      });

      setBar({ visible: true, percent: 22, completing: false });

      trickleTimerRef.current = window.setInterval(() => {
        setBar((prev) => {
          if (!prev.visible || prev.completing) return prev;
          const remaining = 88 - prev.percent;
          if (remaining <= 0.5) return prev;
          const step = Math.max(1.2, remaining * 0.16);
          return {
            ...prev,
            percent: Math.min(88, prev.percent + step),
          };
        });
      }, 180);

      safetyTimerRef.current = window.setTimeout(() => {
        completeBar();
      }, 6000);
    },
    [clearProgressTimers, completeBar, currentPath],
  );

  const handlePathChange = useCallback(
    (pathname: string) => {
      const prev = prevPathnameRef.current;
      prevPathnameRef.current = pathname;
      setCurrentPath(pathname);

      if (prev && prev !== pathname && activeFlagRef.current) {
        completeBar();
      }
    },
    [completeBar],
  );

  // Capture clicks on internal anchor tags so regular links also trigger the progress bar
  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (
        !rawHref ||
        rawHref.startsWith("#") ||
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:")
      ) {
        return;
      }

      try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === window.location.pathname) return;
        startNavigation(url.pathname + url.search);
      } catch {
        // ignore invalid href
      }
    };

    const handleReset = () => {
      if (activeFlagRef.current) {
        completeBar();
      }
    };

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("popstate", handleReset);
    window.addEventListener("pageshow", handleReset);

    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("popstate", handleReset);
      window.removeEventListener("pageshow", handleReset);
      clearProgressTimers();
    };
  }, [clearProgressTimers, completeBar, startNavigation]);

  // Derived synchronously so destination render immediately drops the navigating overlay
  const isNavigating =
    navState.active &&
    (currentPath === "" || navState.fromPath === currentPath);

  const value = useMemo<NavigationProgressValue>(
    () => ({
      currentPath,
      isNavigating,
      targetPath: isNavigating ? navState.targetPath : null,
      targetLabel: isNavigating ? navState.targetLabel : null,
      startNavigation,
    }),
    [
      currentPath,
      isNavigating,
      navState.targetLabel,
      navState.targetPath,
      startNavigation,
    ],
  );

  return (
    <NavigationProgressContext.Provider value={value}>
      <Suspense fallback={null}>
        <PathnameSync onPathChange={handlePathChange} />
      </Suspense>

      {/* Üst İnce İlerleme Çubuğu */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] transition-opacity duration-200 ${
          bar.visible ? "opacity-100" : "opacity-0"
        }`}
      >
        <div
          className="h-full bg-gradient-to-r from-blue-600 via-sky-400 to-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.45)] transition-[width] ease-out"
          style={{
            width: `${bar.percent}%`,
            transitionDuration: bar.completing ? "160ms" : "220ms",
          }}
        />
      </div>

      {children}
    </NavigationProgressContext.Provider>
  );
}

export function useNavigationProgress(): NavigationProgressValue {
  const ctx = useContext(NavigationProgressContext);
  if (!ctx) {
    return {
      currentPath: "",
      isNavigating: false,
      targetPath: null,
      targetLabel: null,
      startNavigation: () => undefined,
    };
  }
  return ctx;
}

export function useSmoothNavigate(): (href: string, label?: string) => void {
  const router = useRouter();
  const { startNavigation } = useNavigationProgress();

  return useCallback(
    (href: string, label?: string) => {
      if (typeof window !== "undefined") {
        try {
          const url = new URL(href, window.location.origin);
          const currentFull = window.location.pathname + window.location.search;
          const targetFull = url.pathname + url.search;
          if (currentFull === targetFull) {
            if (url.hash) {
              document
                .getElementById(url.hash.slice(1))
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
            return;
          }
        } catch {
          // proceed normally
        }
      }

      startNavigation(href, label);
      startTransition(() => {
        router.push(href);
      });
    },
    [router, startNavigation],
  );
}
