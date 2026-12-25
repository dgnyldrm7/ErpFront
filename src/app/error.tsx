"use client";

import { useEffect } from "react";
import { SystemStatusView } from "@/components/shared/SystemStatusView";

export default function RootError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Root error boundary:", error);
  }, [error]);

  const detail =
    error instanceof Error
      ? `${error.message}${"digest" in error && typeof error.digest === "string" ? ` (Kod: ${error.digest})` : ""}`
      : "Bilinmeyen uygulama hatası.";

  const handleRetry = retry ?? reset;

  return (
    <SystemStatusView
      variant="server-error"
      technicalDetail={detail}
      onRetry={handleRetry}
    />
  );
}

