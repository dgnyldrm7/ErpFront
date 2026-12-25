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

function isProblemDetails(data: unknown): data is ProblemDetails {
  return (
    typeof data === "object" &&
    data !== null &&
    ("detail" in data || "title" in data || "errors" in data)
  );
}

function isGenericResult(data: unknown): data is GenericResult<unknown> {
  return typeof data === "object" && data !== null && "isSuccess" in data;
}

export function extractApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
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
      return new ApiError({
        status: pd?.status ?? status,
        title: pd?.title ?? "İşlem Başarısız",
        detail:
          data.errorMessage ??
          pd?.detail ??
          error.message ??
          "İşlem gerçekleştirilemedi.",
        errors: pd?.errors,
      });
    }

    if (isProblemDetails(data)) {
      return new ApiError({
        status: data.status ?? status,
        title: data.title ?? `HTTP ${status}`,
        detail: data.detail ?? getDefaultStatusMessage(status),
        errors: data.errors,
      });
    }

    return new ApiError({
      status,
      title: `HTTP ${status}`,
      detail: getDefaultStatusMessage(status),
    });
  }

  if (error instanceof Error) {
    return new ApiError({
      status: 0,
      title: "Hata",
      detail: error.message || "Beklenmeyen bir hata oluştu.",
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
          return new ApiError({
            status: parsed.status ?? status,
            title: parsed.title ?? `HTTP ${status}`,
            detail: parsed.detail ?? getDefaultStatusMessage(status),
            errors: parsed.errors,
          });
        }
        if (isGenericResult(parsed)) {
          return new ApiError({
            status: parsed.problemDetails?.status ?? status,
            title: parsed.problemDetails?.title ?? `HTTP ${status}`,
            detail:
              parsed.errorMessage ??
              parsed.problemDetails?.detail ??
              getDefaultStatusMessage(status),
            errors: parsed.problemDetails?.errors,
          });
        }
      }
    } catch {
      // Fallback to status message
    }
    return new ApiError({
      status,
      title: `HTTP ${status}`,
      detail: getDefaultStatusMessage(status),
    });
  }

  return extractApiError(error);
}

function getDefaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return "Gönderilen bilgiler geçersiz. Lütfen form alanlarını kontrol edin.";
    case 401:
      return "Oturumunuz geçersiz veya süresi dolmuş.";
    case 403:
      return "Bu işlem için yetkiniz bulunmuyor.";
    case 404:
      return "İstenen kayıt bulunamadı.";
    case 409:
      return "Kayıt mevcut durumla çakışıyor.";
    case 500:
      return "Sunucu hatası oluştu. Lütfen daha sonra tekrar deneyin.";
    default:
      return "İşlem sırasında bir hata oluştu.";
  }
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
    if (firstMsg) detail = firstMsg;
  }

  showGlobalToast({
    severity,
    summary: fallbackSummary ?? (apiError.status === 403 ? "Yetki Hatası" : apiError.title || "Hata"),
    detail,
    life: 4500,
  });

  return apiError;
}

