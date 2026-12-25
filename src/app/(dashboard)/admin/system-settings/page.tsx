"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { FormField } from "@/components/shared/FormField";
import { TablePageSkeleton } from "@/components/shared/PageSkeletons";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  addCorsOrigin,
  getSystemSettings,
  removeCorsOrigin,
  resetSystemSettingsDefaults,
  updateSystemSettings,
} from "@/features/admin/api";
import { PERMISSIONS } from "@/lib/constants";
import {
  extractApiError,
  mapValidationErrors,
  showApiErrorToast,
} from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import {
  corsOriginSchema,
  updateSystemRuntimeSettingsSchema,
  validateWithZod,
} from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  SystemRuntimeSettingsDto,
  UpdateSystemRuntimeSettingsRequest,
} from "@/types/api";

function toFormState(
  dto: SystemRuntimeSettingsDto,
): UpdateSystemRuntimeSettingsRequest {
  return {
    baseUrl: dto.baseUrl ?? "",
    pathBase: dto.pathBase ?? "",
    routePrefix: dto.routePrefix ?? "api",
    chatHubPath: dto.chatHubPath ?? "/chathub",
    allowedCorsOrigins: [...(dto.allowedCorsOrigins ?? [])],
    allowAllCorsOrigins: Boolean(dto.allowAllCorsOrigins),
    enableSwagger: Boolean(dto.enableSwagger),
    tcmbTodayXmlUrl: dto.tcmbTodayXmlUrl ?? "",
    tcmbHistoricalXmlUrlTemplate: dto.tcmbHistoricalXmlUrlTemplate ?? "",
    notes: dto.notes ?? "",
  };
}

