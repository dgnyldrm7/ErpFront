import type {
  ApiEndpointManifestDto,
  EndpointKey,
  EndpointLinkDto,
  GenericResult,
} from "@/types/api";
import { localizeErrorMessage } from "@/lib/errors";
import { serverStatus } from "@/lib/serverStatus";

const DEFAULT_DISCOVERY_URL =
  "https://api.msbalfa.com/api/v1/system/endpoints";

let cachedManifest: ApiEndpointManifestDto | null = null;
let inflightPromise: Promise<ApiEndpointManifestDto> | null = null;

function normalizeManifest(
  manifest: ApiEndpointManifestDto,
  discoveryUrl: string,
): ApiEndpointManifestDto {
  let origin = manifest.baseUrl;
  try {
    origin = new URL(discoveryUrl).origin;
  } catch {
    return manifest;
  }

  const normalizedEndpoints: Record<string, EndpointLinkDto> = {};
  for (const [key, link] of Object.entries(manifest.endpoints)) {
    if (!link) continue;
    normalizedEndpoints[key] = {
      relativePath: link.relativePath,
      url: link.relativePath.startsWith("/")
        ? `${origin}${link.relativePath}`
        : `${origin}/${link.relativePath}`,
    };
  }

  let chatHubUrl = manifest.chatHubUrl;
  try {
    const parsedHub = new URL(manifest.chatHubUrl);
    chatHubUrl = `${origin}${parsedHub.pathname}${parsedHub.search}`;
  } catch {
    chatHubUrl = `${origin}/chathub`;
  }

  return {
    ...manifest,
    baseUrl: origin,
    chatHubUrl,
    endpoints: normalizedEndpoints as ApiEndpointManifestDto["endpoints"],
  };
}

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

      const json =
        (await response.json()) as GenericResult<ApiEndpointManifestDto>;
      if (!json.isSuccess || !json.data) {
        throw new Error(
          json.errorMessage ||
            json.problemDetails?.detail ||
            "Endpoint manifest yanıtı geçersiz.",
        );
      }

      cachedManifest = normalizeManifest(json.data, discoveryUrl);
      serverStatus.markOnline();
      return cachedManifest;
    } catch (error) {
      const message =
        error instanceof Error
          ? localizeErrorMessage(error.message)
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
