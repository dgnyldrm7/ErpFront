"use client";

import { useState } from "react";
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
  HrKpiStrip,
  HrPill,
  HrSpotlightCard,
} from "@/components/hr/HrUiPrimitives";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createHrSurvey,
  getHrSurveyAnalytics,
  getHrSurveys,
  submitHrSurveyResponse,
} from "@/features/hr/engagement/api";
import { isSurveyQuestionVisible } from "@/features/hr/engagement/surveyUtils";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import {
  formatDate,
  formatNumber,
  formatPercent,
  fromApiDate,
  toApiDate,
} from "@/lib/formatters";
import {
  SURVEY_CONDITION_OPERATOR_OPTIONS,
  SURVEY_QUESTION_TYPE_OPTIONS,
  SURVEY_STATUS_META,
  SURVEY_STATUS_OPTIONS,
  SURVEY_TYPE_LABELS,
  SURVEY_TYPE_OPTIONS,
} from "@/lib/hrConstants";
import { hrSurveySchema } from "@/lib/hrZod";
import { validateWithZod } from "@/lib/zod";
import type {
  CreateHrSurveyQuestionRequest,
  HrSurveyAnswerInput,
  HrSurveyDto,
  SurveyConditionOperator,
  SurveyQuestionType,
  SurveyStatus,
  SurveyType,
} from "@/types/hr";

const EMPTY_Q: CreateHrSurveyQuestionRequest = {
  sortOrder: 1,
  text: "",
  questionType: "Nps0To10",
  isRequired: true,
  options: null,
  conditionQuestionSortOrder: null,
  conditionOperator: null,
  conditionValue: null,
};

