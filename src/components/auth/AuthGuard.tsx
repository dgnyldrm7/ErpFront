"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SystemStatusView } from "@/components/shared/SystemStatusView";
import { useAuth } from "@/features/auth/AuthContext";
import { BRAND_LOGO_URL, BRAND_NAME } from "@/lib/constants";
import { getDiscoveryUrl } from "@/lib/endpoints";

function CorporateSplashLoader({ statusText }: { statusText: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-b from-white via-slate-50 to-slate-100/70 px-6"
    >
      <div className="erp-fade-in flex flex-col items-center">
        <Image
          src={BRAND_LOGO_URL}
          alt={BRAND_NAME}
          width={160}
          height={160}
          unoptimized
          loading="eager"
          className="h-16 w-auto object-contain"
        />

        <div className="mt-7 h-1 w-48 overflow-hidden rounded-full bg-slate-200/80">
          <div className="erp-indeterminate-bar h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-blue-600" />
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-600"
          />
          <span className="text-xs font-medium tracking-wide text-slate-500">
            {statusText}
          </span>
        </div>
      </div>
    </div>
  );
}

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
          <CorporateSplashLoader statusText="Sunucuya bağlanılıyor..." />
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
          <CorporateSplashLoader statusText="Yönlendiriliyor..." />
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
