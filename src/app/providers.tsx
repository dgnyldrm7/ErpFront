"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrimeReactProvider, addLocale, locale } from "primereact/api";
import type { LocaleOptions } from "primereact/api";
import { Toast } from "primereact/toast";
import type { ToastMessage } from "primereact/toast";
import { ConfirmDialog } from "primereact/confirmdialog";
import { NavigationProgressProvider } from "@/components/layout/NavigationProgress";
import { TeamChatWidget } from "@/components/layout/TeamChatWidget";
import { AuthProvider } from "@/features/auth/AuthContext";
import { ApiError } from "@/lib/errors";

type ToastHandler = (message: ToastMessage | ToastMessage[]) => void;

let activeToastHandler: ToastHandler | null = null;

export function registerGlobalToast(handler: ToastHandler | null): void {
  activeToastHandler = handler;
}

export function showGlobalToast(message: ToastMessage | ToastMessage[]): void {
  activeToastHandler?.(message);
}

const TR_LOCALE: LocaleOptions = {
  startsWith: "Şununla başlar",
  contains: "İçerir",
  notContains: "İçermez",
  endsWith: "Şununla biter",
  equals: "Eşittir",
  notEquals: "Eşit değildir",
  noFilter: "Filtre yok",
  filter: "Filtre",
  lt: "Küçüktür",
  lte: "Küçük veya eşittir",
  gt: "Büyüktür",
  gte: "Büyük veya eşittir",
  dateIs: "Tarih şudur",
  dateIsNot: "Tarih şu değildir",
  dateBefore: "Tarih öncesindedir",
  dateAfter: "Tarih sonrasındadır",
  custom: "Özel",
  clear: "Temizle",
  apply: "Uygula",
  matchAll: "Tümünü eşleştir",
  matchAny: "Herhangi birini eşleştir",
  addRule: "Kural ekle",
  removeRule: "Kuralı kaldır",
  accept: "Evet",
  reject: "Hayır",
  choose: "Seç",
  upload: "Yükle",
  cancel: "İptal",
  close: "Kapat",
  dayNames: [
    "Pazar",
    "Pazartesi",
    "Salı",
    "Çarşamba",
    "Perşembe",
    "Cuma",
    "Cumartesi",
  ],
  dayNamesShort: ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"],
  dayNamesMin: ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"],
  monthNames: [
    "Ocak",
    "Şubat",
    "Mart",
    "Nisan",
    "Mayıs",
    "Haziran",
    "Temmuz",
    "Ağustos",
    "Eylül",
    "Ekim",
    "Kasım",
    "Aralık",
  ],
  monthNamesShort: [
    "Oca",
    "Şub",
    "Mar",
    "Nis",
    "May",
    "Haz",
    "Tem",
    "Ağu",
    "Eyl",
    "Eki",
    "Kas",
    "Ara",
  ],
  today: "Bugün",
  weekHeader: "Hf",
  firstDayOfWeek: 1,
  dateFormat: "dd.mm.yy",
  weak: "Zayıf",
  medium: "Orta",
  strong: "Güçlü",
  passwordPrompt: "Bir şifre giriniz",
  emptyFilterMessage: "Sonuç bulunamadı",
  emptyMessage: "Kayıt bulunamadı",
  pending: "Beklemede",
  chooseYear: "Yıl seç",
  chooseMonth: "Ay seç",
  chooseDate: "Tarih seç",
  prevDecade: "Önceki on yıl",
  nextDecade: "Sonraki on yıl",
  prevYear: "Önceki yıl",
  nextYear: "Sonraki yıl",
  prevMonth: "Önceki ay",
  nextMonth: "Sonraki ay",
  prevHour: "Önceki saat",
  nextHour: "Sonraki saat",
  prevMinute: "Önceki dakika",
  nextMinute: "Sonraki dakika",
  prevSecond: "Önceki saniye",
  nextSecond: "Sonraki saniye",
  am: "ÖÖ",
  pm: "ÖS",
  aria: {
    trueLabel: "Doğru",
    falseLabel: "Yanlış",
    nullLabel: "Seçilmedi",
    star: "1 yıldız",
    stars: "{star} yıldız",
    selectAll: "Tüm öğeler seçildi",
    unselectAll: "Tüm öğelerin seçimi kaldırıldı",
    close: "Kapat",
    previous: "Önceki",
    next: "Sonraki",
    navigation: "Gezinme",
    scrollTop: "Yukarı kaydır",
    moveTop: "En üste taşı",
    moveUp: "Yukarı taşı",
    moveDown: "Aşağı taşı",
    moveBottom: "En alta taşı",
    moveToTarget: "Hedefe taşı",
    moveToSource: "Kaynağa taşı",
    moveAllToTarget: "Tümünü hedefe taşı",
    moveAllToSource: "Tümünü kaynağa taşı",
    pageLabel: "Sayfa {page}",
    firstPageLabel: "İlk sayfa",
    lastPageLabel: "Son sayfa",
    nextPageLabel: "Sonraki sayfa",
    prevPageLabel: "Önceki sayfa",
    rowsPerPageLabel: "Sayfa başına satır",
    jumpToPageDropdownLabel: "Sayfaya git açılır listesi",
    jumpToPageInputLabel: "Sayfaya git girişi",
    selectRow: "Satır seçildi",
    unselectRow: "Satır seçimi kaldırıldı",
    expandRow: "Satırı genişlet",
    collapseRow: "Satırı daralt",
    showFilterMenu: "Filtre menüsünü göster",
    hideFilterMenu: "Filtre menüsünü gizle",
    filterOperator: "Filtre operatörü",
    filterConstraint: "Filtre kısıtı",
    editRow: "Satırı düzenle",
    saveEdit: "Düzenlemeyi kaydet",
    cancelEdit: "Düzenlemeyi iptal et",
    listView: "Liste görünümü",
    gridView: "Izgara görünümü",
    slide: "Slayt",
    slideNumber: "{slideNumber}",
    zoomImage: "Görseli yakınlaştır",
    zoomIn: "Yakınlaştır",
    zoomOut: "Uzaklaştır",
    rotateRight: "Sağa döndür",
    rotateLeft: "Sola döndür",
  },
};

addLocale("tr", TR_LOCALE);
locale("tr");

function GlobalFeedbackHost() {
  const toastRef = useRef<Toast | null>(null);

  useEffect(() => {
    registerGlobalToast((message) => {
      toastRef.current?.show(message);
    });
    return () => {
      registerGlobalToast(null);
    };
  }, []);

  return (
    <>
      <Toast ref={toastRef} position="top-right" />
      <ConfirmDialog />
    </>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              if (
                error instanceof ApiError &&
                error.status >= 400 &&
                error.status < 500
              ) {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <PrimeReactProvider
        value={{
          inputStyle: "outlined",
          ripple: true,
          locale: "tr",
        }}
      >
        <AuthProvider>
          <NavigationProgressProvider>
            {children}
            <TeamChatWidget />
          </NavigationProgressProvider>
          <GlobalFeedbackHost />
        </AuthProvider>
      </PrimeReactProvider>
    </QueryClientProvider>
  );
}
