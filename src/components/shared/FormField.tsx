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
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="text-[13.5px] font-medium text-slate-800"
      >
        {label}
        {required ? (
          <span className="ml-1 font-semibold text-red-500">*</span>
        ) : null}
      </label>
      {children}
      {error ? (
        <small className="text-xs font-medium text-red-600">{error}</small>
      ) : hint ? (
        <small className="text-xs text-slate-500">{hint}</small>
      ) : null}
    </div>
  );
}

