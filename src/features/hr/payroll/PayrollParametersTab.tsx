"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createHrPayrollParameterSet,
  getHrPayrollParameters,
} from "@/features/hr/payroll/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import { hrPayrollParameterSetSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type { HrPayrollTaxBracketDto } from "@/types/hr";

const DEFAULT_BRACKETS: HrPayrollTaxBracketDto[] = [
  { bracketOrder: 1, upperLimit: 190000, rate: 0.15 },
  { bracketOrder: 2, upperLimit: 400000, rate: 0.2 },
  { bracketOrder: 3, upperLimit: 1500000, rate: 0.27 },
  { bracketOrder: 4, upperLimit: 5300000, rate: 0.35 },
  { bracketOrder: 5, upperLimit: null, rate: 0.4 },
];

export function PayrollParametersTab({
  canManageConfig,
}: {
  canManageConfig: boolean;
}) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    countryCode: "TR",
    year: 2026,
    name: "",
    currency: "TRY",
    monthlyMinimumWageGross: 33030,
    sgkMonthlyFloor: 33030,
    sgkMonthlyCeiling: 297270,
    employeeSgkRate: 0.14,
    employeeUnemploymentRate: 0.01,
    retiredSgdpEmployeeRate: 0.075,
    employerSgkRate: 0.2175,
    employerUnemploymentRate: 0.02,
    retiredSgdpEmployerRate: 0.2475,
    stampTaxRate: 0.00759,
    nonManufacturingIncentivePoints: 0.02,
    manufacturingIncentivePoints: 0.05,
    disabilityExemptionDegree1: 12000,
    disabilityExemptionDegree2: 7000,
    disabilityExemptionDegree3: 3000,
    isDefault: false,
  });
  const [brackets, setBrackets] =
    useState<HrPayrollTaxBracketDto[]>(DEFAULT_BRACKETS);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrPayrollParameterSetSchema, next, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const paramsQuery = useQuery({
    queryKey: ["hr", "payroll", "parameters"],
    queryFn: () => getHrPayrollParameters(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrPayrollParameterSet({
        ...form,
        countryCode: form.countryCode.trim().toUpperCase(),
        name: form.name.trim(),
        taxBrackets: brackets,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "payroll", "parameters"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Parametre Seti Kaydedildi",
        detail: "Yeni bordro parametre seti oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  if (paramsQuery.isError) {
    return (
      <QueryErrorState
        error={paramsQuery.error}
        entityName="Bordro Parametreleri"
        onRetry={() => void paramsQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canManageConfig ? (
          <Button
            type="button"
            label="Yeni Parametre Seti"
            icon="pi pi-plus"
            size="small"
            onClick={() => setCreateOpen(true)}
          />
        ) : null}
      </div>

      <div className="space-y-4">
        {(paramsQuery.data ?? []).map((ps) => (
          <div
            key={ps.id}
            className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">
                {ps.name}
              </span>
              <Tag value={`${ps.countryCode} / ${ps.year}`} severity="info" />
              {ps.isDefault ? (
                <Tag value="Varsayılan" severity="success" />
              ) : null}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <span className="block text-slate-500">Asgari Ücret (Brüt)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(ps.monthlyMinimumWageGross, "TRY")}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <span className="block text-slate-500">SGK Tavan</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(ps.sgkMonthlyCeiling, "TRY")}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <span className="block text-slate-500">İşçi SGK / İşsizlik</span>
                <span className="font-semibold text-slate-900">
                  {formatPercent(ps.employeeSgkRate * 100, 1)} /{" "}
                  {formatPercent(ps.employeeUnemploymentRate * 100, 1)}
                </span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                <span className="block text-slate-500">Damga Vergisi</span>
                <span className="font-semibold text-slate-900">
                  {formatPercent(ps.stampTaxRate * 100, 3)}
                </span>
              </div>
            </div>

            {ps.taxBrackets.length > 0 ? (
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="px-3 py-1.5">Dilim</th>
                      <th className="px-3 py-1.5 text-right">Üst Limit</th>
                      <th className="px-3 py-1.5 text-right">Oran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ps.taxBrackets.map((b) => (
                      <tr key={b.bracketOrder}>
                        <td className="px-3 py-1.5">{b.bracketOrder}. Dilim</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {b.upperLimit
                            ? formatCurrency(b.upperLimit, "TRY")
                            : "Üzeri (∞)"}
                        </td>
                        <td className="px-3 py-1.5 text-right font-semibold">
                          {formatPercent(b.rate * 100, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Bordro Parametre Seti"
        widthClassName="w-full sm:w-[760px]"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrPayrollParameterSetSchema, form);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          createMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <FormField label="Ülke" required error={errors.countryCode} hint="2 harfli ISO kodu.">
              <InputText
                value={form.countryCode}
                maxLength={2}
                onChange={(e) => updateField("countryCode", e.target.value)}
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Yıl" required error={errors.year}>
              <InputNumber
                value={form.year}
                onValueChange={(e) => updateField("year", e.value ?? 0)}
                useGrouping={false}
                className="w-full"
              />
            </FormField>
            <FormField label="Para Birimi" required error={errors.currency} hint="3 harfli kod (örn: TRY).">
              <InputText
                value={form.currency}
                maxLength={3}
                onChange={(e) => updateField("currency", e.target.value)}
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Set Adı" required error={errors.name} className="sm:col-span-3">
              <InputText
                value={form.name}
                placeholder="Türkiye 2026 Revize Parametreler"
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full"
              />
            </FormField>
            <FormField label="Asgari Ücret (Brüt)" required error={errors.monthlyMinimumWageGross}>
              <InputNumber
                value={form.monthlyMinimumWageGross}
                onValueChange={(e) =>
                  updateField("monthlyMinimumWageGross", e.value ?? 0)
                }
                minFractionDigits={2}
                className="w-full"
              />
            </FormField>
            <FormField label="SGK Taban" error={errors.sgkMonthlyFloor}>
              <InputNumber
                value={form.sgkMonthlyFloor}
                onValueChange={(e) => updateField("sgkMonthlyFloor", e.value ?? 0)}
                minFractionDigits={2}
                className="w-full"
              />
            </FormField>
            <FormField label="SGK Tavan" required error={errors.sgkMonthlyCeiling}>
              <InputNumber
                value={form.sgkMonthlyCeiling}
                onValueChange={(e) => updateField("sgkMonthlyCeiling", e.value ?? 0)}
                minFractionDigits={2}
                className="w-full"
              />
            </FormField>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              inputId="ps-def"
              checked={form.isDefault}
              onChange={(e) =>
                setForm((p) => ({ ...p, isDefault: Boolean(e.checked) }))
              }
            />
            <label htmlFor="ps-def" className="text-sm">Varsayılan set</label>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Gelir Vergisi Dilimleri
            </span>
            {brackets.map((b, idx) => (
              <div key={b.bracketOrder} className="grid grid-cols-3 gap-2">
                <span className="flex items-center text-xs text-slate-600">
                  {b.bracketOrder}. Dilim
                </span>
                <InputNumber
                  value={b.upperLimit}
                  placeholder="Sınırsız"
                  onValueChange={(e) =>
                    setBrackets((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, upperLimit: e.value ?? null } : x,
                      ),
                    )
                  }
                  className="w-full"
                />
                <InputNumber
                  value={b.rate}
                  minFractionDigits={2}
                  maxFractionDigits={4}
                  onValueChange={(e) =>
                    setBrackets((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, rate: e.value ?? 0 } : x,
                      ),
                    )
                  }
                  className="w-full"
                />
              </div>
            ))}
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}

