"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "primereact/avatar";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { ProgressBar } from "primereact/progressbar";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { ConnectivityBanner } from "@/components/layout/ConnectivityBanner";
import { StatusTag } from "@/components/shared/StatusTag";
import type { ErpStatusKey } from "@/components/shared/StatusTag";
import { useAuth } from "@/features/auth/AuthContext";
import { BRAND_LOGO_URL, BRAND_NAME } from "@/lib/constants";
import { getInitials } from "@/lib/formatters";
import {
  canAccessAnyExport,
  getFirstAdminRoute,
  getFirstExportRoute,
} from "@/lib/rbac";

type ErpModuleId =
  | "exports-sales"
  | "purchasing"
  | "crm"
  | "inventory"
  | "production"
  | "logistics"
  | "quality"
  | "finance"
  | "accounting"
  | "reporting"
  | "hr"
  | "settings";

type ModuleCategory =
  | "Tümü"
  | "Operasyon"
  | "Üretim & Lojistik"
  | "Finans"
  | "Yönetim";

interface ErpModuleCard {
  id: ErpModuleId;
  code: string;
  title: string;
  category: Exclude<ModuleCategory, "Tümü">;
  description: string;
  status: ErpStatusKey;
  href?: string;
  screenCount: string;
  lastUpdate: string;
  highlights: string[];
}

const CATEGORIES: ModuleCategory[] = [
  "Tümü",
  "Operasyon",
  "Üretim & Lojistik",
  "Finans",
  "Yönetim",
];

const ERP_MODULES: ErpModuleCard[] = [
  {
    id: "exports-sales",
    code: "SAT",
    title: "İhracat & Satış",
    category: "Operasyon",
    description:
      "Sipariş, Kanban panosu, numune, evrak üretimi ve İBKB/DAB operasyonlarını yönetin.",
    status: "active",
    href: "/",
    screenCount: "10 ekran",
    lastUpdate: "Güncel",
    highlights: ["Kanban", "Siparişler", "Ürün & İBKB"],
  },
  {
    id: "purchasing",
    code: "SAT-A",
    title: "Satın Alma",
    category: "Operasyon",
    description:
      "Tedarikçi yönetimi, satın alma talepleri ve çok kademeli onay akışlarını yürütün.",
    status: "passive",
    screenCount: "5 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Talepler", "Tedarikçiler", "Onay"],
  },
  {
    id: "crm",
    code: "CRM",
    title: "Müşteri İlişkileri",
    category: "Operasyon",
    description:
      "Müşteri kartları, satış fırsatları ve teklif dönüşüm hunisini düzenli biçimde izleyin.",
    status: "passive",
    screenCount: "4 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Müşteriler", "Fırsatlar", "Aktiviteler"],
  },
  {
    id: "inventory",
    code: "STK",
    title: "Stok & Depo",
    category: "Üretim & Lojistik",
    description:
      "Depo giriş-çıkış hareketleri, kritik stok uyarıları ve dönemsel envanter sayımlarını yönetin.",
    status: "passive",
    screenCount: "7 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Envanter", "Transfer", "Sayım"],
  },
  {
    id: "production",
    code: "URT",
    title: "Üretim Planlama",
    category: "Üretim & Lojistik",
    description:
      "İş emirleri, ürün reçeteleri ve hat kapasite planlamasını gerçek zamanlı koordine edin.",
    status: "passive",
    screenCount: "6 ekran",
    lastUpdate: "Kapalı",
    highlights: ["İş Emirleri", "Reçete", "Kapasite"],
  },
  {
    id: "logistics",
    code: "SVK",
    title: "Sevkiyat & Lojistik",
    category: "Üretim & Lojistik",
    description:
      "Yükleme planları, irsaliye belgeleri ve taşıyıcı teslimat süreçlerini kontrol edin.",
    status: "passive",
    screenCount: "5 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Yükleme", "İrsaliye", "Taşıyıcı"],
  },
  {
    id: "quality",
    code: "KLT",
    title: "Kalite Kontrol",
    category: "Üretim & Lojistik",
    description:
      "Giriş/çıkış kalite testleri, standart kontrolleri ve uygunsuzluk kayıtlarını belgeleyin.",
    status: "passive",
    screenCount: "4 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Testler", "Standartlar", "Uygunsuzluk"],
  },
  {
    id: "finance",
    code: "FIN",
    title: "Finans & Tahsilat",
    category: "Finans",
    description:
      "Cari hesap bakiyeleri, tahsilat takvimleri ve günlük nakit akışını tek panelde görün.",
    status: "passive",
    screenCount: "6 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Tahsilat", "Cari", "Nakit Akışı"],
  },
  {
    id: "accounting",
    code: "MHS",
    title: "Muhasebe & Fatura",
    category: "Finans",
    description:
      "E-Fatura entegrasyonu, maliyet merkezleri ve yevmiye özetlerini standartlaştırın.",
    status: "passive",
    screenCount: "5 ekran",
    lastUpdate: "Kapalı",
    highlights: ["E-Fatura", "Maliyet", "Yevmiye"],
  },
  {
    id: "reporting",
    code: "RPR",
    title: "Raporlama & Analitik",
    category: "Finans",
    description:
      "Yönetim KPI göstergeleri, dönemsel trend analizleri ve CSV/Excel dışa aktarım araçları.",
    status: "passive",
    screenCount: "8 ekran",
    lastUpdate: "Kapalı",
    highlights: ["KPI", "Trend", "Dışa Aktar"],
  },
  {
    id: "hr",
    code: "IKY",
    title: "İnsan Kaynakları",
    category: "Yönetim",
    description:
      "Personel özlük kayıtları, izin talepleri ve vardiya planlarını merkezi olarak takip edin.",
    status: "passive",
    screenCount: "5 ekran",
    lastUpdate: "Kapalı",
    highlights: ["Özlük", "İzinler", "Vardiya"],
  },
  {
    id: "settings",
    code: "AYR",
    title: "Sistem Ayarları",
    category: "Yönetim",
    description:
      "Kullanıcı hesapları, dinamik rol ve yetki matrisi ile Admin denetim kayıtlarını yönetin.",
    status: "active",
    href: "/admin/users",
    screenCount: "3 ekran",
    lastUpdate: "Güncel",
    highlights: ["Kullanıcılar", "Roller & Yetkiler", "Audit Log"],
  },
];

