"use client";

import type { ReactNode } from "react";

export type HrTone =
  | "emerald"
  | "sky"
  | "blue"
  | "violet"
  | "amber"
  | "rose"
  | "slate";

const PILL_STYLES: Record<HrTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
  sky: "bg-sky-50 text-sky-700 ring-sky-200/70",
  blue: "bg-blue-50 text-blue-700 ring-blue-200/70",
  violet: "bg-violet-50 text-violet-700 ring-violet-200/70",
  amber: "bg-amber-50 text-amber-800 ring-amber-200/70",
  rose: "bg-rose-50 text-rose-700 ring-rose-200/70",
  slate: "bg-slate-100 text-slate-700 ring-slate-200/70",
};

const DOT_STYLES: Record<HrTone, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-sky-500",
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-400",
};

const TOP_BAR_STYLES: Record<HrTone, string> = {
  emerald: "bg-emerald-500",
  sky: "bg-sky-500",
  blue: "bg-blue-600",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-400",
};

const LEFT_BAR_STYLES: Record<HrTone, string> = {
  emerald: "border-l-emerald-500",
  sky: "border-l-sky-500",
  blue: "border-l-blue-600",
  violet: "border-l-violet-500",
  amber: "border-l-amber-500",
  rose: "border-l-rose-500",
  slate: "border-l-slate-300",
};

const ICON_TEXT_STYLES: Record<HrTone, string> = {
  emerald: "text-emerald-600",
  sky: "text-sky-600",
  blue: "text-blue-600",
  violet: "text-violet-600",
  amber: "text-amber-600",
  rose: "text-rose-600",
  slate: "text-slate-500",
};

export interface HrPillProps {
  children: ReactNode;
  tone?: HrTone;
  dot?: boolean;
  icon?: string;
  size?: "xs" | "sm";
  className?: string;
}

export function HrPill({
  children,
  tone = "slate",
  dot = false,
  icon,
  size = "sm",
  className = "",
}: HrPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset ${
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs"
      } ${PILL_STYLES[tone]} ${className}`}
    >
      {dot ? (
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_STYLES[tone]}`}
          aria-hidden="true"
        />
      ) : null}
      {icon ? <i className={`${icon} text-[10px]`} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}

export interface HrSegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
  count?: number;
}

export interface HrSegmentedControlProps<T extends string> {
  options: HrSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function HrSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  fullWidth = false,
  className = "",
  ariaLabel,
}: HrSegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-slate-100/90 p-1 ${
        fullWidth ? "w-full" : ""
      } ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border-0 transition-all duration-150 ${
              fullWidth ? "flex-1" : ""
            } ${
              size === "sm"
                ? "px-3 py-1.5 text-xs"
                : "px-3.5 py-2 text-[13px]"
            } ${
              active
                ? "bg-white font-semibold text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                : "bg-transparent font-medium text-slate-600 hover:text-slate-900"
            }`}
          >
            {opt.icon ? (
              <i
                className={`${opt.icon} text-[12px] ${
                  active ? "text-slate-900" : "text-slate-400"
                }`}
              />
            ) : null}
            <span>{opt.label}</span>
            {opt.count !== undefined ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  active
                    ? "bg-slate-100 text-slate-700"
                    : "bg-slate-200/70 text-slate-600"
                }`}
              >
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export interface HrPageHeaderProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function HrPageHeader({
  title,
  subtitle,
  eyebrow,
  badge,
  actions,
  className = "",
}: HrPageHeaderProps) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${className}`}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-blue-600">
            {eyebrow}
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle ? (
          <p className="m-0 text-sm text-slate-500">{subtitle}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export interface HrSpotlightCardProps {
  title?: string;
  subtitle?: string;
  icon?: string;
  headerRight?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function HrSpotlightCard({
  title,
  subtitle,
  icon,
  headerRight,
  children,
  className = "",
  bodyClassName = "p-5",
}: HrSpotlightCardProps) {
  return (
    <div className={`hr-spotlight-border ${className}`}>
      <div className={`hr-spotlight-inner ${bodyClassName}`}>
        {title || headerRight ? (
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {icon ? (
                <i className={`${icon} text-sm text-slate-500`} aria-hidden="true" />
              ) : null}
              <div className="min-w-0">
                {title ? (
                  <h3 className="m-0 truncate text-[13.5px] font-semibold text-slate-800">
                    {title}
                  </h3>
                ) : null}
                {subtitle ? (
                  <p className="m-0 truncate text-xs text-slate-500">
                    {subtitle}
                  </p>
                ) : null}
              </div>
            </div>
            {headerRight ? <div className="shrink-0">{headerRight}</div> : null}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export interface HrKpiStripItem {
  key: string;
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: string;
  tone: HrTone;
  valueTone?: HrTone;
  onClick?: () => void;
}

export function HrKpiStrip({ items }: { items: HrKpiStripItem[] }) {
  const colsClass =
    items.length >= 6
      ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
      : items.length === 5
        ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        : items.length === 4
          ? "grid-cols-2 lg:grid-cols-4"
          : "grid-cols-1 sm:grid-cols-3";

  return (
    <div
      className={`hr-card grid overflow-hidden divide-y divide-slate-100 md:divide-x md:divide-y-0 ${colsClass}`}
    >
      {items.map((item) => {
        const interactive = Boolean(item.onClick);
        const content = (
          <>
            <span
              className={`absolute inset-x-0 top-0 h-[3px] ${TOP_BAR_STYLES[item.tone]}`}
              aria-hidden="true"
            />
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              {item.icon ? (
                <i
                  className={`${item.icon} text-[12px] ${ICON_TEXT_STYLES[item.tone]}`}
                  aria-hidden="true"
                />
              ) : null}
              <span className="truncate">{item.label}</span>
            </div>
            <div
              className={`mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${
                item.valueTone === "rose"
                  ? "text-rose-600"
                  : item.valueTone === "emerald"
                    ? "text-emerald-700"
                    : item.valueTone === "amber"
                      ? "text-amber-700"
                      : "text-slate-900"
              }`}
            >
              {item.value}
            </div>
            {item.sublabel ? (
              <div className="mt-2 truncate text-xs text-slate-500">
                {item.sublabel}
              </div>
            ) : null}
          </>
        );

        if (interactive) {
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className="relative cursor-pointer border-0 bg-white px-4 py-4 text-left transition-colors hover:bg-slate-50/80"
            >
              {content}
            </button>
          );
        }

        return (
          <div key={item.key} className="relative bg-white px-4 py-4">
            {content}
          </div>
        );
      })}
    </div>
  );
}

export interface HrLifecycleRowProps {
  title: string;
  count: number | string;
  countLabel?: string;
  meta: ReactNode;
  tone: HrTone;
  progressPercent?: number;
  onClick?: () => void;
}

export function HrLifecycleRow({
  title,
  count,
  countLabel,
  meta,
  tone,
  progressPercent,
  onClick,
}: HrLifecycleRowProps) {
  const barBg = TOP_BAR_STYLES[tone];
  const inner = (
    <div
      className={`rounded-xl border border-slate-200/70 border-l-[3px] bg-slate-50/70 px-4 py-3 text-left transition-colors ${LEFT_BAR_STYLES[tone]} ${
        onClick ? "hover:bg-slate-100/80" : ""
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[13.5px] font-semibold text-slate-900">
          {title}
        </span>
        <span className="whitespace-nowrap text-xs text-slate-500">
          <strong className="mr-1 text-lg font-semibold text-slate-900 tabular-nums">
            {count}
          </strong>
          {countLabel}
        </span>
      </div>
      {progressPercent !== undefined ? (
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
          <div
            className={`h-full rounded-full ${barBg} transition-all duration-300`}
            style={{ width: `${Math.max(0, Math.min(100, progressPercent))}%` }}
          />
        </div>
      ) : null}
      <div className="mt-1.5 text-xs text-slate-600">{meta}</div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full cursor-pointer border-0 bg-transparent p-0"
      >
        {inner}
      </button>
    );
  }
  return inner;
}

