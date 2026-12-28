import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { ensureEndpointUrl } from "@/lib/endpoints";
import { ApiError, extractBlobApiError } from "@/lib/errors";
import { serverStatus } from "@/lib/serverStatus";
import { tokenStore } from "@/lib/tokenStore";
import type { GenericResult, LoginResponse } from "@/types/api";

export const http = axios.create({
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;
let waitQueue: Array<(token: string | null) => void> = [];

function flushQueue(newToken: string | null): void {
  for (const callback of waitQueue) {
    callback(newToken);
  }
  waitQueue = [];
}

http.interceptors.request.use((config) => {
  const token = tokenStore.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (res) => {
    serverStatus.markOnline();
    return res;
  },
  async (error: AxiosError) => {
    if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
      return Promise.reject(error);
    }

    const status = error.response?.status;
    if (!error.response) {
      serverStatus.markServerUnreachable(
        "ERP API sunucusuna şu anda ulaşılamıyor. Ağ, CORS veya SSL sertifikası ayarlarını kontrol edin.",
        error.config?.url ?? null,
      );
    } else if (status === 502 || status === 503 || status === 504) {
      serverStatus.markServerUnreachable(
        `ERP API servisi geçici olarak yanıt veremiyor (HTTP ${status}).`,
        error.config?.url ?? null,
      );
    }

    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (!original || error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }

    // Login / refresh uçlarında döngüye girme
    if (
      original.url?.includes("/auth/login") ||
      original.url?.includes("/auth/refresh")
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        waitQueue.push((token) => {
          if (!token) {
            reject(error);
            return;
          }
          original.headers.Authorization = `Bearer ${token}`;
          resolve(http(original));
        });
      });
    }

    isRefreshing = true;
    try {
      const refreshToken = tokenStore.getRefreshToken();
      if (!refreshToken) {
        throw new Error("Refresh token bulunamadı.");
      }

      const authUrl = await ensureEndpointUrl("auth");
      const { data } = await axios.post<GenericResult<LoginResponse>>(
        `${authUrl}/refresh`,
        { refreshToken },
        { headers: { "Content-Type": "application/json" } },
      );

      if (!data.isSuccess || !data.data) {
        throw new Error(data.errorMessage || "Oturum yenilenemedi.");
      }

      tokenStore.setSession(data.data);
      flushQueue(data.data.accessToken);

      original.headers.Authorization = `Bearer ${data.data.accessToken}`;
      return http(original);
    } catch (refreshError) {
      tokenStore.clear();
      flushQueue(null);
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

export async function unwrapResult<T>(
  promise: Promise<AxiosResponse<GenericResult<T>>>,
): Promise<T> {
  const response = await promise;
  const result = response.data;

  if (!result.isSuccess) {
    const pd = result.problemDetails;
    throw new ApiError({
      status: pd?.status ?? response.status,
      title: pd?.title ?? "İşlem Başarısız",
      detail: result.errorMessage ?? pd?.detail ?? "İşlem gerçekleştirilemedi.",
      errors: pd?.errors,
    });
  }

  return result.data as T;
}

export async function downloadProtectedFile(
  url: string,
  fallbackFileName: string,
): Promise<void> {
  try {
    const response = await http.get<Blob>(url, { responseType: "blob" });

    const disposition = response.headers["content-disposition"] as
      | string
      | undefined;
    let fileName = fallbackFileName;
    if (disposition) {
      const match = disposition.match(
        /filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i,
      );
      if (match?.[1]) {
        try {
          fileName = decodeURIComponent(match[1].replace(/"/g, "").trim());
        } catch {
          fileName = match[1].replace(/"/g, "").trim();
        }
      }
    }

    const blobUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(blobUrl);
  } catch (error) {
    throw await extractBlobApiError(error);
  }
}

