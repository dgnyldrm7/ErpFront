"use client";

import { useRouter } from "next/navigation";
import { SystemStatusView } from "@/components/shared/SystemStatusView";
import type { SystemStatusVariant } from "@/components/shared/SystemStatusView";
import { getDiscoveryUrl } from "@/lib/endpoints";
import { extractApiError } from "@/lib/errors";

export interface QueryErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  entityName?: string;
  backHref?: string;
  backLabel?: string;
}

export function QueryErrorState({
  error,
  onRetry,
  retrying = false,
  entityName,
  backHref,
  backLabel,
}: QueryErrorStateProps) {
  const router = useRouter();
  const apiErr = extractApiError(error);

  let variant: SystemStatusVariant = "server-error";
  let title: string | undefined;
  let description: string | undefined;

  if (apiErr.status === 0 || apiErr.status === 502 || apiErr.status === 503 || apiErr.status === 504) {
    variant = "server-unreachable";
    if (entityName) {
      description = `${entityName} verileri yüklenirken ERP API sunucusuna ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.`;
    }
  } else if (apiErr.status === 404) {
    variant = "not-found";
    title = entityName ? `${entityName} Bulunamadı` : "Kayıt Bulunamadı";
    description =
      apiErr.detail ||
      "İstenen kayıt silinmiş olabilir veya geçersiz bir bağlantıya erişmeye çalışıyor olabilirsiniz.";
  } else if (apiErr.status === 403) {
    variant = "forbidden";
    description = apiErr.detail;
  } else {
    variant = "server-error";
    description = entityName
      ? `${entityName} yüklenirken beklenmeyen bir hata oluştu.`
      : apiErr.detail;
  }

  return (
    <SystemStatusView
      variant={variant}
      embedded
      title={title}
      description={description}
      technicalDetail={apiErr.detail}
      endpointUrl={variant === "server-unreachable" ? getDiscoveryUrl() : null}
      onRetry={variant === "not-found" || variant === "forbidden" ? undefined : onRetry}
      retrying={retrying}
      secondaryAction={
        backHref
          ? {
              label: backLabel ?? "Listeye Dön",
              icon: "pi pi-arrow-left",
              onClick: () => router.push(backHref),
            }
          : undefined
      }
    />
  );
}

