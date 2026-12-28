"use client";

import { Suspense, useMemo } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Avatar } from "primereact/avatar";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { ConnectivityBanner } from "@/components/layout/ConnectivityBanner";
import {
  useNavigationProgress,
  useSmoothNavigate,
} from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { BRAND_LOGO_URL, BRAND_NAME } from "@/lib/constants";
import { getInitials } from "@/lib/formatters";
import {
  canAccessAnyExport,
  canAccessAnyHr,
  getFirstAdminRoute,
  getFirstExportRoute,
  getFirstHrRoute,
} from "@/lib/rbac";

type ModuleId =
  | "exports-sales"
  | "settings"
  | "purchasing"
  | "crm"
  | "inventory"
  | "production"
  | "logistics"
  | "quality"
  | "finance"
  | "accounting"
  | "reporting"
  | "hr";

interface ActiveModuleDef {
  id: "exports-sales" | "hr" | "settings";
  title: string;
  description: string;
  href: string;
  iconBg: string;
}

interface UpcomingModuleDef {
  id: Exclude<ModuleId, "exports-sales" | "hr" | "settings">;
  title: string;
}

const UPCOMING_MODULES: UpcomingModuleDef[] = [
  { id: "purchasing", title: "Satın Alma" },
  { id: "crm", title: "Müşteri İlişkileri" },
  { id: "inventory", title: "Stok ve Depo" },
  { id: "production", title: "Üretim" },
  { id: "logistics", title: "Sevkiyat" },
  { id: "quality", title: "Kalite Kontrol" },
  { id: "finance", title: "Finans" },
  { id: "accounting", title: "Muhasebe" },
  { id: "reporting", title: "Raporlar" },
];

