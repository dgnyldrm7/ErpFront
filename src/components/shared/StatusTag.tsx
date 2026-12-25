"use client";

import { Tag } from "primereact/tag";
import type { TagProps } from "primereact/tag";

export type ErpStatusKey =
  | "active"
  | "passive"
  | "pending"
  | "completed"
  | "cancelled"
  | "draft";

export type StatusSeverity = NonNullable<TagProps["severity"]>;

interface StatusPreset {
  label: string;
  severity: StatusSeverity;
  icon?: string;
}

const STATUS_PRESETS: Record<ErpStatusKey, StatusPreset> = {
  active: {
    label: "Aktif",
    severity: "success",
    icon: "pi pi-check-circle",
  },
  completed: {
    label: "Tamamlandı",
    severity: "success",
    icon: "pi pi-verified",
  },
  pending: {
    label: "Beklemede",
    severity: "warning",
    icon: "pi pi-clock",
  },
  draft: {
    label: "Taslak",
    severity: "info",
    icon: "pi pi-file-edit",
  },
  passive: {
    label: "Pasif",
    severity: "secondary",
    icon: "pi pi-minus-circle",
  },
  cancelled: {
    label: "İptal",
    severity: "danger",
    icon: "pi pi-times-circle",
  },
};

export interface StatusTagProps {
  status?: ErpStatusKey;
  label?: string;
  severity?: StatusSeverity;
  icon?: string;
  rounded?: boolean;
  className?: string;
}

export function StatusTag({
  status,
  label,
  severity,
  icon,
  rounded = true,
  className,
}: StatusTagProps) {
  const preset = status ? STATUS_PRESETS[status] : undefined;

  const resolvedLabel = label ?? preset?.label ?? "Belirsiz";
  const resolvedSeverity = severity ?? preset?.severity ?? "secondary";
  const resolvedIcon = icon ?? preset?.icon;

  return (
    <Tag
      value={resolvedLabel}
      severity={resolvedSeverity}
      icon={resolvedIcon}
      rounded={rounded}
      className={className}
    />
  );
}