export interface HrLedgerRowProps {
  label: ReactNode;
  value: ReactNode;
  badge?: ReactNode;
  emphasis?: "normal" | "muted" | "positive" | "total";
  dashed?: boolean;
}

export function HrLedgerRow({
  label,
  value,
  badge,
  emphasis = "normal",
  dashed = true,
}: HrLedgerRowProps) {
  const rowCls =
    emphasis === "total"
      ? "border-t border-slate-200 pt-3.5 mt-1"
      : dashed
        ? "border-b border-dashed border-slate-200/90 py-2.5"
        : "border-b border-slate-100 py-2.5";

  const labelCls =
    emphasis === "total"
      ? "text-[15px] font-semibold text-slate-900"
      : emphasis === "positive"
        ? "text-[13px] font-medium text-emerald-700"
        : emphasis === "muted"
          ? "text-[12.5px] text-slate-500"
          : "text-[13px] font-medium text-slate-700";

  const valueCls =
    emphasis === "total"
      ? "text-[22px] font-bold tracking-tight text-slate-900 tabular-nums"
      : emphasis === "positive"
        ? "text-[13px] font-semibold text-emerald-700 tabular-nums"
        : emphasis === "muted"
          ? "text-[12.5px] font-medium text-slate-500 tabular-nums"
          : "text-[13.5px] font-semibold text-slate-900 tabular-nums";

  return (
    <div className={`flex items-center justify-between gap-3 ${rowCls}`}>
      <div className="flex min-w-0 items-center gap-2">
        <span className={`truncate ${labelCls}`}>{label}</span>
        {badge}
      </div>
      <span className={`shrink-0 ${valueCls}`}>{value}</span>
    </div>
  );
}

export interface HrFeatureCardProps {
  icon: string;
  title: string;
  description: string;
  onClick?: () => void;
}

export function HrFeatureCard({
  icon,
  title,
  description,
  onClick,
}: HrFeatureCardProps) {
  const inner = (
    <div
      className={`flex items-start gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 text-left transition-all ${
        onClick
          ? "hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-sm"
          : ""
      }`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/70 bg-slate-50 text-slate-600">
        <i className={`${icon} text-sm`} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold text-slate-900">{title}</div>
        <p className="m-0 mt-0.5 text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full cursor-pointer border-0 bg-transparent p-0"
      >
        {inner}
      </button>
    );
  }
  return inner;
}

