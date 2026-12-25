"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "primereact/button";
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
          <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4">
            <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-7 text-center shadow-sm">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <i className="pi pi-server text-xl" />
              </span>
              <h1 className="m-0 text-base font-semibold text-slate-900">
                API Sunucusuna Ulaşılamıyor
              </h1>
              <p className="m-0 mt-2 text-xs leading-relaxed text-slate-600">
                {manifestError}
              </p>
              <p className="m-0 mt-2 break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
                {getDiscoveryUrl()}
              </p>
              <div className="mt-5 flex items-center justify-center gap-2">
                <Button
                  type="button"
                  label="Tekrar Dene"
                  icon="pi pi-refresh"
                  size="small"
                  onClick={() => void retryManifest()}
                />
                <Button
                  type="button"
                  label="Giriş Ekranı"
                  severity="secondary"
                  outlined
                  size="small"
                  onClick={() => router.push("/login")}
                />
              </div>
            </div>
          </div>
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
