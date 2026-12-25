"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { showGlobalToast } from "@/app/providers";
import { getDiscoveryUrl, loadEndpointManifest } from "@/lib/endpoints";
import { serverStatus } from "@/lib/serverStatus";

export function ConnectivityBanner() {
  const queryClient = useQueryClient();
  const snapshot = useSyncExternalStore(
    serverStatus.subscribe,
    serverStatus.getSnapshot,
    serverStatus.getServerSnapshot,
  );
  const [checking, setChecking] = useState(false);

  const checkConnection = useCallback(
    async (silent = false) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        serverStatus.markOffline();
        return;
      }

      if (!silent) setChecking(true);
      try {
        await loadEndpointManifest(true);
        serverStatus.markOnline();
        await queryClient.invalidateQueries();
        if (!silent) {
          showGlobalToast({
            severity: "success",
            summary: "Bağlantı Sağlandı",
            detail: "ERP API sunucusuna tekrar bağlanıldı ve veriler yenilendi.",
            life: 3000,
          });
        }
      } catch {
        // loadEndpointManifest already marks server unreachable
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [queryClient],
  );

  // Listen to browser online / offline events
  useEffect(() => {
    const handleOffline = () => serverStatus.markOffline();
    const handleOnline = () => {
      void checkConnection(true);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [checkConnection]);

  // Auto retry every 15s while server is unreachable
  useEffect(() => {
    if (snapshot.status !== "server-unreachable") return;
    const timer = window.setInterval(() => {
      void checkConnection(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [checkConnection, snapshot.status]);

  if (snapshot.status === "online") {
    return null;
  }

  const isOffline = snapshot.status === "offline";
  const discoveryUrl = getDiscoveryUrl();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b px-4 py-2.5 md:px-6 ${
        isOffline
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-red-200 bg-red-50 text-red-900"
      }`}
    >
      <div className="mx-auto flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-xs">
          <i
            className={`pi mt-0.5 shrink-0 text-sm ${
              isOffline
                ? "pi-wifi text-amber-600"
                : "pi-server text-red-600"
            }`}
          />
          <div className="min-w-0">
            <span className="font-semibold">
              {isOffline
                ? "Çevrimdışı mod — İnternet bağlantınız kesildi."
                : "ERP API sunucusuna şu anda ulaşılamıyor."}
            </span>{" "}
            <span className="opacity-85">
              {isOffline
                ? "Bağlantı geldiğinde ekranlar otomatik yenilenecek."
                : "Her 15 saniyede otomatik yeniden deneniyor."}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isOffline && discoveryUrl.startsWith("https://localhost") ? (
            <a
              href={discoveryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-red-800 underline hover:text-red-950"
            >
              Sertifikayı Kontrol Et
            </a>
          ) : null}
          <Button
            type="button"
            label="Bağlantıyı Kontrol Et"
            icon="pi pi-refresh"
            size="small"
            severity={isOffline ? "warning" : "danger"}
            outlined
            loading={checking}
            onClick={() => void checkConnection(false)}
          />
        </div>
      </div>
    </div>
  );
}

