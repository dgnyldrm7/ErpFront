"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { Skeleton } from "primereact/skeleton";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createRole,
  deleteRole,
  getPermissions,
  getRoles,
  updateRolePermissions,
} from "@/features/admin/api";
import { useAuth } from "@/features/auth/AuthContext";
import { PERMISSIONS } from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { createRoleSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type { PermissionDefinitionDto, RoleDto } from "@/types/api";

function RolesContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.RolesManage);

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [draftPerms, setDraftPerms] = useState<string[] | null>(null);
  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [roleError, setRoleError] = useState<string | undefined>(undefined);

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: getRoles,
  });

  const permsQuery = useQuery({
    queryKey: ["admin", "permissions"],
    queryFn: getPermissions,
  });

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const selectedRole: RoleDto | null = useMemo(() => {
    if (roles.length === 0) return null;
    if (selectedRoleId) {
      return roles.find((r) => r.id === selectedRoleId) ?? roles[0];
    }
    return roles[0];
  }, [roles, selectedRoleId]);

  const activePermissions = draftPerms ?? selectedRole?.permissions ?? [];

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionDefinitionDto[]>();
    for (const perm of permsQuery.data ?? []) {
      const list = groups.get(perm.module) ?? [];
      list.push(perm);
      groups.set(perm.module, list);
    }
    return Array.from(groups.entries());
  }, [permsQuery.data]);

  const createMutation = useMutation({
    mutationFn: (name: string) => createRole({ name, permissions: [] }),
    onSuccess: (created) => {
      setNewRoleOpen(false);
      setNewRoleName("");
      setSelectedRoleId(created.id);
      setDraftPerms(created.permissions);
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      showGlobalToast({
        severity: "success",
        summary: "Rol Oluşturuldu",
        detail: `${created.name} rolü eklendi.`,
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      const mapped = mapValidationErrors(apiErr);
      setRoleError(mapped.name ?? mapped._form ?? apiErr.detail);
    },
  });

  const savePermsMutation = useMutation({
    mutationFn: (payload: { roleId: string; permissions: string[] }) =>
      updateRolePermissions(payload.roleId, {
        permissions: payload.permissions,
      }),
    onSuccess: (updated) => {
      setDraftPerms(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      showGlobalToast({
        severity: "success",
        summary: "Yetkiler Kaydedildi",
        detail: `${updated.name} rolünün yetkileri güncellendi.`,
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      setSelectedRoleId(null);
      setDraftPerms(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "roles"] });
      showGlobalToast({
        severity: "success",
        summary: "Rol Silindi",
        detail: "Rol başarıyla kaldırıldı.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const togglePermission = (code: string) => {
    const base = new Set(activePermissions);
    if (base.has(code)) base.delete(code);
    else base.add(code);
    setDraftPerms(Array.from(base));
  };

  const toggleModule = (perms: PermissionDefinitionDto[]) => {
    const codes = perms.map((p) => p.code);
    const allSelected = codes.every((c) => activePermissions.includes(c));
    const base = new Set(activePermissions);
    if (allSelected) {
      codes.forEach((c) => base.delete(c));
    } else {
      codes.forEach((c) => base.add(c));
    }
    setDraftPerms(Array.from(base));
  };

  const handleCreateRole = () => {
    const val = validateWithZod(createRoleSchema, { name: newRoleName });
    if (!val.success) {
      setRoleError(val.fieldErrors.name);
      return;
    }
    setRoleError(undefined);
    createMutation.mutate(val.data.name);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Roller &amp; Yetki Matrisi
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Dinamik rol tanımları ve modül bazlı yetki kodlarını yapılandırın.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni Rol"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setNewRoleName("");
              setRoleError(undefined);
              setNewRoleOpen(true);
            }}
          />
        ) : null}
      </div>

      {(rolesQuery.isError && !rolesQuery.data) ||
      (permsQuery.isError && !permsQuery.data) ? (
        <QueryErrorState
          error={rolesQuery.error ?? permsQuery.error}
          entityName="Roller & Yetkiler"
          onRetry={() => {
            void rolesQuery.refetch();
            void permsQuery.refetch();
          }}
          retrying={rolesQuery.isFetching || permsQuery.isFetching}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sol Rol Listesi */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
          <h2 className="m-0 mb-3 text-sm font-semibold text-slate-800">
            Roller ({roles.length})
          </h2>
          {rolesQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton height="3rem" />
              <Skeleton height="3rem" />
              <Skeleton height="3rem" />
            </div>
          ) : (
            <div className="space-y-2">
              {roles.map((role) => {
                const isSelected = selectedRole?.id === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      setDraftPerms(null);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? "border-blue-500 bg-blue-50 text-blue-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {role.name}
                      </span>
                      <span className="text-[11px] opacity-75 tabular-nums">
                        {role.permissions.length} yetki
                      </span>
                    </div>
                    {role.name === "Admin" ? (
                      <Tag value="Sistem" severity="danger" className="text-[10px]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sağ Yetki Matrisi */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          {selectedRole ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="m-0 text-base font-semibold text-slate-900">
                    {selectedRole.name} Yetkileri
                  </h2>
                  <p className="m-0 mt-0.5 text-xs text-slate-500">
                    Seçili: <strong>{activePermissions.length}</strong> /{" "}
                    {permsQuery.data?.length ?? 0} yetki kodu
                  </p>
                </div>

                {canManage ? (
                  <div className="flex items-center gap-2">
                    {selectedRole.name !== "Admin" ? (
                      <Button
                        type="button"
                        label="Rolü Sil"
                        icon="pi pi-trash"
                        severity="danger"
                        outlined
                        size="small"
                        onClick={() =>
                          confirmDialog({
                            header: "Rol Silme Onayı",
                            message: `"${selectedRole.name}" rolünü silmek istediğinize emin misiniz?`,
                            acceptLabel: "Evet, Sil",
                            rejectLabel: "Vazgeç",
                            acceptClassName: "p-button-danger",
                            accept: () => deleteMutation.mutate(selectedRole.id),
                          })
                        }
                      />
                    ) : null}
                    <Button
                      type="button"
                      label="Yetkileri Kaydet"
                      icon="pi pi-check"
                      size="small"
                      disabled={draftPerms === null}
                      loading={savePermsMutation.isPending}
                      onClick={() =>
                        savePermsMutation.mutate({
                          roleId: selectedRole.id,
                          permissions: activePermissions,
                        })
                      }
                    />
                  </div>
                ) : null}
              </div>

              {permsQuery.isLoading ? (
                <Skeleton height="16rem" />
              ) : (
                <div className="space-y-4">
                  {groupedPermissions.map(([moduleName, perms]) => {
                    const allSelected = perms.every((p) =>
                      activePermissions.includes(p.code),
                    );
                    return (
                      <div
                        key={moduleName}
                        className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                            {moduleName}
                          </span>
                          {canManage ? (
                            <button
                              type="button"
                              onClick={() => toggleModule(perms)}
                              className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-blue-600 hover:underline"
                            >
                              {allSelected
                                ? "Modülü Kaldır"
                                : "Tümünü Seç"}
                            </button>
                          ) : null}
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {perms.map((perm) => {
                            const checked = activePermissions.includes(
                              perm.code,
                            );
                            return (
                              <label
                                key={perm.code}
                                className={`flex items-start gap-2.5 rounded-lg border bg-white p-2.5 ${
                                  canManage ? "cursor-pointer" : "cursor-default"
                                } ${checked ? "border-blue-300" : "border-slate-200"}`}
                              >
                                <Checkbox
                                  checked={checked}
                                  disabled={!canManage}
                                  onChange={() => togglePermission(perm.code)}
                                  className="mt-0.5"
                                />
                                <div className="min-w-0">
                                  <span className="block font-mono text-[11px] font-semibold text-slate-800">
                                    {perm.code}
                                  </span>
                                  <span className="block text-[11px] text-slate-500">
                                    {perm.description}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Düzenlemek için soldan bir rol seçin.
            </p>
          )}
        </div>
      </div>
      )}

      <Dialog
        header="Yeni Rol Oluştur"
        visible={newRoleOpen}
        onHide={() => setNewRoleOpen(false)}
        draggable={false}
        className="w-[92vw] max-w-md"
      >
        <div className="space-y-4 pt-1">
          <FormField
            label="Rol Adı"
            htmlFor="nr-name"
            required
            error={roleError}
          >
            <InputText
              id="nr-name"
              value={newRoleName}
              onChange={(e) => {
                setNewRoleName(e.target.value);
                if (roleError) setRoleError("");
              }}
              placeholder="Örn: WarehouseLead"
              className="w-full"
            />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              type="button"
              label="İptal"
              severity="secondary"
              outlined
              size="small"
              onClick={() => setNewRoleOpen(false)}
            />
            <Button
              type="button"
              label="Oluştur"
              icon="pi pi-check"
              size="small"
              loading={createMutation.isPending}
              onClick={handleCreateRole}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

export default function RolesPage() {
  return (
    <PermissionGate permission={PERMISSIONS.RolesView} pageLevel>
      <RolesContent />
    </PermissionGate>
  );
}

