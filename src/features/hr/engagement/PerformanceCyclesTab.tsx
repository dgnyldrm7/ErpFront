"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Checkbox } from "primereact/checkbox";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { StatusTag } from "@/components/shared/StatusTag";
import {
  createHrPerformanceCycle,
  getHrPerformanceCycles,
} from "@/features/hr/engagement/api";
import { showApiErrorToast } from "@/lib/errors";
import { formatDate, fromApiDate, toApiDate } from "@/lib/formatters";
import type { HrPerformanceCycleDto } from "@/types/hr";

export function PerformanceCyclesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    year: 2026,
    startDate: "2026-01-01",
    endDate: "2026-06-30",
    isActive: true,
  });

  const cyclesQuery = useQuery({
    queryKey: ["hr", "engagement", "cycles"],
    queryFn: getHrPerformanceCycles,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrPerformanceCycle({
        ...form,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "engagement", "cycles"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Dönem Oluşturuldu",
        detail: "Performans dönemi kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const columns: ErpColumnDef<HrPerformanceCycleDto>[] = [
    { field: "code", header: "Kod", width: "10rem" },
    { field: "name", header: "Dönem Adı", width: "18rem" },
    { field: "year", header: "Yıl", align: "center" },
    {
      field: "startDate",
      header: "Başlangıç",
      body: (r) => formatDate(r.startDate),
    },
    {
      field: "endDate",
      header: "Bitiş",
      body: (r) => formatDate(r.endDate),
    },
    {
      field: "isActive",
      header: "Durum",
      align: "center",
      body: (r) => <StatusTag status={r.isActive ? "active" : "passive"} />,
    },
  ];

  if (cyclesQuery.isError) {
    return (
      <QueryErrorState
        error={cyclesQuery.error}
        entityName="Performans Dönemleri"
        onRetry={() => void cyclesQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ErpDataTable
        data={cyclesQuery.data ?? []}
        columns={columns}
        dataKey="id"
        loading={cyclesQuery.isLoading}
        exportFilename="ik-performans-donemleri"
        headerActions={
          canManage ? (
            <Button
              type="button"
              label="Yeni Dönem"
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
        title="Yeni Performans Dönemi"
        saving={createMutation.isPending}
        onSave={() => {
          if (!form.code.trim() || !form.name.trim()) {
            showGlobalToast({
              severity: "warn",
              summary: "Eksik Bilgi",
              detail: "Kod ve dönem adı zorunludur.",
              life: 2500,
            });
            return;
          }
          createMutation.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Kod" required>
            <InputText
              value={form.code}
              placeholder="PERF-2026-H1"
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
              className="w-full uppercase"
            />
          </FormField>
          <FormField label="Yıl">
            <InputNumber
              value={form.year}
              onValueChange={(e) =>
                setForm((p) => ({ ...p, year: e.value ?? 2026 }))
              }
              useGrouping={false}
              className="w-full"
            />
          </FormField>
          <FormField label="Dönem Adı" required className="sm:col-span-2">
            <InputText
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full"
            />
          </FormField>
          <FormField label="Başlangıç">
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
          <FormField label="Bitiş">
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
          <div className="flex items-center gap-2 sm:col-span-2">
            <Checkbox
              inputId="cyc-act"
              checked={form.isActive}
              onChange={(e) =>
                setForm((p) => ({ ...p, isActive: Boolean(e.checked) }))
              }
            />
            <label htmlFor="cyc-act" className="text-sm">Aktif</label>
          </div>
        </div>
      </DetailDrawer>
    </>
  );
}

