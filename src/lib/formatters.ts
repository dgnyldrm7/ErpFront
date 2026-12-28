import type { CurrencyType } from "@/types/api";

export function formatCurrency(
  value: number | null | undefined,
  currency: CurrencyType | string | null | undefined = "TRY",
  decimals = 2,
): string {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : 0;
  const rawCode = typeof currency === "string" ? currency.trim().toUpperCase() : "";
  const normalizedCode =
    rawCode === "TL" ? "TRY" : /^[A-Z]{3}$/.test(rawCode) ? rawCode : "TRY";

  try {
    return new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: normalizedCode,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(numeric);
  } catch {
    const formatted = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(numeric);
    return `${formatted} ${normalizedCode}`;
  }
}

export function formatNumber(
  value: number | null | undefined,
  maxDecimals = 2,
): string {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(numeric);
}

export function formatRate(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(value);
}

export function formatPercent(
  value: number | null | undefined,
  maxDecimals = 1,
): string {
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `%${new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(numeric)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = fromApiDate(iso);
  if (!date) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Formats a Date as local YYYY-MM-DD without UTC timezone shift. */
export function toApiDate(date: Date | null | undefined): string | null {
  if (!date || Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Parses YYYY-MM-DD or ISO datetime string cleanly to a local Date object. */
export function fromApiDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function getInitials(fullName?: string | null): string {
  if (!fullName || !fullName.trim()) return "U";
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase("tr-TR");
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toLocaleUpperCase("tr-TR");
}

/** Formats a time string as HH:mm:ss for API TimeOnly fields. */
export function toApiTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return trimmed;
  const hh = match[1].padStart(2, "0");
  const mm = match[2];
  const ss = match[3] ?? "00";
  return `${hh}:${mm}:${ss}`;
}

/** Formats an API TimeOnly string (HH:mm:ss) as HH:mm for display. */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "-";
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return value;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

/** Formats a Turkish IBAN into readable 4-character groups. */
export function formatIban(iban: string | null | undefined): string {
  if (!iban) return "-";
  const cleaned = iban.replace(/\s+/g, "").toUpperCase();
  if (!cleaned) return "-";
  return cleaned.replace(/(.{4})/g, "$1 ").trim();
}

export function tryFormatJson(raw: string | null | undefined): string {
  if (!raw) return "-";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

