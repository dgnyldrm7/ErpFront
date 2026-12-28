"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import {
  HrKpiStrip,
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import type { HrKpiStripItem } from "@/components/hr/HrUiPrimitives";
import { useSmoothNavigate } from "@/components/layout/NavigationProgress";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createHrCandidate,
  getHrCandidates,
  getHrChecklistTemplates,
  getHrJobOpenings,
  hireHrCandidate,
  updateHrCandidateStage,
} from "@/features/hr/lifecycle/api";
import { CURRENCY_OPTIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import {
  CANDIDATE_STAGE_META,
  CANDIDATE_STAGE_OPTIONS,
  GENDER_OPTIONS,
  normalizeTrIban,
  SALARY_BASIS_OPTIONS,
} from "@/lib/hrConstants";
import { hrCandidateSchema, hrHireCandidateSchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  CandidateStage,
  Gender,
  HrCandidateApplicationDto,
  SalaryCalculationBasis,
} from "@/types/hr";

export function CandidatesTab({ canManage }: { canManage: boolean }) {
  const navigate = useSmoothNavigate();
  const queryClient = useQueryClient();
  const [jobOpeningFilter, setJobOpeningFilter] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<CandidateStage | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [stageTarget, setStageTarget] =
    useState<HrCandidateApplicationDto | null>(null);
  const [hireTarget, setHireTarget] =
    useState<HrCandidateApplicationDto | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    jobOpeningId: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    nationalIdNumber: "",
    dateOfBirth: null as string | null,
    qualificationsSummary: "",
  });

  const [stageForm, setStageForm] = useState({
    stage: "Interview" as CandidateStage,
    interviewNotes: "",
    agreedGrossSalary: null as number | null,
    agreedCurrency: "TRY",
    proposedStartDate: null as string | null,
    agreedConditionsNotes: "",
  });

  const [hireForm, setHireForm] = useState({
    employeeNumber: "",
    hireDate: toApiDate(new Date()) ?? "",
    dateOfBirth: null as string | null,
    gender: "Unspecified" as Gender,
    nationalIdNumber: "",
    iban: "",
    bankName: "",
    baseSalary: 50000,
    salaryCalculationBasis: "Gross" as SalaryCalculationBasis,
    onboardingChecklistTemplateId: null as string | null,
  });

  const openingsQuery = useQuery({
    queryKey: ["hr", "lifecycle", "job-openings", { statusFilter: null }],
    queryFn: () => getHrJobOpenings(),
  });

  const candidatesQuery = useQuery({
    queryKey: ["hr", "lifecycle", "candidates", { jobOpeningFilter, stageFilter }],
    queryFn: () =>
      getHrCandidates({
        jobOpeningId: jobOpeningFilter ?? undefined,
        stage: stageFilter ?? undefined,
      }),
  });

  const onboardingTemplatesQuery = useQuery({
    queryKey: ["hr", "lifecycle", "templates", "Onboarding"],
    queryFn: () => getHrChecklistTemplates("Onboarding"),
    enabled: Boolean(hireTarget),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrCandidate({
        ...form,
        phone: form.phone.trim() || null,
        nationalIdNumber: form.nationalIdNumber.trim() || null,
        qualificationsSummary: form.qualificationsSummary.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "lifecycle", "candidates"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Aday Eklendi",
        detail: "Aday başvurusu oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const stageMutation = useMutation({
    mutationFn: () =>
      updateHrCandidateStage(stageTarget!.id, {
        ...stageForm,
        interviewNotes: stageForm.interviewNotes.trim() || null,
        agreedConditionsNotes: stageForm.agreedConditionsNotes.trim() || null,
      }),
    onSuccess: () => {
      setStageTarget(null);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "lifecycle", "candidates"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Aşama Güncellendi",
        detail: "Aday süreci güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const hireMutation = useMutation({
    mutationFn: () =>
      hireHrCandidate(hireTarget!.id, {
        ...hireForm,
        employeeNumber: hireForm.employeeNumber.trim().toUpperCase(),
        nationalIdNumber: hireForm.nationalIdNumber.trim() || null,
        iban: normalizeTrIban(hireForm.iban) || null,
        bankName: hireForm.bankName.trim() || null,
      }),
    onSuccess: (res) => {
      setHireTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["hr", "lifecycle"] });
      void queryClient.invalidateQueries({ queryKey: ["hr", "employees"] });
      showGlobalToast({
        severity: "success",
        summary: "İşe Alım Tamamlandı",
        detail: `${res.employee.fullName} için özlük, sözleşme, izin ve onboarding oluşturuldu.`,
        life: 3500,
      });
      navigate(`/hr/employees/${res.employee.id}`, res.employee.fullName);
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const columns: ErpColumnDef<HrCandidateApplicationDto>[] = [
    {
      field: "firstName",
      header: "Aday",
      width: "13rem",
      body: (r) => r.fullName ?? `${r.firstName} ${r.lastName}`,
    },
    { field: "jobOpeningTitle", header: "İlan" },
    { field: "email", header: "E-posta" },
    {
      field: "agreedGrossSalary",
      header: "Teklif Ücreti",
      align: "right",
      body: (r) =>
        r.agreedGrossSalary
          ? formatCurrency(r.agreedGrossSalary, "TRY")
          : "-",
    },
    {
      field: "proposedStartDate",
      header: "Başlangıç",
      body: (r) => formatDate(r.proposedStartDate),
    },
    {
      field: "stage",
      header: "Aşama",
      align: "center",
      body: (r) => (
        <Tag
          value={CANDIDATE_STAGE_META[r.stage].label}
          severity={CANDIDATE_STAGE_META[r.stage].severity}
        />
      ),
    },
  ];

  const allCandidatesQuery = useQuery({
    queryKey: ["hr", "lifecycle", "candidates", { jobOpeningFilter, stageFilter: null }],
    queryFn: () =>
      getHrCandidates({
        jobOpeningId: jobOpeningFilter ?? undefined,
      }),
  });

  const stageProgressMap: Record<CandidateStage, number> = {
    Applied: 15,
    Screening: 32,
    Interview: 55,
    OfferSent: 76,
    OfferAccepted: 92,
    Hired: 100,
    Rejected: 0,
    Withdrawn: 0,
  };

  const funnelItems = useMemo<HrKpiStripItem[]>(() => {
    const all = allCandidatesQuery.data ?? [];
    return [
      {
        key: "Applied",
        label: "Başvurdu",
        value: all.filter((c) => c.stage === "Applied").length,
        icon: "pi pi-inbox",
        tone: "slate",
        onClick: () =>
          setStageFilter((prev) => (prev === "Applied" ? null : "Applied")),
      },
      {
        key: "Screening",
        label: "Ön eleme",
        value: all.filter((c) => c.stage === "Screening").length,
        icon: "pi pi-filter",
        tone: "violet",
        onClick: () =>
          setStageFilter((prev) => (prev === "Screening" ? null : "Screening")),
      },
      {
        key: "Interview",
        label: "Mülakat",
        value: all.filter((c) => c.stage === "Interview").length,
        icon: "pi pi-comments",
        tone: "sky",
        onClick: () =>
          setStageFilter((prev) => (prev === "Interview" ? null : "Interview")),
      },
      {
        key: "Offer",
        label: "Teklif",
        value: all.filter(
          (c) => c.stage === "OfferSent" || c.stage === "OfferAccepted",
        ).length,
        icon: "pi pi-envelope",
        tone: "amber",
        onClick: () =>
          setStageFilter((prev) =>
            prev === "OfferAccepted" ? null : "OfferAccepted",
          ),
      },
      {
        key: "Hired",
        label: "İşe alındı",
        value: all.filter((c) => c.stage === "Hired").length,
        icon: "pi pi-check-circle",
        tone: "emerald",
        onClick: () =>
          setStageFilter((prev) => (prev === "Hired" ? null : "Hired")),
      },
    ];
  }, [allCandidatesQuery.data]);

  const candidateList = candidatesQuery.data ?? [];
  const activeCandidate =
    candidateList.find((c) => c.id === selectedCandidateId) ??
    candidateList[0] ??
    null;

  if (candidatesQuery.isError) {
    return (
      <QueryErrorState
        error={candidatesQuery.error}
        entityName="Aday Başvuruları"
        onRetry={() => void candidatesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <div className="space-y-5">
        {/* Aşama Hunisi (Referans 8) */}
        <HrKpiStrip items={funnelItems} />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <ErpDataTable
              data={candidateList}
              columns={columns}
              dataKey="id"
              loading={candidatesQuery.isLoading}
              exportFilename="ik-adaylar"
              onRowClick={(row) => setSelectedCandidateId(row.id)}
              hasExternalFilters={Boolean(jobOpeningFilter || stageFilter)}
              onClearFilters={() => {
                setJobOpeningFilter(null);
                setStageFilter(null);
              }}
              filterBar={
                <>
                  <Dropdown
                    value={jobOpeningFilter}
                    options={(openingsQuery.data ?? []).map((j) => ({
                      label: `${j.openingCode} — ${j.title}`,
                      value: j.id,
                    }))}
                    onChange={(e) => setJobOpeningFilter(e.value ?? null)}
                    placeholder="İş İlanı"
                    showClear
                    className="w-56"
                  />
                  <Dropdown
                    value={stageFilter}
                    options={CANDIDATE_STAGE_OPTIONS}
                    onChange={(e) => setStageFilter(e.value ?? null)}
                    placeholder="Aşama"
                    showClear
                    className="w-40"
                  />
                </>
              }
              headerActions={
                canManage ? (
                  <Button
                    type="button"
                    label="Yeni Aday"
                    icon="pi pi-plus"
                    size="small"
                    onClick={() => {
                      setErrors({});
                      setCreateOpen(true);
                    }}
                  />
                ) : null
              }
              rowActions={(row) => (
                <>
                  {row.hiredEmployeeId ? (
                    <Button
                      type="button"
                      label="Profil 360"
                      text
                      size="small"
                      onClick={() =>
                        navigate(
                          `/hr/employees/${row.hiredEmployeeId}`,
                          row.fullName ?? `${row.firstName} ${row.lastName}`,
                        )
                      }
                    />
                  ) : canManage ? (
                    <>
                      <Button
                        type="button"
                        label="Aşama"
                        text
                        size="small"
                        onClick={() => {
                          setStageTarget(row);
                          setStageForm({
                            stage: row.stage,
                            interviewNotes: row.interviewNotes ?? "",
                            agreedGrossSalary: row.agreedGrossSalary,
                            agreedCurrency: row.agreedCurrency ?? "TRY",
                            proposedStartDate: row.proposedStartDate,
                            agreedConditionsNotes:
                              row.agreedConditionsNotes ?? "",
                          });
                        }}
                      />
                      {row.stage === "OfferAccepted" ? (
                        <Button
                          type="button"
                          label="İşe Al"
                          icon="pi pi-user-plus"
                          severity="success"
                          size="small"
                          onClick={() => {
                            setErrors({});
                            setHireTarget(row);
                            setHireForm({
                              employeeNumber: "",
                              hireDate:
                                row.proposedStartDate ??
                                (toApiDate(new Date()) ?? ""),
                              dateOfBirth: row.dateOfBirth,
                              gender: "Unspecified",
                              nationalIdNumber: row.nationalIdNumber ?? "",
                              iban: "",
                              bankName: "",
                              baseSalary: row.agreedGrossSalary ?? 50000,
                              salaryCalculationBasis: "Gross",
                              onboardingChecklistTemplateId: null,
                            });
                          }}
                        />
                      ) : null}
                    </>
                  ) : null}
                </>
              )}
            />
          </div>

          {/* Sağ Degrade Kenarlıklı Aday Değerlendirme Kartı (Referans 8) */}
          <div className="xl:col-span-5">
            {activeCandidate ? (
              <HrSpotlightCard
                icon="pi pi-star"
                title={`Değerlendirme kartı · ${activeCandidate.fullName ?? `${activeCandidate.firstName} ${activeCandidate.lastName}`}`}
                headerRight={
                  <HrPill
                    tone={
                      activeCandidate.stage === "Hired" ||
                      activeCandidate.stage === "OfferAccepted"
                        ? "emerald"
                        : activeCandidate.stage === "Rejected"
                          ? "rose"
                          : "amber"
                    }
                    size="xs"
                  >
                    {CANDIDATE_STAGE_META[activeCandidate.stage].label}
                  </HrPill>
                }
              >
                <div className="space-y-3.5 text-[13px]">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        Süreç ilerlemesi
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        %{stageProgressMap[activeCandidate.stage]}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${stageProgressMap[activeCandidate.stage]}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    <div className="flex items-center justify-between gap-2 py-2">
                      <span className="text-slate-500">İlan</span>
                      <span className="truncate font-medium text-slate-900">
                        {activeCandidate.jobOpeningTitle || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-2">
                      <span className="text-slate-500">E-posta</span>
                      <span className="truncate text-slate-800">
                        {activeCandidate.email}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-2">
                      <span className="text-slate-500">Teklif ücreti</span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {activeCandidate.agreedGrossSalary
                          ? formatCurrency(
                              activeCandidate.agreedGrossSalary,
                              "TRY",
                            )
                          : "Belirtilmedi"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-2">
                      <span className="text-slate-500">Önerilen başlangıç</span>
                      <span className="text-slate-800">
                        {formatDate(activeCandidate.proposedStartDate)}
                      </span>
                    </div>
                  </div>

                  {activeCandidate.qualificationsSummary ||
                  activeCandidate.interviewNotes ? (
                    <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                      {activeCandidate.interviewNotes ||
                        activeCandidate.qualificationsSummary}
                    </div>
                  ) : null}

                  <div>
                    <HrPill tone="sky" size="xs">
                      Teklif kabul → personel kaydı + sözleşme
                    </HrPill>
                  </div>

                  {activeCandidate.hiredEmployeeId ? (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        label="Profil 360 Aç"
                        icon="pi pi-arrow-right"
                        iconPos="right"
                        size="small"
                        onClick={() =>
                          navigate(
                            `/hr/employees/${activeCandidate.hiredEmployeeId}`,
                            activeCandidate.fullName ??
                              `${activeCandidate.firstName} ${activeCandidate.lastName}`,
                          )
                        }
                      />
                    </div>
                  ) : canManage ? (
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <Button
                        type="button"
                        label="Aşama Güncelle"
                        severity="secondary"
                        outlined
                        size="small"
                        onClick={() => {
                          setStageTarget(activeCandidate);
                          setStageForm({
                            stage: activeCandidate.stage,
                            interviewNotes: activeCandidate.interviewNotes ?? "",
                            agreedGrossSalary:
                              activeCandidate.agreedGrossSalary,
                            agreedCurrency:
                              activeCandidate.agreedCurrency ?? "TRY",
                            proposedStartDate:
                              activeCandidate.proposedStartDate,
                            agreedConditionsNotes:
                              activeCandidate.agreedConditionsNotes ?? "",
                          });
                        }}
                      />
                      {activeCandidate.stage === "OfferAccepted" ? (
                        <Button
                          type="button"
                          label="İşe Al"
                          icon="pi pi-user-plus"
                          size="small"
                          onClick={() => {
                            setErrors({});
                            setHireTarget(activeCandidate);
                            setHireForm({
                              employeeNumber: "",
                              hireDate:
                                activeCandidate.proposedStartDate ??
                                (toApiDate(new Date()) ?? ""),
                              dateOfBirth: activeCandidate.dateOfBirth,
                              gender: "Unspecified",
                              nationalIdNumber:
                                activeCandidate.nationalIdNumber ?? "",
                              iban: "",
                              bankName: "",
                              baseSalary:
                                activeCandidate.agreedGrossSalary ?? 50000,
                              salaryCalculationBasis: "Gross",
                              onboardingChecklistTemplateId: null,
                            });
                          }}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </HrSpotlightCard>
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center">
                <i className="pi pi-star mb-2 text-2xl text-slate-300" />
                <p className="m-0 text-sm text-slate-500">
                  Değerlendirme kartını görmek için listeden bir aday seçin.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Aday Başvurusu"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrCandidateSchema, form);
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
            label="İş İlanı"
            required
            error={errors.jobOpeningId}
            className="sm:col-span-2"
          >
            <Dropdown
              value={form.jobOpeningId}
              options={(openingsQuery.data ?? []).map((j) => ({
                label: `${j.openingCode} — ${j.title}`,
                value: j.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, jobOpeningId: e.value ?? "" }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Ad" required error={errors.firstName}>
            <InputText
              value={form.firstName}
              onChange={(e) =>
                setForm((p) => ({ ...p, firstName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Soyad" required error={errors.lastName}>
            <InputText
              value={form.lastName}
              onChange={(e) =>
                setForm((p) => ({ ...p, lastName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="E-posta" required error={errors.email}>
            <InputText
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Telefon">
            <InputText
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="TC Kimlik No">
            <InputText
              value={form.nationalIdNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, nationalIdNumber: e.target.value }))
              }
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
          <FormField label="Nitelik Özeti" className="sm:col-span-2">
            <InputTextarea
              value={form.qualificationsSummary}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  qualificationsSummary: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(stageTarget)}
        onHide={() => setStageTarget(null)}
        title="Aday Aşaması Güncelle"
        subtitle={
          stageTarget
            ? `${stageTarget.firstName} ${stageTarget.lastName}`
            : undefined
        }
        saving={stageMutation.isPending}
        onSave={() => stageMutation.mutate()}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Aşama" className="sm:col-span-2">
            <Dropdown
              value={stageForm.stage}
              options={CANDIDATE_STAGE_OPTIONS.filter(
                (o) => o.value !== "Hired",
              )}
              onChange={(e) => setStageForm((p) => ({ ...p, stage: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Anlaşılan Brüt Ücret">
            <InputNumber
              value={stageForm.agreedGrossSalary}
              onValueChange={(e) =>
                setStageForm((p) => ({
                  ...p,
                  agreedGrossSalary: e.value ?? null,
                }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Para Birimi">
            <Dropdown
              value={stageForm.agreedCurrency}
              options={CURRENCY_OPTIONS}
              onChange={(e) =>
                setStageForm((p) => ({ ...p, agreedCurrency: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Önerilen Başlangıç" className="sm:col-span-2">
            <Calendar
              value={fromApiDate(stageForm.proposedStartDate)}
              onChange={(e) =>
                setStageForm((p) => ({
                  ...p,
                  proposedStartDate: toApiDate(e.value as Date | null),
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              showButtonBar
              className="w-full"
            />
          </FormField>
          <FormField label="Mülakat Notları" className="sm:col-span-2">
            <InputTextarea
              value={stageForm.interviewNotes}
              onChange={(e) =>
                setStageForm((p) => ({ ...p, interviewNotes: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Anlaşılan Koşullar" className="sm:col-span-2">
            <InputTextarea
              value={stageForm.agreedConditionsNotes}
              onChange={(e) =>
                setStageForm((p) => ({
                  ...p,
                  agreedConditionsNotes: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      <DetailDrawer
        visible={Boolean(hireTarget)}
        onHide={() => setHireTarget(null)}
        title="Adayı İşe Al (Tek İşlemde)"
        subtitle="Personel özlük kaydı, ilk sözleşme, yıllık izin bakiyesi ve onboarding kontrol listesi oluşturulur."
        saveLabel="İşe Alımı Tamamla"
        saving={hireMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrHireCandidateSchema, hireForm);
          if (!check.success) {
            setErrors(check.fieldErrors);
            return;
          }
          setErrors({});
          hireMutation.mutate();
        }}
      >
        <FormErrorSummary errors={errors} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Sicil No" required error={errors.employeeNumber}>
            <InputText
              value={hireForm.employeeNumber}
              placeholder="PER-100"
              onChange={(e) =>
                setHireForm((p) => ({ ...p, employeeNumber: e.target.value }))
              }
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="İşe Başlama" required error={errors.hireDate}>
            <Calendar
              value={fromApiDate(hireForm.hireDate)}
              onChange={(e) =>
                setHireForm((p) => ({
                  ...p,
                  hireDate: toApiDate(e.value as Date | null) ?? "",
                }))
              }
              dateFormat="dd.mm.yy"
              showIcon
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç Ücreti" required error={errors.baseSalary}>
            <InputNumber
              value={hireForm.baseSalary}
              onValueChange={(e) =>
                setHireForm((p) => ({ ...p, baseSalary: e.value ?? 0 }))
              }
              minFractionDigits={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Hesaplama Esası">
            <Dropdown
              value={hireForm.salaryCalculationBasis}
              options={SALARY_BASIS_OPTIONS}
              onChange={(e) =>
                setHireForm((p) => ({ ...p, salaryCalculationBasis: e.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Cinsiyet">
            <Dropdown
              value={hireForm.gender}
              options={GENDER_OPTIONS}
              onChange={(e) => setHireForm((p) => ({ ...p, gender: e.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Banka Adı">
            <InputText
              value={hireForm.bankName}
              onChange={(e) =>
                setHireForm((p) => ({ ...p, bankName: e.target.value }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="IBAN (TR)" error={errors.iban} className="sm:col-span-2">
            <InputText
              value={hireForm.iban}
              placeholder="TR120006200000012345678901"
              onChange={(e) =>
                setHireForm((p) => ({ ...p, iban: e.target.value }))
              }
              className="w-full font-mono text-xs"
            />
          </FormField>
          <FormField label="Onboarding Şablonu" className="sm:col-span-2">
            <Dropdown
              value={hireForm.onboardingChecklistTemplateId}
              options={(onboardingTemplatesQuery.data ?? []).map((t) => ({
                label: t.name,
                value: t.id,
              }))}
              onChange={(e) =>
                setHireForm((p) => ({
                  ...p,
                  onboardingChecklistTemplateId: e.value ?? null,
                }))
              }
              showClear
              placeholder="Otomatik eşleştir"
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </>
  );
}

