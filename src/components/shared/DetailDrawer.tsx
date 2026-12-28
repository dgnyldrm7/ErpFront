"use client";

import type { ReactNode } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";

export interface DetailDrawerProps {
  visible: boolean;
  onHide: () => void;
  title: string;
  subtitle?: string;
  onSave?: () => void;
  onCancel?: () => void;
  saveLabel?: string;
  cancelLabel?: string;
  saving?: boolean;
  saveDisabled?: boolean;
  widthClassName?: string;
  footerExtra?: ReactNode;
  children: ReactNode;
}

export function DetailDrawer({
  visible,
  onHide,
  title,
  subtitle,
  onSave,
  onCancel,
  saveLabel = "Kaydet",
  cancelLabel = "Vazgeç",
  saving = false,
  saveDisabled = false,
  widthClassName = "w-full sm:w-[540px] md:w-[580px]",
  footerExtra,
  children,
}: DetailDrawerProps) {
  const handleCancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    onHide();
  };

  const popupHeader = (
    <div className="flex w-full items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="m-0 text-lg font-semibold tracking-tight text-slate-900">
          {title}
        </h2>
        {subtitle ? (
          <p className="m-0 mt-1 text-sm leading-relaxed text-slate-500">
            {subtitle}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onHide}
        disabled={saving}
        aria-label="Kapat"
        title="Kapat"
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <i className="pi pi-times text-sm" />
      </button>
    </div>
  );

  const hasActions = Boolean(onSave || onCancel || footerExtra);

  const popupFooter = hasActions ? (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">{footerExtra}</div>
      <div className="ml-auto flex shrink-0 items-center gap-2.5">
        <Button
          type="button"
          label={cancelLabel}
          severity="secondary"
          outlined
          onClick={handleCancel}
          disabled={saving}
        />
        {onSave ? (
          <Button
            type="button"
            label={saveLabel}
            icon="pi pi-check"
            onClick={onSave}
            loading={saving}
            disabled={saveDisabled}
          />
        ) : null}
      </div>
    </div>
  ) : (
    <div className="flex items-center justify-end">
      <Button
        type="button"
        label="Kapat"
        severity="secondary"
        outlined
        onClick={onHide}
      />
    </div>
  );

  return (
    <Dialog
      visible={visible}
      onHide={onHide}
      header={popupHeader}
      footer={popupFooter}
      modal
      closable={false}
      draggable={false}
      resizable={false}
      blockScroll
      dismissableMask={!saving}
      closeOnEscape={!saving}
      className={`erp-popup max-w-[calc(100vw-1.5rem)] ${widthClassName}`}
    >
      {children}
    </Dialog>
  );
}

