"use client";

import { useEffect } from "react";
import { SystemStatusView } from "@/components/shared/SystemStatusView";

export default function DashboardError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error boundary:", error);
  }, [error]);

  const detail =
    error instanceof Error
      ? `${error.message}${"digest" in error && typeof error.digest === "string" ? ` (Kod: ${error.digest})` : ""}`
      : "Bilinmeyen çalışma zamanı hatası.";

  const handleRetry = retry ?? reset;

  return (
    <SystemStatusView
      variant="server-error"
      embedded
      technicalDetail={detail}
      onRetry={handleRetry}
    />
  );
}