function SystemSettingsContent() {
  const queryClient = useQueryClient();
  const [draft, setDraft] =
    useState<UpdateSystemRuntimeSettingsRequest | null>(null);
  const [newOrigin, setNewOrigin] = useState("");
  const [originError, setOriginError] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const settingsQuery = useQuery({
    queryKey: ["admin", "system-settings"],
    queryFn: getSystemSettings,
  });

  const serverData = settingsQuery.data;
  const form = draft ?? (serverData ? toFormState(serverData) : null);
  const isDirty = draft !== null;

  const syncCache = (updated: SystemRuntimeSettingsDto) => {
    queryClient.setQueryData(["admin", "system-settings"], updated);
    setDraft(null);
  };

  const patchForm = (patch: Partial<UpdateSystemRuntimeSettingsRequest>) => {
    if (!form) return;
    setDraft({ ...form, ...patch });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateSystemRuntimeSettingsRequest) =>
      updateSystemSettings(payload),
    onSuccess: (updated) => {
      syncCache(updated);
      setErrors({});
      showGlobalToast({
        severity: updated.requiresRestart ? "warn" : "success",
        summary: "Ayarlar Kaydedildi",
        detail: updated.requiresRestart
          ? "Kaydedildi. Routing değişikliklerinin tam aktif olması için backend yeniden başlatılmalıdır."
          : "Dinamik API ve CORS ayarları anında aktif edildi.",
        life: 4000,
      });
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      showApiErrorToast(err, "Ayarlar Kaydedilemedi");
    },
  });

  const addOriginMutation = useMutation({
    mutationFn: (origin: string) => addCorsOrigin({ origin }),
    onSuccess: (updated) => {
      syncCache(updated);
      setNewOrigin("");
      setOriginError(undefined);
      showGlobalToast({
        severity: "success",
        summary: "Origin Eklendi",
        detail: "Yeni CORS origin canlı olarak etkinleştirildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      setOriginError(apiErr.detail);
      showApiErrorToast(err, "Origin Eklenemedi");
    },
  });

  const removeOriginMutation = useMutation({
    mutationFn: (origin: string) => removeCorsOrigin(origin),
    onSuccess: (updated) => {
      syncCache(updated);
      showGlobalToast({
        severity: "success",
        summary: "Origin Kaldırıldı",
        detail: "CORS origin listeden kaldırıldı.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Origin Kaldırılamadı"),
  });

  const resetMutation = useMutation({
    mutationFn: resetSystemSettingsDefaults,
    onSuccess: (updated) => {
      syncCache(updated);
      setErrors({});
      showGlobalToast({
        severity: updated.requiresRestart ? "warn" : "success",
        summary: "Varsayılanlara Dönüldü",
        detail: updated.requiresRestart
          ? "Varsayılan ayarlar yüklendi. Bazı değişiklikler backend restart gerektirir."
          : "Tüm ayarlar varsayılan değerlere sıfırlandı.",
        life: 4000,
      });
    },
    onError: (err) => showApiErrorToast(err, "Sıfırlama Başarısız"),
  });

  if (settingsQuery.isLoading) {
    return <TablePageSkeleton />;
  }

  if (settingsQuery.isError && !serverData) {
    return (
      <QueryErrorState
        error={settingsQuery.error}
        entityName="Sistem & API Ayarları"
        onRetry={() => void settingsQuery.refetch()}
        retrying={settingsQuery.isFetching}
      />
    );
  }

  if (!serverData || !form) {
    return null;
  }

  const handleSave = () => {
    const val = validateWithZod(updateSystemRuntimeSettingsSchema, form);
    if (!val.success) {
      setErrors(val.fieldErrors);
      showGlobalToast({
        severity: "warn",
        summary: "Doğrulama Hatası",
        detail: "Lütfen işaretli URL ve alanları kontrol edin.",
        life: 3000,
      });
      return;
    }
    setErrors({});
    saveMutation.mutate({
      ...val.data,
      notes: val.data.notes?.trim() || null,
    });
  };

  const handleAddOrigin = (rawOrigin?: string) => {
    const candidate = (rawOrigin ?? newOrigin).trim();
    const val = validateWithZod(corsOriginSchema, { origin: candidate });
    if (!val.success) {
      setOriginError(val.fieldErrors.origin);
      return;
    }
    setOriginError(undefined);
    addOriginMutation.mutate(val.data.origin);
  };

  const currentBrowserOrigin =
    typeof window !== "undefined" ? window.location.origin : "";
  const isCurrentOriginListed = Boolean(
    currentBrowserOrigin &&
      serverData.allowedCorsOrigins.some(
        (o) =>
          o.replace(/\/+$/, "").toLowerCase() ===
          currentBrowserOrigin.replace(/\/+$/, "").toLowerCase(),
      ),
  );

  return (
    <div className="space-y-5">
      {/* Başlık */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Sistem &amp; API Ayarları
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Dinamik endpoint discovery, canlı CORS origin yönetimi ve TCMB
            servis adresleri. Yapılan her değişiklik Audit Log&apos;a kaydedilir.
          </p>
          {serverData.updatedAt ? (
            <p className="m-0 mt-1 text-[11px] text-slate-400">
              Son güncelleme: {formatDateTime(serverData.updatedAt)}
              {serverData.updatedBy ? ` · ${serverData.updatedBy}` : ""}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            label="Varsayılanlara Sıfırla"
            icon="pi pi-history"
            severity="secondary"
            outlined
            size="small"
            loading={resetMutation.isPending}
            onClick={() =>
              confirmDialog({
                header: "Varsayılanlara Sıfırla",
                message:
                  "Tüm dinamik API, CORS ve TCMB ayarları varsayılan değerlere döndürülecektir. Onaylıyor musunuz?",
                icon: "pi pi-exclamation-triangle",
                acceptLabel: "Evet, Sıfırla",
                rejectLabel: "Vazgeç",
                acceptClassName: "p-button-warning",
                accept: () => resetMutation.mutate(),
              })
            }
          />
          {isDirty ? (
            <Button
              type="button"
              label="Vazgeç"
              severity="secondary"
              text
              size="small"
              onClick={() => {
                setDraft(null);
                setErrors({});
              }}
            />
          ) : null}
          <Button
            type="button"
            label="Değişiklikleri Kaydet"
            icon="pi pi-check"
            size="small"
            disabled={!isDirty}
            loading={saveMutation.isPending}
            onClick={handleSave}
          />
        </div>
      </div>

      {/* Restart Uyarısı */}
      {serverData.requiresRestart ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <i className="pi pi-exclamation-triangle mt-0.5 text-base text-amber-600" />
          <div>
            <p className="m-0 font-semibold">Backend Yeniden Başlatma Gerekli</p>
            <p className="m-0 mt-0.5 leading-relaxed">
              <code>routePrefix</code>, <code>pathBase</code> veya{" "}
              <code>chatHubPath</code> ayarlarında değişiklik yapıldı.
              Değişikliklerin tam aktif olması için backend servisini yeniden
              başlatın.
            </p>
          </div>
        </div>
      ) : null}

      {/* 1. Canlı CORS Origin Yönetimi */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-slate-900">
              CORS Origin Yönetimi
            </h2>
            <p className="m-0 mt-0.5 text-xs text-slate-500">
              Yeni frontend adreslerini tek tıkla ekleyin veya kaldırın.
            </p>
          </div>
          <Tag value="Canlı · Restart Gerekmez" severity="success" />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <div className="flex-1">
            <InputText
              value={newOrigin}
              onChange={(e) => {
                setNewOrigin(e.target.value);
                if (originError) setOriginError(undefined);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddOrigin();
                }
              }}
              placeholder="https://yeni-front.sirketiniz.com"
              className={`w-full font-mono text-xs ${originError ? "p-invalid" : ""}`}
            />
            {originError ? (
              <small className="mt-1 block text-[11px] font-medium text-red-600">
                {originError}
              </small>
            ) : null}
          </div>
          <Button
            type="button"
            label="Origin Ekle"
            icon="pi pi-plus"
            size="small"
            loading={addOriginMutation.isPending}
            onClick={() => handleAddOrigin()}
          />
          {currentBrowserOrigin && !isCurrentOriginListed ? (
            <Button
              type="button"
              label="Mevcut Adresi Ekle"
              icon="pi pi-globe"
              severity="secondary"
              outlined
              size="small"
              loading={addOriginMutation.isPending}
              onClick={() => handleAddOrigin(currentBrowserOrigin)}
            />
          ) : null}
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-800">
            <Checkbox
              checked={form.allowAllCorsOrigins}
              onChange={(e) =>
                patchForm({ allowAllCorsOrigins: Boolean(e.checked) })
              }
            />
            <span>Tüm origin&apos;lere izin ver (allowAllCorsOrigins)</span>
          </label>
          {form.allowAllCorsOrigins ? (
            <p className="m-0 mt-1.5 pl-6 text-[11px] text-amber-700">
              Dikkat: Üretim ortamında güvenlik için yalnızca bilinen frontend
              origin adreslerini eklemeniz önerilir.
            </p>
          ) : null}
        </div>

        {serverData.allowedCorsOrigins.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
            Tanımlı CORS origin bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {serverData.allowedCorsOrigins.map((origin) => (
              <div
                key={origin}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <i className="pi pi-link text-xs text-slate-400" />
                  <span className="truncate font-mono text-xs text-slate-800">
                    {origin}
                  </span>
                </div>
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  aria-label={`${origin} kaldır`}
                  loading={
                    removeOriginMutation.isPending &&
                    removeOriginMutation.variables === origin
                  }
                  onClick={() =>
                    confirmDialog({
                      header: "CORS Origin Kaldır",
                      message: `"${origin}" adresini izinli origin listesinden kaldırmak istediğinize emin misiniz?`,
                      acceptLabel: "Kaldır",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => removeOriginMutation.mutate(origin),
                    })
                  }
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Public API & TCMB URL Ayarları */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-slate-900">
              Public API &amp; TCMB Kur Adresleri
            </h2>
            <p className="m-0 mt-0.5 text-xs text-slate-500">
              Discovery yanıtında dönen public URL ve dış kur servis uçları.
            </p>
          </div>
          <Tag value="Canlı · Restart Gerekmez" severity="success" />
        </div>

        <FormField
          label="Public Base URL"
          htmlFor="ss-baseurl"
          required
          error={errors.baseUrl}
        >
          <InputText
            id="ss-baseurl"
            value={form.baseUrl}
            onChange={(e) => patchForm({ baseUrl: e.target.value })}
            placeholder="https://api.sirketiniz.com"
            className="w-full font-mono text-xs"
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <FormField
            label="TCMB Güncel XML URL"
            htmlFor="ss-tcmb-today"
            required
            error={errors.tcmbTodayXmlUrl}
          >
            <InputText
              id="ss-tcmb-today"
              value={form.tcmbTodayXmlUrl}
              onChange={(e) => patchForm({ tcmbTodayXmlUrl: e.target.value })}
              className="w-full font-mono text-xs"
            />
          </FormField>
          <FormField
            label="TCMB Geçmiş XML Şablonu"
            htmlFor="ss-tcmb-hist"
            required
            hint="Örn: https://www.tcmb.gov.tr/kurlar/{yyyyMM}/{ddMMyyyy}.xml"
            error={errors.tcmbHistoricalXmlUrlTemplate}
          >
            <InputText
              id="ss-tcmb-hist"
              value={form.tcmbHistoricalXmlUrlTemplate}
              onChange={(e) =>
                patchForm({ tcmbHistoricalXmlUrlTemplate: e.target.value })
              }
              className="w-full font-mono text-xs"
            />
          </FormField>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
          <Checkbox
            checked={form.enableSwagger}
            onChange={(e) => patchForm({ enableSwagger: Boolean(e.checked) })}
          />
          <span>Swagger / OpenAPI arayüzünü etkinleştir</span>
        </label>

        <FormField label="Değişiklik Notu" htmlFor="ss-notes">
          <InputTextarea
            id="ss-notes"
            value={form.notes ?? ""}
            onChange={(e) => patchForm({ notes: e.target.value })}
            rows={2}
            autoResize
            placeholder="Canlı ortam domain ve frontend origin ayarları..."
            className="w-full text-xs"
          />
        </FormField>
      </section>

      {/* 3. Routing & Hub (Restart Gerektirir) */}
      <section className="rounded-xl border border-amber-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-slate-900">
              Routing &amp; Realtime Hub Ayarları
            </h2>
            <p className="m-0 mt-0.5 text-xs text-slate-500">
              ASP.NET Core middleware tablosu açılışta bağlandığı için bu
              alanlardaki değişiklikler backend yeniden başlatıldıktan sonra tam
              olarak devreye girer.
            </p>
          </div>
          <Tag value="Restart Gerektirir" severity="warning" />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <FormField
            label="Route Prefix"
            htmlFor="ss-prefix"
            required
            error={errors.routePrefix}
          >
            <InputText
              id="ss-prefix"
              value={form.routePrefix}
              onChange={(e) => patchForm({ routePrefix: e.target.value })}
              placeholder="api"
              className="w-full font-mono text-xs"
            />
          </FormField>
          <FormField
            label="Path Base (Opsiyonel)"
            htmlFor="ss-pathbase"
            hint="Alt dizin yoksa boş bırakın."
          >
            <InputText
              id="ss-pathbase"
              value={form.pathBase}
              onChange={(e) => patchForm({ pathBase: e.target.value })}
              placeholder="/erp"
              className="w-full font-mono text-xs"
            />
          </FormField>
          <FormField
            label="Chat Hub Path"
            htmlFor="ss-hub"
            required
            error={errors.chatHubPath}
          >
            <InputText
              id="ss-hub"
              value={form.chatHubPath}
              onChange={(e) => patchForm({ chatHubPath: e.target.value })}
              placeholder="/chathub"
              className="w-full font-mono text-xs"
            />
          </FormField>
        </div>
      </section>
    </div>
  );
}

export default function SystemSettingsPage() {
  return (
    <PermissionGate
      requireAdmin
      permission={PERMISSIONS.SystemSettingsManage}
      pageLevel
    >
      <SystemSettingsContent />
    </PermissionGate>
  );
}

