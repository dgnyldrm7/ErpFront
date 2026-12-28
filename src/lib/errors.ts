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

function extractProblemErrors(
  pd?: ProblemDetails | null,
): Record<string, string[]> | undefined {
  if (!pd) return undefined;
  const direct = pd.errors;
  const ext = pd.extensions?.errors;
  if (direct && ext) return { ...ext, ...direct };
  return direct ?? ext;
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
        errors: extractProblemErrors(pd),
      });
    }

    if (isProblemDetails(data)) {
      const resolvedStatus = data.status ?? status;
      return new ApiError({
        status: resolvedStatus,
        title: localizeErrorTitle(data.title, resolvedStatus),
        detail: localizeErrorMessage(data.detail, resolvedStatus),
        errors: extractProblemErrors(data),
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
  if (!apiError.errors) return mapped;

  for (const [key, messages] of Object.entries(apiError.errors)) {
    const normalizedKey =
      key.length > 0 ? key[0].toLowerCase() + key.slice(1) : key;
    const joined = messages.join(" ");
    mapped[key] = joined;
    mapped[normalizedKey] = joined;
  }

  return mapped;
}

export function showApiErrorToast(
  error: unknown,
  fallbackSummary?: string,
): ApiError {
  const apiError = extractApiError(error);
  const severity =
    apiError.status === 403 || apiError.status === 409 ? "warn" : "error";

  let detail = apiError.detail;
  if (apiError.errors && Object.keys(apiError.errors).length > 0) {
    const firstMsg = Object.values(apiError.errors).flat()[0];
    if (firstMsg) detail = localizeErrorMessage(firstMsg, apiError.status);
  }

  showGlobalToast({
    severity,
    summary:
      fallbackSummary ??
      (apiError.status === 403 ? "Yetki Hatası" : apiError.title || "Hata"),
    detail,
    life: 4500,
  });

  return apiError;
}
