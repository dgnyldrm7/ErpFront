"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrPill,
  HrSegmentedControl,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import type { HrTone } from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import {
  createHrAssetAssignment,
  createHrEmployeeCompetency,
  createHrEmployeeDocument,
  createHrEmploymentContract,
  returnHrAssetAssignment,
  verifyHrEmployeeDocument,
} from "@/features/hr/employees/api";
import {
  getHrEmployeeChecklists,
  updateHrChecklistItem,
} from "@/features/hr/lifecycle/api";
import {
  getHrEntitlementPreview,
  syncHrEmployeeLeaveBalance,
} from "@/features/hr/leaves/api";
import {
  getHrLeavePolicies,
} from "@/features/hr/leaves/api";
import { getHrWorkSchedules } from "@/features/hr/organization/api";
import { useAuth } from "@/features/auth/AuthContext";
import { CURRENCY_OPTIONS, PERMISSIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import {
  formatCurrency,
  formatDate,
  formatIban,
  formatNumber,
  fromApiDate,
  toApiDate,
} from "@/lib/formatters";
import {
  ASSET_STATUS_META,
  ASSET_STATUS_OPTIONS,
  ASSET_TYPE_LABELS,
  ASSET_TYPE_OPTIONS,
  CHECKLIST_ITEM_STATUS_META,
  CHECKLIST_ITEM_STATUS_OPTIONS,
  CHECKLIST_PROCESS_LABELS,
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_OPTIONS,
  DOCUMENT_TYPE_OPTIONS,
  EMPLOYEE_STATUS_META,
  GENDER_LABELS,
  RESPONSIBLE_TEAM_LABELS,
  RESPONSIBLE_TEAM_OPTIONS,
  SALARY_BASIS_LABELS,
  SALARY_BASIS_OPTIONS,
  SGK_STATUS_LABELS,
  SGK_STATUS_OPTIONS,
  TIMESHEET_STATUS_META,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import {
  hrAssetSchema,
  hrCompetencySchema,
  hrContractSchema,
  hrDocumentSchema,
} from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  AssetAssignmentStatus,
  AssetType,
  ChecklistItemStatus,
  ContractType,
  EmployeeProfile360Dto,
  HrEmployeeAssetAssignmentDto,
  HrEmployeeChecklistItemDto,
  HrEmployeeCompetencyDto,
  HrEmployeeDocumentDto,
  HrEmploymentContractDto,
  HrLeaveBalanceDto,
  ResponsibleTeam,
  SalaryCalculationBasis,
  SgkEmploymentStatus,
} from "@/types/hr";

export interface EmployeeProfile360ViewProps {
  profile: EmployeeProfile360Dto;
  mode: "self" | "hr";
  onEditEmployee?: () => void;
  onRefresh: () => void;
}

export function EmployeeProfile360View({
  profile,
  mode,
  onEditEmployee,
  onRefresh,
}: EmployeeProfile360ViewProps) {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { employee, currentContract } = profile;

  const isHrMode = mode === "hr";
  const canManageEmp = isHrMode && can(PERMISSIONS.HrEmployeesManage);
  const canManageContracts = isHrMode && can(PERMISSIONS.HrContractsManage);
  const canManageAssets = isHrMode && can(PERMISSIONS.HrAssetsManage);
  const canManageLeaves = isHrMode && can(PERMISSIONS.HrLeavesManagePolicies);
  const canViewLeaves = isHrMode && can(PERMISSIONS.HrLeavesView);
  const canViewLifecycle = isHrMode && can(PERMISSIONS.HrLifecycleView);
  const canManageLifecycle = isHrMode && can(PERMISSIONS.HrLifecycleManage);

  const [activeTab, setActiveTab] = useState<string>("personal");
  const [contractDrawer, setContractDrawer] = useState(false);
  const [docDrawer, setDocDrawer] = useState(false);
  const [compDrawer, setCompDrawer] = useState(false);
  const [assetDrawer, setAssetDrawer] = useState(false);
  const [returningAsset, setReturningAsset] =
    useState<HrEmployeeAssetAssignmentDto | null>(null);
  const [checklistItem, setChecklistItem] =
    useState<HrEmployeeChecklistItemDto | null>(null);
  const [checklistStatus, setChecklistStatus] =
    useState<ChecklistItemStatus>("Completed");
  const [checklistNote, setChecklistNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Contract form
  const [contractForm, setContractForm] = useState({
    contractNumber: `SZL-${employee.employeeNumber}-${new Date().getFullYear()}`,
    contractType: "Indefinite" as ContractType,
    effectiveFrom: toApiDate(new Date()) ?? "",
    effectiveTo: null as string | null,
    workScheduleTemplateId: null as string | null,
    leavePolicyId: null as string | null,
    baseSalary: currentContract?.baseSalary ?? 33030,
    salaryCalculationBasis: (currentContract?.salaryCalculationBasis ??
      "Gross") as SalaryCalculationBasis,
    currency: currentContract?.currency ?? "TRY",
    standardWeeklyHours: 45,
    standardMonthlyHours: 225,
    weekdayOvertimeMultiplier: 1.5,
    weekendOvertimeMultiplier: 1.5,
    holidayOvertimeMultiplier: 2.0,
    nightOvertimeMultiplier: 1.5,
    monthlyMealAllowance: 0,
    monthlyTransportAllowance: 0,
    sgkStatus: "Normal4A" as SgkEmploymentStatus,
    countryCode: employee.countryCode || "TR",
    notes: "",
  });

  const [docForm, setDocForm] = useState({
    documentType: "HealthReport",
    title: "",
    fileName: "",
    storagePathOrUrl: "",
    issueDate: null as string | null,
    expiryDate: null as string | null,
    isVerified: false,
    notes: "",
  });

  const [compForm, setCompForm] = useState({
    competencyName: "",
    category: "Zorunlu Sertifika",
    proficiencyLevel: 3,
    certificateNumber: "",
    issuedBy: "",
    issueDate: null as string | null,
    expiryDate: null as string | null,
    notes: "",
  });

  const [assetForm, setAssetForm] = useState({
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

  const workSchedulesQuery = useQuery({
    queryKey: ["hr", "work-schedules", employee.countryCode],
    queryFn: () => getHrWorkSchedules(employee.countryCode || "TR"),
    enabled: contractDrawer,
  });

  const leavePoliciesQuery = useQuery({
    queryKey: ["hr", "leave-policies", employee.countryCode],
    queryFn: () => getHrLeavePolicies(employee.countryCode || "TR"),
    enabled: contractDrawer,
  });

  const entitlementQuery = useQuery({
    queryKey: ["hr", "leaves", "entitlement-preview", employee.id],
    queryFn: () => getHrEntitlementPreview(employee.id),
    enabled: canViewLeaves,
  });

  const checklistsQuery = useQuery({
    queryKey: ["hr", "lifecycle", "checklists", employee.id],
    queryFn: () => getHrEmployeeChecklists(employee.id),
    enabled: canViewLifecycle,
  });

  const contractMutation = useMutation({
    mutationFn: () =>
      createHrEmploymentContract({
        employeeId: employee.id,
        ...contractForm,
        effectiveTo: contractForm.effectiveTo || null,
        notes: contractForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setContractDrawer(false);
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Sözleşme Eklendi",
        detail: "Yeni sözleşme kaydedildi ve önceki aktif sözleşme kapatıldı.",
        life: 3000,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const docMutation = useMutation({
    mutationFn: () =>
      createHrEmployeeDocument({
        employeeId: employee.id,
        ...docForm,
        notes: docForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setDocDrawer(false);
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Belge Eklendi",
        detail: "Personel belgesi kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const verifyDocMutation = useMutation({
    mutationFn: verifyHrEmployeeDocument,
    onSuccess: () => {
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Belge Doğrulandı",
        detail: "Belge doğrulama durumu güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const compMutation = useMutation({
    mutationFn: () =>
      createHrEmployeeCompetency({
        employeeId: employee.id,
        ...compForm,
        certificateNumber: compForm.certificateNumber.trim() || null,
        issuedBy: compForm.issuedBy.trim() || null,
        notes: compForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setCompDrawer(false);
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Yetkinlik Eklendi",
        detail: "Yetkinlik / sertifika kaydı oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const assetMutation = useMutation({
    mutationFn: () =>
      createHrAssetAssignment({
        employeeId: employee.id,
        ...assetForm,
        serialOrPlateNumber: assetForm.serialOrPlateNumber.trim() || null,
        externalAssetReferenceId:
          assetForm.externalAssetReferenceId.trim() || null,
        conditionOnAssign: assetForm.conditionOnAssign.trim() || null,
        notes: assetForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setAssetDrawer(false);
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Zimmet Oluşturuldu",
        detail: "Zimmet/araç personele atandı.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const returnAssetMutation = useMutation({
    mutationFn: () =>
      returnHrAssetAssignment(returningAsset!.id, {
        ...returnForm,
        conditionOnReturn: returnForm.conditionOnReturn.trim() || null,
        notes: returnForm.notes.trim() || null,
      }),
    onSuccess: () => {
      setReturningAsset(null);
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "İade Kaydedildi",
        detail: "Zimmet iade durumu güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const syncLeaveMutation = useMutation({
    mutationFn: () =>
      syncHrEmployeeLeaveBalance(employee.id, new Date().getFullYear()),
    onSuccess: () => {
      onRefresh();
      showGlobalToast({
        severity: "success",
        summary: "Bakiye Senkronize Edildi",
        detail: "Yıllık izin bakiyesi yaş/kıdem kuralına göre güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const checklistMutation = useMutation({
    mutationFn: () =>
      updateHrChecklistItem(checklistItem!.id, {
        status: checklistStatus,
        notes: checklistNote.trim() || null,
      }),
    onSuccess: () => {
      setChecklistItem(null);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "lifecycle", "checklists", employee.id],
      });
      showGlobalToast({
        severity: "success",
        summary: "Madde Güncellendi",
        detail: "Kontrol listesi maddesi güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const statusMeta = EMPLOYEE_STATUS_META[employee.status];
  const statusTone: HrTone =
    employee.status === "Active"
      ? "emerald"
      : employee.status === "Onboarding"
        ? "sky"
        : employee.status === "Terminated"
          ? "rose"
          : "amber";

  const soonExpiring = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const items: Array<{ title: string; days: number }> = [];
    for (const d of profile.documents) {
      if (!d.expiryDate) continue;
      const dt = fromApiDate(d.expiryDate);
      if (!dt) continue;
      const diff = Math.round((dt.getTime() - today.getTime()) / 86_400_000);
      if (diff >= 0 && diff <= 60) items.push({ title: d.title, days: diff });
    }
    for (const c of profile.competencies) {
      if (!c.expiryDate) continue;
      const dt = fromApiDate(c.expiryDate);
      if (!dt) continue;
      const diff = Math.round((dt.getTime() - today.getTime()) / 86_400_000);
      if (diff >= 0 && diff <= 60) {
        items.push({ title: c.competencyName, days: diff });
      }
    }
    return items.sort((a, b) => a.days - b.days)[0] ?? null;
  }, [profile.competencies, profile.documents]);

  const activeAssets = useMemo(
    () =>
      profile.assets.filter(
        (a) => a.status === "Assigned" || a.status === "InspectionPending",
      ),
    [profile.assets],
  );

  const tabOptions = useMemo(() => {
    const list = [
      { value: "personal", label: "Genel", icon: "pi pi-user" },
      {
        value: "contracts",
        label: "Sözleşmeler",
        count: profile.contractHistory.length,
      },
      { value: "documents", label: "Belgeler", count: profile.documents.length },
      {
        value: "competencies",
        label: "Yetkinlikler",
        count: profile.competencies.length,
      },
      { value: "assets", label: "Zimmet & Araç", count: profile.assets.length },
      { value: "leaves", label: "İzin", count: profile.leaveBalances.length },
    ];
    if (canViewLifecycle) {
      list.push({
        value: "checklists",
        label: "Kontrol Listeleri",
        count: (checklistsQuery.data ?? []).length,
      });
    }
    return list;
  }, [
    canViewLifecycle,
    checklistsQuery.data,
    profile.assets.length,
    profile.competencies.length,
    profile.contractHistory.length,
    profile.documents.length,
    profile.leaveBalances.length,
  ]);

  const contractColumns: ErpColumnDef<HrEmploymentContractDto>[] = [
    { field: "contractNumber", header: "Sözleşme No", width: "10rem" },
    {
      field: "contractType",
      header: "Tür",
      body: (r) => CONTRACT_TYPE_LABELS[r.contractType],
    },
    {
      field: "effectiveFrom",
      header: "Başlangıç",
      body: (r) => formatDate(r.effectiveFrom),
    },
    {
      field: "effectiveTo",
      header: "Bitiş",
      body: (r) => formatDate(r.effectiveTo),
    },
    {
      field: "baseSalary",
      header: "Ücret",
      align: "right",
      body: (r) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(
            r.baseSalary,
            (r.currency as "TRY" | "USD" | "EUR" | "GBP") || "TRY",
          )}{" "}
          <span className="text-xs font-normal text-slate-500">
            ({SALARY_BASIS_LABELS[r.salaryCalculationBasis]})
          </span>
        </span>
      ),
    },
    {
      field: "sgkStatus",
      header: "SGK Statü",
      body: (r) => SGK_STATUS_LABELS[r.sgkStatus],
    },
    {
      field: "isCurrent",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isCurrent ? "Güncel" : "Geçmiş"}
          severity={r.isCurrent ? "success" : "secondary"}
        />
      ),
    },
  ];

  const docColumns: ErpColumnDef<HrEmployeeDocumentDto>[] = [
    { field: "title", header: "Başlık", width: "13rem" },
    { field: "documentType", header: "Tür" },
    { field: "fileName", header: "Dosya Adı" },
    {
      field: "issueDate",
      header: "Veriliş",
      body: (r) => formatDate(r.issueDate),
    },
    {
      field: "expiryDate",
      header: "Geçerlilik",
      body: (r) => formatDate(r.expiryDate),
    },
    {
      field: "isVerified",
      header: "Doğrulama",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isVerified ? "Doğrulandı" : "Bekliyor"}
          severity={r.isVerified ? "success" : "warning"}
        />
      ),
    },
  ];

  const compColumns: ErpColumnDef<HrEmployeeCompetencyDto>[] = [
    { field: "competencyName", header: "Yetkinlik / Sertifika", width: "14rem" },
    { field: "category", header: "Kategori" },
    {
      field: "proficiencyLevel",
      header: "Seviye",
      align: "center",
      body: (r) => `${r.proficiencyLevel} / 5`,
    },
    { field: "certificateNumber", header: "Sertifika No" },
    { field: "issuedBy", header: "Veren Kurum" },
    {
      field: "expiryDate",
      header: "Geçerlilik",
      body: (r) => formatDate(r.expiryDate),
    },
  ];

  const assetColumns: ErpColumnDef<HrEmployeeAssetAssignmentDto>[] = [
    { field: "assetCode", header: "Kod", width: "8rem" },
    {
      field: "assetType",
      header: "Tür",
      body: (r) => ASSET_TYPE_LABELS[r.assetType],
    },
    { field: "assetName", header: "Zimmet / Araç" },
    { field: "serialOrPlateNumber", header: "Seri / Plaka" },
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

  const leaveColumns: ErpColumnDef<HrLeaveBalanceDto>[] = [
    { field: "leaveTypeName", header: "İzin Türü", width: "12rem" },
    { field: "year", header: "Yıl", align: "center" },
    { field: "entitledDays", header: "Hak Ediş", align: "right" },
    { field: "carriedOverDays", header: "Devir", align: "right" },
    { field: "usedDays", header: "Kullanılan", align: "right" },
    { field: "pendingDays", header: "Bekleyen", align: "right" },
    {
      field: "remainingDays",
      header: "Kalan",
      align: "right",
      body: (r) => (
        <span className="font-semibold text-emerald-700 tabular-nums">
          {formatNumber(r.remainingDays, 1)} gün
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Üst Başlık + Sağ Tek Kayıtta Spotlight Kartı (Referans 2) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="hr-card flex flex-col justify-between p-6 xl:col-span-7">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="m-0 text-[28px] font-semibold tracking-tight text-slate-900">
                    {employee.fullName}
                  </h1>
                  <HrPill tone={statusTone}>{statusMeta.label}</HrPill>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <i className="pi pi-briefcase text-xs text-slate-400" />
                    <span className="font-medium text-slate-800">
                      {employee.positionTitle || "Pozisyon atanmamış"}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <i className="pi pi-sitemap text-xs text-slate-400" />
                    <span>{employee.departmentName || "—"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <i className="pi pi-building text-xs text-slate-400" />
                    <span>{employee.branchName || "—"}</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  icon="pi pi-refresh"
                  severity="secondary"
                  outlined
                  rounded
                  size="small"
                  aria-label="Yenile"
                  onClick={onRefresh}
                />
                {canManageEmp && onEditEmployee ? (
                  <Button
                    type="button"
                    label="Özlük Düzenle"
                    icon="pi pi-pencil"
                    size="small"
                    onClick={onEditEmployee}
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <div>
              <span className="block text-[11.5px] text-slate-400">Sicil No</span>
              <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-800">
                {employee.employeeNumber}
              </span>
            </div>
            <div>
              <span className="block text-[11.5px] text-slate-400">Güncel Ücret</span>
              <span className="mt-0.5 block text-sm font-semibold text-slate-900 tabular-nums">
                {currentContract
                  ? formatCurrency(
                      currentContract.baseSalary,
                      (currentContract.currency as "TRY" | "USD" | "EUR" | "GBP") || "TRY",
                      0,
                    )
                  : "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11.5px] text-slate-400">IBAN</span>
              <span className="mt-0.5 block truncate font-mono text-xs font-medium text-slate-700">
                {formatIban(employee.iban)}
              </span>
            </div>
            <div>
              <span className="block text-[11.5px] text-slate-400">Son Puantaj</span>
              {profile.latestTimesheet ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-800 tabular-nums">
                    {TR_MONTH_OPTIONS.find(
                      (m) => m.value === profile.latestTimesheet!.month,
                    )?.label ?? profile.latestTimesheet.month}{" "}
                    {profile.latestTimesheet.year}
                  </span>
                  <HrPill tone="emerald" size="xs">
                    {TIMESHEET_STATUS_META[profile.latestTimesheet.status].label}
                  </HrPill>
                </div>
              ) : (
                <span className="mt-0.5 block text-sm text-slate-400">-</span>
              )}
            </div>
          </div>
        </div>

        {/* Sağ Tek Kayıtta Degrade Kenarlıklı Spotlight Kartı */}
        <div className="xl:col-span-5">
          <HrSpotlightCard
            icon="pi pi-user"
            title={`${employee.fullName} · tek kayıtta`}
          >
            <div className="divide-y divide-slate-100 text-[13px]">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <span className="flex items-center gap-2 text-slate-700">
                  <i className="pi pi-file text-xs text-slate-400" />
                  <span>İşe giriş · {formatDate(employee.hireDate)}</span>
                </span>
                <HrPill tone="sky" size="xs">
                  Sözleşme
                </HrPill>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <span className="flex items-center gap-2 text-slate-700">
                  <i className="pi pi-check text-xs text-slate-400" />
                  <span>
                    Deneme süresi ·{" "}
                    {employee.probationEndDate
                      ? formatDate(employee.probationEndDate)
                      : "Belirtilmedi"}
                  </span>
                </span>
                <HrPill tone="emerald" size="xs">
                  Tamam
                </HrPill>
              </div>
              {currentContract ? (
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="flex items-center gap-2 text-slate-700">
                    <i className="pi pi-chart-line text-xs text-slate-400" />
                    <span>
                      Aktif sözleşme ·{" "}
                      {formatDate(currentContract.effectiveFrom)}
                    </span>
                  </span>
                  <HrPill tone="violet" size="xs">
                    {SALARY_BASIS_LABELS[currentContract.salaryCalculationBasis]}
                  </HrPill>
                </div>
              ) : null}
              {activeAssets.slice(0, 2).map((asset) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2 text-slate-700">
                    <i
                      className={`${
                        asset.assetType === "Vehicle"
                          ? "pi pi-car"
                          : "pi pi-desktop"
                      } text-xs text-slate-400`}
                    />
                    <span className="truncate">
                      {asset.assetName} · {asset.assetCode}
                    </span>
                  </span>
                  <HrPill
                    tone={asset.assetType === "Vehicle" ? "sky" : "slate"}
                    size="xs"
                  >
                    {asset.assetType === "Vehicle" ? "Filo" : "Zimmetli"}
                  </HrPill>
                </div>
              ))}
            </div>

            {soonExpiring ? (
              <div className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200/70">
                <i className="pi pi-exclamation-circle mr-1.5" />
                {soonExpiring.title} {soonExpiring.days} gün içinde doluyor
              </div>
            ) : null}
          </HrSpotlightCard>
        </div>
      </div>

      {/* Modern Segmented Sekmeler */}
      <HrSegmentedControl
        value={activeTab}
        onChange={setActiveTab}
        options={tabOptions}
      />

      {/* Sekme İçeriği */}
      <div className="hr-card p-5">
        {activeTab === "personal" ? (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {[
              { label: "Sicil No", value: employee.employeeNumber },
              { label: "TC Kimlik No", value: employee.nationalIdNumber || "-" },
              { label: "Doğum Tarihi", value: formatDate(employee.dateOfBirth) },
              { label: "Cinsiyet", value: GENDER_LABELS[employee.gender] },
              { label: "E-posta", value: employee.email || "-" },
              { label: "Telefon", value: employee.phone || "-" },
              {
                label: "Acil Durum Kişisi",
                value: employee.emergencyContactName || "-",
              },
              {
                label: "Acil Durum Telefonu",
                value: employee.emergencyContactPhone || "-",
              },
              { label: "Banka", value: employee.bankName || "-" },
              { label: "IBAN", value: formatIban(employee.iban) },
              {
                label: "SGK Sicil No",
                value: employee.sgkRegistrationNumber || "-",
              },
              {
                label: "Engellilik Derecesi",
                value:
                  employee.disabilityDegree > 0
                    ? `${employee.disabilityDegree}. Derece`
                    : "Yok",
              },
              {
                label: "Deneme Süresi Bitiş",
                value: formatDate(employee.probationEndDate),
              },
              { label: "Ülke Kodu", value: employee.countryCode },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <span className="block text-[11.5px] text-slate-500">
                  {item.label}
                </span>
                <span className="mt-0.5 block text-sm font-medium text-slate-900">
                  {item.value}
                </span>
              </div>
            ))}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 md:col-span-3">
              <span className="block text-[11.5px] text-slate-500">Adres</span>
              <span className="mt-0.5 block text-sm text-slate-800">
                {employee.address || "-"}
              </span>
            </div>
            {employee.notes ? (
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 md:col-span-3">
                <span className="block text-[11.5px] text-slate-500">Notlar</span>
                <span className="mt-0.5 block text-sm text-slate-800">
                  {employee.notes}
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {activeTab === "contracts" ? (
          <ErpDataTable
            data={profile.contractHistory}
            columns={contractColumns}
            dataKey="id"
            enableExport={false}
            enableColumnFilter={false}
            emptyMessage="Sözleşme kaydı bulunmuyor."
            headerActions={
              canManageContracts ? (
                <Button
                  type="button"
                  label="Yeni Sözleşme"
                  icon="pi pi-plus"
                  size="small"
                  onClick={() => {
                    setErrors({});
                    setContractDrawer(true);
                  }}
                />
              ) : null
            }
          />
        ) : null}

        {activeTab === "documents" ? (
          <ErpDataTable
            data={profile.documents}
            columns={docColumns}
            dataKey="id"
            enableExport={false}
            enableColumnFilter={false}
            emptyMessage="Belge kaydı bulunmuyor."
            headerActions={
              canManageEmp ? (
                <Button
                  type="button"
                  label="Belge Ekle"
                  icon="pi pi-plus"
                  size="small"
                  onClick={() => {
                    setErrors({});
                    setDocDrawer(true);
                  }}
                />
              ) : null
            }
            rowActions={
              canManageEmp
                ? (row) =>
                    !row.isVerified ? (
                      <Button
                        type="button"
                        icon="pi pi-check-circle"
                        tooltip="Belgeyi Doğrula"
                        tooltipOptions={{ position: "top" }}
                        severity="success"
                        text
                        rounded
                        size="small"
                        loading={verifyDocMutation.isPending}
                        onClick={() => verifyDocMutation.mutate(row.id)}
                      />
                    ) : null
                : undefined
            }
          />
        ) : null}

        {activeTab === "competencies" ? (
          <ErpDataTable
            data={profile.competencies}
            columns={compColumns}
            dataKey="id"
            enableExport={false}
            enableColumnFilter={false}
            emptyMessage="Yetkinlik / sertifika kaydı bulunmuyor."
            headerActions={
              canManageEmp ? (
                <Button
                  type="button"
                  label="Yetkinlik Ekle"
                  icon="pi pi-plus"
                  size="small"
                  onClick={() => {
                    setErrors({});
                    setCompDrawer(true);
                  }}
                />
              ) : null
            }
          />
        ) : null}

        {activeTab === "assets" ? (
          <ErpDataTable
            data={profile.assets}
            columns={assetColumns}
            dataKey="id"
            enableExport={false}
            enableColumnFilter={false}
            emptyMessage="Zimmet veya araç kaydı bulunmuyor."
            headerActions={
              canManageAssets ? (
                <Button
                  type="button"
                  label="Zimmet Ata"
                  icon="pi pi-plus"
                  size="small"
                  onClick={() => {
                    setErrors({});
                    setAssetDrawer(true);
                  }}
                />
              ) : null
            }
            rowActions={
              canManageAssets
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
                          setReturningAsset(row);
                        }}
                      />
                    ) : null
                : undefined
            }
          />
        ) : null}

        {activeTab === "leaves" ? (
          <div className="space-y-4">
            {entitlementQuery.data ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-sm">
                <div>
                  <span className="font-semibold text-sky-900">
                    Yıllık Hak Ediş Önizleme:{" "}
                    {entitlementQuery.data.entitledDays} gün
                  </span>
                  <p className="m-0 mt-0.5 text-xs text-sky-800">
                    {entitlementQuery.data.explanation} · Kıdem:{" "}
                    {entitlementQuery.data.seniorityYears} yıl
                    {entitlementQuery.data.age !== null
                      ? ` · Yaş: ${entitlementQuery.data.age}`
                      : ""}
                  </p>
                </div>
                {canManageLeaves ? (
                  <Button
                    type="button"
                    label="Bakiyeyi Senkronize Et"
                    icon="pi pi-sync"
                    size="small"
                    loading={syncLeaveMutation.isPending}
                    onClick={() => syncLeaveMutation.mutate()}
                  />
                ) : null}
              </div>
            ) : null}

            <ErpDataTable
              data={profile.leaveBalances}
              columns={leaveColumns}
              dataKey="leaveTypeId"
              enableExport={false}
              enableColumnFilter={false}
              emptyMessage="İzin bakiye kaydı bulunmuyor."
            />
          </div>
        ) : null}

        {activeTab === "checklists" && canViewLifecycle ? (
          (checklistsQuery.data ?? []).length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-slate-500">
              Bu personele atanmış işe başlama / çıkış kontrol listesi
              bulunmuyor.
            </p>
          ) : (
            <div className="space-y-5">
              {(checklistsQuery.data ?? []).map((cl) => (
                <div
                  key={cl.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 text-sm font-semibold text-slate-900">
                      {CHECKLIST_PROCESS_LABELS[cl.processType]}
                      {cl.templateName ? ` — ${cl.templateName}` : ""}
                    </h3>
                    <HrPill tone="sky" size="xs">
                      {cl.status}
                    </HrPill>
                  </div>
                  <div className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
                    {cl.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-400">
                              #{item.sortOrder}
                            </span>
                            <span className="text-sm font-medium text-slate-900">
                              {item.title}
                            </span>
                            {item.isMandatory ? (
                              <HrPill tone="rose" size="xs">
                                Zorunlu
                              </HrPill>
                            ) : null}
                            <HrPill tone="slate" size="xs">
                              {RESPONSIBLE_TEAM_LABELS[item.responsibleTeam]}
                            </HrPill>
                          </div>
                          {item.description ? (
                            <p className="m-0 mt-1 text-xs text-slate-500">
                              {item.description}
                            </p>
                          ) : null}
                          {item.notes ? (
                            <p className="m-0 mt-0.5 text-xs text-slate-600">
                              Not: {item.notes}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <Tag
                            value={
                              CHECKLIST_ITEM_STATUS_META[item.status].label
                            }
                            severity={
                              CHECKLIST_ITEM_STATUS_META[item.status].severity
                            }
                          />
                          {canManageLifecycle ? (
                            <Button
                              type="button"
                              icon="pi pi-pencil"
                              text
                              rounded
                              size="small"
                              onClick={() => {
                                setChecklistItem(item);
                                setChecklistStatus(item.status);
                                setChecklistNote(item.notes ?? "");
                              }}
                            />
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : null}
      </div>

      {/* Yeni Sözleşme Çekmecesi */}
      <DetailDrawer
        visible={contractDrawer}
        onHide={() => setContractDrawer(false)}
        title="Yeni Sözleşme Ekle"
        subtitle="Yeni tarihli sözleşme kaydedildiğinde önceki aktif sözleşme otomatik kapatılır."
        saving={contractMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrContractSchema, {
            employeeId: employee.id,
            ...contractForm,
          });
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          contractMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Sözleşme No" required error={errors.contractNumber}>
            <InputText
              value={contractForm.contractNumber}
              onChange={(e) =>
                setContractForm((p) => ({ ...p, contractNumber: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Sözleşme Türü" required>
            <Dropdown
              value={contractForm.contractType}
              options={CONTRACT_TYPE_OPTIONS}
              onChange={(e) =>
                setContractForm((p) => ({ ...p, contractType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç Tarihi" required error={errors.effectiveFrom}>
            <Calendar
              value={fromApiDate(contractForm.effectiveFrom)}
              onChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  effectiveFrom: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Bitiş Tarihi" error={errors.effectiveTo}>
            <Calendar
              value={fromApiDate(contractForm.effectiveTo)}
              onChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  effectiveTo: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Taban Ücret" required error={errors.baseSalary}>
            <InputNumber
              value={contractForm.baseSalary}
              onValueChange={(e) =>
                setContractForm((p) => ({ ...p, baseSalary: e.value ?? 0 }))
              }
              minFractionDigits={2}
              maxFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Hesaplama Esası">
            <Dropdown
              value={contractForm.salaryCalculationBasis}
              options={SALARY_BASIS_OPTIONS}
              onChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  salaryCalculationBasis: e.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Para Birimi">
            <Dropdown
              value={contractForm.currency}
              options={CURRENCY_OPTIONS}
              onChange={(e) =>
                setContractForm((p) => ({ ...p, currency: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="SGK Statüsü">
            <Dropdown
              value={contractForm.sgkStatus}
              options={SGK_STATUS_OPTIONS}
              onChange={(e) =>
                setContractForm((p) => ({ ...p, sgkStatus: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Çalışma Şablonu">
            <Dropdown
              value={contractForm.workScheduleTemplateId}
              options={(workSchedulesQuery.data ?? []).map((w) => ({
                label: `${w.name} (${w.weeklyHours}s)`,
                value: w.id,
              }))}
              onChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  workScheduleTemplateId: e.value ?? null,
                }))
              }
              showClear
              placeholder="Şablon seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="İzin Politikası">
            <Dropdown
              value={contractForm.leavePolicyId}
              options={(leavePoliciesQuery.data ?? []).map((lp) => ({
                label: lp.name,
                value: lp.id,
              }))}
              onChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  leavePolicyId: e.value ?? null,
                }))
              }
              showClear
              placeholder="Politika seçin"
              className="w-full"
            />
          </FormField>
          <FormField label="Haftalık Saat" error={errors.standardWeeklyHours}>
            <InputNumber
              value={contractForm.standardWeeklyHours}
              onValueChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  standardWeeklyHours: e.value ?? 45,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Aylık Saat" error={errors.standardMonthlyHours}>
            <InputNumber
              value={contractForm.standardMonthlyHours}
              onValueChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  standardMonthlyHours: e.value ?? 225,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Yemek Yardımı (Aylık)">
            <InputNumber
              value={contractForm.monthlyMealAllowance}
              onValueChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  monthlyMealAllowance: e.value ?? 0,
                }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Yol Yardımı (Aylık)">
            <InputNumber
              value={contractForm.monthlyTransportAllowance}
              onValueChange={(e) =>
                setContractForm((p) => ({
                  ...p,
                  monthlyTransportAllowance: e.value ?? 0,
                }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar" className="sm:col-span-2">
            <InputTextarea
              value={contractForm.notes}
              onChange={(e) =>
                setContractForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Belge Ekleme Çekmecesi */}
      <DetailDrawer
        visible={docDrawer}
        onHide={() => setDocDrawer(false)}
        title="Personel Belgesi Ekle"
        saving={docMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrDocumentSchema, {
            employeeId: employee.id,
            ...docForm,
          });
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          docMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Belge Türü" required error={errors.documentType}>
            <Dropdown
              value={docForm.documentType}
              options={DOCUMENT_TYPE_OPTIONS}
              editable
              onChange={(e) =>
                setDocForm((p) => ({ ...p, documentType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Başlık" required error={errors.title}>
            <InputText
              value={docForm.title}
              onChange={(e) =>
                setDocForm((p) => ({ ...p, title: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Dosya Adı" required error={errors.fileName}>
            <InputText
              value={docForm.fileName}
              onChange={(e) =>
                setDocForm((p) => ({ ...p, fileName: e.target.value }))
              }
              placeholder="saglik_raporu_2026.pdf"
              className="w-full"
            />
          </FormField>
          <FormField
            label="Dosya Yolu / URL"
            required
            error={errors.storagePathOrUrl}
          >
            <InputText
              value={docForm.storagePathOrUrl}
              onChange={(e) =>
                setDocForm((p) => ({ ...p, storagePathOrUrl: e.target.value }))
              }
              placeholder="/uploads/hr/..."
              className="w-full"
            />
          </FormField>
          <FormField label="Veriliş Tarihi">
            <Calendar
              value={fromApiDate(docForm.issueDate)}
              onChange={(e) =>
                setDocForm((p) => ({
                  ...p,
                  issueDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Geçerlilik Tarihi">
            <Calendar
              value={fromApiDate(docForm.expiryDate)}
              onChange={(e) =>
                setDocForm((p) => ({
                  ...p,
                  expiryDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="doc-verified"
              checked={docForm.isVerified}
              onChange={(e) =>
                setDocForm((p) => ({ ...p, isVerified: Boolean(e.checked) }))
              }
            />
            <label htmlFor="doc-verified" className="text-sm text-slate-700">
              Doğrulanmış olarak kaydet
            </label>
          </div>
          <FormField label="Notlar" className="sm:col-span-2">
            <InputTextarea
              value={docForm.notes}
              onChange={(e) =>
                setDocForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Yetkinlik Çekmecesi */}
      <DetailDrawer
        visible={compDrawer}
        onHide={() => setCompDrawer(false)}
        title="Yetkinlik / Sertifika Ekle"
        saving={compMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrCompetencySchema, {
            employeeId: employee.id,
            ...compForm,
          });
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          compMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Yetkinlik / Sertifika Adı"
            required
            error={errors.competencyName}
            className="sm:col-span-2"
          >
            <InputText
              value={compForm.competencyName}
              onChange={(e) =>
                setCompForm((p) => ({ ...p, competencyName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Kategori" required error={errors.category}>
            <InputText
              value={compForm.category}
              onChange={(e) =>
                setCompForm((p) => ({ ...p, category: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField
            label="Seviye (1-5)"
            required
            error={errors.proficiencyLevel}
          >
            <InputNumber
              value={compForm.proficiencyLevel}
              onValueChange={(e) =>
                setCompForm((p) => ({ ...p, proficiencyLevel: e.value ?? 3 }))
              }
              min={1}
              max={5}
              showButtons
              className="w-full"
            />
          </FormField>
          <FormField label="Sertifika No">
            <InputText
              value={compForm.certificateNumber}
              onChange={(e) =>
                setCompForm((p) => ({
                  ...p,
                  certificateNumber: e.target.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Veren Kurum">
            <InputText
              value={compForm.issuedBy}
              onChange={(e) =>
                setCompForm((p) => ({ ...p, issuedBy: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Veriliş Tarihi">
            <Calendar
              value={fromApiDate(compForm.issueDate)}
              onChange={(e) =>
                setCompForm((p) => ({
                  ...p,
                  issueDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Geçerlilik Tarihi">
            <Calendar
              value={fromApiDate(compForm.expiryDate)}
              onChange={(e) =>
                setCompForm((p) => ({
                  ...p,
                  expiryDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar" className="sm:col-span-2">
            <InputTextarea
              value={compForm.notes}
              onChange={(e) =>
                setCompForm((p) => ({ ...p, notes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Zimmet Ata Çekmecesi */}
      <DetailDrawer
        visible={assetDrawer}
        onHide={() => setAssetDrawer(false)}
        title="Zimmet / Araç Ata"
        saving={assetMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrAssetSchema, {
            employeeId: employee.id,
            ...assetForm,
          });
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          assetMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tür">
            <Dropdown
              value={assetForm.assetType}
              options={ASSET_TYPE_OPTIONS}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, assetType: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Sorumlu Ekip">
            <Dropdown
              value={assetForm.responsibleTeam}
              options={RESPONSIBLE_TEAM_OPTIONS}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, responsibleTeam: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Zimmet Kodu" required error={errors.assetCode}>
            <InputText
              value={assetForm.assetCode}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, assetCode: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Zimmet / Araç Adı" required error={errors.assetName}>
            <InputText
              value={assetForm.assetName}
              onChange={(e) =>
                setAssetForm((p) => ({ ...p, assetName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Seri / Plaka No">
            <InputText
              value={assetForm.serialOrPlateNumber}
              onChange={(e) =>
                setAssetForm((p) => ({
                  ...p,
                  serialOrPlateNumber: e.target.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Harici Referans (Filo/ERP)">
            <InputText
              value={assetForm.externalAssetReferenceId}
              onChange={(e) =>
                setAssetForm((p) => ({
                  ...p,
                  externalAssetReferenceId: e.target.value,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Teslim Tarihi" required error={errors.assignedDate}>
            <Calendar
              value={fromApiDate(assetForm.assignedDate)}
              onChange={(e) =>
                setAssetForm((p) => ({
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
              value={fromApiDate(assetForm.expectedReturnDate)}
              onChange={(e) =>
                setAssetForm((p) => ({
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
          <FormField label="Teslim Durumu" className="sm:col-span-2">
            <InputText
              value={assetForm.conditionOnAssign}
              onChange={(e) =>
                setAssetForm((p) => ({
                  ...p,
                  conditionOnAssign: e.target.value,
                }))
              }
              placeholder="Hasarsız, kutulu..."
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Zimmet İade Çekmecesi */}
      <DetailDrawer
        visible={Boolean(returningAsset)}
        onHide={() => setReturningAsset(null)}
        title="Zimmet / Araç İade"
        subtitle={
          returningAsset
            ? `${returningAsset.assetCode} — ${returningAsset.assetName}`
            : undefined
        }
        saving={returnAssetMutation.isPending}
        onSave={() => returnAssetMutation.mutate()}
      >
        <div className="space-y-4">
          <FormField label="İade Sonucu">
            <Dropdown
              value={returnForm.status}
              options={ASSET_STATUS_OPTIONS.filter(
                (o) =>
                  o.value === "Returned" ||
                  o.value === "Damaged" ||
                  o.value === "Lost" ||
                  o.value === "InspectionPending",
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
          <FormField label="İade Anındaki Durum">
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

      {/* Kontrol Listesi Maddesi Güncelle */}
      <DetailDrawer
        visible={Boolean(checklistItem)}
        onHide={() => setChecklistItem(null)}
        title="Kontrol Listesi Maddesi"
        subtitle={checklistItem?.title}
        saving={checklistMutation.isPending}
        onSave={() => checklistMutation.mutate()}
      >
        <div className="space-y-4">
          <FormField label="Durum">
            <Dropdown
              value={checklistStatus}
              options={CHECKLIST_ITEM_STATUS_OPTIONS}
              onChange={(e) => setChecklistStatus(e.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Notlar">
            <InputTextarea
              value={checklistNote}
              onChange={(e) => setChecklistNote(e.target.value)}
              rows={3}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

