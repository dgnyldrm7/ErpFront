"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createHrChecklistTemplate,
  getHrChecklistTemplates,
} from "@/features/hr/lifecycle/api";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import {
  CHECKLIST_PROCESS_LABELS,
  CHECKLIST_PROCESS_OPTIONS,
  RESPONSIBLE_TEAM_LABELS,
  RESPONSIBLE_TEAM_OPTIONS,
} from "@/lib/hrConstants";
import { hrChecklistTemplateSchema } from "@/lib/hrZod";
import { clearFieldError, validateFieldWithZod, validateWithZod } from "@/lib/zod";
import type {
  ChecklistProcessType,
  HrChecklistTemplateItemDto,
} from "@/types/hr";

const EMPTY_ITEM: HrChecklistTemplateItemDto = {
  sortOrder: 1,
  title: "",
  description: null,
  responsibleTeam: "Hr",
  isMandatory: true,
  dueOffsetDays: 0,
};

export function ChecklistTemplatesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [filterType, setFilterType] = useState<ChecklistProcessType | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    processType: "Onboarding" as ChecklistProcessType,
  });
  const [items, setItems] = useState<HrChecklistTemplateItemDto[]>([
    { ...EMPTY_ITEM },
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (errors[key] || errors._form) {
      const msg = validateFieldWithZod(hrChecklistTemplateSchema, { ...next, items }, key);
      setErrors((prev) => {
        const cleaned = clearFieldError(prev, key);
        return msg ? { ...cleaned, [key]: msg } : cleaned;
      });
    }
  };

  const templatesQuery = useQuery({
    queryKey: ["hr", "lifecycle", "templates", filterType ?? "all"],
    queryFn: () => getHrChecklistTemplates(filterType ?? undefined),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrChecklistTemplate({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        processType: form.processType,
        items: items.map((it, idx) => ({ ...it, sortOrder: idx + 1 })),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "lifecycle", "templates"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Şablon Kaydedildi",
        detail: "Kontrol listesi şablonu oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  if (templatesQuery.isError) {
    return (
      <QueryErrorState
        error={templatesQuery.error}
        entityName="Kontrol Listesi Şablonları"
        onRetry={() => void templatesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Dropdown
          value={filterType}
          options={CHECKLIST_PROCESS_OPTIONS}
          onChange={(e) => setFilterType(e.value ?? null)}
          placeholder="Tüm Süreçler"
          showClear
          className="w-60"
        />
        {canManage ? (
          <Button
            type="button"
            label="Yeni Şablon"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setForm({ code: "", name: "", processType: "Onboarding" });
              setItems([{ ...EMPTY_ITEM }]);
              setCreateOpen(true);
            }}
          />
        ) : null}
      </div>

      <div className="space-y-3">
        {(templatesQuery.data ?? []).map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-blue-700">
                {tpl.code}
              </span>
              <span className="text-sm font-semibold text-slate-900">
                {tpl.name}
              </span>
              <Tag
                value={CHECKLIST_PROCESS_LABELS[tpl.processType]}
                severity={tpl.processType === "Onboarding" ? "info" : "warning"}
              />
            </div>
            <ul className="m-0 mt-3 space-y-1.5 pl-0 list-none">
              {tpl.items.map((it, idx) => (
                <li
                  key={it.id ?? idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <span>
                    <strong className="mr-1.5 text-slate-400">
                      #{it.sortOrder}
                    </strong>
                    {it.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Tag
                      value={RESPONSIBLE_TEAM_LABELS[it.responsibleTeam]}
                      severity="secondary"
                      className="text-[10px]"
                    />
                    {it.isMandatory ? (
                      <Tag
                        value="Zorunlu"
                        severity="danger"
                        className="text-[10px]"
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni Kontrol Listesi Şablonu"
        widthClassName="w-full sm:w-[760px]"
        saving={createMutation.isPending}
        onSave={() => {
          const check = validateWithZod(hrChecklistTemplateSchema, { ...form, items });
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
            <FormField label="Kod" required error={errors.code} hint="En fazla 40 karakter.">
              <InputText
                value={form.code}
                onChange={(e) => updateField("code", e.target.value)}
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Süreç Türü">
              <Dropdown
                value={form.processType}
                options={CHECKLIST_PROCESS_OPTIONS}
                onChange={(e) =>
                  setForm((p) => ({ ...p, processType: e.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Şablon Adı" required error={errors.name}>
              <InputText
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                className="w-full"
              />
            </FormField>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Maddeler
              </span>
              <Button
                type="button"
                label="Madde Ekle"
                icon="pi pi-plus"
                size="small"
                text
                onClick={() =>
                  setItems((prev) => [
                    ...prev,
                    { ...EMPTY_ITEM, sortOrder: prev.length + 1 },
                  ])
                }
              />
            </div>
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
              >
                <div className="col-span-12 sm:col-span-5">
                  <InputText
                    value={it.title}
                    placeholder="Madde başlığı"
                    onChange={(e) => {
                      const val = e.target.value;
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, title: val } : x,
                        ),
                      );
                      setErrors((prev) =>
                        clearFieldError(prev, `items.${idx}.title`),
                      );
                    }}
                    className={`w-full text-xs ${errors[`items.${idx}.title`] ? "p-invalid" : ""}`}
                  />
                  {errors[`items.${idx}.title`] ? (
                    <small className="block text-[10px] font-medium text-red-600">
                      {errors[`items.${idx}.title`]}
                    </small>
                  ) : null}
                </div>
                <div className="col-span-6 sm:col-span-3">
                  <Dropdown
                    value={it.responsibleTeam}
                    options={RESPONSIBLE_TEAM_OPTIONS}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, responsibleTeam: e.value } : x,
                        ),
                      )
                    }
                    className="w-full text-xs"
                  />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <InputNumber
                    value={it.dueOffsetDays}
                    onValueChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, dueOffsetDays: e.value ?? 0 } : x,
                        ),
                      )
                    }
                    suffix=" g"
                    className="w-full"
                  />
                </div>
                <div className="col-span-2 flex items-center justify-center">
                  <Checkbox
                    checked={it.isMandatory}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, isMandatory: Boolean(e.checked) }
                            : x,
                        ),
                      )
                    }
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    text
                    severity="danger"
                    size="small"
                    disabled={items.length <= 1}
                    onClick={() =>
                      setItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}

