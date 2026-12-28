"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { Skeleton } from "primereact/skeleton";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  HrLedgerRow,
  HrPill,
  HrSegmentedControl,
} from "@/components/hr/HrUiPrimitives";
import { FormField } from "@/components/shared/FormField";
import { simulateHrPayroll } from "@/features/hr/payroll/api";
import { PERMISSIONS } from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatPercent } from "@/lib/formatters";
import {
  SGK_INCENTIVE_OPTIONS,
  SGK_STATUS_OPTIONS,
  TR_MONTH_OPTIONS,
} from "@/lib/hrConstants";
import type {
  HrPayrollSimulationRequest,
  HrPayrollSimulationResultDto,
  SalaryCalculationBasis,
} from "@/types/hr";

const MIN_SALARY = 33030;
const MAX_SALARY = 297270;

const INITIAL_REQ: HrPayrollSimulationRequest = {
  countryCode: "TR",
  year: 2026,
  month: 8,
  baseSalary: 52000,
  calculationBasis: "Gross",
  sgkWorkedDays: 30,
  standardMonthlyHours: 225,
  weekdayOvertimeHours: 0,
  weekendOvertimeHours: 0,
  holidayOvertimeHours: 0,
  nightOvertimeHours: 0,
  extraTaxableEarnings: 0,
  extraNonTaxableEarnings: 0,
  deductionsAmount: 0,
  sgkStatus: "Normal4A",
  incentiveType: "None",
  disabilityDegree: 0,
  applyExtrasToAllMonths: false,
};

function getBracketBarTone(rate: number, isSelected: boolean): string {
  if (isSelected) return "bg-violet-600 shadow-sm";
  if (rate <= 0.15) return "bg-sky-200/80 hover:bg-sky-300/90";
  if (rate <= 0.2) return "bg-violet-200/80 hover:bg-violet-300/90";
  if (rate <= 0.27) return "bg-amber-200/80 hover:bg-amber-300/90";
  return "bg-rose-200/80 hover:bg-rose-300/90";
}

