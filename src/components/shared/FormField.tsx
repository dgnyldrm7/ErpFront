"use client";

import type { ReactNode } from "react";

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  required = false,
  error,
  hint,
  className = "",
  children,
}: FormFieldProps) {
  const hasError = Boolean(error && error.trim());

  return (
    <div
      data-invalid={hasError ? "true" : undefined}
      className={`flex flex-col gap-1.5 ${hasError ? "erp-field-invalid" : ""} ${className}`}
    >
      <label
        htmlFor={htmlFor}
        className={`text-[13.5px] font-medium ${hasError ? "text-red-700" : "text-slate-800"}`}
      >
        {label}
        {required ? (
          <span className="ml-1 font-semibold text-red-500">*</span>
        ) : null}
      </label>
      {children}
      {hasError ? (
        <small
          role="alert"
          className="flex items-start gap-1 text-xs font-medium leading-snug text-red-600"
        >
          <i className="pi pi-exclamation-circle mt-0.5 shrink-0 text-[11px]" />
          <span>{error}</span>
        </small>
      ) : null}
      {hint ? (
        <small
          className={`text-[11px] leading-snug ${hasError ? "text-slate-400" : "text-slate-500"}`}
        >
          {hint}
        </small>
      ) : null}
    </div>
  );
}

