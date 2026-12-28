"use client";

import { formatValidationErrorSummary } from "@/lib/errors";

export interface FormErrorSummaryProps {
  errors: Record<string, string>;
  className?: string;
}

export function FormErrorSummary({
  errors,
  className = "",
}: FormErrorSummaryProps) {
  const items = formatValidationErrorSummary(errors);
  if (items.length === 0) return null;

  const onlyGeneral = items.length === 1 && (items[0].key === "_form" || items[0].key === "form");

  return (
    <div
      role="alert"
      className={`mb-4 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs text-red-800 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <i className="pi pi-exclamation-triangle mt-0.5 shrink-0 text-sm text-red-600" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="m-0 font-semibold text-red-900">
            {onlyGeneral
              ? "İşlem tamamlanamadı"
              : `Lütfen aşağıdaki ${items.length} alanı kontrol edin:`}
          </p>
          {onlyGeneral ? (
            <p className="m-0 leading-relaxed text-red-700">{items[0].message}</p>
          ) : (
            <ul className="m-0 list-disc space-y-0.5 pl-4 text-red-700">
              {items.map((item) => (
                <li key={item.key} className="leading-snug">
                  <span className="font-semibold text-red-900">
                    {item.label}:
                  </span>{" "}
                  <span>{item.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

