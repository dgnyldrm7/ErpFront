"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { showGlobalToast } from "@/app/providers";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createHrLeavePolicy,
  getHrLeavePolicies,
} from "@/features/hr/leaves/api";
import { showApiErrorToast } from "@/lib/errors";
import type { HrLeavePolicyRuleDto } from "@/types/hr";

const NEW_RULE: HrLeavePolicyRuleDto = {
  ruleName: "",
  minSeniorityYears: 1,
  maxSeniorityYears: 5,
  minAge: null,
  maxAge: null,
  entitledDays: 14,
  minimumDaysFloor: null,
  priority: 1,
};

export function LeavePoliciesTab({ canManage }: { canManage: boolean }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    name: "",
    countryCode: "TR",
    description: "",
    isDefault: false,
  });
  const [rules, setRules] = useState<HrLeavePolicyRuleDto[]>([
    { ...NEW_RULE, ruleName: "1-5 Yıl Kıdem", entitledDays: 14, priority: 1 },
  ]);

  const policiesQuery = useQuery({
    queryKey: ["hr", "leaves", "policies"],
    queryFn: () => getHrLeavePolicies("TR"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHrLeavePolicy({
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        countryCode: form.countryCode.trim().toUpperCase(),
        description: form.description.trim() || null,
        isDefault: form.isDefault,
        rules,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void queryClient.invalidateQueries({
        queryKey: ["hr", "leaves", "policies"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Politika Oluşturuldu",
        detail: "Yeni izin politikası kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  if (policiesQuery.isError) {
    return (
      <QueryErrorState
        error={policiesQuery.error}
        entityName="İzin Politikaları"
        onRetry={() => void policiesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {canManage ? (
          <Button
            type="button"
            label="Yeni İzin Politikası"
            icon="pi pi-plus"
            size="small"
            onClick={() => setCreateOpen(true)}
          />
        ) : null}
      </div>

      <div className="space-y-3">
        {(policiesQuery.data ?? []).map((policy) => (
          <div
            key={policy.id}
            className="rounded-xl border border-slate-200 bg-slate-50/40 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-blue-700">
                  {policy.code}
                </span>
                <span className="text-sm font-semibold text-slate-900">
                  {policy.name}
                </span>
                <Tag value={policy.countryCode} severity="secondary" />
                {policy.isDefault ? (
                  <Tag value="Varsayılan" severity="success" />
                ) : null}
              </div>
            </div>
            {policy.description ? (
              <p className="m-0 mt-1 text-xs text-slate-500">
                {policy.description}
              </p>
            ) : null}
            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                    <th className="px-3 py-2">Kural</th>
                    <th className="px-3 py-2">Kıdem (Yıl)</th>
                    <th className="px-3 py-2">Yaş</th>
                    <th className="px-3 py-2 text-right">Hak Ediş</th>
                    <th className="px-3 py-2 text-right">Alt Sınır</th>
                    <th className="px-3 py-2 text-center">Öncelik</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {policy.rules.map((rule, i) => (
                    <tr key={rule.id ?? i}>
                      <td className="px-3 py-2 font-medium text-slate-800">
                        {rule.ruleName}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {rule.minSeniorityYears ?? "—"} –{" "}
                        {rule.maxSeniorityYears ?? "∞"}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {rule.minAge ?? "—"} – {rule.maxAge ?? "∞"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900">
                        {rule.entitledDays} gün
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600">
                        {rule.minimumDaysFloor
                          ? `${rule.minimumDaysFloor} gün`
                          : "-"}
                      </td>
                      <td className="px-3 py-2 text-center text-slate-500">
                        {rule.priority}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <DetailDrawer
        visible={createOpen}
        onHide={() => setCreateOpen(false)}
        title="Yeni İzin Politikası"
        widthClassName="w-full sm:w-[760px]"
        saving={createMutation.isPending}
        onSave={() => {
          if (!form.code.trim() || !form.name.trim()) {
            showGlobalToast({
              severity: "warn",
              summary: "Eksik Bilgi",
              detail: "Kod ve ad zorunludur.",
              life: 2500,
            });
            return;
          }
          createMutation.mutate();
        }}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Kod" required>
              <InputText
                value={form.code}
                onChange={(e) =>
                  setForm((p) => ({ ...p, code: e.target.value }))
                }
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Ad" required className="sm:col-span-2">
              <InputText
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                className="w-full"
              />
            </FormField>
            <FormField label="Ülke Kodu">
              <InputText
                value={form.countryCode}
                maxLength={2}
                onChange={(e) =>
                  setForm((p) => ({ ...p, countryCode: e.target.value }))
                }
                className="w-full uppercase"
              />
            </FormField>
            <FormField label="Açıklama" className="sm:col-span-2">
              <InputTextarea
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                rows={1}
                className="w-full"
              />
            </FormField>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              inputId="lp-def"
              checked={form.isDefault}
              onChange={(e) =>
                setForm((p) => ({ ...p, isDefault: Boolean(e.checked) }))
              }
            />
            <label htmlFor="lp-def" className="text-sm">Varsayılan politika</label>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Kurallar
              </span>
              <Button
                type="button"
                label="Kural Ekle"
                icon="pi pi-plus"
                size="small"
                text
                onClick={() =>
                  setRules((prev) => [
                    ...prev,
                    { ...NEW_RULE, priority: prev.length + 1 },
                  ])
                }
              />
            </div>

            {rules.map((r, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5"
              >
                <div className="col-span-12 sm:col-span-3">
                  <label className="text-[10px] text-slate-500">Kural Adı</label>
                  <InputText
                    value={r.ruleName}
                    onChange={(e) =>
                      setRules((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, ruleName: e.target.value } : x,
                        ),
                      )
                    }
                    className="w-full text-xs"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="text-[10px] text-slate-500">Min Kıdem</label>
                  <InputNumber
                    value={r.minSeniorityYears}
                    onValueChange={(e) =>
                      setRules((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, minSeniorityYears: e.value ?? null }
                            : x,
                        ),
                      )
                    }
                    className="w-full"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="text-[10px] text-slate-500">Min Yaş</label>
                  <InputNumber
                    value={r.minAge}
                    onValueChange={(e) =>
                      setRules((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, minAge: e.value ?? null } : x,
                        ),
                      )
                    }
                    className="w-full"
                  />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="text-[10px] text-slate-500">Gün</label>
                  <InputNumber
                    value={r.entitledDays}
                    onValueChange={(e) =>
                      setRules((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, entitledDays: e.value ?? 0 }
                            : x,
                        ),
                      )
                    }
                    className="w-full"
                  />
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <label className="text-[10px] text-slate-500">Alt Sınır</label>
                  <InputNumber
                    value={r.minimumDaysFloor}
                    onValueChange={(e) =>
                      setRules((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? { ...x, minimumDaysFloor: e.value ?? null }
                            : x,
                        ),
                      )
                    }
                    className="w-full"
                  />
                </div>
                <div className="col-span-6 flex justify-end sm:col-span-1">
                  <Button
                    type="button"
                    icon="pi pi-trash"
                    text
                    severity="danger"
                    size="small"
                    disabled={rules.length <= 1}
                    onClick={() =>
                      setRules((prev) => prev.filter((_, i) => i !== idx))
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

