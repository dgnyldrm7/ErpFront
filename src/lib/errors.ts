import axios from "axios";
import { showGlobalToast } from "@/app/providers";
import type { GenericResult, ProblemDetails } from "@/types/api";

export class ApiError extends Error {
  status: number;
  title: string;
  detail: string;
  errors?: Record<string, string[]>;

  constructor(params: {
    status: number;
    title: string;
    detail: string;
    errors?: Record<string, string[]>;
  }) {
    super(params.detail || params.title || "Bir hata oluştu.");
    this.name = "ApiError";
    this.status = params.status;
    this.title = params.title;
    this.detail = params.detail;
    this.errors = params.errors;
  }
}

function normalizeErrorDictionary(
  raw: unknown,
): Record<string, string[]> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const result: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      const cleaned = value
        .map((v) => String(v ?? "").trim())
        .filter((v) => v.length > 0);
      if (cleaned.length > 0) result[key] = cleaned;
    } else if (typeof value === "string" && value.trim().length > 0) {
      result[key] = [value.trim()];
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function extractProblemErrors(
  pd?: ProblemDetails | null,
  rawData?: unknown,
): Record<string, string[]> | undefined {
  const direct = pd ? normalizeErrorDictionary(pd.errors) : undefined;
  const ext = pd ? normalizeErrorDictionary(pd.extensions?.errors) : undefined;
  const topLevel =
    rawData && typeof rawData === "object" && "errors" in rawData
      ? normalizeErrorDictionary((rawData as { errors?: unknown }).errors)
      : undefined;

  const merged: Record<string, string[]> = {
    ...(topLevel ?? {}),
    ...(ext ?? {}),
    ...(direct ?? {}),
  };
  return Object.keys(merged).length > 0 ? merged : undefined;
}

export const FIELD_LABELS_TR: Record<string, string> = {
  // Genel / Auth
  _form: "Genel",
  form: "Genel",
  userName: "Kullanıcı Adı",
  userNameOrEmail: "Kullanıcı Adı veya E-posta",
  fullName: "Ad Soyad",
  password: "Şifre",
  currentPassword: "Mevcut Şifre",
  newPassword: "Yeni Şifre",
  confirmPassword: "Şifre Tekrarı",
  email: "E-posta",
  phone: "Telefon",
  address: "Adres",
  city: "Şehir",
  notes: "Notlar",
  status: "Durum",
  isActive: "Aktiflik Durumu",
  countryCode: "Ülke Kodu",
  countryName: "Ülke Adı",
  currency: "Para Birimi",
  defaultCurrency: "Varsayılan Para Birimi",
  roles: "Roller",
  department: "Departman",
  title: "Başlık / Ünvan",
  code: "Kod",
  name: "Ad",
  description: "Açıklama",
  reason: "Gerekçe",
  year: "Yıl",
  month: "Ay",
  date: "Tarih",
  startDate: "Başlangıç Tarihi",
  endDate: "Bitiş Tarihi",
  dueDate: "Termin Tarihi",
  issueDate: "Düzenleme Tarihi",
  expiryDate: "Son Geçerlilik Tarihi",
  category: "Kategori",
  // İK - Organizasyon & Personel
  employeeId: "Personel",
  employeeNumber: "Sicil No",
  firstName: "Ad",
  lastName: "Soyad",
  nationalIdNumber: "T.C. Kimlik No",
  dateOfBirth: "Doğum Tarihi",
  gender: "Cinsiyet",
  iban: "IBAN",
  bankName: "Banka Adı",
  branchId: "Şube",
  departmentId: "Departman",
  positionId: "Pozisyon",
  managerEmployeeId: "Yönetici",
  hireDate: "İşe Giriş Tarihi",
  probationEndDate: "Deneme Süresi Bitişi",
  sgkRegistrationNumber: "SGK Sicil No",
  disabilityDegree: "Engellilik Derecesi",
  emergencyContactName: "Acil Durum Kişisi",
  emergencyContactPhone: "Acil Durum Telefonu",
  costCenterCode: "Maliyet Merkezi Kodu",
  expenseAccountCode: "Gider Hesap Kodu",
  gradeLevel: "Kademe",
  timeZoneId: "Zaman Dilimi",
  weeklyHours: "Haftalık Saat",
  dailyStandardHours: "Günlük Standart Saat",
  breakMinutesPerDay: "Günlük Mola (dk)",
  paidHours: "Ücretli Saat",
  // İK - Sözleşme, Belge, Yetkinlik, Zimmet
  contractNumber: "Sözleşme No",
  effectiveFrom: "Geçerlilik Başlangıcı",
  effectiveTo: "Geçerlilik Bitişi",
  baseSalary: "Temel Ücret",
  standardWeeklyHours: "Haftalık Saat",
  standardMonthlyHours: "Aylık Saat",
  documentType: "Belge Türü",
  fileName: "Dosya Adı",
  storagePathOrUrl: "Dosya Yolu / URL",
  competencyName: "Yetkinlik / Sertifika Adı",
  proficiencyLevel: "Yetkinlik Düzeyi",
  assetCode: "Zimmet Kodu",
  assetName: "Zimmet / Araç Adı",
  assignedDate: "Teslim Tarihi",
  returnedDate: "İade Tarihi",
  serialOrPlateNumber: "Seri No / Plaka",
  // İK - Vardiya, Devam, Fazla Mesai, İzin
  shiftDate: "Vardiya Tarihi",
  shiftName: "Vardiya Adı",
  plannedStartTime: "Planlanan Başlangıç",
  plannedEndTime: "Planlanan Bitiş",
  breakMinutes: "Mola (dk)",
  workDate: "Çalışma Tarihi",
  checkInTime: "Giriş Saati",
  checkOutTime: "Çıkış Saati",
  workedMinutes: "Çalışılan Dakika",
  adjustmentReason: "Düzeltme Gerekçesi",
  requestedHours: "Talep Edilen Saat",
  leaveTypeId: "İzin Türü",
  annualLimitDays: "Yıllık Limit (Gün)",
  maxCarryOverDays: "Maks. Devir Günü",
  sgkMissingDayCode: "SGK Eksik Gün Kodu",
  rules: "Kurallar",
  ruleName: "Kural Adı",
  entitledDays: "Hak Ediş (Gün)",
  // İK - Bordro & Finans
  totalAmount: "Toplam Tutar",
  installmentCount: "Taksit Sayısı",
  installmentAmount: "Taksit Tutarı",
  priorityOrder: "Öncelik Sırası",
  startYear: "Başlangıç Yılı",
  startMonth: "Başlangıç Ayı",
  amount: "Tutar",
  monthlyMinimumWageGross: "Asgari Ücret (Brüt)",
  sgkMonthlyFloor: "SGK Taban Tutarı",
  sgkMonthlyCeiling: "SGK Tavan Tutarı",
  taxBrackets: "Vergi Dilimleri",
  mappingKey: "Eşleştirme Anahtarı",
  accountCode: "Hesap Kodu",
  accountName: "Hesap Adı",
  paymentReference: "Ödeme Referans No",
  failureReason: "Başarısızlık Nedeni",
  // İK - Yaşam Döngüsü & Performans & Anket
  openingCode: "İlan Kodu",
  headcount: "Kontenjan",
  salaryRangeMin: "Alt Ücret Aralığı",
  salaryRangeMax: "Üst Ücret Aralığı",
  jobOpeningId: "İş İlanı",
  noticeDate: "Bildirim Tarihi",
  lastWorkingDay: "Son Çalışma Günü",
  items: "Maddeler",
  questions: "Sorular",
  cycleId: "Performans Dönemi",
  weightPercent: "Ağırlık (%)",
  progressPercent: "İlerleme (%)",
  selfRating: "Öz Puan",
  managerRating: "Yönetici Puanı",
  overallRating: "Genel Puan",
  // İhracat & Sistem
  companyName: "Firma Adı",
  contactFullName: "İlgili Kişi",
  tradeZone: "Ticaret Bölgesi",
  paymentTermDays: "Vade (Gün)",
  riskLimit: "Risk Limiti",
  productCode: "Ürün Kodu",
  productName: "Ürün Adı",
  productDescription: "Ürün Açıklaması",
  defaultUnit: "Varsayılan Birim",
  defaultUnitPrice: "Birim Satış Fiyatı",
  defaultUnitCost: "Birim Maliyet",
  unitNetWeightKg: "Birim Net Ağırlık (kg)",
  supplierName: "Tedarikçi Adı",
  quantity: "Miktar",
  unit: "Birim",
  unitPrice: "Birim Fiyat",
  unitCost: "Birim Maliyet",
  customerId: "Müşteri",
  exportOrderId: "Sipariş",
  documentNumber: "Belge Numarası",
  actualDepartureDate: "Fiili Çıkış Tarihi",
  expectedAmount: "Beklenen Tutar",
  convertedAmount: "Bozdurulan Tutar",
  conversionRate: "Dönüşüm Kuru",
  forexBuying: "Döviz Alış Kuru",
  forexSelling: "Döviz Satış Kuru",
  rateDate: "Kur Tarihi",
  packageNumber: "Koli / Paket No",
  packageType: "Paket Tipi",
  netWeightKg: "Net Ağırlık (kg)",
  grossWeightKg: "Brüt Ağırlık (kg)",
  expenseDate: "Masraf Tarihi",
  paymentDate: "Ödeme Tarihi",
  baseUrl: "Base URL",
  routePrefix: "Route Prefix",
  chatHubPath: "Chat Hub Path",
  tcmbTodayXmlUrl: "TCMB Güncel XML URL",
  tcmbHistoricalXmlUrlTemplate: "TCMB Geçmiş XML Şablonu",
};

function toCamelCaseKey(key: string): string {
  if (!key) return key;
  return key[0].toLowerCase() + key.slice(1);
}

function stripValidationPrefix(key: string): string {
  return key.replace(/^\$\.?/, "").replace(/^request\./i, "").trim();
}

export function getFieldLabelTr(key: string): string {
  const cleaned = stripValidationPrefix(key);
  if (!cleaned) return "Genel";

  if (FIELD_LABELS_TR[cleaned]) return FIELD_LABELS_TR[cleaned];
  const camel = toCamelCaseKey(cleaned);
  if (FIELD_LABELS_TR[camel]) return FIELD_LABELS_TR[camel];

  // Format indexed nested paths: Questions[0].Text or rules.0.ruleName
  const normalized = cleaned.replace(/\[(\d+)\]/g, ".$1");
  const segments = normalized.split(".").filter(Boolean);
  if (segments.length > 1) {
    const parts: string[] = [];
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      if (/^\d+$/.test(seg)) {
        if (parts.length > 0) {
          parts[parts.length - 1] = `${parts[parts.length - 1]} #${Number(seg) + 1}`;
        } else {
          parts.push(`#${Number(seg) + 1}`);
        }
      } else {
        const segCamel = toCamelCaseKey(seg);
        parts.push(FIELD_LABELS_TR[seg] ?? FIELD_LABELS_TR[segCamel] ?? seg);
      }
    }
    return parts.join(" — ");
  }

  return cleaned;
}

