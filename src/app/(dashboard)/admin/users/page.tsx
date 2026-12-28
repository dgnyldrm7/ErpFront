"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { MultiSelect } from "primereact/multiselect";
import { Password } from "primereact/password";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  createUser,
  deleteUser,
  getRoles,
  getUsers,
  updateUser,
} from "@/features/admin/api";
import { useAuth } from "@/features/auth/AuthContext";
import { PERMISSIONS } from "@/lib/constants";
import { extractApiError, mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import { createUserSchema, updateUserSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type { UserListDto } from "@/types/api";

function UsersContent() {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.UsersManage);

  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(20);
  const [search, setSearch] = useState("");
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | null>(null);
  const [roleFilter, setRoleFilter] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<UserListDto | null>(null);

  // Form
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [title, setTitle] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [roles, setRoles] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const rolesQuery = useQuery({
    queryKey: ["admin", "roles"],
    queryFn: getRoles,
    enabled: can(PERMISSIONS.RolesView) || canManage,
  });

  const usersQuery = useQuery({
    queryKey: ["admin", "users", { page, rows, search, isActiveFilter, roleFilter }],
    queryFn: () =>
      getUsers({
        pageNumber: page + 1,
        pageSize: rows,
        search: search.trim() || undefined,
        isActive: isActiveFilter ?? undefined,
        role: roleFilter ?? undefined,
      }),
  });

  const roleOptions = (rolesQuery.data ?? []).map((r) => ({
    label: r.name,
    value: r.name,
  }));

  const saveMutation = useMutation({
    mutationFn: () =>
      editing
        ? updateUser(editing.id, {
            email: email.trim(),
            fullName: fullName.trim(),
            department: department.trim() || null,
            title: title.trim() || null,
            isActive,
            roles,
          })
        : createUser({
            userName: userName.trim(),
            email: email.trim(),
            fullName: fullName.trim(),
            password,
            department: department.trim() || null,
            title: title.trim() || null,
            isActive,
            roles,
          }),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: editing ? "Kullanıcı güncellendi." : "Yeni kullanıcı oluşturuldu.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = extractApiError(err);
      const mapped = mapValidationErrors(apiErr);
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      showApiErrorToast(err);
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      showGlobalToast({
        severity: "success",
        summary: "Pasife Alındı",
        detail: "Kullanıcı pasife alındı ve aktif oturumları iptal edildi.",
        life: 3000,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const handleSave = () => {
    const val = editing
      ? validateWithZod(updateUserSchema, {
          email,
          fullName,
          department: department || null,
          title: title || null,
          isActive,
          roles,
        })
      : validateWithZod(createUserSchema, {
          userName,
          email,
          fullName,
          password,
          department: department || null,
          title: title || null,
          isActive,
          roles,
        });

    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    saveMutation.mutate();
  };

  const columns = useMemo<ErpColumnDef<UserListDto>[]>(
    () => [
      {
        field: "fullName",
        header: "Ad Soyad / Kullanıcı",
        width: "13rem",
        sortable: false,
        body: (r) => (
          <div>
            <span className="font-semibold text-slate-800">{r.fullName}</span>
            <span className="block font-mono text-[11px] text-slate-400">
              @{r.userName}
            </span>
          </div>
        ),
      },
      { field: "email", header: "E-posta", width: "13rem", sortable: false },
      {
        field: "department",
        header: "Departman / Ünvan",
        width: "12rem",
        sortable: false,
        body: (r) =>
          [r.department, r.title].filter(Boolean).join(" / ") || "-",
      },
      {
        field: "roles",
        header: "Roller",
        width: "12rem",
        sortable: false,
        body: (r) => (
          <div className="flex flex-wrap gap-1">
            {r.roles.map((role) => (
              <Tag
                key={role}
                value={role}
                severity={role === "Admin" ? "danger" : "info"}
                className="text-[10px]"
              />
            ))}
          </div>
        ),
      },
      {
        field: "isActive",
        header: "Durum",
        width: "6.5rem",
        sortable: false,
        body: (r) => (
          <Tag
            value={r.isActive ? "Aktif" : "Pasif"}
            severity={r.isActive ? "success" : "secondary"}
          />
        ),
      },
      {
        field: "lastLoginAt",
        header: "Son Giriş",
        width: "10rem",
        sortable: false,
        body: (r) => (
          <span className="text-xs tabular-nums">
            {formatDateTime(r.lastLoginAt)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Kullanıcı Yönetimi
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Sistem kullanıcılarını yönetin, rol atayın veya erişimlerini pasife
            alın.
          </p>
        </div>
        {canManage ? (
          <Button
            type="button"
            label="Yeni Kullanıcı"
            icon="pi pi-plus"
            size="small"
            onClick={() => {
              setEditing(null);
              setUserName("");
              setEmail("");
              setFullName("");
              setPassword("");
              setDepartment("");
              setTitle("");
              setIsActive(true);
              setRoles([]);
              setErrors({});
              setDrawerOpen(true);
            }}
          />
        ) : null}
      </div>

      {usersQuery.isError && !usersQuery.data ? (
        <QueryErrorState
          error={usersQuery.error}
          entityName="Kullanıcı Listesi"
          onRetry={() => void usersQuery.refetch()}
          retrying={usersQuery.isFetching}
        />
      ) : (
        <ErpDataTable<UserListDto>
        data={usersQuery.data?.items ?? []}
        columns={columns}
        dataKey="id"
        loading={usersQuery.isLoading || usersQuery.isFetching}
        lazy
        totalRecords={usersQuery.data?.totalCount ?? 0}
        first={page * rows}
        rowsPerPage={rows}
        onPage={(e) => {
          setPage(e.page);
          setRows(e.rows);
        }}
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(0);
        }}
        searchPlaceholder="Ad, kullanıcı adı veya e-posta ara..."
        exportFilename="sistem-kullanicilari"
        hasExternalFilters={Boolean(isActiveFilter !== null || roleFilter)}
        onClearFilters={() => {
          setIsActiveFilter(null);
          setRoleFilter(null);
          setPage(0);
        }}
        filterBar={
          <>
            <Dropdown
              value={isActiveFilter}
              options={[
                { label: "Aktif", value: true },
                { label: "Pasif", value: false },
              ]}
              showClear
              placeholder="Durum"
              onChange={(e) => {
                setIsActiveFilter(
                  e.value === undefined || e.value === null
                    ? null
                    : Boolean(e.value),
                );
                setPage(0);
              }}
              className="w-36"
            />
            {roleOptions.length > 0 ? (
              <Dropdown
                value={roleFilter}
                options={roleOptions}
                showClear
                placeholder="Rol"
                onChange={(e) => {
                  setRoleFilter((e.value as string) ?? null);
                  setPage(0);
                }}
                className="w-48"
              />
            ) : null}
          </>
        }
        rowActions={
          canManage
            ? (r) => (
                <>
                  <Button
                    type="button"
                    icon="pi pi-pencil"
                    text
                    rounded
                    severity="secondary"
                    size="small"
                    onClick={() => {
                      setEditing(r);
                      setUserName(r.userName);
                      setEmail(r.email);
                      setFullName(r.fullName);
                      setPassword("");
                      setDepartment(r.department ?? "");
                      setTitle(r.title ?? "");
                      setIsActive(r.isActive);
                      setRoles(r.roles);
                      setErrors({});
                      setDrawerOpen(true);
                    }}
                  />
                  {r.isActive ? (
                    <Button
                      type="button"
                      icon="pi pi-ban"
                      text
                      rounded
                      severity="danger"
                      size="small"
                      tooltip="Pasife Al"
                      tooltipOptions={{ position: "top" }}
                      onClick={() =>
                        confirmDialog({
                          header: "Kullanıcıyı Pasife Al",
                          message: `"${r.fullName}" kullanıcısı pasife alınacak ve tüm aktif oturum (refresh) token'ları iptal edilecektir. Devam edilsin mi?`,
                          acceptLabel: "Evet, Pasife Al",
                          rejectLabel: "Vazgeç",
                          acceptClassName: "p-button-danger",
                          accept: () => deactivateMutation.mutate(r.id),
                        })
                      }
                    />
                  ) : null}
                </>
              )
            : undefined
        }
      />
      )}

      <DetailDrawer
        visible={drawerOpen}
        onHide={() => setDrawerOpen(false)}
        title={editing ? `${editing.fullName} Düzenle` : "Yeni Kullanıcı"}
        onSave={handleSave}
        saving={saveMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          {!editing ? (
            <FormField
              label="Kullanıcı Adı"
              htmlFor="u-uname"
              required
              error={errors.userName}
            >
              <InputText
                id="u-uname"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="w-full"
              />
            </FormField>
          ) : null}

          <FormField
            label="Ad Soyad"
            htmlFor="u-fname"
            required
            error={errors.fullName}
          >
            <InputText
              id="u-fname"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full"
            />
          </FormField>

          <FormField
            label="E-posta"
            htmlFor="u-email"
            required
            error={errors.email}
          >
            <InputText
              id="u-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full"
            />
          </FormField>

          {!editing ? (
            <FormField
              label="Şifre"
              htmlFor="u-pwd"
              required
              hint="En az 8 karakter ve en az 1 rakam içermelidir."
              error={errors.password}
            >
              <Password
                inputId="u-pwd"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                toggleMask
                feedback={false}
                className="erp-password-full w-full"
                inputClassName="w-full"
              />
            </FormField>
          ) : null}

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Departman" htmlFor="u-dept">
              <InputText
                id="u-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full"
              />
            </FormField>
            <FormField label="Ünvan" htmlFor="u-title">
              <InputText
                id="u-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full"
              />
            </FormField>
          </div>

          <FormField label="Roller" htmlFor="u-roles">
            <MultiSelect
              inputId="u-roles"
              value={roles}
              options={roleOptions}
              onChange={(e) => setRoles((e.value as string[]) ?? [])}
              placeholder="Rol seçiniz"
              display="chip"
              className="w-full"
            />
          </FormField>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <Checkbox
              checked={isActive}
              onChange={(e) => setIsActive(Boolean(e.checked))}
            />
            <span>Hesap aktif</span>
          </label>
        </div>
      </DetailDrawer>
    </div>
  );
}

export default function UsersPage() {
  return (
    <PermissionGate permission={PERMISSIONS.UsersView} pageLevel>
      <UsersContent />
    </PermissionGate>
  );
}

