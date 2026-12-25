"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "primereact/button";
import { BRAND_LOGO_URL, BRAND_NAME } from "@/lib/constants";

export type SystemStatusVariant =
  | "not-found"
  | "server-unreachable"
  | "offline"
  | "server-error"
  | "forbidden";

export interface StatusAction {
  label: string;
  icon?: string;
  onClick: () => void;
  loading?: boolean;
}

export interface SystemStatusViewProps {
  variant: SystemStatusVariant;
  title?: string;
  description?: string;
  technicalDetail?: string | null;
  endpointUrl?: string | null;
  embedded?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
  primaryAction?: StatusAction;
  secondaryAction?: StatusAction;
  showBackButton?: boolean;
}

interface VariantMeta {
  code: string;
  icon: string;
  accentBarClass: string;
  iconWrapClass: string;
  badgeClass: string;
  defaultTitle: string;
  defaultDescription: string;
  steps: string[];
}

const VARIANT_META: Record<SystemStatusVariant, VariantMeta> = {
  "not-found": {
    code: "404",
    icon: "pi pi-compass",
    accentBarClass: "from-blue-600 via-sky-500 to-blue-600",
    iconWrapClass: "bg-blue-50 text-blue-600 border-blue-100",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    defaultTitle: "Aradığınız Sayfa Bulunamadı",
    defaultDescription:
      "Ulaşmaya çalıştığınız sayfa taşınmış, silinmiş veya adres yanlış yazılmış olabilir.",
    steps: [
      "Adres çubuğundaki URL bağlantısını kontrol edin.",
      "Sol menüden veya Modüller ekranından ilgili modüle geçiş yapın.",
      "Silinmiş bir sipariş veya kayıt bağlantısına tıklamış olabilirsiniz.",
    ],
  },
  "server-unreachable": {
    code: "503",
    icon: "pi pi-server",
    accentBarClass: "from-red-500 via-orange-400 to-red-500",
    iconWrapClass: "bg-red-50 text-red-600 border-red-100",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    defaultTitle: "ERP Sunucusuna Ulaşılamıyor",
    defaultDescription:
      "Backend API servisi şu anda yanıt vermiyor. Bağlantı geçici olarak kesilmiş veya servis yeniden başlatılıyor olabilir.",
    steps: [
      "ERP Backend servisinin çalışır durumda olduğundan emin olun.",
      "Ağ / VPN bağlantınızı kontrol edip tekrar deneyin.",
      "Geliştirme ortamında HTTPS self-signed sertifika kullanılıyorsa aşağıdaki butonla adresi yeni sekmede onaylayın.",
    ],
  },
  offline: {
    code: "OFFLINE",
    icon: "pi pi-wifi",
    accentBarClass: "from-amber-500 via-yellow-400 to-amber-500",
    iconWrapClass: "bg-amber-50 text-amber-600 border-amber-100",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    defaultTitle: "İnternet Bağlantısı Kesildi",
    defaultDescription:
      "Cihazınız şu anda çevrimdışı görünüyor. Bağlantınız geri geldiğinde veriler otomatik olarak yenilenecektir.",
    steps: [
      "Wi-Fi veya kablolu ağ bağlantınızı kontrol edin.",
      "Kurumsal ağ / VPN bağlantınızın aktif olduğundan emin olun.",
      "Bağlantı sağlandığında 'Tekrar Dene' butonuna basın.",
    ],
  },
  "server-error": {
    code: "500",
    icon: "pi pi-exclamation-triangle",
    accentBarClass: "from-rose-500 via-red-500 to-rose-500",
    iconWrapClass: "bg-rose-50 text-rose-600 border-rose-100",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    defaultTitle: "Beklenmeyen Bir Hata Oluştu",
    defaultDescription:
      "İşlem tamamlanırken sunucu veya uygulama tarafında beklenmeyen bir sorun meydana geldi.",
    steps: [
      "Tekrar Dene butonuna basarak işlemi yeniden çalıştırın.",
      "Sorun devam ederse teknik detayları kopyalayıp sistem yöneticisine iletin.",
    ],
  },
  forbidden: {
    code: "403",
    icon: "pi pi-lock",
    accentBarClass: "from-amber-500 via-orange-400 to-amber-500",
    iconWrapClass: "bg-amber-50 text-amber-600 border-amber-100",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    defaultTitle: "Bu Sayfaya Erişim Yetkiniz Yok",
    defaultDescription:
      "Bu ekranı veya kaydı görüntülemek için gerekli rol veya yetki koduna sahip değilsiniz.",
    steps: [
      "Doğru kullanıcı hesabı ile giriş yaptığınızdan emin olun.",
      "Gerekli yetki tanımı için sistem yöneticinizle iletişime geçin.",
    ],
  },
};

