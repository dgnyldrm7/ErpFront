"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import {
  createHrEmployee,
  updateHrEmployee,
} from "@/features/hr/employees/api";
import {
  getHrBranches,
  getHrDepartments,
  getHrPositions,
} from "@/features/hr/organization/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { fromApiDate, toApiDate } from "@/lib/formatters";
import {
  EMPLOYEE_STATUS_OPTIONS,
  GENDER_OPTIONS,
  normalizeTrIban,
} from "@/lib/hrConstants";
import { hrEmployeeSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type {
  EmployeeStatus,
  Gender,
  HrEmployeeDetailDto,
} from "@/types/hr";

export interface EmployeeFormDrawerProps {
  visible: boolean;
  editing?: HrEmployeeDetailDto | null;
  onHide: () => void;
  onSaved: (saved: HrEmployeeDetailDto) => void;
}

export function EmployeeFormDrawer({
  visible,
  editing,
  onHide,
  onSaved,
}: EmployeeFormDrawerProps) {
  const [form, setForm] = useState(() => ({
    userId: editing?.userId ?? "",
    employeeNumber: editing?.employeeNumber ?? "",
    firstName: editing?.firstName ?? "",
    lastName: editing?.lastName ?? "",
    nationalIdNumber: editing?.nationalIdNumber ?? "",
    dateOfBirth: editing?.dateOfBirth ?? null,
    gender: (editing?.gender ?? "Unspecified") as Gender,
    email: editing?.email ?? "",
    phone: editing?.phone ?? "",
    emergencyContactName: editing?.emergencyContactName ?? "",
    emergencyContactPhone: editing?.emergencyContactPhone ?? "",
    address: editing?.address ?? "",
    iban: editing?.iban ?? "",
    bankName: editing?.bankName ?? "",
    countryCode: editing?.countryCode ?? "TR",
    branchId: editing?.branchId ?? "",
    departmentId: editing?.departmentId ?? "",
    positionId: editing?.positionId ?? "",
    managerEmployeeId: editing?.managerEmployeeId ?? null,
    hireDate: editing?.hireDate ?? (toApiDate(new Date()) ?? ""),
    probationEndDate: editing?.probationEndDate ?? null,
    status: (editing?.status ?? "Active") as EmployeeStatus,
    sgkRegistrationNumber: editing?.sgkRegistrationNumber ?? "",
    disabilityDegree: editing?.disabilityDegree ?? 0,
    notes: editing?.notes ?? "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrEmployeeSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const blurValidate = (key: keyof typeof form) => {
    const msg = validateFieldWithZod(hrEmployeeSchema, form, key);
    setErrors((prev) => {
      const cleaned = clearFieldError(prev, key);
      return msg ? { ...cleaned, [key]: msg } : cleaned;
    });
  };

  const branchesQuery = useQuery({
    queryKey: ["hr", "branches", { includeInactive: false }],
    queryFn: () => getHrBranches(false),
    enabled: visible,
  });

  const departmentsQuery = useQuery({
    queryKey: ["hr", "departments", { branchFilter: form.branchId || null }],
    queryFn: () => getHrDepartments(form.branchId || undefined),
    enabled: visible,
  });

  const positionsQuery = useQuery({
    queryKey: ["hr", "positions", { departmentFilter: form.departmentId || null }],
    queryFn: () => getHrPositions(form.departmentId || undefined),
    enabled: visible,
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const cleanedIban = normalizeTrIban(form.iban);
      const common = {
        userId: form.userId.trim() || null,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        nationalIdNumber: form.nationalIdNumber.trim() || null,
        dateOfBirth: form.dateOfBirth || null,
        gender: form.gender,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        emergencyContactName: form.emergencyContactName.trim() || null,
        emergencyContactPhone: form.emergencyContactPhone.trim() || null,
        address: form.address.trim() || null,
        iban: cleanedIban || null,
        bankName: form.bankName.trim() || null,
        countryCode: form.countryCode.trim().toUpperCase(),
        branchId: form.branchId,
        departmentId: form.departmentId,
        positionId: form.positionId,
        managerEmployeeId: form.managerEmployeeId || null,
        hireDate: form.hireDate,
        probationEndDate: form.probationEndDate || null,
        status: form.status,
        sgkRegistrationNumber: form.sgkRegistrationNumber.trim() || null,
        disabilityDegree: form.disabilityDegree,
        notes: form.notes.trim() || null,
      };
      return editing
        ? updateHrEmployee(editing.id, common)
        : createHrEmployee({
            employeeNumber: form.employeeNumber.trim().toUpperCase(),
            ...common,
          });
    },
    onSuccess: (saved) => {
      onSaved(saved);
      onHide();
      showGlobalToast({
        severity: "success",
        summary: editing ? "Personel Güncellendi" : "Personel Oluşturuldu",
        detail: `${saved.fullName} kaydedildi.`,
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  return (
    <DetailDrawer
      visible={visible}
      onHide={onHide}
      title={editing ? "Personel Özlük Düzenle" : "Yeni Personel Kaydı"}
      widthClassName="w-full sm:w-[700px]"
      saving={saveMutation.isPending}
      onSave={() => {
        const check = validateWithZod(hrEmployeeSchema, form);
        if (!check.success) {
          setErrors(check.fieldErrors);
          return;
        }
        setErrors({});
        saveMutation.mutate();
      }}
    >
      <FormErrorSummary errors={errors} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Sicil No" required error={errors.employeeNumber}>
          <InputText
            value={form.employeeNumber}
            disabled={Boolean(editing)}
            onChange={(e) => updateField("employeeNumber", e.target.value)}
            onBlur={() => blurValidate("employeeNumber")}
            placeholder="PER-100"
            className="w-full"
          />
        </FormField>
        <FormField label="Durum">
          <Dropdown
            value={form.status}
            options={EMPLOYEE_STATUS_OPTIONS}
            onChange={(e) => setForm((p) => ({ ...p, status: e.value }))}
            className="w-full"
          />
        </FormField>
        <FormField label="Ad" required error={errors.firstName}>
          <InputText
            value={form.firstName}
            onChange={(e) => updateField("firstName", e.target.value)}
            className="w-full"
          />
        </FormField>
        <FormField label="Soyad" required error={errors.lastName}>
          <InputText
            value={form.lastName}
            onChange={(e) => updateField("lastName", e.target.value)}
            className="w-full"
          />
        </FormField>
        <FormField label="Şube" required error={errors.branchId}>
          <Dropdown
            value={form.branchId}
            options={(branchesQuery.data ?? []).map((b) => ({
              label: `${b.code} — ${b.name}`,
              value: b.id,
            }))}
            onChange={(e) => {
              setForm((p) => ({
                ...p,
                branchId: e.value ?? "",
                departmentId: "",
                positionId: "",
              }));
              setErrors((p) => clearFieldError(p, "branchId"));
            }}
            placeholder="Şube seçin"
            className="w-full"
          />
        </FormField>
        <FormField label="Departman" required error={errors.departmentId}>
          <Dropdown
            value={form.departmentId}
            options={(departmentsQuery.data ?? []).map((d) => ({
              label: `${d.code} — ${d.name}`,
              value: d.id,
            }))}
            onChange={(e) => {
              setForm((p) => ({
                ...p,
                departmentId: e.value ?? "",
                positionId: "",
              }));
              setErrors((p) => clearFieldError(p, "departmentId"));
            }}
            placeholder="Departman seçin"
            className="w-full"
          />
        </FormField>
        <FormField
          label="Pozisyon"
          required
          error={errors.positionId}
          className="sm:col-span-2"
        >
          <Dropdown
            value={form.positionId}
            options={(positionsQuery.data ?? []).map((pos) => ({
              label: `${pos.code} — ${pos.title}`,
              value: pos.id,
            }))}
            onChange={(e) => updateField("positionId", e.value ?? "")}
            placeholder="Pozisyon seçin"
            className="w-full"
          />
        </FormField>
        <FormField label="İşe Giriş Tarihi" required error={errors.hireDate}>
          <Calendar
            value={fromApiDate(form.hireDate)}
            onChange={(e) =>
              updateField("hireDate", toApiDate(e.value as Date | null) ?? "")
            }
            dateFormat="dd.mm.yy"
            showIcon
            className="w-full"
          />
        </FormField>
        <FormField label="Deneme Süresi Bitiş" error={errors.probationEndDate}>
          <Calendar
            value={fromApiDate(form.probationEndDate)}
            onChange={(e) =>
              updateField("probationEndDate", toApiDate(e.value as Date | null))
            }
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
        <FormField label="E-posta" error={errors.email} hint="Örn: ad.soyad@firma.com">
          <InputText
            value={form.email}
            onChange={(e) => updateField("email", e.target.value)}
            onBlur={() => blurValidate("email")}
            className="w-full"
          />
        </FormField>
        <FormField label="Telefon" error={errors.phone} hint="Örn: +905551112233">
          <InputText
            value={form.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            onBlur={() => blurValidate("phone")}
            className="w-full"
          />
        </FormField>
        <FormField label="TC Kimlik No" error={errors.nationalIdNumber} hint="11 haneli rakam.">
          <InputText
            value={form.nationalIdNumber}
            maxLength={11}
            onChange={(e) => updateField("nationalIdNumber", e.target.value)}
            onBlur={() => blurValidate("nationalIdNumber")}
            className="w-full"
          />
        </FormField>
        <FormField label="Doğum Tarihi">
          <Calendar
            value={fromApiDate(form.dateOfBirth)}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                dateOfBirth: toApiDate(e.value as Date | null),
              }))
            }
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
        <FormField label="Cinsiyet">
          <Dropdown
            value={form.gender}
            options={GENDER_OPTIONS}
            onChange={(e) => setForm((p) => ({ ...p, gender: e.value }))}
            className="w-full"
          />
        </FormField>
        <FormField label="Ülke Kodu" required error={errors.countryCode} hint="2 harfli ISO kodu (örn: TR).">
          <InputText
            value={form.countryCode}
            maxLength={2}
            onChange={(e) => updateField("countryCode", e.target.value)}
            onBlur={() => blurValidate("countryCode")}
            className="w-full uppercase"
          />
        </FormField>
        <FormField label="Banka Adı">
          <InputText
            value={form.bankName}
            onChange={(e) =>
              setForm((p) => ({ ...p, bankName: e.target.value }))
            }
            className="w-full"
          />
        </FormField>
        <FormField
          label="IBAN (TR)"
          error={errors.iban}
          hint="TR ile başlayıp 26 karakter (boşluklar otomatik silinir)."
        >
          <InputText
            value={form.iban}
            onChange={(e) => updateField("iban", e.target.value)}
            onBlur={() => blurValidate("iban")}
            placeholder="TR120006200000012345678901"
            className="w-full font-mono text-xs"
          />
        </FormField>
        <FormField label="SGK Sicil No">
          <InputText
            value={form.sgkRegistrationNumber}
            onChange={(e) =>
              setForm((p) => ({ ...p, sgkRegistrationNumber: e.target.value }))
            }
            className="w-full"
          />
        </FormField>
        <FormField
          label="Engellilik Derecesi (0-3)"
          error={errors.disabilityDegree}
        >
          <InputNumber
            value={form.disabilityDegree}
            onValueChange={(e) => updateField("disabilityDegree", e.value ?? 0)}
            min={0}
            max={3}
            showButtons
            className="w-full"
          />
        </FormField>
        <FormField label="Acil Durum Kişisi">
          <InputText
            value={form.emergencyContactName}
            onChange={(e) =>
              setForm((p) => ({ ...p, emergencyContactName: e.target.value }))
            }
            className="w-full"
          />
        </FormField>
        <FormField label="Acil Durum Telefonu" error={errors.emergencyContactPhone}>
          <InputText
            value={form.emergencyContactPhone}
            onChange={(e) => updateField("emergencyContactPhone", e.target.value)}
            onBlur={() => blurValidate("emergencyContactPhone")}
            className="w-full"
          />
        </FormField>
        <FormField label="Adres" className="sm:col-span-2">
          <InputTextarea
            value={form.address}
            onChange={(e) =>
              setForm((p) => ({ ...p, address: e.target.value }))
            }
            rows={2}
            className="w-full"
          />
        </FormField>
        <FormField label="Notlar" className="sm:col-span-2">
          <InputTextarea
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            rows={2}
            className="w-full"
          />
        </FormField>
      </div>
    </DetailDrawer>
  );
}