function ModuleIcon({
  id,
  className = "h-6 w-6",
}: {
  id: ErpModuleId;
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
          <circle
            cx="11"
            cy="12"
            r="7.5"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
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

    case "purchasing":
      return (
        <svg {...shared}>
          <path
            d="M5.5 8.5h12.5l-1 10.5a2 2 0 0 1-2 1.8H8.5a2 2 0 0 1-2-1.8L5.5 8.5Z"
            fill="#bfdbfe"
            fillOpacity="0.7"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path
            d="M8.75 8.5V6.75a3 3 0 0 1 6 0V8.5"
            stroke="#1d4ed8"
            strokeWidth="1.7"
          />
          <path
            d="M9 12.75h5.5M9 15.75h3"
            stroke="#2563eb"
            strokeWidth="1.4"
          />
          <circle cx="18.2" cy="17.8" r="3.6" fill="#1d4ed8" />
          <path
            d="m16.7 17.8 1.05 1.05 2-2.1"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "crm":
      return (
        <svg {...shared}>
          <circle cx="16.2" cy="9" r="2.7" fill="#bfdbfe" />
          <path
            d="M13.5 18.5v-.8a3.8 3.8 0 0 1 3.8-3.8h1.1a3.2 3.2 0 0 1 3.1 3.2v1.4"
            fill="#dbeafe"
            stroke="#2563eb"
            strokeWidth="1.4"
          />
          <circle
            cx="16.2"
            cy="9"
            r="2.7"
            stroke="#2563eb"
            strokeWidth="1.4"
          />
          <circle cx="9.2" cy="8.6" r="3.3" fill="#bfdbfe" />
          <path
            d="M3.2 19.2v-1.1a4.7 4.7 0 0 1 4.7-4.7h2.6a4.7 4.7 0 0 1 4.7 4.7v1.1Z"
            fill="#93c5fd"
            fillOpacity="0.65"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <circle
            cx="9.2"
            cy="8.6"
            r="3.3"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
        </svg>
      );

    case "inventory":
      return (
        <svg {...shared}>
          <path
            d="M12 3.5 20 8l-8 4.5L4 8l8-4.5Z"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <path
            d="M4 8v8.2L12 20.5v-8L4 8Z"
            fill="#bfdbfe"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <path
            d="M20 8v8.2L12 20.5v-8L20 8Z"
            fill="#93c5fd"
            fillOpacity="0.7"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <path
            d="m8.2 5.7 7.8 4.4v3.4"
            stroke="#1d4ed8"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "production":
      return (
        <svg {...shared}>
          <path
            d="M12 3.2 13.7 4l1.1 1.7 2 .1 1.2 1.5-.3 2 1.1 1.6-.8 1.8.8 1.8-1.1 1.6.3 2-1.2 1.5-2 .1-1.1 1.7-1.7.8-1.7-.8-1.1-1.7-2-.1-1.2-1.5.3-2-1.1-1.6.8-1.8-.8-1.8 1.1-1.6-.3-2 1.2-1.5 2-.1 1.1-1.7L12 3.2Z"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.5"
            transform="translate(0 -0.5) scale(1 0.96)"
          />
          <circle
            cx="12"
            cy="12"
            r="4.2"
            fill="#ffffff"
            stroke="#1d4ed8"
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="1.8" fill="#2563eb" />
        </svg>
      );

    case "logistics":
      return (
        <svg {...shared}>
          <rect
            x="2.5"
            y="6.2"
            width="11.5"
            height="9.8"
            rx="1.6"
            fill="#bfdbfe"
            fillOpacity="0.8"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path
            d="M14 9h3.9a1.4 1.4 0 0 1 1.2.68l2.05 3.32a1.4 1.4 0 0 1 .2.73V16H14V9Z"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path
            d="M15.8 11h2.4l1.1 2h-3.5v-2Z"
            fill="#ffffff"
            stroke="#2563eb"
            strokeWidth="1.2"
          />
          <path d="M5.5 10h5.5M5.5 12.6h3.5" stroke="#2563eb" strokeWidth="1.4" />
          <circle
            cx="7.2"
            cy="17.2"
            r="2.1"
            fill="#1e3a8a"
            stroke="#ffffff"
            strokeWidth="1.1"
          />
          <circle
            cx="17.6"
            cy="17.2"
            r="2.1"
            fill="#1e3a8a"
            stroke="#ffffff"
            strokeWidth="1.1"
          />
        </svg>
      );

    case "quality":
      return (
        <svg {...shared}>
          <path
            d="M12 3.2 19.2 6v5.7c0 4.6-3 7.9-7.2 9.4-4.2-1.5-7.2-4.8-7.2-9.4V6L12 3.2Z"
            fill="#bfdbfe"
            fillOpacity="0.7"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path
            d="M12 5.6 17 7.6v4c0 3.3-2 5.8-5 7-3-1.2-5-3.7-5-7v-4l5-2Z"
            fill="#dbeafe"
            stroke="#2563eb"
            strokeWidth="1"
          />
          <circle cx="12" cy="12" r="3.4" fill="#1d4ed8" />
          <path
            d="m10.4 12.1 1.15 1.15 2.15-2.3"
            stroke="#ffffff"
            strokeWidth="1.6"
          />
        </svg>
      );

    case "finance":
      return (
        <svg {...shared}>
          <path
            d="M5 7.5 16.5 4.8A1.6 1.6 0 0 1 18.5 6.4V8H5V7.5Z"
            fill="#93c5fd"
            stroke="#1e40af"
            strokeWidth="1.4"
          />
          <rect
            x="3.2"
            y="8"
            width="17.6"
            height="11.2"
            rx="2.2"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <rect
            x="14.2"
            y="11.6"
            width="6.6"
            height="4"
            rx="1.2"
            fill="#1d4ed8"
            stroke="#1e40af"
            strokeWidth="1.2"
          />
          <circle cx="16.4" cy="13.6" r="0.9" fill="#ffffff" />
          <path d="M6.5 12h4.2" stroke="#2563eb" strokeWidth="1.4" />
        </svg>
      );

    case "accounting":
      return (
        <svg {...shared}>
          <path
            d="M6 3.5h8.2L18.5 7.8V19a1.8 1.8 0 0 1-1.8 1.8H6a1.8 1.8 0 0 1-1.8-1.8V5.3A1.8 1.8 0 0 1 6 3.5Z"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <path
            d="M14.2 3.5V8h4.3"
            fill="#93c5fd"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <rect x="7.4" y="10.2" width="3.2" height="2.4" rx="0.6" fill="#2563eb" />
          <path
            d="M12.2 11.4h3.2M7.4 15h8M7.4 17.6h5.4"
            stroke="#1d4ed8"
            strokeWidth="1.5"
          />
        </svg>
      );

    case "reporting":
      return (
        <svg {...shared}>
          <rect
            x="3.8"
            y="12.5"
            width="3.8"
            height="7.5"
            rx="1.1"
            fill="#bfdbfe"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <rect
            x="10.1"
            y="9"
            width="3.8"
            height="11"
            rx="1.1"
            fill="#93c5fd"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <rect
            x="16.4"
            y="6.2"
            width="3.8"
            height="13.8"
            rx="1.1"
            fill="#2563eb"
            stroke="#1e40af"
            strokeWidth="1.5"
          />
          <path
            d="m4.5 9.2 5.3-3.2 4 1.6 5.4-4"
            stroke="#1e3a8a"
            strokeWidth="1.7"
          />
          <path
            d="M16.9 3.6h2.3v2.3"
            stroke="#1e3a8a"
            strokeWidth="1.7"
          />
        </svg>
      );

    case "hr":
      return (
        <svg {...shared}>
          <rect
            x="9.5"
            y="2.6"
            width="5"
            height="3.2"
            rx="1.1"
            fill="#1d4ed8"
          />
          <rect
            x="4"
            y="4.8"
            width="16"
            height="15.8"
            rx="2.2"
            fill="#dbeafe"
            stroke="#1e40af"
            strokeWidth="1.6"
          />
          <circle
            cx="12"
            cy="10.2"
            r="2.6"
            fill="#93c5fd"
            stroke="#1d4ed8"
            strokeWidth="1.4"
          />
          <path
            d="M8 16.4a4 4 0 0 1 8 0"
            fill="#bfdbfe"
            stroke="#1d4ed8"
            strokeWidth="1.4"
          />
          <path d="M9.2 18.2h5.6" stroke="#2563eb" strokeWidth="1.3" />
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
          <path
            d="M7 9h10M7 15h10"
            stroke="#2563eb"
            strokeWidth="1.6"
          />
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
  }
}

function ModulesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const navTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  const [selectedCategory, setSelectedCategory] =
    useState<ModuleCategory>("Tümü");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loadingModule, setLoadingModule] = useState<ErpModuleCard | null>(
    null,
  );

  const resolvedModules = useMemo<ErpModuleCard[]>(() => {
    const exportHref = canAccessAnyExport(user)
      ? getFirstExportRoute(user)
      : null;
    const adminHref = getFirstAdminRoute(user);

    return ERP_MODULES.map((mod) => {
      if (mod.id === "exports-sales") {
        return exportHref
          ? { ...mod, href: exportHref, status: "active", lastUpdate: "Güncel" }
          : { ...mod, href: undefined, status: "passive", lastUpdate: "Yetkisiz" };
      }
      if (mod.id === "settings") {
        return adminHref
          ? { ...mod, href: adminHref, status: "active", lastUpdate: "Güncel" }
          : { ...mod, href: undefined, status: "passive", lastUpdate: "Yetkisiz" };
      }
      return mod;
    });
  }, [user]);

  const clearTimers = useCallback(() => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const resetLoadingState = useCallback(() => {
    clearTimers();
    setLoadingModule(null);
  }, [clearTimers]);

  // Next.js soft navigation / geri dönüşte yükleme durumunu temizle
  useEffect(() => {
    if (pathname !== "/modules") return;
    const resetId = window.setTimeout(() => {
      resetLoadingState();
    }, 0);
    return () => window.clearTimeout(resetId);
  }, [pathname, resetLoadingState]);

  // Tarayıcı bfcache, geri/ileri tuşu ve sekme dönüşlerinde sıfırla
  useEffect(() => {
    const handlePageShow = () => {
      resetLoadingState();
    };
    const handlePopState = () => {
      resetLoadingState();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        resetLoadingState();
      }
    };

    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("popstate", handlePopState);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("popstate", handlePopState);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearTimers();
    };
  }, [clearTimers, resetLoadingState]);

  const categoryCounts = useMemo<Record<ModuleCategory, number>>(() => {
    const counts: Record<ModuleCategory, number> = {
      Tümü: ERP_MODULES.length,
      Operasyon: 0,
      "Üretim & Lojistik": 0,
      Finans: 0,
      Yönetim: 0,
    };

    for (const mod of ERP_MODULES) {
      counts[mod.category] += 1;
    }

    return counts;
  }, []);

  const activeModuleCount = useMemo(
    () => resolvedModules.filter((mod) => Boolean(mod.href)).length,
    [resolvedModules],
  );

  const filteredModules = useMemo<ErpModuleCard[]>(() => {
    const query = searchQuery.trim().toLocaleLowerCase("tr-TR");
    return resolvedModules.filter((mod) => {
      const matchesCategory =
        selectedCategory === "Tümü" || mod.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!query) return true;

      return (
        mod.title.toLocaleLowerCase("tr-TR").includes(query) ||
        mod.code.toLocaleLowerCase("tr-TR").includes(query) ||
        mod.description.toLocaleLowerCase("tr-TR").includes(query) ||
        mod.category.toLocaleLowerCase("tr-TR").includes(query) ||
        mod.highlights.some((tag) =>
          tag.toLocaleLowerCase("tr-TR").includes(query),
        )
      );
    });
  }, [resolvedModules, searchQuery, selectedCategory]);

  const handleEnterModule = (mod: ErpModuleCard) => {
    if (!mod.href || loadingModule) return;

    const targetHref = mod.href;
    clearTimers();
    setLoadingModule(mod);
    router.prefetch(targetHref);

    navTimerRef.current = window.setTimeout(() => {
      router.push(targetHref);
      // İstemci cache/geri dönüş durumlarında overlay'in asla takılı kalmaması için emniyet sıfırlaması
      fallbackTimerRef.current = window.setTimeout(() => {
        setLoadingModule(null);
      }, 1200);
    }, 550);
  };

  const handleResetFilters = () => {
    setSelectedCategory("Tümü");
    setSearchQuery("");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <ConnectivityBanner />
      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        {/* Sade Üst Kimlik Satırı (Navbar Yok) */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Image
              src={BRAND_LOGO_URL}
              alt={BRAND_NAME}
              width={160}
              height={160}
              unoptimized
              loading="eager"
              className="h-14 w-auto object-contain sm:h-16"
            />
            <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />
            <span className="hidden text-xs font-medium text-slate-500 sm:inline">
              Kurumsal Çalışma Alanı
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Avatar
                label={getInitials(user?.fullName ?? user?.userName)}
                shape="circle"
                className="h-7 w-7 bg-blue-50 text-[11px] font-semibold text-blue-700"
              />
              <span className="hidden text-xs font-medium text-slate-700 sm:inline">
                {user?.fullName ?? "Kullanıcı"}
              </span>
            </div>

            <span className="h-4 w-px bg-slate-200" />

            <button
              type="button"
              onClick={() => {
                void logout().then(() => router.replace("/login"));
              }}
              disabled={Boolean(loadingModule)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-200/60 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <i className="pi pi-sign-out text-xs" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        </div>

        {/* Başlık ve Arama */}
        <section className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">
              Modül Seçimi
            </h1>
            <p className="m-0 mt-1 text-sm text-slate-500">
              Devam etmek istediğiniz kurumsal ERP modülünü seçin.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <i className="pi pi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
            <InputText
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Modül, kod veya özellik ara..."
              aria-label="Modül ara"
              disabled={Boolean(loadingModule)}
              className="w-full bg-white pl-9 pr-8 text-sm"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Aramayı temizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0.5 text-slate-400 hover:text-slate-600"
              >
                <i className="pi pi-times text-xs" />
              </button>
            ) : null}
          </div>
        </section>

        {/* Kategori Filtreleri + Özet */}
        <section className="mt-6 flex flex-col gap-3 border-b border-slate-200 pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Modül kategorileri"
            className="flex flex-wrap items-center gap-2"
          >
            {CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  disabled={Boolean(loadingModule)}
                  onClick={() => setSelectedCategory(category)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed ${
                    isSelected
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {categoryCounts[category]}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="m-0 text-xs text-slate-500 tabular-nums">
            Toplam{" "}
            <strong className="font-semibold text-slate-800">
              {ERP_MODULES.length}
            </strong>{" "}
            modül ·{" "}
            <strong className="font-semibold text-blue-700">
              {activeModuleCount}
            </strong>{" "}
            aktif
          </p>
        </section>

        {/* Modül Kartları Izgarası */}
        {filteredModules.length > 0 ? (
          <section
            aria-label="ERP modülleri"
            className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {filteredModules.map((mod) => {
              const isEnabled = Boolean(mod.href);
              const isCardLoading = loadingModule?.id === mod.id;
              const isOtherLoading = Boolean(loadingModule && !isCardLoading);

              return (
                <button
                  key={mod.id}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => handleEnterModule(mod)}
                  aria-busy={isCardLoading}
                  className={`group relative flex h-full flex-col overflow-hidden rounded-xl border p-5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    !isEnabled
                      ? "cursor-not-allowed border-slate-200/80 bg-slate-50/70 opacity-75"
                      : isCardLoading
                        ? "cursor-wait border-blue-500 bg-white ring-2 ring-blue-500 shadow-[0_12px_30px_-12px_rgba(37,99,235,0.28)]"
                        : "cursor-pointer border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_28px_-12px_rgba(37,99,235,0.18)]"
                  } ${isOtherLoading ? "pointer-events-none opacity-60" : ""}`}
                >
                  {/* Üst İnce Vurgu Şeridi */}
                  {isEnabled ? (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-x-0 top-0 h-[3px] transition-colors duration-200 ${
                        isCardLoading
                          ? "bg-blue-600"
                          : "bg-transparent group-hover:bg-blue-600"
                      }`}
                    />
                  ) : null}

                  {/* Üst Başlık Satırı */}
                  <div className="flex w-full items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-all duration-200 ${
                          !isEnabled
                            ? "border-slate-200 bg-slate-100 grayscale opacity-70"
                            : isCardLoading
                              ? "scale-105 border-blue-400 bg-gradient-to-br from-white via-blue-50/70 to-blue-100/60 shadow-[0_8px_18px_-6px_rgba(37,99,235,0.32)]"
                              : "border-blue-200/70 bg-gradient-to-br from-white via-blue-50/70 to-blue-100/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_2px_8px_-2px_rgba(37,99,235,0.16)] group-hover:scale-105 group-hover:border-blue-300 group-hover:shadow-[0_8px_18px_-6px_rgba(37,99,235,0.28)]"
                        }`}
                      >
                        <ModuleIcon id={mod.id} className="h-6 w-6" />
                      </span>

                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {mod.code}
                        </span>
                        <h2
                          className={`m-0 truncate text-[15px] font-semibold leading-snug ${
                            isEnabled ? "text-slate-900" : "text-slate-600"
                          }`}
                        >
                          {mod.title}
                        </h2>
                      </div>
                    </div>

                    {isEnabled ? (
                      <StatusTag status={mod.status} className="shrink-0" />
                    ) : (
                      <StatusTag
                        status="passive"
                        label="Kapalı"
                        icon="pi pi-lock"
                        className="shrink-0"
                      />
                    )}
                  </div>

                  {/* Açıklama */}
                  <p className="m-0 mt-4 text-xs leading-relaxed text-slate-500">
                    {mod.description}
                  </p>

                  {/* Bilgi Şeridi */}
                  <div className="mt-4 flex w-full items-center justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-[11px]">
                    <span className="text-slate-500">
                      Kapsam:{" "}
                      <strong className="font-semibold text-slate-700 tabular-nums">
                        {mod.screenCount}
                      </strong>
                    </span>
                    <span className="text-slate-500">
                      Durum:{" "}
                      <strong className="font-semibold text-slate-700">
                        {mod.lastUpdate}
                      </strong>
                    </span>
                  </div>

                  {/* Özellik Etiketleri */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {mod.highlights.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          isEnabled
                            ? "border-slate-200/70 bg-white text-slate-600"
                            : "border-slate-200/60 bg-slate-100/70 text-slate-400"
                        }`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* Alt Aksiyon Satırı */}
                  <div className="mt-auto w-full pt-4">
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3.5">
                      <span className="text-[11px] font-medium text-slate-400">
                        {mod.category}
                      </span>

                      {!isEnabled ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                          <i className="pi pi-lock text-[10px]" />
                          <span>Kapalı</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isCardLoading ? "text-blue-700" : "text-blue-600"
                          }`}
                        >
                          {isCardLoading ? (
                            <>
                              <i className="pi pi-spin pi-spinner text-xs" />
                              <span>Açılıyor...</span>
                            </>
                          ) : (
                            <>
                              <span>Modülü Aç</span>
                              <i className="pi pi-arrow-right text-[10px] transition-transform duration-200 group-hover:translate-x-0.5" />
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </section>
        ) : (
          <div className="mt-8 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <i className="pi pi-search text-lg" />
            </span>
            <p className="m-0 text-sm font-semibold text-slate-800">
              Eşleşen modül bulunamadı
            </p>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Arama terimini değiştirin veya kategori filtresini sıfırlayın.
            </p>
            <Button
              type="button"
              label="Filtreleri Temizle"
              icon="pi pi-filter-slash"
              severity="secondary"
              outlined
              size="small"
              onClick={handleResetFilters}
              className="mt-4"
            />
          </div>
        )}
      </main>

      {/* Tam Ekran Cam-Efektli Yükleme Geçiş Katmanı */}
      {loadingModule ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 px-4 backdrop-blur-[3px]"
        >
          <div className="erp-fade-in w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-200/80 bg-gradient-to-br from-white via-blue-50 to-blue-100/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(37,99,235,0.28)] ring-8 ring-blue-50/60">
              <ModuleIcon id={loadingModule.id} className="h-8 w-8" />
            </div>

            <span className="mt-4 inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {loadingModule.code}
            </span>

            <h2 className="m-0 mt-1.5 text-lg font-semibold text-slate-900">
              {loadingModule.title}
            </h2>
            <p className="m-0 mt-1 text-xs text-slate-500">
              Modül çalışma alanı hazırlanıyor...
            </p>

            <div className="mt-5">
              <ProgressBar
                mode="indeterminate"
                style={{ height: "5px" }}
                className="overflow-hidden rounded-full"
              />
            </div>

            <p className="m-0 mt-3 text-[11px] text-slate-400">
              Lütfen bekleyin
            </p>
          </div>
        </div>
      ) : null}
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