function ModuleIcon({
  id,
  className = "h-6 w-6",
}: {
  id: ModuleId;
  className?: string;
}) {
  const shared = {
    viewBox: "0 0 24 24",
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  switch (id) {
    case "exports-sales":
      return (
        <svg {...shared}>
          <circle cx="11" cy="12" r="7.5" fill="#bfdbfe" fillOpacity="0.6" />
          <circle cx="11" cy="12" r="7.5" stroke="#1e40af" strokeWidth="1.6" />
          <ellipse
            cx="11"
            cy="12"
            rx="3.3"
            ry="7.5"
            stroke="#2563eb"
            strokeWidth="1.4"
          />
          <path d="M3.7 12h14.6" stroke="#2563eb" strokeWidth="1.4" />
          <circle cx="18.2" cy="6.2" r="3.8" fill="#1d4ed8" />
          <path
            d="M16.7 7.7 19.6 4.8M17.3 4.8h2.3v2.3"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "settings":
      return (
        <svg {...shared}>
          <rect
            x="3.5"
            y="4.5"
            width="17"
            height="15"
            rx="2.5"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path d="M7 9h10M7 15h10" stroke="#2563eb" strokeWidth="1.6" />
          <circle
            cx="10.2"
            cy="9"
            r="2.1"
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
          <circle
            cx="14.2"
            cy="15"
            r="2.1"
            fill="#1d4ed8"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </svg>
      );

    case "purchasing":
      return (
        <svg {...shared}>
          <path
            d="M5.5 8.5h12.5l-1 10.5a2 2 0 0 1-2 1.8H8.5a2 2 0 0 1-2-1.8L5.5 8.5Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M8.75 8.5V6.75a3 3 0 0 1 6 0V8.5"
            stroke="#475569"
            strokeWidth="1.6"
          />
        </svg>
      );

    case "crm":
      return (
        <svg {...shared}>
          <circle
            cx="9.5"
            cy="8.6"
            r="3.2"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M3.5 19v-1a4.5 4.5 0 0 1 4.5-4.5h3a4.5 4.5 0 0 1 4.5 4.5v1Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <circle cx="16.8" cy="9.5" r="2.3" stroke="#64748b" strokeWidth="1.5" />
          <path
            d="M15.2 14.2a3.6 3.6 0 0 1 5.3 3.2v1.1"
            stroke="#64748b"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "inventory":
      return (
        <svg {...shared}>
          <path
            d="M12 3.5 20 8l-8 4.5L4 8l8-4.5Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <path
            d="M4 8v8.2L12 20.5v-8L4 8Z"
            fill="#f1f5f9"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <path
            d="M20 8v8.2L12 20.5v-8L20 8Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "production":
      return (
        <svg {...shared}>
          <circle
            cx="12"
            cy="12"
            r="7"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <circle
            cx="12"
            cy="12"
            r="2.8"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M12 3v2M12 19v2M3 12h2M19 12h2"
            stroke="#475569"
            strokeWidth="1.6"
          />
        </svg>
      );

    case "logistics":
      return (
        <svg {...shared}>
          <rect
            x="2.5"
            y="6.5"
            width="11.5"
            height="9.5"
            rx="1.5"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M14 9h3.9a1.4 1.4 0 0 1 1.2.68l2.05 3.32a1.4 1.4 0 0 1 .2.73V16H14V9Z"
            fill="#f1f5f9"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <circle cx="7.2" cy="17.2" r="2" fill="#64748b" />
          <circle cx="17.6" cy="17.2" r="2" fill="#64748b" />
        </svg>
      );

    case "quality":
      return (
        <svg {...shared}>
          <path
            d="M12 3.2 19.2 6v5.7c0 4.6-3 7.9-7.2 9.4-4.2-1.5-7.2-4.8-7.2-9.4V6L12 3.2Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="m9.2 12.2 2 2 4-4.2"
            stroke="#475569"
            strokeWidth="1.7"
          />
        </svg>
      );

    case "finance":
      return (
        <svg {...shared}>
          <rect
            x="3.2"
            y="7.5"
            width="17.6"
            height="11.5"
            rx="2.2"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <rect
            x="14.2"
            y="11.2"
            width="6.6"
            height="4"
            rx="1.2"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="1.4"
          />
          <circle cx="16.4" cy="13.2" r="0.9" fill="#475569" />
        </svg>
      );

    case "accounting":
      return (
        <svg {...shared}>
          <path
            d="M6 3.5h8.2L18.5 7.8V19a1.8 1.8 0 0 1-1.8 1.8H6a1.8 1.8 0 0 1-1.8-1.8V5.3A1.8 1.8 0 0 1 6 3.5Z"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.6"
          />
          <path
            d="M8 11h8M8 14.5h8M8 17.5h4.5"
            stroke="#475569"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "reporting":
      return (
        <svg {...shared}>
          <rect
            x="4"
            y="13"
            width="3.6"
            height="7"
            rx="1"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x="10.2"
            y="9.5"
            width="3.6"
            height="10.5"
            rx="1"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x="16.4"
            y="5.5"
            width="3.6"
            height="14.5"
            rx="1"
            fill="#e2e8f0"
            stroke="#475569"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "hr":
      return (
        <svg {...shared}>
          <rect
            x="4"
            y="4"
            width="16"
            height="16.5"
            rx="2.5"
            fill="#d1fae5"
            stroke="#047857"
            strokeWidth="1.6"
          />
          <circle cx="12" cy="9.8" r="2.7" fill="#059669" />
          <path
            d="M7.6 17c.5-2.6 2.2-4 4.4-4s3.9 1.4 4.4 4"
            stroke="#047857"
            strokeWidth="1.6"
          />
        </svg>
      );
  }
}

function ModulesContent() {
  const router = useRouter();
  const navigate = useSmoothNavigate();
  const { isNavigating, targetPath } = useNavigationProgress();
  const { user, logout } = useAuth();

  const activeModules = useMemo<ActiveModuleDef[]>(() => {
    const list: ActiveModuleDef[] = [];

    const exportHref = canAccessAnyExport(user)
      ? getFirstExportRoute(user)
      : null;
    if (exportHref) {
      list.push({
        id: "exports-sales",
        title: "İhracat ve Satış",
        description:
          "Siparişler, müşteriler, numuneler, sevkiyat ve ihracat evrakları.",
        href: exportHref,
        iconBg:
          "border-blue-200 bg-gradient-to-br from-white via-blue-50 to-blue-100/80",
      });
    }

    const hrHref = canAccessAnyHr(user) ? getFirstHrRoute(user) : null;
    if (hrHref) {
      list.push({
        id: "hr",
        title: "İnsan Kaynakları",
        description:
          "Personel özlük 360, puantaj, izin, bordro simülatörü, işe alım ve eNPS.",
        href: hrHref,
        iconBg:
          "border-emerald-200 bg-gradient-to-br from-white via-emerald-50 to-emerald-100/80",
      });
    }

    const adminHref = getFirstAdminRoute(user);
    if (adminHref) {
      list.push({
        id: "settings",
        title: "Sistem Yönetimi",
        description:
          "Kullanıcılar, yetkiler, sistem ayarları ve işlem kayıtları.",
        href: adminHref,
        iconBg:
          "border-slate-200 bg-gradient-to-br from-white via-slate-50 to-blue-50/80",
      });
    }

    return list;
  }, [user]);

  const handleOpenModule = (mod: ActiveModuleDef) => {
    if (isNavigating) return;
    navigate(mod.href, mod.title);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <ConnectivityBanner />

      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        {/* Sade Kurumsal Üst Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3.5">
            <Image
              src={BRAND_LOGO_URL}
              alt={BRAND_NAME}
              width={160}
              height={160}
              unoptimized
              loading="eager"
              className="h-14 w-auto object-contain"
            />
            <span className="hidden h-6 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden text-sm font-medium text-slate-500 sm:inline">
              Kurumsal Yönetim Sistemi
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <Avatar
                label={getInitials(user?.fullName ?? user?.userName)}
                shape="circle"
                className="h-9 w-9 bg-blue-50 text-xs font-semibold text-blue-700"
              />
              <span className="hidden text-sm font-medium text-slate-700 sm:inline">
                {user?.fullName ?? "Kullanıcı"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                void logout().then(() => router.replace("/login"));
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
            >
              <i className="pi pi-sign-out text-xs" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </header>

        {/* Anlaşılır Karşılama */}
        <main className="mt-10">
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[30px]">
            Hoş Geldiniz, {user?.fullName ?? "Kullanıcı"}
          </h1>
          <p className="m-0 mt-2 text-base text-slate-600">
            Çalışmak istediğiniz bölümü seçerek devam edin.
          </p>

          {/* Aktif Bölümler */}
          <section aria-label="Kullanabileceğiniz bölümler" className="mt-8">
            <h2 className="m-0 mb-4 text-sm font-semibold text-slate-500">
              Kullanabileceğiniz Bölümler
            </h2>

            {activeModules.length > 0 ? (
              <div
                className={`grid grid-cols-1 gap-5 ${
                  activeModules.length >= 3
                    ? "md:grid-cols-2 lg:grid-cols-3"
                    : "md:grid-cols-2"
                }`}
              >
                {activeModules.map((mod) => {
                  const isOpening = isNavigating && targetPath === mod.href;
                  const anyOpening = isNavigating;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onMouseEnter={() => router.prefetch(mod.href)}
                      onClick={() => handleOpenModule(mod)}
                      disabled={anyOpening && !isOpening}
                      aria-busy={isOpening}
                      className={`group flex h-full cursor-pointer flex-col rounded-2xl border bg-white p-7 text-left shadow-xs transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        isOpening
                          ? "border-blue-500 ring-2 ring-blue-500/30"
                          : "border-slate-200 hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-md"
                      } ${
                        anyOpening && !isOpening ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-200 group-hover:scale-105 ${mod.iconBg}`}
                        >
                          <ModuleIcon id={mod.id} className="h-7 w-7" />
                        </span>

                        <h3 className="m-0 text-xl font-semibold text-slate-900">
                          {mod.title}
                        </h3>
                      </div>

                      <p className="m-0 mt-4 text-sm leading-relaxed text-slate-600">
                        {mod.description}
                      </p>

                      <div className="mt-6 flex items-center justify-end">
                        <span
                          className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
                            isOpening
                              ? "bg-blue-700"
                              : "bg-blue-600 group-hover:bg-blue-700"
                          }`}
                        >
                          {isOpening ? (
                            <>
                              <i className="pi pi-spin pi-spinner text-xs" />
                              <span>Açılıyor...</span>
                            </>
                          ) : (
                            <>
                              <span>Bölümü Aç</span>
                              <i className="pi pi-arrow-right text-xs transition-transform duration-200 group-hover:translate-x-0.5" />
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
                <i className="pi pi-lock mb-3 text-2xl text-slate-400" />
                <p className="m-0 text-base font-semibold text-slate-800">
                  Henüz açık bir bölümünüz bulunmuyor
                </p>
                <p className="m-0 mt-1 text-sm text-slate-500">
                  Erişim yetkisi için lütfen sistem yöneticinizle iletişime
                  geçin.
                </p>
              </div>
            )}
          </section>

          {/* Yakında Eklenecek Bölümler */}
          <section
            aria-label="Yakında eklenecek bölümler"
            className="mt-12 border-t border-slate-200 pt-8"
          >
            <h2 className="m-0 mb-4 text-sm font-semibold text-slate-400">
              Yakında Eklenecek Bölümler
            </h2>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {UPCOMING_MODULES.map((mod) => (
                <div
                  key={mod.id}
                  aria-disabled="true"
                  className="flex flex-col items-center justify-center gap-2 rounded-xl border border-slate-200/70 bg-white/70 px-3 py-4 text-center"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
                    <ModuleIcon id={mod.id} className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    {mod.title}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    Yakında
                  </span>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default function ModulesPage() {
  return (
    <AuthGuard>
      <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
        <ModulesContent />
      </Suspense>
    </AuthGuard>
  );
}