export function SurveysTab({
  canManage,
  canRespond,
  canAnalytics,
}: {
  canManage: boolean;
  canRespond: boolean;
  canAnalytics: boolean;
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<SurveyStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [responding, setResponding] = useState<HrSurveyDto | null>(null);
  const [analyticsSurveyId, setAnalyticsSurveyId] = useState<string | null>(
    null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Create form
  const [form, setForm] = useState({
    code: "",
    title: "",
    description: "",
    surveyType: "ENps" as SurveyType,
    isAnonymous: true,
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    status: "Active" as SurveyStatus,
  });
  const [questions, setQuestions] = useState<CreateHrSurveyQuestionRequest[]>([
    {
      ...EMPTY_Q,
      sortOrder: 1,
      text: "Şirketimizi çalışmak için tavsiye eder misiniz? (0-10)",
    },
    {
      sortOrder: 2,
      text: "Düşük puanın temel sebebi nedir?",
      questionType: "OpenText",
      isRequired: true,
      options: null,
      conditionQuestionSortOrder: 1,
      conditionOperator: "LessThanOrEqual",
      conditionValue: "6",
    },
  ]);

  // Respond state
  const [answers, setAnswers] = useState<Record<string, HrSurveyAnswerInput>>(
    {},
  );

  const surveysQuery = useQuery({
    queryKey: ["hr", "engagement", "surveys", { statusFilter }],
    queryFn: () => getHrSurveys(statusFilter ?? undefined),
  });

  const analyticsQuery = useQuery({
    queryKey: ["hr", "engagement", "surveys", analyticsSurveyId, "analytics"],
    queryFn: () => getHrSurveyAnalytics(analyticsSurveyId!),
    enabled: Boolean(analyticsSurveyId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrSurvey({
        ...form,
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description.trim() || null,
        questions: questions.map((q, idx) => ({
          ...q,
          sortOrder: idx + 1,
        })),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "surveys"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Anket Oluşturuldu",
        detail: "Yeni anket kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const respondMutation = useMutation({
    mutationFn: () => {
      const visibleAnswers = responding!.questions
        .filter((q) =>
          isSurveyQuestionVisible(q, responding!.questions, answers),
        )
        .map((q) => answers[q.id])
        .filter((a): a is HrSurveyAnswerInput => Boolean(a));

      return submitHrSurveyResponse(responding!.id, {
        employeeId: null,
        answers: visibleAnswers,
      });
    },
    onSuccess: () => {
      setResponding(null);
      setAnswers({});
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "surveys"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Yanıtınız Kaydedildi",
        detail: "Katılımınız için teşekkür ederiz.",
        life: 3000,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrSurveyDto>[] = [
    { field: "code", header: "Kod", width: "9rem" },
    { field: "title", header: "Anket Başlığı", width: "16rem" },
    {
      field: "surveyType",
      header: "Tür",
      body: (r) => SURVEY_TYPE_LABELS[r.surveyType],
    },
    {
      field: "isAnonymous",
      header: "Anonimlik",
      align: "center",
      body: (r) => (
        <Tag
          value={r.isAnonymous ? "Anonim" : "Açık"}
          severity={r.isAnonymous ? "info" : "secondary"}
        />
      ),
    },
    {
      field: "endDate",
      header: "Bitiş",
      body: (r) => formatDate(r.endDate),
    },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={SURVEY_STATUS_META[r.status].label}
          severity={SURVEY_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (surveysQuery.isError) {
    return (
      <QueryErrorState
        error={surveysQuery.error}
        entityName="Anketler"
        onRetry={() => void surveysQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={surveysQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={surveysQuery.isLoading}
        exportFilename="ik-anketler"
        filterBar={
          <Dropdown
            value={statusFilter}
            options={SURVEY_STATUS_OPTIONS}
            onChange={(e) => setStatusFilter(e.value ?? null)}
            placeholder="Durum"
            showClear
            className="w-44"
          />
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Anket"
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
            {canRespond && row.status === "Active" ? (
              <Button
                type="button"
                label="Yanıtla"
                icon="pi pi-send"
                size="small"
                text
                onClick={() => {
                  setAnswers({});
                  setResponding(row);
                }}
              />
            ) : null}
            {canAnalytics ? (
              <Button
                type="button"
                icon="pi pi-chart-bar"
                tooltip="eNPS Analitiği"
                text
                rounded
                size="small"
                onClick={() => setAnalyticsSurveyId(row.id)}
              />
            ) : null}
          </>
        )}
      />

      {/* Yeni Anket */}
      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Anket (Koşullu Sorulu)"
        widthClassName="w-full sm:w-[820px]"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrSurveySchema, form);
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Kod" required error={errors.code}>
              <InputText
                value={form.code}
                placeholder="ENPS-2026-Q1"
                onChange={(e) =>
                  setForm((p) => ({ ...p, code: e.target.value }))
                }
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Tür">
              <Dropdown
                value={form.surveyType}
                options={SURVEY_TYPE_OPTIONS}
                onChange={(e) =>
                  setForm((p) => ({ ...p, surveyType: e.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Durum">
              <Dropdown
                value={form.status}
                options={SURVEY_STATUS_OPTIONS}
                onChange={(e) => setForm((p) => ({ ...p, status: e.value }))}
                className="w-full"
              />
            </FormField>
            <FormField
              label="Başlık"
              required
              error={errors.title}
              className="sm:col-span-3"
            >
              <InputText
                value={form.title}
                onChange={(e) =>
                  setForm((p) => ({ ...p, title: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Başlangıç" required error={errors.startDate}>
              <Calendar
                value={fromApiDate(form.startDate)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    startDate: toApiDate(e.value as Date | null) ?? "",
                  }))
                }
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
            <FormField label="Bitiş" required error={errors.endDate}>
              <Calendar
                value={fromApiDate(form.endDate)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    endDate: toApiDate(e.value as Date | null) ?? "",
                  }))
                }
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
            <div className="flex items-end gap-2 pb-2">
              <Checkbox
                inputId="srv-anon"
                checked={form.isAnonymous}
                onChange={(e) =>
                  setForm((p) => ({ ...p, isAnonymous: Boolean(e.checked) }))
                }
              />
              <label htmlFor="srv-anon" className="text-sm">
                Anonim (SHA-256 tek oy)
              </label>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Sorular
              </span>
              <Button
                type="button"
                label="Soru Ekle"
                icon="pi pi-plus"
                size="small"
                text
                onClick={() =>
                  setQuestions((prev) => [
                    ...prev,
                    { ...EMPTY_Q, sortOrder: prev.length + 1 },
                  ])
                }
              />
            </div>

            {questions.map((q, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Soru #{idx + 1}
                  </span>
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    text
                    severity="danger"
                    size="small"
                    disabled={questions.length <= 1}
                    onClick={() =>
                      setQuestions((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                </div>
                <InputText
                  value={q.text}
                  placeholder="Soru metni"
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, text: e.target.value } : x,
                      ),
                    )
                  }
                  className="w-full text-sm"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <Dropdown
                    value={q.questionType}
                    options={SURVEY_QUESTION_TYPE_OPTIONS}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                questionType: e.value as SurveyQuestionType,
                              }
                            : x,
                        ),
                      )
                    }
                    className="w-full text-xs"
                  />
                  <InputNumber
                    value={q.conditionQuestionSortOrder}
                    placeholder="Koşul Soru #"
                    onValueChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                conditionQuestionSortOrder: e.value ?? null,
                              }
                            : x,
                        ),
                      )
                    }
                    className="w-full"
                  />
                  <Dropdown
                    value={q.conditionOperator}
                    options={SURVEY_CONDITION_OPERATOR_OPTIONS}
                    placeholder="Operatör"
                    showClear
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                conditionOperator:
                                  (e.value as SurveyConditionOperator | null) ??
                                  null,
                              }
                            : x,
                        ),
                      )
                    }
                    className="w-full text-xs"
                  />
                  <InputText
                    value={q.conditionValue ?? ""}
                    placeholder="Koşul Değeri"
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, conditionValue: e.target.value || null }
                            : x,
                        ),
                      )
                    }
                    className="w-full text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </DetailDrawer>

      {/* Anketi Yanıtla */}
      <DetailDrawer
        visible={Boolean(responding)}
        onHide={() => setResponding(null)}
        title={responding?.title ?? "Anket Yanıtla"}
        subtitle={
          responding?.isAnonymous
            ? "Bu anket anonimdir. Kimliğiniz yanıtlarla ilişkilendirilmez; yalnızca departman kırılımı tutulur."
            : undefined
        }
        saveLabel="Yanıtları Gönder"
        saving={respondMutation.isPending}
        onSave={() => respondMutation.mutate()}
      >
        {responding ? (
          <div className="space-y-5">
            {responding.isAnonymous ? (
              <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                <i className="pi pi-shield mr-1.5" />
                Anonim katılım koruması aktif (SHA-256 ile mükerrer oy
                engellenir).
              </div>
            ) : null}

            {responding.questions.map((q) => {
              const visible = isSurveyQuestionVisible(
                q,
                responding.questions,
                answers,
              );
              if (!visible) return null;
              const current = answers[q.id];

              return (
                <FormField
                  key={q.id}
                  label={`${q.sortOrder}. ${q.text}`}
                  required={q.isRequired}
                >
                  {q.questionType === "Nps0To10" ? (
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: 11 }).map((_, score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                questionId: q.id,
                                numericValue: score,
                              },
                            }))
                          }
                          className={`h-9 w-9 cursor-pointer rounded-lg border text-sm font-semibold transition-colors ${
                            current?.numericValue === score
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  ) : q.questionType === "Scale1To5" ? (
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: {
                                questionId: q.id,
                                numericValue: score,
                              },
                            }))
                          }
                          className={`h-10 w-10 cursor-pointer rounded-lg border text-sm font-semibold transition-colors ${
                            current?.numericValue === score
                              ? "border-blue-600 bg-blue-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <InputTextarea
                      value={current?.answerText ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: {
                            questionId: q.id,
                            answerText: e.target.value,
                          },
                        }))
                      }
                      rows={3}
                      className="w-full"
                    />
                  )}
                </FormField>
              );
            })}
          </div>
        ) : null}
      </DetailDrawer>

      {/* eNPS Analitiği */}
      <DetailDrawer
        visible={Boolean(analyticsSurveyId)}
        onHide={() => setAnalyticsSurveyId(null)}
        title={analyticsQuery.data?.surveyTitle ?? "Anket & eNPS Analitiği"}
        widthClassName="w-full sm:w-[860px]"
      >
        {analyticsQuery.data ? (
          <div className="space-y-5">
            <HrKpiStrip
              items={[
                {
                  key: "enps",
                  label: "Genel eNPS",
                  value:
                    analyticsQuery.data.overallEnpsScore !== null
                      ? `${analyticsQuery.data.overallEnpsScore > 0 ? "+" : ""}${formatNumber(analyticsQuery.data.overallEnpsScore, 1)}`
                      : "-",
                  icon: "pi pi-heart",
                  tone: "emerald",
                },
                {
                  key: "responses",
                  label: "Toplam yanıt",
                  value: analyticsQuery.data.totalResponses,
                  icon: "pi pi-users",
                  tone: "sky",
                },
                {
                  key: "turnover",
                  label: "Devir oranı",
                  value: formatPercent(
                    analyticsQuery.data.turnoverRatePercent,
                    1,
                  ),
                  icon: "pi pi-refresh",
                  tone: "amber",
                },
                {
                  key: "absent",
                  label: "Devamsızlık",
                  value: formatPercent(
                    analyticsQuery.data.absenteeismRatePercent,
                    1,
                  ),
                  icon: "pi pi-calendar-times",
                  tone: "violet",
                },
              ]}
            />

            <HrSpotlightCard
              icon="pi pi-chart-bar"
              title="Bağlılık dağılımı"
              headerRight={
                analyticsQuery.data.isAnonymous ? (
                  <HrPill tone="sky" size="xs" icon="pi pi-shield">
                    Anonim
                  </HrPill>
                ) : null
              }
            >
              {(() => {
                const total = Math.max(
                  1,
                  analyticsQuery.data.promoters +
                    analyticsQuery.data.passives +
                    analyticsQuery.data.detractors,
                );
                const pPct = Math.round(
                  (analyticsQuery.data.promoters / total) * 100,
                );
                const paPct = Math.round(
                  (analyticsQuery.data.passives / total) * 100,
                );
                const dPct = Math.max(0, 100 - pPct - paPct);
                return (
                  <div className="space-y-3">
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${pPct}%` }}
                      />
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${paPct}%` }}
                      />
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${dPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <HrPill tone="emerald" size="xs">
                        Destekçiler (9–10): {analyticsQuery.data.promoters} (%{pPct})
                      </HrPill>
                      <HrPill tone="amber" size="xs">
                        Pasifler (7–8): {analyticsQuery.data.passives} (%{paPct})
                      </HrPill>
                      <HrPill tone="rose" size="xs">
                        Eleştirenler (0–6): {analyticsQuery.data.detractors} (%{dPct})
                      </HrPill>
                    </div>
                  </div>
                );
              })()}
            </HrSpotlightCard>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                    <th className="px-4 py-2.5">Departman</th>
                    <th className="px-3 py-2.5 text-right">Yanıt</th>
                    <th className="px-3 py-2.5 text-right">Destekçi</th>
                    <th className="px-3 py-2.5 text-right">Pasif</th>
                    <th className="px-3 py-2.5 text-right">Eleştiren</th>
                    <th className="px-4 py-2.5 text-right">eNPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analyticsQuery.data.departmentBreakdown.map((d) => (
                    <tr
                      key={d.departmentId ?? d.departmentName}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {d.departmentName}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums">
                        {d.responseCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-emerald-700 tabular-nums">
                        {d.promoterCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-amber-700 tabular-nums">
                        {d.passiveCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-rose-700 tabular-nums">
                        {d.detractorCount}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <HrPill
                          tone={
                            d.enpsScore >= 30
                              ? "emerald"
                              : d.enpsScore >= 0
                                ? "sky"
                                : "rose"
                          }
                          size="xs"
                        >
                          {d.enpsScore > 0 ? "+" : ""}
                          {formatNumber(d.enpsScore, 1)}
                        </HrPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </DetailDrawer>
    </>
  );
}

