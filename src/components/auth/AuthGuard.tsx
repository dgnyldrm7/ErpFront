"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SystemStatusView } from "@/components/shared/SystemStatusView";
import { useAuth } from "@/features/auth/AuthContext";
import { getDiscoveryUrl } from "@/lib/endpoints";

export function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isBootstrapping, manifestError, retryManifest } =
    useAuth();

  const canShowContent = isAuthenticated && !isBootstrapping && !manifestError;

  useEffect(() => {
    if (!isBootstrapping && !manifestError && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isBootstrapping, manifestError, router]);

  return (
    <>
      {!canShowContent ? (
        isBootstrapping ? (
          <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-xs">
              <i className="pi pi-spin pi-spinner text-2xl text-blue-600" />
              <div className="text-center">
                <p className="m-0 text-sm font-semibold text-slate-900">
                  Çalışma Alanı Yükleniyor
                </p>
                <p className="m-0 mt-1 text-xs text-slate-500">
                  Oturum ve API bağlantısı doğrulanıyor...
                </p>
              </div>
            </div>
          </div>
        ) : manifestError ? (
          <SystemStatusView
            variant="server-unreachable"
            technicalDetail={manifestError}
            endpointUrl={getDiscoveryUrl()}
            onRetry={() => void retryManifest()}
            secondaryAction={{
              label: "Giriş Ekranı",
              icon: "pi pi-sign-in",
              onClick: () => router.push("/login"),
            }}
            showBackButton={false}
          />
        ) : (
          <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4">
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <i className="pi pi-spin pi-spinner text-base text-blue-600" />
              <span>Giriş ekranına yönlendiriliyor...</span>
            </div>
          </div>
        )
      ) : null}

      <div
        className={canShowContent ? undefined : "hidden"}
        aria-hidden={!canShowContent}
      >
        {children}
      </div>
    </>
  );
}