function SimulatorContent() {
  const [req, setReq] = useState<HrPayrollSimulationRequest>(INITIAL_REQ);
  const [result, setResult] = useState<HrPayrollSimulationResultDto | null>(
    null,
  );
  const [showAdvanced, setShowAdvanced] = useState(false);
  const debounceRef = useRef<number | null>(null);

  const simMutation = useMutation({
    mutationFn: (payload: HrPayrollSimulationRequest) =>
      simulateHrPayroll(payload),
    onSuccess: (res) => setResult(res),
    onError: (err) => showApiErrorToast(err),
  });

  // Otomatik canlı simülasyon (220ms debounce)
  useEffect(() => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      simMutation.mutate(req);
    }, 220);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req]);

  const lineMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const li of result?.selectedMonthLineItems ?? []) {
      map.set(li.code, li.amount);
    }
    return map;
  }, [result]);

  const maxNetInYear = useMemo(
    () =>
      Math.max(
        1,
        ...(result?.yearlySchedule.map((m) => m.netPayable) ?? [1]),
      ),
    [result],
  );

  const employerSgkGross = lineMap.get("ER_SGK_GROSS") ?? 0;
  const employerIncentive = lineMap.get("ER_SGK_INCENTIVE") ?? 0;
  const employerUnemp = lineMap.get("ER_UNEMP") ?? 0;
  const grossIncomeTax = lineMap.get("GROSS_IT") ?? 0;
  const grossStampTax = lineMap.get("GROSS_ST") ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      {/* Ortalanmış Hero Başlık (Referans 7) */}
      <div className="pt-1 text-center">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
          Bordro Motorunu Deneyin
        </div>
        <h1 className="m-0 mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-[38px] sm:leading-[1.12]">
          Net ücretin nasıl hesaplandığını görün
        </h1>
        <p className="mx-auto m-0 mt-2.5 max-w-2xl text-sm text-slate-500">
          ERP bordrosuyla birebir aynı adım sırası, 2026 parametreleriyle.
          Ücreti, ayı ya da fazla mesaiyi değiştirin; her satırı, işveren
          maliyetini ve yılın her ayındaki neti görün.
        </p>
      </div>

      {/* 3 Sütunlu Referans Düzeni */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* SOL SÜTUN: Kontroller */}
        <div className="hr-card space-y-5 p-5 lg:col-span-4">
          <HrSegmentedControl<SalaryCalculationBasis>
            fullWidth
            value={req.calculationBasis}
            onChange={(val) =>
              setReq((p) => ({ ...p, calculationBasis: val }))
            }
            options={[
              { value: "Gross", label: "Brütten nete" },
              { value: "Net", label: "Netten brüte" },
            ]}
          />

          {/* Ücret Slider */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-slate-600">
                {req.calculationBasis === "Gross" ? "Brüt ücret" : "Net ücret"}
              </span>
              <span className="text-xl font-bold tracking-tight text-slate-950 tabular-nums">
                {formatCurrency(req.baseSalary, "TRY")}
              </span>
            </div>
            <input
              type="range"
              className="hr-range-slider"
              min={MIN_SALARY}
              max={MAX_SALARY}
              step={500}
              value={Math.min(MAX_SALARY, Math.max(MIN_SALARY, req.baseSalary))}
              onChange={(e) =>
                setReq((p) => ({ ...p, baseSalary: Number(e.target.value) }))
              }
              aria-label="Ücret tutarı"
            />
            <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
              <span>₺33.030</span>
              <span>₺150.000</span>
              <span>₺297.270</span>
            </div>
            <InputNumber
              value={req.baseSalary}
              onValueChange={(e) =>
                setReq((p) => ({ ...p, baseSalary: e.value ?? MIN_SALARY }))
              }
              minFractionDigits={2}
              maxFractionDigits={2}
              mode="currency"
              currency="TRY"
              locale="tr-TR"
              inputClassName="w-full text-sm py-1.5"
              className="w-full"
            />
          </div>

          {/* Bordro Ayı 4x3 Grid */}
          <div className="space-y-2">
            <span className="block text-[13px] font-medium text-slate-600">
              Bordro ayı
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {TR_MONTH_OPTIONS.map((m) => {
                const active = req.month === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setReq((p) => ({ ...p, month: m.value }))}
                    className={`cursor-pointer rounded-lg border px-1 py-1.5 text-xs transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 font-semibold text-white"
                        : "border-slate-200 bg-white font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fazla Mesai Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-slate-600">
                Fazla mesai saati × 1,5
              </span>
              <span className="text-[13px] font-semibold text-slate-900 tabular-nums">
                {req.weekdayOvertimeHours} sa
              </span>
            </div>
            <input
              type="range"
              className="hr-range-slider"
              min={0}
              max={45}
              step={1}
              value={req.weekdayOvertimeHours}
              onChange={(e) =>
                setReq((p) => ({
                  ...p,
                  weekdayOvertimeHours: Number(e.target.value),
                }))
              }
              aria-label="Fazla mesai saati"
            />
          </div>

          {/* Gelişmiş Seçenekler */}
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full cursor-pointer items-center justify-between border-0 bg-transparent p-0 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <span>Gelişmiş parametreler</span>
              <i
                className={`pi pi-chevron-down text-[10px] transition-transform ${
                  showAdvanced ? "rotate-180" : ""
                }`}
              />
            </button>
            {showAdvanced ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <FormField label="SGK Statü" className="col-span-2">
                  <Dropdown
                    value={req.sgkStatus}
                    options={SGK_STATUS_OPTIONS}
                    onChange={(e) =>
                      setReq((p) => ({ ...p, sgkStatus: e.value }))
                    }
                    className="w-full"
                  />
                </FormField>
                <FormField label="Teşvik Türü" className="col-span-2">
                  <Dropdown
                    value={req.incentiveType}
                    options={SGK_INCENTIVE_OPTIONS}
                    onChange={(e) =>
                      setReq((p) => ({ ...p, incentiveType: e.value }))
                    }
                    className="w-full"
                  />
                </FormField>
                <FormField label="SGK Gün">
                  <InputNumber
                    value={req.sgkWorkedDays}
                    onValueChange={(e) =>
                      setReq((p) => ({ ...p, sgkWorkedDays: e.value ?? 30 }))
                    }
                    min={1}
                    max={30}
                    className="w-full"
                  />
                </FormField>
                <FormField label="Engellilik (0-3)">
                  <InputNumber
                    value={req.disabilityDegree}
                    onValueChange={(e) =>
                      setReq((p) => ({ ...p, disabilityDegree: e.value ?? 0 }))
                    }
                    min={0}
                    max={3}
                    className="w-full"
                  />
                </FormField>
                <FormField label="H.Sonu Mesai">
                  <InputNumber
                    value={req.weekendOvertimeHours}
                    onValueChange={(e) =>
                      setReq((p) => ({
                        ...p,
                        weekendOvertimeHours: e.value ?? 0,
                      }))
                    }
                    className="w-full"
                  />
                </FormField>
                <FormField label="Kesinti Tutarı">
                  <InputNumber
                    value={req.deductionsAmount}
                    onValueChange={(e) =>
                      setReq((p) => ({ ...p, deductionsAmount: e.value ?? 0 }))
                    }
                    className="w-full"
                  />
                </FormField>
                <FormField label="Ek (Vergili)">
                  <InputNumber
                    value={req.extraTaxableEarnings}
                    onValueChange={(e) =>
                      setReq((p) => ({
                        ...p,
                        extraTaxableEarnings: e.value ?? 0,
                      }))
                    }
                    className="w-full"
                  />
                </FormField>
                <FormField label="Ek (Vergisiz)">
                  <InputNumber
                    value={req.extraNonTaxableEarnings}
                    onValueChange={(e) =>
                      setReq((p) => ({
                        ...p,
                        extraNonTaxableEarnings: e.value ?? 0,
                      }))
                    }
                    className="w-full"
                  />
                </FormField>
                <div className="col-span-2 flex items-center gap-2">
                  <Checkbox
                    inputId="sim-all-m"
                    checked={req.applyExtrasToAllMonths}
                    onChange={(e) =>
                      setReq((p) => ({
                        ...p,
                        applyExtrasToAllMonths: Boolean(e.checked),
                      }))
                    }
                  />
                  <label htmlFor="sim-all-m" className="text-xs text-slate-700">
                    Ek ödeme/mesaiyi tüm 12 aya uygula
                  </label>
                </div>
              </div>
            ) : null}
          </div>

          {/* Hızlı Ön Ayarlar */}
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              label="Asgari ₺33.030"
              size="small"
              text
              onClick={() =>
                setReq((p) => ({
                  ...p,
                  baseSalary: 33030,
                  calculationBasis: "Gross",
                  sgkStatus: "Normal4A",
                }))
              }
            />
            <Button
              type="button"
              label="₺52.000"
              size="small"
              text
              onClick={() =>
                setReq((p) => ({
                  ...p,
                  baseSalary: 52000,
                  calculationBasis: "Gross",
                  sgkStatus: "Normal4A",
                }))
              }
            />
            <Button
              type="button"
              label="₺90.000"
              size="small"
              text
              onClick={() =>
                setReq((p) => ({
                  ...p,
                  baseSalary: 90000,
                  calculationBasis: "Gross",
                  sgkStatus: "Normal4A",
                }))
              }
            />
          </div>

          {/* 2026 Parametreleri Kutusu */}
          <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-xs">
            <div className="mb-2 font-semibold text-slate-800">
              2026 parametreleri
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Asgari ücret</span>
              <span className="font-medium text-slate-800 tabular-nums">
                ₺33.030,00
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>SGK tavanı</span>
              <span className="font-medium text-slate-800 tabular-nums">
                ₺297.270,00
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Damga vergisi</span>
              <span className="font-medium text-slate-800 tabular-nums">
                7,59‰
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Dilimler</span>
              <span className="font-medium text-slate-800">
                %15 · %20 · %27 · %35 · %40
              </span>
            </div>
          </div>
        </div>

        {/* ORTA SÜTUN: Bordro Kaydı (Kesikli Çizgili) */}
        <div className="hr-card flex flex-col p-6 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="m-0 text-[13.5px] font-semibold text-slate-900">
              Bordro kaydı
            </h2>
            {simMutation.isPending ? (
              <HrPill tone="sky" size="xs">
                <i className="pi pi-spin pi-spinner mr-1 text-[10px]" />
                Hesaplanıyor
              </HrPill>
            ) : result ? (
              <HrPill tone="slate" size="xs">
                {result.selectedMonthSummary.monthName} {result.year}
              </HrPill>
            ) : null}
          </div>

          {!result ? (
            <div className="space-y-3 pt-2">
              {Array.from({ length: 10 }).map((_, i) => (
                <Skeleton key={i} height="1.5rem" />
              ))}
            </div>
          ) : (
            <div className="flex-1">
              <HrLedgerRow
                label="Brüt ücret"
                value={formatCurrency(
                  result.selectedMonthSummary.totalGrossEarnings,
                  "TRY",
                )}
              />
              <HrLedgerRow
                label="SGK %14 + işsizlik %1"
                value={`−${formatCurrency(result.selectedMonthSummary.employeeSgkAndUnemployment, "TRY")}`}
              />
              <HrLedgerRow
                label="Gelir vergisi matrahı"
                emphasis="muted"
                value={formatCurrency(
                  result.selectedMonthSummary.cumulativeIncomeTaxBaseAfter -
                    result.selectedMonthSummary.cumulativeIncomeTaxBaseBefore,
                  "TRY",
                )}
              />
              <HrLedgerRow
                label="Bu aydan önceki kümülatif matrah"
                emphasis="muted"
                value={formatCurrency(
                  result.selectedMonthSummary.cumulativeIncomeTaxBaseBefore,
                  "TRY",
                )}
              />
              <HrLedgerRow
                label="Hesaplanan gelir vergisi"
                emphasis="muted"
                badge={
                  <HrPill tone="violet" size="xs">
                    {formatPercent(
                      result.selectedMonthSummary.appliedTaxBracketRate * 100,
                      0,
                    )}
                  </HrPill>
                }
                value={formatCurrency(grossIncomeTax, "TRY")}
              />
              <HrLedgerRow
                label="Asgari ücret gelir vergisi istisnası"
                emphasis="positive"
                value={`−${formatCurrency(result.selectedMonthSummary.minWageIncomeTaxExemption, "TRY")}`}
              />
              <HrLedgerRow
                label="Gelir vergisi"
                value={`−${formatCurrency(result.selectedMonthSummary.netIncomeTax, "TRY")}`}
              />
              <HrLedgerRow
                label="Hesaplanan damga vergisi"
                emphasis="muted"
                value={formatCurrency(grossStampTax, "TRY")}
              />
              <HrLedgerRow
                label="Asgari ücret damga vergisi istisnası"
                emphasis="positive"
                value={`−${formatCurrency(result.selectedMonthSummary.minWageStampTaxExemption, "TRY")}`}
              />
              <HrLedgerRow
                label="Damga vergisi"
                value={`−${formatCurrency(result.selectedMonthSummary.netStampTax, "TRY")}`}
              />
              {result.selectedMonthSummary.totalDeductions > 0 ? (
                <HrLedgerRow
                  label="Kesintiler"
                  value={`−${formatCurrency(result.selectedMonthSummary.totalDeductions, "TRY")}`}
                />
              ) : null}
              <HrLedgerRow
                label="Net ücret"
                emphasis="total"
                dashed={false}
                value={formatCurrency(
                  result.selectedMonthSummary.netPayable,
                  "TRY",
                )}
              />
            </div>
          )}
        </div>

        {/* SAĞ SÜTUN: İşveren Maliyeti + Ay Ay Net Ücret */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          <div className="hr-card p-6">
            <h2 className="m-0 mb-3 text-[13.5px] font-semibold text-slate-900">
              İşveren maliyeti
            </h2>
            {!result ? (
              <div className="space-y-3">
                <Skeleton height="1.5rem" />
                <Skeleton height="1.5rem" />
                <Skeleton height="2rem" />
              </div>
            ) : (
              <>
                <HrLedgerRow
                  label="Brüt ücret"
                  value={formatCurrency(
                    result.selectedMonthSummary.totalGrossEarnings,
                    "TRY",
                  )}
                />
                <HrLedgerRow
                  label="İşveren SGK"
                  value={formatCurrency(employerSgkGross, "TRY")}
                />
                {employerIncentive > 0 ? (
                  <HrLedgerRow
                    label="SGK işveren teşvik indirimi"
                    emphasis="positive"
                    value={`−${formatCurrency(employerIncentive, "TRY")}`}
                  />
                ) : null}
                <HrLedgerRow
                  label="İşveren işsizlik %2"
                  value={formatCurrency(employerUnemp, "TRY")}
                />
                <HrLedgerRow
                  label="Toplam maliyet"
                  emphasis="total"
                  dashed={false}
                  value={formatCurrency(
                    result.selectedMonthSummary.employerCost,
                    "TRY",
                  )}
                />
                <p className="m-0 mt-2.5 text-[11.5px] text-slate-400">
                  Yıllık toplam net:{" "}
                  <strong className="font-semibold text-slate-600 tabular-nums">
                    {formatCurrency(result.annualNetTotal, "TRY", 0)}
                  </strong>{" "}
                  · İşveren maliyeti:{" "}
                  <strong className="font-semibold text-slate-600 tabular-nums">
                    {formatCurrency(result.annualEmployerCostTotal, "TRY", 0)}
                  </strong>
                </p>
              </>
            )}
          </div>

          <div className="hr-card flex-1 p-6">
            <h2 className="m-0 mb-4 text-[13.5px] font-semibold text-slate-900">
              Ay ay net ücret
            </h2>
            {!result ? (
              <Skeleton height="11rem" borderRadius="12px" />
            ) : (
              <>
                <div className="flex h-40 items-end gap-1.5 px-0.5">
                  {result.yearlySchedule.map((m) => {
                    const isSelected = m.month === result.selectedMonth;
                    const heightPct = Math.max(
                      32,
                      Math.round((m.netPayable / maxNetInYear) * 100),
                    );
                    const letter = m.monthName.charAt(0).toLocaleUpperCase("tr-TR");
                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={() => setReq((p) => ({ ...p, month: m.month }))}
                        title={`${m.monthName}: ${formatCurrency(m.netPayable, "TRY")} (Dilim %${Math.round(m.appliedTaxBracketRate * 100)})`}
                        className="flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 border-0 bg-transparent p-0"
                      >
                        <div
                          className={`w-full rounded-t-md transition-all duration-150 ${getBracketBarTone(
                            m.appliedTaxBracketRate,
                            isSelected,
                          )}`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span
                          className={`text-[11px] ${
                            isSelected
                              ? "font-bold text-slate-900"
                              : "text-slate-400"
                          }`}
                        >
                          {letter}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="m-0 mt-3 text-[11.5px] text-slate-400">
                  Tüm yıl aynı brüt ücret. Kümülatif matrah bir dilimi geçtiği
                  ay net düşer.
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HrPayrollSimulatorPage() {
  return (
    <PermissionGate permission={PERMISSIONS.HrPayrollSimulate} pageLevel>
      <SimulatorContent />
    </PermissionGate>
  );
}
