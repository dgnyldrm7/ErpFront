"use client";

import type { ReactNode } from "react";
import { Sidebar } from "primereact/sidebar";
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
  cancelLabel = "İptal",
  saving = false,
  saveDisabled = false,
  widthClassName = "w-full sm:w-[480px] md:w-[540px]",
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

  const drawerHeader = (
    <div className="min-w-0 pr-2">
      <h2 className="m-0 text-base font-semibold text-slate-900 truncate">
        {title}
      </h2>
      {subtitle ? (
        <p className="m-0 mt-0.5 text-xs text-slate-500 truncate">{subtitle}</p>
      ) : null}
    </div>
  );

  const showFooter = Boolean(onSave || onCancel || footerExtra);

  return (
    <Sidebar
      visible={visible}
      position="right"
      onHide={onHide}
      header={drawerHeader}
      className={widthClassName}
      pt={{
        header: {
          className:
            "flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-white",
        },
        content: {
          className: "flex flex-1 flex-col p-0 overflow-hidden bg-white",
        },
      }}
    >
      <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>

      {showFooter ? (
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 shrink-0">
          <div className="min-w-0">{footerExtra}</div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              label={cancelLabel}
              severity="secondary"
              outlined
              size="small"
              onClick={handleCancel}
              disabled={saving}
            />
            {onSave ? (
              <Button
                type="button"
                label={saveLabel}
                icon="pi pi-check"
                size="small"
                onClick={onSave}
                loading={saving}
                disabled={saveDisabled}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </Sidebar>
  );
}

