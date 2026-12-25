import type {
  ApiEndpointManifestDto,
  EndpointKey,
  GenericResult,
} from "@/types/api";
import { serverStatus } from "@/lib/serverStatus";

const DEFAULT_DISCOVERY_URL = "https://localhost:7235/api/system/endpoints";

let cachedManifest: ApiEndpointManifestDto | null = null;
let inflightPromise: Promise<ApiEndpointManifestDto> | null = null;

export function getDiscoveryUrl(): string {
  return process.env.NEXT_PUBLIC_API_DISCOVERY_URL || DEFAULT_DISCOVERY_URL;
}

export function getCachedManifest(): ApiEndpointManifestDto | null {
  return cachedManifest;
}

export function resetEndpointManifest(): void {
  cachedManifest = null;
  inflightPromise = null;
}

export async function loadEndpointManifest(
  forceRefresh = false,
): Promise<ApiEndpointManifestDto> {
  if (cachedManifest && !forceRefresh) {
    return cachedManifest;
  }

  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  const discoveryUrl = getDiscoveryUrl();

  inflightPromise = (async () => {
    try {
      const response = await fetch(discoveryUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error(
          `API endpoint manifest alınamadı (HTTP ${response.status}). Adres: ${discoveryUrl}`,
        );
      }

      const json = (await response.json()) as GenericResult<ApiEndpointManifestDto>;
      if (!json.isSuccess || !json.data) {
        throw new Error(
          json.errorMessage ||
            json.problemDetails?.detail ||
            "Endpoint manifest yanıtı geçersiz.",
        );
      }

      cachedManifest = json.data;
      serverStatus.markOnline();
      return json.data;
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "ERP API sunucusuna bağlanılamadı.";
      serverStatus.markServerUnreachable(message, discoveryUrl);
      throw error;
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
}

export function getEndpointUrl(key: EndpointKey): string {
  if (!cachedManifest) {
    throw new Error("Endpoint manifest henüz yüklenmedi.");
  }
  const link = cachedManifest.endpoints[key];
  if (!link?.url) {
    throw new Error(`Endpoint bulunamadı: ${key}`);
  }
  return link.url;
}

export async function ensureEndpointUrl(key: EndpointKey): Promise<string> {
  const manifest = await loadEndpointManifest();
  const link = manifest.endpoints[key];
  if (!link?.url) {
    throw new Error(`Endpoint manifest içinde "${key}" tanımlı değil.`);
  }
  return link.url;
}

