"use client";

import { useRouter } from "next/navigation";
import { Button } from "primereact/button";

export interface AccessDeniedProps {
  title?: string;
  message?: string;
}

export function AccessDenied({
  title = "Bu Sayfaya Erişim Yetkiniz Yok",
  message = "Bu ekranı görüntülemek için gerekli rol veya yetkiye sahip değilsiniz. Yetki talebi için sistem yöneticinizle iletişime geçin.",
}: AccessDeniedProps) {
  const router = useRouter();

  return (
    <div className="mx-auto my-12 flex max-w-lg flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-8 py-10 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <i className="pi pi-lock text-2xl" />
      </span>
      <h1 className="m-0 text-lg font-semibold text-slate-900">{title}</h1>
      <p className="m-0 mt-2 text-sm leading-relaxed text-slate-500">
        {message}
      </p>
      <div className="mt-6 flex items-center gap-2">
        <Button
          type="button"
          label="Ana Panele Dön"
          icon="pi pi-home"
          size="small"
          onClick={() => router.push("/")}
        />
        <Button
          type="button"
          label="Modüller"
          icon="pi pi-th-large"
          severity="secondary"
          outlined
          size="small"
          onClick={() => router.push("/modules")}
        />
      </div>
    </div>
  );
}

