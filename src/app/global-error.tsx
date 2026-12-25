"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary:", error);
  }, [error]);

  const message =
    error instanceof Error ? error.message : "Beklenmeyen bir sistem hatası oluştu.";
  const handleRetry = retry ?? reset;

  return (
    <html lang="tr">
      <head>
        <title>Kritik Hata | MsbAlfa Plastik ERP</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#f8fafc",
          color: "#1e293b",
          fontFamily: "Inter, system-ui, -apple-system, sans-serif",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "520px",
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "16px",
            overflow: "hidden",
            boxShadow: "0 4px 24px rgba(15, 23, 42, 0.06)",
          }}
        >
          <div
            style={{
              height: "6px",
              background: "linear-gradient(90deg, #dc2626, #f97316, #dc2626)",
            }}
          />
          <div style={{ padding: "36px 32px", textAlign: "center" }}>
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "999px",
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
                fontSize: "12px",
                fontWeight: 700,
                letterSpacing: "0.05em",
                marginBottom: "16px",
              }}
            >
              500 · KRİTİK HATA
            </div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 600 }}>
              Uygulama Yüklenemedi
            </h1>
            <p
              style={{
                margin: "12px 0 0",
                fontSize: "14px",
                lineHeight: 1.6,
                color: "#64748b",
              }}
            >
              Beklenmeyen bir hata nedeniyle arayüz oluşturulamadı. Sayfayı
              yenileyebilir veya tekrar deneyebilirsiniz.
            </p>
            <div
              style={{
                marginTop: "20px",
                padding: "12px",
                borderRadius: "8px",
                backgroundColor: "#0f172a",
                color: "#e2e8f0",
                fontSize: "12px",
                fontFamily: "monospace",
                textAlign: "left",
                wordBreak: "break-word",
              }}
            >
              {message}
            </div>
            <div
              style={{
                marginTop: "24px",
                display: "flex",
                justifyContent: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              {handleRetry ? (
                <button
                  type="button"
                  onClick={() => handleRetry()}
                  style={{
                    cursor: "pointer",
                    border: 0,
                    borderRadius: "8px",
                    padding: "10px 18px",
                    backgroundColor: "#2563eb",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                  }}
                >
                  Tekrar Dene
                </button>
              ) : null}
              <Link
                href="/"
                style={{
                  display: "inline-block",
                  textDecoration: "none",
                  cursor: "pointer",
                  border: "1px solid #cbd5e1",
                  borderRadius: "8px",
                  padding: "10px 18px",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                Ana Sayfaya Dön
              </Link>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}

