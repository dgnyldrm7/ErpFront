"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrKpiStrip,
  HrPageHeader,
} from "@/components/hr/HrUiPrimitives";
import type { HrKpiStripItem } from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useAuth } from "@/features/auth/AuthContext";
import {
  createHrAssetAssignment,
  getHrAssetAssignments,
  getHrEmployees,
  returnHrAssetAssignment,
} from "@/features/hr/employees/api";
import { PERMISSIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  ASSET_STATUS_META,
  ASSET_STATUS_OPTIONS,
  ASSET_TYPE_LABELS,
  ASSET_TYPE_OPTIONS,
  RESPONSIBLE_TEAM_LABELS,
  RESPONSIBLE_TEAM_OPTIONS,
} from "@/lib/hrConstants";
import { hrAssetSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  AssetAssignmentStatus,
  AssetType,
  HrEmployeeAssetAssignmentDto,
  ResponsibleTeam,
} from "@/types/hr";

function AssetsContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.HrAssetsManage);

  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] =
    useState<AssetAssignmentStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [returning, setReturning] =
    useState<HrEmployeeAssetAssignmentDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    employeeId: "",
    assetType: "Laptop" as AssetType,
    assetCode: "",
    assetName: "",
    serialOrPlateNumber: "",
    externalAssetReferenceId: "",
    assignedDate: toApiDate(new Date()) ?? "",
    expectedReturnDate: null as string | null,
    conditionOnAssign: "",
    responsibleTeam: "It" as ResponsibleTeam,
    notes: "",
  });

  const [returnForm, setReturnForm] = useState({
    status: "Returned" as AssetAssignmentStatus,
    returnedDate: toApiDate(new Date()) ?? "",
    conditionOnReturn: "",
    notes: "",
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const allAssetsQuery = useQuery({
    queryKey: ["hr", "assets", { employeeFilter: null, statusFilter: null }],
    queryFn: () => getHrAssetAssignments(),
  });

  const assetsQuery = useQuery({
    queryKey: ["hr", "assets", { employeeFilter, statusFilter }],
    queryFn: () =>
      getHrAssetAssignments({
        employeeId: employeeFilter ?? undefined,
        status: statusFilter ?? undefined,
      }),
  });

  const kpiItems = useMemo<HrKpiStripItem[]>(() => {
    const all = allAssetsQuery.data ?? [];
    const assigned = all.filter((a) => a.status === "Assigned").length;
    const pending = all.filter((a) => a.status === "InspectionPending").length;
    const returned = all.filter((a) => a.status === "Returned").length;
    const issues = all.filter(
      (a) => a.status === "Damaged" || a.status === "Lost",
    ).length;

    return [
      {
        key: "assigned",
        label: "Zimmetli",
        value: assigned,
        sublabel: "aktif kullanımda",
        icon: "pi pi-desktop",
        tone: "sky",
        onClick: () => setStatusFilter("Assigned"),
      },
      {
        key: "pending",
        label: "Kontrol bekliyor",
        value: pending,
        sublabel: "çıkış/iade incelemesi",
        icon: "pi pi-clock",
        tone: "amber",
        onClick: () => setStatusFilter("InspectionPending"),
      },
      {
        key: "returned",
        label: "İade edildi",
        value: returned,
        sublabel: "teslim alındı",
        icon: "pi pi-check-circle",
        tone: "emerald",
        onClick: () => setStatusFilter("Returned"),
      },
      {
        key: "issues",
        label: "Hasarlı / Kayıp",
        value: issues,
        sublabel: "inceleme gerektiren",
        icon: "pi pi-exclamation-triangle",
        tone: "rose",
        valueTone: issues > 0 ? "rose" : "emerald",
        onClick: () => setStatusFilter("Damaged"),
      },
    ];
  }, [allAssetsQuery.data]);

  const employeeOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const createMutation = useMutation({
    mutationFn: () =>
      createHrAssetAssignment({
        ...form,
        serialOrPlateNumber: form.serialOrPlateNumber.trim() || null,
        externalAssetReferenceId: form.externalAssetReferenceId.trim() || null,
        conditionOnAssign: form.conditionOnAssign.trim() || null,
        notes: form.notes.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["hr", "assets"] });
      showGlobalToast({
        severity: "success",
        summary: "Zimmet Oluşturuldu",
        detail: "Zimmet / araç ataması kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      returnHrAssetAssignment(returning!.id, {
        ...returnForm,
        conditionOnReturn: returnForm.conditionOnReturn.trim() || null,
        notes: returnForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setReturning(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "assets"] });
      showGlobalToast({
        severity: "success",
        summary: "İade İşlendi",
        detail: "Zimmet / araç durumu güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrEmployeeAssetAssignmentDto>[] = [
    { field: "assetCode", header: "Kod", width: "8rem" },
    {
      field: "assetType",
      header: "Tür",
      body: (r) => ASSET_TYPE_LABELS[r.assetType],
    },
    { field: "assetName", header: "Zimmet / Araç", width: "14rem" },
    { field: "serialOrPlateNumber", header: "Seri / Plaka" },
    { field: "employeeFullName", header: "Personel" },
    {
      field: "responsibleTeam",
      header: "Sorumlu Ekip",
      body: (r) => RESPONSIBLE_TEAM_LABELS[r.responsibleTeam],
    },
    {
      field: "assignedDate",
      header: "Teslim Tarihi",
      body: (r) => formatDate(r.assignedDate),
    },
    {
      field: "returnedDate",
      header: "İade Tarihi",
      body: (r) => formatDate(r.returnedDate),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={ASSET_STATUS_META[r.status].label}
          severity={ASSET_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (assetsQuery.isError) {
    return (
      <QueryErrorState
        error={assetsQuery.error}
        entityName="Zimmet & Araç Kayıtları"
        onRetry={() => void assetsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <HrPageHeader
        eyebrow="İnsan Kaynakları · Varlıklar"
        title="Zimmet & Araç Takibi"
        subtitle="Demirbaş, bilgisayar, telefon, giriş kartı ve filo araçlarının personele teslim ve iade süreçleri."
        actions={
          canManage ? (
            <Button
              type="button"
              label="Zimmet Ata"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setForm({
                  employeeId: "",
                  assetType: "Laptop",
                  assetCode: "",
                  assetName: "",
                  serialOrPlateNumber: "",
                  externalAssetReferenceId: "",
                  assignedDate: toApiDate(new Date()) ?? "",
                  expectedReturnDate: null,
                  conditionOnAssign: "",
                  responsibleTeam: "It",
                  notes: "",
                });
                setCreateOpen(true);
              }}
            />
          ) : null
        }
      />

      <HrKpiStrip items={kpiItems} />

      <div className="hr-card p-4 sm:p-5">
        <ErpDataTable
          data={assetsQuery.data ?? []}
          columns={columns}
          dataKey="id"
          loading={assetsQuery.isLoading}
          exportFilename="ik-zimmet-arac"
          searchPlaceholder="Kod, araç, plaka veya personel ara..."
          hasExternalFilters={Boolean(employeeFilter || statusFilter)}
          onClearFilters={() => {
            setEmployeeFilter(null);
            setStatusFilter(null);
          }}
          filterBar={
            <>
              <Dropdown
                value={employeeFilter}
                options={employeeOptions}
                onChange={(e) => setEmployeeFilter(e.value ?? null)}
                placeholder="Personel"
                filter
                showClear
                className="w-60"
              />
              <Dropdown
                value={statusFilter}
                options={ASSET_STATUS_OPTIONS}
                onChange={(e) => setStatusFilter(e.value ?? null)}
                placeholder="Durum"
                showClear
                className="w-48"
              />
            </>
          }
          rowActions={
            canManage
              ? (row) =>
                  row.status === "Assigned" ||
                  row.status === "InspectionPending" ? (
                    <Button
                      type="button"
                      label="İade Al"
                      icon="pi pi-replay"
                      severity="secondary"
                      outlined
                      size="small"
                      onClick={() => {
                        setReturnForm({
                          status: "Returned",
                          returnedDate: toApiDate(new Date()) ?? "",
                          conditionOnReturn: "",
                          notes: "",
                        });
                        setReturning(row);
                      }}
                    />
                  ) : null
              : undefined
          }
        />
      </div>

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Zimmet / Araç Ataması"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrAssetSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          createMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Personel"
            required
            error={errors.employeeId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.employeeId}
              options={employeeOptions}
              onChange={(e) =>
                setForm((p) => ({ ...p, employeeId: e.value ?? "" }))
              }
              filter
              placeholder="Personel seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Tür">
            <Dropdown
              value={form.assetType}
              options={ASSET_TYPE_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({ ...p, assetType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Sorumlu Ekip">
            <Dropdown
              value={form.responsibleTeam}
              options={RESPONSIBLE_TEAM_OPTIONS}
              onChange={(e) =>
                setForm((p) => ({ ...p, responsibleTeam: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Zimmet Kodu" required error={errors.assetCode}>
            <InputText
              value={form.assetCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, assetCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Zimmet / Araç Adı" required error={errors.assetName}>
            <InputText
              value={form.assetName}
              onChange={(e) =>
                setForm((p) => ({ ...p, assetName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Seri / Plaka No">
            <InputText
              value={form.serialOrPlateNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, serialOrPlateNumber: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Harici Referans">
            <InputText
              value={form.externalAssetReferenceId}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  externalAssetReferenceId: e.target.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Teslim Tarihi" required error={errors.assignedDate}>
            <Calendar
              value={fromApiDate(form.assignedDate)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  assignedDate: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Tahmini İade Tarihi">
            <Calendar
              value={fromApiDate(form.expectedReturnDate)}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  expectedReturnDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Teslim Anındaki Durum" className="sm:col-span-2">
            <InputText
              value={form.conditionOnAssign}
              onChange={(e) =>
                setForm((p) => ({ ...p, conditionOnAssign: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar" className="sm:col-span-2">
            <InputTextarea
              value={form.notes}
              onChange={(e) =>
                setForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(returning)}
        onHide={() => setReturning(null)}
        title="Zimmet / Araç İade"
        subtitle={
          returning
            ? `${returning.assetCode} — ${returning.assetName}`
            : undefined
        }
        saving={returnMutation.isPending}
        onSave={() => returnMutation.mutate()}
      >
        <div className="space-y-4">
          <FormField label="İade Sonucu">
            <Dropdown
              value={returnForm.status}
              options={ASSET_STATUS_OPTIONS.filter(
                (o) => o.value !== "Assigned",
              )}
              onChange={(e) =>
                setReturnForm((p) => ({ ...p, status: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="İade Tarihi" required>
            <Calendar
              value={fromApiDate(returnForm.returnedDate)}
              onChange={(e) =>
                setReturnForm((p) => ({
                  ...p,
                  returnedDate: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="İade Durumu">
            <InputText
              value={returnForm.conditionOnReturn}
              onChange={(e) =>
                setReturnForm((p) => ({
                  ...p,
                  conditionOnReturn: e.target.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar">
            <InputTextarea
              value={returnForm.notes}
              onChange={(e) =>
                setReturnForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

export default function HrAssetsPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrAssetsView} pageLevel>
      <AssetsContent />
    </PermissionGate>
  );
}