export function SystemStatusView({
  variant,
  title,
  description,
  technicalDetail,
  endpointUrl,
  embedded = false,
  onRetry,
  retrying = false,
  primaryAction,
  secondaryAction,
  showBackButton = true,
}: SystemStatusViewProps) {
  const router = useRouter();
  const [detailsOpen, setDetailsOpen] = useState(false);

  const meta = VARIANT_META[variant];
  const resolvedTitle = title ?? meta.defaultTitle;
  const resolvedDescription = description ?? meta.defaultDescription;

  const isLocalHttps =
    variant === "server-unreachable" &&
    Boolean(endpointUrl && endpointUrl.startsWith("https://localhost"));

  const hasTechnicalInfo = Boolean(technicalDetail || endpointUrl);

  const card = (
    <div
      role={variant === "not-found" ? undefined : "alert"}
      className="erp-page-enter w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className={`h-1.5 w-full bg-gradient-to-r ${meta.accentBarClass}`} />

      <div className="p-7 sm:p-9">
        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border ${meta.iconWrapClass}`}
          >
            <i className={`${meta.icon} text-2xl`} />
          </div>

          <span
            className={`inline-flex items-center rounded-full border px-3 py-0.5 font-mono text-[11px] font-bold tracking-wider ${meta.badgeClass}`}
          >
            {meta.code}
          </span>

          <h1 className="m-0 mt-3 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {resolvedTitle}
          </h1>

          <p className="m-0 mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            {resolvedDescription}
          </p>
        </div>

        {/* Yönlendirme Listesi */}
        <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50/90 p-4">
          <p className="m-0 mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <i className="pi pi-info-circle text-xs text-blue-600" />
            Ne yapabilirsiniz?
          </p>
          <ul className="m-0 list-none space-y-2 p-0">
            {meta.steps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-600"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-slate-500 border border-slate-200">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ul>

          {isLocalHttps && endpointUrl ? (
            <div className="mt-3 border-t border-slate-200/80 pt-3">
              <a
                href={endpointUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 no-underline hover:underline"
              >
                <i className="pi pi-external-link text-[11px]" />
                <span>Sertifikayı Yeni Sekmede Onayla ({endpointUrl})</span>
              </a>
            </div>
          ) : null}
        </div>

        {/* Teknik Detaylar */}
        {hasTechnicalInfo ? (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setDetailsOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50"
            >
              <span className="flex items-center gap-1.5">
                <i className="pi pi-code text-[11px] text-slate-400" />
                Teknik Detaylar
              </span>
              <i
                className={`pi pi-chevron-${detailsOpen ? "up" : "down"} text-[10px] text-slate-400`}
              />
            </button>

            {detailsOpen ? (
              <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-900 p-3 text-left font-mono text-[11px] text-slate-200">
                {endpointUrl ? (
                  <div className="break-all">
                    <span className="text-slate-400">URL: </span>
                    <span className="text-sky-300">{endpointUrl}</span>
                  </div>
                ) : null}
                {technicalDetail ? (
                  <div className="break-words text-slate-100">
                    {technicalDetail}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Aksiyonlar */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          {onRetry ? (
            <Button
              type="button"
              label="Tekrar Dene"
              icon="pi pi-refresh"
              size="small"
              loading={retrying}
              onClick={onRetry}
            />
          ) : primaryAction ? (
            <Button
              type="button"
              label={primaryAction.label}
              icon={primaryAction.icon}
              size="small"
              loading={primaryAction.loading}
              onClick={primaryAction.onClick}
            />
          ) : (
            <Button
              type="button"
              label="Genel Özet"
              icon="pi pi-home"
              size="small"
              onClick={() => router.push("/")}
            />
          )}

          {secondaryAction ? (
            <Button
              type="button"
              label={secondaryAction.label}
              icon={secondaryAction.icon}
              severity="secondary"
              outlined
              size="small"
              loading={secondaryAction.loading}
              onClick={secondaryAction.onClick}
            />
          ) : (
            <Button
              type="button"
              label="Modüller"
              icon="pi pi-th-large"
              severity="secondary"
              outlined
              size="small"
              onClick={() => router.push("/modules")}
            />
          )}

          {showBackButton ? (
            <Button
              type="button"
              label="Önceki Sayfa"
              icon="pi pi-arrow-left"
              severity="secondary"
              text
              size="small"
              onClick={() => router.back()}
            />
          ) : null}
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div className="flex w-full items-center justify-center py-8 px-2">
        {card}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col justify-between bg-slate-50 px-5 py-7 sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={() => router.push("/")}
          className="inline-flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0"
        >
          <Image
            src={BRAND_LOGO_URL}
            alt={BRAND_NAME}
            width={160}
            height={160}
            unoptimized
            loading="eager"
            className="h-14 w-auto object-contain"
          />
          <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />
          <span className="hidden text-[11px] font-semibold uppercase tracking-wider text-slate-500 sm:inline">
            Kurumsal ERP
          </span>
        </button>

        <Button
          type="button"
          label="Giriş Ekranı"
          icon="pi pi-sign-in"
          severity="secondary"
          text
          size="small"
          onClick={() => router.push("/login")}
        />
      </header>

      <main className="my-8 flex flex-1 items-center justify-center">
        {card}
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-slate-400">
        <span>© 2026 {BRAND_NAME} · Modüler ERP</span>
        <span>Sorun devam ederse sistem yöneticinize başvurun.</span>
      </footer>
    </div>
  );
}