function isProblemDetails(data: unknown): data is ProblemDetails {
  return (
    typeof data === "object" &&
    data !== null &&
    ("detail" in data ||
      "title" in data ||
      "errors" in data ||
      "extensions" in data)
  );
}

function isGenericResult(data: unknown): data is GenericResult<unknown> {
  return typeof data === "object" && data !== null && "isSuccess" in data;
}

export function getDefaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return "Gönderilen bilgiler geçersiz. Lütfen form alanlarını kontrol edin.";
    case 401:
      return "Oturumunuz geçersiz veya süresi dolmuş. Lütfen yeniden giriş yapın.";
    case 403:
      return "Bu işlem için yetkiniz bulunmuyor.";
    case 404:
      return "İstenen kayıt veya servis bulunamadı.";
    case 405:
      return "Bu işlem yöntemi sunucu tarafından desteklenmiyor.";
    case 408:
      return "Sunucu yanıt süresi doldu. Lütfen tekrar deneyin.";
    case 409:
      return "Kayıt mevcut durumla çakışıyor.";
    case 422:
      return "Girilen veriler işlenemedi. Lütfen alanları kontrol edin.";
    case 429:
      return "Çok fazla istek gönderildi. Lütfen kısa bir süre bekleyip tekrar deneyin.";
    case 500:
      return "Sunucu hatası oluştu. Lütfen daha sonra tekrar deneyin.";
    case 502:
      return "Sunucu ağ geçidi hatası oluştu. Lütfen biraz sonra tekrar deneyin.";
    case 503:
      return "Servis geçici olarak kullanılamıyor. Lütfen biraz sonra tekrar deneyin.";
    case 504:
      return "Sunucu yanıt vermedi (zaman aşımı). Lütfen tekrar deneyin.";
    default:
      return "İşlem sırasında beklenmeyen bir hata oluştu.";
  }
}

