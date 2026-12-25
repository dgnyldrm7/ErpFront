"use client";

import { useEffect, useState } from "react";
import { Avatar } from "primereact/avatar";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { useNavigationProgress } from "@/components/layout/NavigationProgress";
import { useAuth } from "@/features/auth/AuthContext";
import { BRAND_NAME } from "@/lib/constants";
import { getInitials } from "@/lib/formatters";

const PREVIEW_CHANNELS = [
  { id: "genel", label: "# Genel" },
  { id: "ihracat", label: "# İhracat" },
  { id: "lojistik", label: "# Lojistik" },
  { id: "kisiler", label: "Kişiler" },
];

const UPCOMING_FEATURES = [
  {
    icon: "pi pi-hashtag",
    title: "Departman ve Genel Kanallar",
    description: "İhracat, lojistik ve finans ekipleri için ortak sohbet odaları.",
  },
  {
    icon: "pi pi-users",
    title: "Birebir Mesajlaşma",
    description: "Çalışanlar arası hızlı, güvenli ve anlık iletişim.",
  },
  {
    icon: "pi pi-shopping-bag",
    title: "Sipariş Bağlantısı Paylaşımı",
    description: "Sipariş ve numune kayıtlarını sohbet içinde doğrudan etiketleme.",
  },
];

export function TeamChatWidget() {
  const { user, isAuthenticated, isBootstrapping, manifestError } = useAuth();
  const { currentPath } = useNavigationProgress();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  if (
    !isAuthenticated ||
    isBootstrapping ||
    Boolean(manifestError) ||
    currentPath === "/login"
  ) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open ? (
        <section
          role="dialog"
          aria-label="Şirket İçi Sohbet (Yakında Aktif)"
          className="erp-fade-in w-[calc(100vw-2.5rem)] max-w-[370px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Başlık */}
          <div className="flex items-center justify-between gap-3 bg-slate-900 px-4 py-3.5 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300 border border-blue-400/25">
                <i className="pi pi-comments text-sm" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="m-0 truncate text-sm font-semibold text-white">
                    Şirket İçi Sohbet
                  </h2>
                  <span className="inline-flex shrink-0 items-center rounded-full border border-amber-400/30 bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    Yakında
                  </span>
                </div>
                <p className="m-0 truncate text-[11px] text-slate-400">
                  {BRAND_NAME} · Ekip İletişimi
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Sohbet penceresini kapat"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <i className="pi pi-times text-xs" />
            </button>
          </div>

          {/* Kanal Önizleme Şeridi */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 bg-slate-50 px-3 py-2">
            {PREVIEW_CHANNELS.map((ch) => (
              <span
                key={ch.id}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2 py-1 text-[11px] font-medium text-slate-400 select-none"
              >
                <i className="pi pi-lock text-[9px]" />
                {ch.label}
              </span>
            ))}
          </div>

          {/* İçerik */}
          <div className="space-y-4 p-4">
            <div className="rounded-xl border border-blue-100 bg-blue-50/80 p-3.5 text-center">
              <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-blue-600 shadow-xs border border-blue-100">
                <i className="pi pi-clock text-base" />
              </span>
              <p className="m-0 text-sm font-semibold text-slate-900">
                Sohbet Modülü Henüz Aktif Değil
              </p>
              <p className="m-0 mt-1 text-xs leading-relaxed text-slate-600">
                Şirket çalışanları çok yakında bu alandan anlık olarak kendi
                aralarında mesajlaşabilecek.
              </p>
            </div>

            <ul className="m-0 list-none space-y-2.5 p-0">
              {UPCOMING_FEATURES.map((feat) => (
                <li
                  key={feat.title}
                  className="flex items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-blue-600 border border-slate-200/80">
                    <i className={`${feat.icon} text-[11px]`} />
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 text-xs font-semibold text-slate-800">
                      {feat.title}
                    </p>
                    <p className="m-0 text-[11px] leading-snug text-slate-500">
                      {feat.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            {user ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar
                    label={getInitials(user.fullName ?? user.userName)}
                    shape="circle"
                    className="h-7 w-7 shrink-0 bg-blue-50 text-[11px] font-semibold text-blue-700"
                  />
                  <div className="min-w-0">
                    <p className="m-0 truncate text-xs font-semibold text-slate-800">
                      {user.fullName}
                    </p>
                    <p className="m-0 truncate text-[10px] text-slate-400">
                      {user.department || user.title || BRAND_NAME}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Hazır
                </span>
              </div>
            ) : null}
          </div>

          {/* Devre Dışı Mesaj Yazma Alanı */}
          <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-3 py-2.5">
            <InputText
              disabled
              placeholder="Sohbet modülü yakında aktif olacak..."
              aria-label="Mesaj yazma alanı (henüz aktif değil)"
              className="flex-1 text-xs"
            />
            <Button
              type="button"
              icon="pi pi-send"
              size="small"
              disabled
              aria-label="Gönder (henüz aktif değil)"
            />
          </div>
        </section>
      ) : null}

      {/* Açılır / Kapanır Tetikleyici Buton */}
      {open ? (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Ekip sohbetini küçült"
          aria-expanded={open}
          className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-0 bg-slate-900 text-white shadow-lg transition-all hover:bg-slate-800 hover:shadow-xl"
        >
          <i className="pi pi-chevron-down text-sm" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Şirket içi sohbet panelini aç"
          aria-expanded={open}
          className="inline-flex cursor-pointer items-center gap-2.5 rounded-full border-0 bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-xl"
        >
          <i className="pi pi-comments text-base" />
          <span className="text-xs font-semibold">Ekip Sohbeti</span>
          <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            Yakında
          </span>
        </button>
      )}
    </div>
  );
}

