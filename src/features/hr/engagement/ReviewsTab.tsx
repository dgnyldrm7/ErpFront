"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { getHrEmployees } from "@/features/hr/employees/api";
import {
  createHrPerformanceReview,
  getHrPerformanceCycles,
  getHrPerformanceReviews,
} from "@/features/hr/engagement/api";
import { showApiErrorToast } from "@/lib/errors";
import {
  PERFORMANCE_REVIEW_STATUS_META,
  PERFORMANCE_REVIEW_STATUS_OPTIONS,
} from "@/lib/hrConstants";
import type {
  HrPerformanceReviewDto,
  PerformanceReviewStatus,
} from "@/types/hr";

export function ReviewsTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [employeeFilter, setEmployeeFilter] = useState<string | null>(null);
  const [cycleFilter, setCycleFilter] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    employeeId: "",
    cycleId: "",
    reviewerEmployeeId: null as string | null,
    selfRating: 4,
    managerRating: 4,
    overallRating: 4,
    positionResponsibilityEvaluation: "",
    managerEvaluationNotes: "",
    strengths: "",
    developmentNeeds: "",
    trainingNeeds: "",
    recommendedConditionsChange: "",
    status: "Completed" as PerformanceReviewStatus,
  });

  const employeesQuery = useQuery({
    queryKey: ["hr", "employees", "dropdown"],
    queryFn: () => getHrEmployees({ pageNumber: 1, pageSize: 200 }),
  });

  const cyclesQuery = useQuery({
    queryKey: ["hr", "engagement", "cycles"],
    queryFn: getHrPerformanceCycles,
  });

  const reviewsQuery = useQuery({
    queryKey: ["hr", "engagement", "reviews", { employeeFilter, cycleFilter }],
    queryFn: () =>
      getHrPerformanceReviews({
        employeeId: employeeFilter ?? undefined,
        cycleId: cycleFilter ?? undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrPerformanceReview({
        ...form,
        positionResponsibilityEvaluation:
          form.positionResponsibilityEvaluation.trim() || null,
        managerEvaluationNotes: form.managerEvaluationNotes.trim() || null,
        strengths: form.strengths.trim() || null,
        developmentNeeds: form.developmentNeeds.trim() || null,
        trainingNeeds: form.trainingNeeds.trim() || null,
        recommendedConditionsChange:
          form.recommendedConditionsChange.trim() || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "reviews"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Değerlendirme Kaydedildi",
        detail: "Performans değerlendirmesi oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const empOptions = (employeesQuery.data?.items ?? []).map((e) => ({
    label: `${e.employeeNumber} — ${e.fullName}`,
    value: e.id,
  }));

  const columns: ErpColumnDef<HrPerformanceReviewDto>[] = [
    { field: "employeeFullName", header: "Personel", width: "13rem" },
    { field: "cycleName", header: "Dönem" },
    { field: "selfRating", header: "Öz Puan", align: "center" },
    { field: "managerRating", header: "Yönetici Puan", align: "center" },
    {
      field: "overallRating",
      header: "Genel Puan",
      align: "center",
      body: (r) => (
        <span className="font-semibold text-blue-700">
          {r.overallRating ?? "-"}
        </span>
      ),
    },
    { field: "trainingNeeds", header: "Eğitim İhtiyacı" },
    {
      field: "status",
      header: "Durum",
      align: "center",
      body: (r) => (
        <Tag
          value={PERFORMANCE_REVIEW_STATUS_META[r.status].label}
          severity={PERFORMANCE_REVIEW_STATUS_META[r.status].severity}
        />
      ),
    },
  ];

  if (reviewsQuery.isError) {
    return (
      <QueryErrorState
        error={reviewsQuery.error}
        entityName="Değerlendirmeler"
        onRetry={() => void reviewsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={reviewsQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={reviewsQuery.isLoading}
        exportFilename="ik-performans-degerlendirmeleri"
        filterBar={
          <>
            <Dropdown
              value={employeeFilter}
              options={empOptions}
              onChange={(e) => setEmployeeFilter(e.value ?? null)}
              placeholder="Personel"
              filter
              showClear
              className="w-56"
            />
            <Dropdown
              value={cycleFilter}
              options={(cyclesQuery.data ?? []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
              onChange={(e) => setCycleFilter(e.value ?? null)}
              placeholder="Dönem"
              showClear
              className="w-56"
            />
          </>
        }
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Değerlendirme"
              icon="pi pi-plus"
              size="small"
              onClick={() => setCreateOpen(true)}
            />
          ) : null
        }
      />

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Performans Değerlendirmesi"
        widthClassName="w-full sm:w-[700px]"
        saving={createMutation.isPending}
        onSave={() => {
          if (!form.employeeId || !form.cycleId) {
            showGlobalToast({
              severity: "warn",
              summary: "Eksik Bilgi",
              detail: "Personel ve dönem seçimi zorunludur.",
              life: 2500,
            });
            return;
          }
          createMutation.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Personel" required>
            <Dropdown
              value={form.employeeId}
              options={empOptions}
              onChange={(e) =>
                setForm((p) => ({ ...p, employeeId: e.value ?? "" }))
              }
              filter
              className="w-full"
            />
          </FormField>
          <FormField label="Dönem" required>
            <Dropdown
              value={form.cycleId}
              options={(cyclesQuery.data ?? []).map((c) => ({
                label: c.name,
                value: c.id,
              }))}
              onChange={(e) =>
                setForm((p) => ({ ...p, cycleId: e.value ?? "" }))
              }
              className="w-full"
            />
          </FormField>
          <FormField label="Değerlendiren Yönetici">
            <Dropdown
              value={form.reviewerEmployeeId}
              options={empOptions}
              onChange={(e) =>
                setForm((p) => ({ ...p, reviewerEmployeeId: e.value ?? null }))
              }
              filter
              showClear
              className="w-full"
            />
          </FormField>
          <FormField label="Durum">
            <Dropdown
              value={form.status}
              options={PERFORMANCE_REVIEW_STATUS_OPTIONS}
              onChange={(e) => setForm((p) => ({ ...p, status: e.value }))}
              className="w-full"
            />
          </FormField>
          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <FormField label="Öz Puan (1-5)">
              <InputNumber
                value={form.selfRating}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, selfRating: e.value ?? 0 }))
                }
                min={0}
                max={5}
                minFractionDigits={1}
                className="w-full"
              />
            </FormField>
            <FormField label="Yönetici Puan">
              <InputNumber
                value={form.managerRating}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, managerRating: e.value ?? 0 }))
                }
                min={0}
                max={5}
                minFractionDigits={1}
                className="w-full"
              />
            </FormField>
            <FormField label="Genel Puan">
              <InputNumber
                value={form.overallRating}
                onValueChange={(e) =>
                  setForm((p) => ({ ...p, overallRating: e.value ?? 0 }))
                }
                min={0}
                max={5}
                minFractionDigits={1}
                className="w-full"
              />
            </FormField>
          </div>
          <FormField label="Güçlü Yönler" className="sm:col-span-2">
            <InputTextarea
              value={form.strengths}
              onChange={(e) =>
                setForm((p) => ({ ...p, strengths: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Gelişim Alanları" className="sm:col-span-2">
            <InputTextarea
              value={form.developmentNeeds}
              onChange={(e) =>
                setForm((p) => ({ ...p, developmentNeeds: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Eğitim İhtiyacı" className="sm:col-span-2">
            <InputTextarea
              value={form.trainingNeeds}
              onChange={(e) =>
                setForm((p) => ({ ...p, trainingNeeds: e.target.value }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
          <FormField label="Ücret / Kıdem Önerisi" className="sm:col-span-2">
            <InputTextarea
              value={form.recommendedConditionsChange}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  recommendedConditionsChange: e.target.value,
                }))
              }
              rows={2}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </>
  );
}