export function localizeErrorTitle(
  title: string | null | undefined,
  status?: number,
): string {
  const cleaned = title?.trim() ?? "";
  const lower = cleaned.toLocaleLowerCase("en-US");

  if (
    lower === "not found" ||
    lower === "http 404" ||
    (status === 404 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Bulunamadı";
  }
  if (
    lower === "bad request" ||
    lower === "http 400" ||
    (status === 400 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Geçersiz İstek";
  }
  if (
    lower === "validation error" ||
    lower === "one or more validation errors occurred." ||
    lower === "unprocessable entity"
  ) {
    return "Doğrulama Hatası";
  }
  if (
    lower === "unauthorized" ||
    lower === "http 401" ||
    (status === 401 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Oturum Hatası";
  }
  if (
    lower === "forbidden" ||
    lower === "http 403" ||
    (status === 403 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Yetki Hatası";
  }
  if (
    lower === "conflict" ||
    lower === "http 409" ||
    (status === 409 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Çakışma";
  }
  if (
    lower === "too many requests" ||
    lower === "http 429" ||
    (status === 429 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Çok Fazla İstek";
  }
  if (
    lower === "internal server error" ||
    lower === "bad gateway" ||
    lower === "service unavailable" ||
    lower === "gateway timeout" ||
    (status !== undefined && status >= 500 && (!cleaned || lower.startsWith("http ")))
  ) {
    return "Sunucu Hatası";
  }

  if (!cleaned || /^http\s+\d+$/i.test(cleaned)) {
    return status === 0 ? "Bağlantı Hatası" : "İşlem Başarısız";
  }

  return cleaned;
}

export function localizeErrorMessage(
  raw: string | null | undefined,
  status?: number,
): string {
  const message = raw?.trim() ?? "";

  if (!message) {
    return status && status > 0
      ? getDefaultStatusMessage(status)
      : "İşlem sırasında beklenmeyen bir hata oluştu.";
  }

  // Axios default "Request failed with status code XXX"
  const statusMatch = message.match(/request failed with status code\s+(\d{3})/i);
  if (statusMatch?.[1]) {
    return getDefaultStatusMessage(Number(statusMatch[1]));
  }

  const lower = message.toLocaleLowerCase("en-US");

  if (
    lower.includes("network error") ||
    lower.includes("failed to fetch") ||
    lower.includes("load failed") ||
    lower.includes("err_network")
  ) {
    return "Sunucuya bağlanılamadı. Ağ bağlantınızı kontrol edin.";
  }

  if (
    /timeout of \d+ms exceeded/i.test(message) ||
    lower.includes("econnaborted") ||
    lower.includes("etimedout")
  ) {
    return "Sunucu yanıt süresi doldu. Lütfen tekrar deneyin.";
  }

  if (
    lower === "canceled" ||
    lower.includes("err_canceled") ||
    lower.includes("aborterror")
  ) {
    return "İstek iptal edildi.";
  }

  if (lower.includes("one or more validation errors occurred")) {
    return "Gönderilen bilgilerde doğrulama hataları bulunuyor.";
  }

  const requiredMatch = message.match(/^The (.+?) field is required\.?$/i);
  if (requiredMatch?.[1]) {
    return `${getFieldLabelTr(requiredMatch[1])} alanı zorunludur.`;
  }

  const notEmptyMatch = message.match(/^'(.+?)' must not be empty\.?$/i);
  if (notEmptyMatch?.[1]) {
    return `${getFieldLabelTr(notEmptyMatch[1])} alanı boş bırakılamaz.`;
  }

  if (lower.includes("the json value could not be converted")) {
    return "Girilen değer beklenen veri formatında değil (tarih, sayı veya seçim kontrol edin).";
  }

  if (lower.includes("is not a valid email address")) {
    return "Geçerli bir e-posta adresi giriniz.";
  }

  if (lower.includes("websocket closed") || lower.includes("status code: 1006")) {
    return "Canlı bağlantı kesildi, yeniden bağlanılıyor.";
  }

  // SignalR negotiation & connection errors
  if (
    lower.includes("failed to complete negotiation") ||
    lower.includes("unable to connect to the server") ||
    lower.includes("failed to start the connection") ||
    lower.includes("server returned handshake error") ||
    lower.includes("connection disconnected with error")
  ) {
    if (lower.includes("401") || lower.includes("unauthorized")) {
      return getDefaultStatusMessage(401);
    }
    if (lower.includes("403") || lower.includes("forbidden")) {
      return getDefaultStatusMessage(403);
    }
    if (lower.includes("404") || lower.includes("not found")) {
      return "Canlı sohbet servisi sunucuda bulunamadı.";
    }
    return "Canlı sohbet bağlantısı kurulamadı. Lütfen biraz sonra tekrar deneyin.";
  }

  if (lower.includes("status code '401'") || lower === "unauthorized") {
    return getDefaultStatusMessage(401);
  }
  if (lower.includes("status code '403'") || lower === "forbidden") {
    return getDefaultStatusMessage(403);
  }
  if (lower.includes("status code '404'") || lower === "not found") {
    return getDefaultStatusMessage(404);
  }
  if (lower.includes("status code '500'") || lower === "internal server error") {
    return getDefaultStatusMessage(500);
  }

  return message;
}

export function extractApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return new ApiError({
      status: error.status,
      title: localizeErrorTitle(error.title, error.status),
      detail: localizeErrorMessage(error.detail, error.status),
      errors: error.errors,
    });
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;

    if (!error.response) {
      return new ApiError({
        status: 0,
        title: "Bağlantı Hatası",
        detail:
          "Sunucuya ulaşılamıyor. Backend servisinin çalıştığından ve CORS/SSL ayarlarının doğru olduğundan emin olun.",
      });
    }

    if (isGenericResult(data)) {
      const pd = data.problemDetails;
      const resolvedStatus = pd?.status ?? status;
      return new ApiError({
        status: resolvedStatus,
        title: localizeErrorTitle(pd?.title, resolvedStatus),
        detail: localizeErrorMessage(
          data.errorMessage ?? pd?.detail ?? error.message,
          resolvedStatus,
        ),
        errors: extractProblemErrors(pd, data),
      });
    }

    if (isProblemDetails(data)) {
      const resolvedStatus = data.status ?? status;
      return new ApiError({
        status: resolvedStatus,
        title: localizeErrorTitle(data.title, resolvedStatus),
        detail: localizeErrorMessage(data.detail, resolvedStatus),
        errors: extractProblemErrors(data, data),
      });
    }

    return new ApiError({
      status,
      title: localizeErrorTitle(undefined, status),
      detail: getDefaultStatusMessage(status),
    });
  }

  if (error instanceof Error) {
    return new ApiError({
      status: 0,
      title: "Hata",
      detail: localizeErrorMessage(error.message),
    });
  }

  return new ApiError({
    status: 0,
    title: "Hata",
    detail: "Beklenmeyen bir hata oluştu.",
  });
}

export async function extractBlobApiError(error: unknown): Promise<ApiError> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    const status = error.response.status;
    try {
      const text = await error.response.data.text();
      if (text) {
        const parsed = JSON.parse(text) as unknown;
        if (isProblemDetails(parsed)) {
          const resolvedStatus = parsed.status ?? status;
          return new ApiError({
            status: resolvedStatus,
            title: localizeErrorTitle(parsed.title, resolvedStatus),
            detail: localizeErrorMessage(parsed.detail, resolvedStatus),
            errors: extractProblemErrors(parsed),
          });
        }
        if (isGenericResult(parsed)) {
          const resolvedStatus = parsed.problemDetails?.status ?? status;
          return new ApiError({
            status: resolvedStatus,
            title: localizeErrorTitle(
              parsed.problemDetails?.title,
              resolvedStatus,
            ),
            detail: localizeErrorMessage(
              parsed.errorMessage ?? parsed.problemDetails?.detail,
              resolvedStatus,
            ),
            errors: extractProblemErrors(parsed.problemDetails),
          });
        }
      }
    } catch {
      // Fallback to status message
    }
    return new ApiError({
      status,
      title: localizeErrorTitle(undefined, status),
      detail: getDefaultStatusMessage(status),
    });
  }

  return extractApiError(error);
}

export function mapValidationErrors(
  apiError: ApiError,
): Record<string, string> {
  const mapped: Record<string, string> = {};

  if (apiError.errors && Object.keys(apiError.errors).length > 0) {
    for (const [rawKey, messages] of Object.entries(apiError.errors)) {
      const joined = messages
        .map((m) => localizeErrorMessage(m, apiError.status))
        .filter((m) => m.length > 0)
        .join(" ");
      if (!joined) continue;

      const stripped = stripValidationPrefix(rawKey);
      const camelKey = toCamelCaseKey(rawKey);
      const strippedCamel = stripped
        .split(".")
        .map((seg) => toCamelCaseKey(seg))
        .join(".");

      mapped[rawKey] = joined;
      mapped[camelKey] = joined;
      if (stripped) mapped[stripped] = joined;
      if (strippedCamel) mapped[strippedCamel] = joined;
    }
    return mapped;
  }

  if (apiError.detail?.trim()) {
    mapped._form = localizeErrorMessage(apiError.detail, apiError.status);
  }

  return mapped;
}

export function formatValidationErrorSummary(
  errors: Record<string, string>,
): Array<{ key: string; label: string; message: string }> {
  const seen = new Set<string>();
  const items: Array<{ key: string; label: string; message: string }> = [];

  for (const [rawKey, rawMsg] of Object.entries(errors)) {
    const message = rawMsg?.trim();
    if (!message) continue;
    const label = getFieldLabelTr(rawKey);
    const dedupeKey = `${label.toLocaleLowerCase("tr-TR")}::${message.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    items.push({ key: stripValidationPrefix(rawKey) || rawKey, label, message });
  }

  return items;
}

export function showApiErrorToast(
  error: unknown,
  fallbackSummary?: string,
): ApiError {
  const apiError = extractApiError(error);
  const severity =
    apiError.status === 403 || apiError.status === 409 ? "warn" : "error";

  let detail = apiError.detail;
  let life = 4500;

  if (apiError.errors && Object.keys(apiError.errors).length > 0) {
    const mapped = mapValidationErrors(apiError);
    const items = formatValidationErrorSummary(mapped);
    if (items.length === 1) {
      detail =
        items[0].key === "_form" || items[0].key === "form"
          ? items[0].message
          : `${items[0].label}: ${items[0].message}`;
      life = 5500;
    } else if (items.length > 1) {
      const visible = items.slice(0, 6).map((i) => `• ${i.label}: ${i.message}`);
      const remaining = items.length - visible.length;
      if (remaining > 0) {
        visible.push(`• (+${remaining} doğrulama hatası daha)`);
      }
      detail = visible.join("\n");
      life = 6500;
    }
  }

  showGlobalToast({
    severity,
    summary:
      fallbackSummary ??
      (apiError.status === 403
        ? "Yetki Hatası"
        : apiError.errors && Object.keys(apiError.errors).length > 0
          ? "Doğrulama Hatası"
          : apiError.title || "Hata"),
    detail,
    life,
  });

  return apiError;
}
