"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Checkbox } from "primereact/checkbox";
import { confirmDialog } from "primereact/confirmdialog";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Password } from "primereact/password";
import { Skeleton } from "primereact/skeleton";
import { TabPanel, TabView } from "primereact/tabview";
import { Tag } from "primereact/tag";
import { PermissionGate } from "@/components/auth/PermissionGate";
import {
  ErpDataTable,
  type ErpColumnDef,
} from "@/components/shared/ErpDataTable";
import { FormField } from "@/components/shared/FormField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import {
  getMessagingStatus,
  getOutboxMessages,
  getRabbitMqSettings,
  getSystemHealth,
  requeueAllDeadLettered,
  requeueOutboxMessage,
  resetRabbitMqSettings,
  testRabbitMqConnection,
  updateRabbitMqSettings,
} from "@/features/admin/messagingApi";
import {
  OUTBOX_STATUS_META,
  OUTBOX_STATUS_OPTIONS,
  PERMISSIONS,
  type SelectOption,
} from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatDateTime } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  OutboxMessageDto,
  OutboxMessageStatus,
  RabbitMqConnectionTestResultDto,
  RabbitMqSettingsDto,
  UpdateRabbitMqSettingsRequest,
} from "@/types/chat";

const PROVIDER_OPTIONS: SelectOption<"RabbitMQ" | "InMemory">[] = [
  { label: "RabbitMQ", value: "RabbitMQ" },
  { label: "InMemory (Tek Sunucu)", value: "InMemory" },
];

type SettingsFormMode = "uri" | "fields";

function toFormState(dto: RabbitMqSettingsDto): UpdateRabbitMqSettingsRequest {
  return {
    enabled: dto.enabled,
    provider: dto.provider,
    amqpUri: "",
    hostName: dto.hostName ?? "",
    port: dto.port ?? 5672,
    virtualHost: dto.virtualHost ?? "/",
    userName: dto.userName ?? "",
    password: "",
    useSsl: Boolean(dto.useSsl),
    useQuorumQueues: Boolean(dto.useQuorumQueues),
    prefetchCount: dto.prefetchCount || 16,
    servicePrefix: dto.servicePrefix ?? "erp",
    defaultExchange: dto.defaultExchange ?? "erp.events",
    notes: dto.notes ?? "",
  };
}

function healthSeverity(
  status?: "Healthy" | "Degraded" | "Unhealthy",
): "success" | "warning" | "danger" | "secondary" {
  if (status === "Healthy") return "success";
  if (status === "Degraded") return "warning";
  if (status === "Unhealthy") return "danger";
  return "secondary";
}

function healthLabel(status?: "Healthy" | "Degraded" | "Unhealthy"): string {
  if (status === "Healthy") return "Sağlıklı";
  if (status === "Degraded") return "Kısmi Sorun";
  if (status === "Unhealthy") return "Bağlantı Yok";
  return "Bilinmiyor";
}

function shortEventType(eventType: string): string {
  const parts = eventType.split(".");
  return parts[parts.length - 1] || eventType;
}

function AdminMessagingContent() {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<SettingsFormMode>("fields");
  const [draft, setDraft] = useState<UpdateRabbitMqSettingsRequest | null>(
    null,
  );
  const [testResult, setTestResult] =
    useState<RabbitMqConnectionTestResultDto | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Outbox filters & pagination
  const [outboxStatus, setOutboxStatus] = useState<OutboxMessageStatus | null>(
    null,
  );
  const [outboxEventType, setOutboxEventType] = useState("");
  const [outboxSearch, setOutboxSearch] = useState("");
  const [outboxPage, setOutboxPage] = useState(0);
  const [outboxRows, setOutboxRows] = useState(20);
  const [selectedErrorMsg, setSelectedErrorMsg] =
    useState<OutboxMessageDto | null>(null);

  const statusQuery = useQuery({
    queryKey: ["admin", "messaging", "status"],
    queryFn: getMessagingStatus,
    refetchInterval: 30_000,
  });

  const settingsQuery = useQuery({
    queryKey: ["admin", "messaging", "settings"],
    queryFn: getRabbitMqSettings,
  });

  const healthQuery = useQuery({
    queryKey: ["system", "health"],
    queryFn: getSystemHealth,
    refetchInterval: 30_000,
    retry: false,
  });

  const outboxQuery = useQuery({
    queryKey: [
      "admin",
      "messaging",
      "outbox",
      {
        status: outboxStatus,
        eventType: outboxEventType.trim(),
        search: outboxSearch.trim(),
        page: outboxPage + 1,
        rows: outboxRows,
      },
    ],
    queryFn: () =>
      getOutboxMessages({
        status: outboxStatus ?? undefined,
        eventType: outboxEventType.trim() || undefined,
        search: outboxSearch.trim() || undefined,
        pageNumber: outboxPage + 1,
        pageSize: outboxRows,
      }),
  });

  const serverSettings = settingsQuery.data;
  const form = draft ?? (serverSettings ? toFormState(serverSettings) : null);
  const isDirty = draft !== null;

  const patchForm = (patch: Partial<UpdateRabbitMqSettingsRequest>) => {
    if (!form) return;
    setFormError(null);
    setDraft({ ...form, ...patch });
  };

  const refreshAll = () => {
    void statusQuery.refetch();
    void settingsQuery.refetch();
    void healthQuery.refetch();
    void outboxQuery.refetch();
  };

  const saveMutation = useMutation({
    mutationFn: (payload: UpdateRabbitMqSettingsRequest) =>
      updateRabbitMqSettings(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["admin", "messaging", "settings"], updated);
      setDraft(null);
      setFormError(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "status"],
      });
      void queryClient.invalidateQueries({ queryKey: ["system", "health"] });
      showGlobalToast({
        severity: "success",
        summary: "RabbitMQ Ayarları Kaydedildi",
        detail:
          "Ayarlar kaydedildi ve restart gerektirmeden (hot-reload) uygulandı.",
        life: 3500,
      });
    },
    onError: (err) => {
      showApiErrorToast(err, "Ayarlar Kaydedilemedi");
    },
  });

  const testMutation = useMutation({
    mutationFn: () => {
      if (!form) return testRabbitMqConnection({});
      if (mode === "uri" && form.amqpUri?.trim()) {
        return testRabbitMqConnection({ amqpUri: form.amqpUri.trim() });
      }
      return testRabbitMqConnection({
        hostName: form.hostName?.trim() || null,
        port: form.port ?? null,
        virtualHost: form.virtualHost?.trim() || null,
        userName: form.userName?.trim() || null,
        password: form.password ? form.password : null,
        useSsl: form.useSsl ?? null,
      });
    },
    onSuccess: (result) => {
      setTestResult(result);
      showGlobalToast({
        severity: result.isSuccess ? "success" : "error",
        summary: result.isSuccess
          ? "Bağlantı Başarılı"
          : "Bağlantı Başarısız",
        detail: result.isSuccess
          ? `${result.hostName}:${result.port} (${result.latencyMs.toFixed(1)} ms)`
          : result.errorMessage || "Broker bağlantısı kurulamadı.",
        life: result.isSuccess ? 3500 : 5500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Bağlantı Testi Hatası"),
  });

  const resetMutation = useMutation({
    mutationFn: resetRabbitMqSettings,
    onSuccess: (updated) => {
      queryClient.setQueryData(["admin", "messaging", "settings"], updated);
      setDraft(null);
      setTestResult(null);
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "status"],
      });
      void queryClient.invalidateQueries({ queryKey: ["system", "health"] });
      showGlobalToast({
        severity: "info",
        summary: "Varsayılanlara Sıfırlandı",
        detail: "AppSettings varsayılan ayarları geri yüklendi ve uygulandı.",
        life: 3000,
      });
    },
    onError: (err) => showApiErrorToast(err, "Sıfırlama Hatası"),
  });

  const requeueOneMutation = useMutation({
    mutationFn: (id: string) => requeueOutboxMessage(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "outbox"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "status"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Yeniden Kuyruğa Alındı",
        detail: "Mesaj Pending durumuna alındı ve tekrar işlenecek.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Yeniden Kuyruğa Alınamadı"),
  });

  const requeueAllMutation = useMutation({
    mutationFn: requeueAllDeadLettered,
    onSuccess: (count) => {
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "outbox"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["admin", "messaging", "status"],
      });
      showGlobalToast({
        severity: "success",
        summary: "Dead-Letter Kuyruğu Yeniden Tetiklendi",
        detail: `${count} mesaj yeniden kuyruğa alındı.`,
        life: 3500,
      });
    },
    onError: (err) => showApiErrorToast(err, "Toplu İşlem Hatası"),
  });

  const handleSave = () => {
    if (!form) return;

    if ((form.prefetchCount ?? 0) < 1) {
      setFormError("PrefetchCount en az 1 olmalıdır.");
      return;
    }

    if (form.provider === "RabbitMQ" && form.enabled) {
      if (mode === "uri") {
        const uri = form.amqpUri?.trim() ?? "";
        if (!uri) {
          setFormError("AMQP URI alanını doldurun veya alan bazlı moda geçin.");
          return;
        }
        if (!uri.startsWith("amqp://") && !uri.startsWith("amqps://")) {
          setFormError("AMQP URI 'amqp://' veya 'amqps://' ile başlamalıdır.");
          return;
        }
      } else {
        if (!form.hostName?.trim()) {
          setFormError("HostName zorunludur.");
          return;
        }
        if (!form.port || form.port < 1 || form.port > 65535) {
          setFormError("Port 1 ile 65535 arasında olmalıdır.");
          return;
        }
      }
    }

    const payload: UpdateRabbitMqSettingsRequest =
      mode === "uri" && form.amqpUri?.trim()
        ? {
            enabled: form.enabled,
            provider: form.provider,
            amqpUri: form.amqpUri.trim(),
            useQuorumQueues: form.useQuorumQueues,
            prefetchCount: form.prefetchCount,
            servicePrefix: form.servicePrefix?.trim() || null,
            defaultExchange: form.defaultExchange?.trim() || null,
            notes: form.notes?.trim() || null,
          }
        : {
            enabled: form.enabled,
            provider: form.provider,
            hostName: form.hostName?.trim() || null,
            port: form.port ?? null,
            virtualHost: form.virtualHost?.trim() || "/",
            userName: form.userName?.trim() || null,
            password: form.password ? form.password : null,
            useSsl: Boolean(form.useSsl),
            useQuorumQueues: form.useQuorumQueues,
            prefetchCount: form.prefetchCount,
            servicePrefix: form.servicePrefix?.trim() || null,
            defaultExchange: form.defaultExchange?.trim() || null,
            notes: form.notes?.trim() || null,
          };

    saveMutation.mutate(payload);
  };

  const outboxColumns = useMemo<ErpColumnDef<OutboxMessageDto>[]>(
    () => [
      {
        field: "status",
        header: "Durum",
        sortable: false,
        width: "8rem",
        body: (row) => {
          const meta = OUTBOX_STATUS_META[row.status];
          return <Tag value={meta.label} severity={meta.severity} />;
        },
      },
      {
        field: "routingKey",
        header: "Routing Key",
        sortable: false,
        width: "12rem",
        body: (row) => (
          <span className="font-mono text-xs font-medium text-slate-800">
            {row.routingKey}
          </span>
        ),
      },
      {
        field: "eventType",
        header: "Event",
        sortable: false,
        width: "13rem",
        body: (row) => (
          <span className="text-xs text-slate-700" title={row.eventType}>
            {shortEventType(row.eventType)}
          </span>
        ),
      },
      {
        field: "attemptCount",
        header: "Deneme",
        sortable: false,
        align: "center",
        width: "6rem",
        body: (row) => (
          <span className="text-xs tabular-nums">
            {row.attemptCount} / {row.maxAttempts}
          </span>
        ),
      },
      {
        field: "occurredOnUtc",
        header: "Oluşturulma",
        sortable: false,
        width: "10rem",
        body: (row) => (
          <span className="text-xs text-slate-600 tabular-nums">
            {formatDateTime(row.occurredOnUtc)}
          </span>
        ),
      },
      {
        field: "processedOnUtc",
        header: "İşlenme",
        sortable: false,
        width: "10rem",
        body: (row) => (
          <span className="text-xs text-slate-500 tabular-nums">
            {row.processedOnUtc ? formatDateTime(row.processedOnUtc) : "-"}
          </span>
        ),
      },
      {
        field: "lastError",
        header: "Hata",
        sortable: false,
        width: "10rem",
        body: (row) =>
          row.lastError ? (
            <button
              type="button"
              onClick={() => setSelectedErrorMsg(row)}
              className="max-w-[160px] cursor-pointer truncate border-0 bg-transparent p-0 text-left text-xs text-red-600 underline hover:text-red-800"
            >
              {row.lastError}
            </button>
          ) : (
            <span className="text-xs text-slate-400">-</span>
          ),
      },
    ],
    [],
  );

  if (statusQuery.isError && !statusQuery.data) {
    return (
      <QueryErrorState
        error={statusQuery.error}
        entityName="Mesajlaşma & RabbitMQ"
        onRetry={refreshAll}
        retrying={statusQuery.isFetching}
      />
    );
  }

  const status = statusQuery.data;
  const outboxSummary = status?.outboxSummary;
  const health = healthQuery.data;
  const showBrokerWarning =
    Boolean(status && status.provider === "RabbitMQ" && status.enabled && !status.isBrokerConnected) ||
    health?.status === "Unhealthy";

  return (
    <div className="space-y-5">
      {/* Başlık */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
              Mesajlaşma &amp; RabbitMQ
            </h1>
            {health ? (
              <Tag
                value={`Health: ${healthLabel(health.status)}`}
                severity={healthSeverity(health.status)}
              />
            ) : null}
          </div>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Canlı RabbitMQ bağlantısını yönetin, Outbox ve Dead-Letter
            kuyruğunu izleyin ve sistem sağlık kontrollerini inceleyin.
          </p>
        </div>

        <Button
          type="button"
          label="Yenile"
          icon="pi pi-refresh"
          severity="secondary"
          outlined
          size="small"
          loading={
            statusQuery.isFetching ||
            settingsQuery.isFetching ||
            healthQuery.isFetching
          }
          onClick={refreshAll}
        />
      </div>

      {/* RabbitMQ Kesinti Uyarısı */}
      {showBrokerWarning ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <i className="pi pi-exclamation-triangle mt-0.5 shrink-0 text-amber-600" />
          <div className="space-y-0.5">
            <p className="m-0 font-semibold">
              RabbitMQ broker bağlantısı şu anda kurulamıyor
            </p>
            <p className="m-0 text-xs text-amber-800">
              Sohbet modülü ve yerel SignalR akışı kesintisiz çalışmaya devam
              eder; dağıtık olaylar SQL Server Outbox tablosunda güvenle
              bekletilir.
            </p>
          </div>
        </div>
      ) : null}

      {/* KPI Kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-xs font-medium text-slate-500">Broker Durumu</p>
          {statusQuery.isLoading ? (
            <Skeleton width="7rem" height="1.5rem" className="mt-2" />
          ) : status ? (
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-2">
                <Tag
                  value={status.isBrokerConnected ? "Bağlı" : "Kopuk"}
                  severity={status.isBrokerConnected ? "success" : "danger"}
                />
                <span className="text-xs font-semibold text-slate-700">
                  {status.provider}
                </span>
              </div>
              <p className="m-0 truncate text-[11px] text-slate-400">
                {status.useSsl ? "TLS" : "Plain"} · {status.settingsSource}
              </p>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-xs font-medium text-slate-500">Bekleyen</p>
          {statusQuery.isLoading ? (
            <Skeleton width="4rem" height="1.75rem" className="mt-2" />
          ) : (
            <p className="m-0 mt-1.5 text-2xl font-semibold text-blue-700 tabular-nums">
              {outboxSummary?.pending ?? 0}
            </p>
          )}
          <p className="m-0 text-[11px] text-slate-400">
            İşleniyor: {outboxSummary?.processing ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-xs font-medium text-slate-500">İşlenen</p>
          {statusQuery.isLoading ? (
            <Skeleton width="4rem" height="1.75rem" className="mt-2" />
          ) : (
            <p className="m-0 mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
              {outboxSummary?.processed ?? 0}
            </p>
          )}
          <p className="m-0 text-[11px] text-slate-400">Başarılı olay</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-xs font-medium text-slate-500">Başarısız</p>
          {statusQuery.isLoading ? (
            <Skeleton width="4rem" height="1.75rem" className="mt-2" />
          ) : (
            <p className="m-0 mt-1.5 text-2xl font-semibold text-amber-700 tabular-nums">
              {outboxSummary?.failed ?? 0}
            </p>
          )}
          <p className="m-0 text-[11px] text-slate-400">Tekrar denenecek</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="m-0 text-xs font-medium text-slate-500">Dead-Letter</p>
          {statusQuery.isLoading ? (
            <Skeleton width="4rem" height="1.75rem" className="mt-2" />
          ) : (
            <p
              className={`m-0 mt-1.5 text-2xl font-semibold tabular-nums ${
                (outboxSummary?.deadLettered ?? 0) > 0
                  ? "text-red-600"
                  : "text-slate-700"
              }`}
            >
              {outboxSummary?.deadLettered ?? 0}
            </p>
          )}
          <p className="m-0 text-[11px] text-slate-400">Müdahale bekleyen</p>
        </div>
      </div>

      {/* Sekmeler */}
      <div className="rounded-xl border border-slate-200 bg-white p-2 sm:p-4">
        <TabView scrollable>
          {/* Sekme 1: RabbitMQ Ayarları */}
          <TabPanel header="RabbitMQ Ayarları (Hot-Reload)">
            {settingsQuery.isLoading || !form ? (
              <div className="space-y-4 py-4">
                <Skeleton height="2.5rem" />
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Skeleton height="3rem" />
                  <Skeleton height="3rem" />
                  <Skeleton height="3rem" />
                  <Skeleton height="3rem" />
                </div>
              </div>
            ) : (
              <div className="space-y-5 pt-2">
                {serverSettings ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>
                        URL:{" "}
                        <strong className="font-mono text-slate-800">
                          {serverSettings.maskedUrl || "-"}
                        </strong>
                      </span>
                      <Tag
                        value={`Kaynak: ${serverSettings.source}`}
                        severity="info"
                      />
                      <Tag
                        value={
                          serverSettings.hasPassword
                            ? "Şifre Kayıtlı"
                            : "Şifre Yok"
                        }
                        severity={
                          serverSettings.hasPassword ? "success" : "warning"
                        }
                      />
                    </div>
                    {serverSettings.updatedAt ? (
                      <span className="text-[11px] text-slate-500">
                        Son güncelleme: {formatDateTime(serverSettings.updatedAt)}
                        {serverSettings.updatedBy
                          ? ` · ${serverSettings.updatedBy}`
                          : ""}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {formError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    <i className="pi pi-exclamation-circle mt-0.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                ) : null}

                {testResult ? (
                  <div
                    role="status"
                    className={`rounded-lg border px-4 py-3 text-xs ${
                      testResult.isSuccess
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-red-200 bg-red-50 text-red-900"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {testResult.isSuccess
                          ? "Canlı bağlantı testi başarılı"
                          : "Canlı bağlantı testi başarısız"}
                      </span>
                      <span className="font-mono tabular-nums">
                        {testResult.hostName}:{testResult.port} ·{" "}
                        {testResult.latencyMs.toFixed(1)} ms
                      </span>
                    </div>
                    {testResult.serverProduct ? (
                      <p className="m-0 mt-1 text-[11px]">
                        Sunucu: {testResult.serverProduct}{" "}
                        {testResult.serverVersion ?? ""}
                      </p>
                    ) : null}
                    {testResult.errorMessage ? (
                      <p className="m-0 mt-1 break-words font-mono text-[11px]">
                        {testResult.errorMessage}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <FormField label="Sağlayıcı" htmlFor="rmq-provider">
                    <Dropdown
                      inputId="rmq-provider"
                      value={form.provider}
                      options={PROVIDER_OPTIONS}
                      onChange={(e) =>
                        patchForm({
                          provider: e.value as "RabbitMQ" | "InMemory",
                        })
                      }
                      className="w-full"
                    />
                  </FormField>

                  <FormField
                    label="Prefetch Count"
                    htmlFor="rmq-prefetch"
                    hint="Consumer eşzamanlı mesaj limiti (>= 1)"
                  >
                    <InputNumber
                      inputId="rmq-prefetch"
                      value={form.prefetchCount}
                      onValueChange={(e) =>
                        patchForm({ prefetchCount: e.value ?? 1 })
                      }
                      min={1}
                      max={1000}
                      className="w-full"
                      inputClassName="w-full tabular-nums"
                    />
                  </FormField>

                  <div className="flex flex-wrap items-center gap-5 pt-5">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                      <Checkbox
                        checked={form.enabled}
                        onChange={(e) =>
                          patchForm({ enabled: Boolean(e.checked) })
                        }
                      />
                      <span>Aktif</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                      <Checkbox
                        checked={form.useQuorumQueues}
                        onChange={(e) =>
                          patchForm({ useQuorumQueues: Boolean(e.checked) })
                        }
                      />
                      <span>Quorum Queues</span>
                    </label>
                  </div>
                </div>

                {/* Giriş Modu */}
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium text-slate-500">
                    Bağlantı Giriş Yöntemi:
                  </span>
                  <Button
                    type="button"
                    label="Alan Bazlı"
                    size="small"
                    severity={mode === "fields" ? undefined : "secondary"}
                    outlined={mode !== "fields"}
                    onClick={() => setMode("fields")}
                  />
                  <Button
                    type="button"
                    label="Tek Satır AMQP URI"
                    size="small"
                    severity={mode === "uri" ? undefined : "secondary"}
                    outlined={mode !== "uri"}
                    onClick={() => setMode("uri")}
                  />
                </div>

                {mode === "uri" ? (
                  <FormField
                    label="AMQP / AMQPS URI"
                    htmlFor="rmq-uri"
                    hint="Örn: amqps://USER:PASS@cow.rmq2.cloudamqp.com:5671/VHOST — host, port, vhost, kullanıcı, şifre ve SSL otomatik ayrıştırılır."
                  >
                    <InputText
                      id="rmq-uri"
                      value={form.amqpUri ?? ""}
                      onChange={(e) => patchForm({ amqpUri: e.target.value })}
                      placeholder="amqps://user:pass@host:5671/vhost"
                      className="w-full font-mono text-xs"
                    />
                  </FormField>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <FormField label="Host" htmlFor="rmq-host" required>
                      <InputText
                        id="rmq-host"
                        value={form.hostName ?? ""}
                        onChange={(e) =>
                          patchForm({ hostName: e.target.value })
                        }
                        placeholder="cow.rmq2.cloudamqp.com"
                        className="w-full font-mono text-xs"
                      />
                    </FormField>

                    <FormField label="Port" htmlFor="rmq-port" required>
                      <InputNumber
                        inputId="rmq-port"
                        value={form.port ?? 5672}
                        onValueChange={(e) =>
                          patchForm({ port: e.value ?? 5672 })
                        }
                        min={1}
                        max={65535}
                        useGrouping={false}
                        className="w-full"
                        inputClassName="w-full font-mono text-xs"
                      />
                    </FormField>

                    <FormField label="Virtual Host" htmlFor="rmq-vhost">
                      <InputText
                        id="rmq-vhost"
                        value={form.virtualHost ?? "/"}
                        onChange={(e) =>
                          patchForm({ virtualHost: e.target.value })
                        }
                        placeholder="/"
                        className="w-full font-mono text-xs"
                      />
                    </FormField>

                    <FormField label="Kullanıcı Adı" htmlFor="rmq-user">
                      <InputText
                        id="rmq-user"
                        value={form.userName ?? ""}
                        onChange={(e) =>
                          patchForm({ userName: e.target.value })
                        }
                        className="w-full font-mono text-xs"
                      />
                    </FormField>

                    <FormField
                      label="Şifre"
                      htmlFor="rmq-pass"
                      hint="Boş bırakırsanız mevcut şifre korunur."
                    >
                      <Password
                        inputId="rmq-pass"
                        value={form.password ?? ""}
                        onChange={(e) =>
                          patchForm({ password: e.target.value })
                        }
                        feedback={false}
                        toggleMask
                        placeholder="••••••••"
                        className="erp-password-full w-full"
                      />
                    </FormField>

                    <div className="flex items-center pt-5">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                        <Checkbox
                          checked={Boolean(form.useSsl)}
                          onChange={(e) =>
                            patchForm({ useSsl: Boolean(e.checked) })
                          }
                        />
                        <span>TLS / SSL Kullan (Port 5671)</span>
                      </label>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField label="Service Prefix" htmlFor="rmq-prefix">
                    <InputText
                      id="rmq-prefix"
                      value={form.servicePrefix ?? ""}
                      onChange={(e) =>
                        patchForm({ servicePrefix: e.target.value })
                      }
                      placeholder="erp"
                      className="w-full font-mono text-xs"
                    />
                  </FormField>
                  <FormField label="Default Exchange" htmlFor="rmq-exchange">
                    <InputText
                      id="rmq-exchange"
                      value={form.defaultExchange ?? ""}
                      onChange={(e) =>
                        patchForm({ defaultExchange: e.target.value })
                      }
                      placeholder="erp.events"
                      className="w-full font-mono text-xs"
                    />
                  </FormField>
                </div>

                <FormField label="Not" htmlFor="rmq-notes">
                  <InputTextarea
                    id="rmq-notes"
                    value={form.notes ?? ""}
                    onChange={(e) => patchForm({ notes: e.target.value })}
                    rows={2}
                    autoResize
                    placeholder="Örn: CloudAMQP şifre yenileme"
                    className="w-full text-xs"
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      label="Varsayılana Sıfırla"
                      icon="pi pi-history"
                      severity="secondary"
                      outlined
                      size="small"
                      loading={resetMutation.isPending}
                      onClick={() => {
                        confirmDialog({
                          header: "Varsayılanlara Sıfırla",
                          message:
                            "RabbitMQ ayarları AppSettings varsayılanlarına döndürülüp canlı olarak yenilenecek. Onaylıyor musunuz?",
                          icon: "pi pi-exclamation-triangle",
                          acceptLabel: "Sıfırla",
                          rejectLabel: "Vazgeç",
                          accept: () => resetMutation.mutate(),
                        });
                      }}
                    />
                    {isDirty ? (
                      <Button
                        type="button"
                        label="Değişiklikleri Geri Al"
                        severity="secondary"
                        text
                        size="small"
                        onClick={() => {
                          setDraft(null);
                          setFormError(null);
                        }}
                      />
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      label="Bağlantıyı Test Et"
                      icon="pi pi-bolt"
                      severity="info"
                      outlined
                      size="small"
                      loading={testMutation.isPending}
                      onClick={() => testMutation.mutate()}
                    />
                    <Button
                      type="button"
                      label="Kaydet ve Canlı Yenile"
                      icon="pi pi-check"
                      size="small"
                      loading={saveMutation.isPending}
                      onClick={handleSave}
                    />
                  </div>
                </div>
              </div>
            )}
          </TabPanel>

          {/* Sekme 2: Outbox & Dead-Letter Kuyruğu */}
          <TabPanel header="Outbox & Dead-Letter Kuyruğu">
            <div className="pt-2">
              <ErpDataTable<OutboxMessageDto>
                data={outboxQuery.data?.items ?? []}
                columns={outboxColumns}
                dataKey="id"
                loading={outboxQuery.isLoading || outboxQuery.isFetching}
                lazy
                totalRecords={outboxQuery.data?.totalCount ?? 0}
                first={outboxPage * outboxRows}
                rowsPerPage={outboxRows}
                onPage={(e) => {
                  setOutboxPage(e.page);
                  setOutboxRows(e.rows);
                }}
                searchValue={outboxSearch}
                onSearchChange={(val) => {
                  setOutboxSearch(val);
                  setOutboxPage(0);
                }}
                searchPlaceholder="Routing key, event veya hata ara..."
                enableExport={false}
                hasExternalFilters={Boolean(
                  outboxStatus || outboxEventType.trim(),
                )}
                onClearFilters={() => {
                  setOutboxStatus(null);
                  setOutboxEventType("");
                  setOutboxPage(0);
                }}
                filterBar={
                  <>
                    <Dropdown
                      value={outboxStatus}
                      options={OUTBOX_STATUS_OPTIONS}
                      onChange={(e) => {
                        setOutboxStatus(
                          (e.value as OutboxMessageStatus) ?? null,
                        );
                        setOutboxPage(0);
                      }}
                      placeholder="Durum Filtresi"
                      showClear
                      className="w-44"
                    />
                    <InputText
                      value={outboxEventType}
                      onChange={(e) => {
                        setOutboxEventType(e.target.value);
                        setOutboxPage(0);
                      }}
                      placeholder="Event tipi filtrele..."
                      className="w-56 text-xs"
                    />
                  </>
                }
                headerActions={
                  <Button
                    type="button"
                    label="Tüm Dead-Letter Yeniden Kuyruğa Al"
                    icon="pi pi-replay"
                    severity="warning"
                    outlined
                    size="small"
                    disabled={(outboxSummary?.deadLettered ?? 0) === 0}
                    loading={requeueAllMutation.isPending}
                    onClick={() => {
                      confirmDialog({
                        header: "Toplu Requeue",
                        message: `${outboxSummary?.deadLettered ?? 0} adet Dead-Letter mesajı yeniden kuyruğa alınacak. Onaylıyor musunuz?`,
                        icon: "pi pi-exclamation-triangle",
                        acceptLabel: "Yeniden Kuyruğa Al",
                        rejectLabel: "Vazgeç",
                        accept: () => requeueAllMutation.mutate(),
                      });
                    }}
                  />
                }
                rowActions={(row) =>
                  row.status === "Failed" || row.status === "DeadLettered" ? (
                    <Button
                      type="button"
                      icon="pi pi-replay"
                      severity="warning"
                      text
                      rounded
                      size="small"
                      tooltip="Yeniden Kuyruğa Al"
                      loading={requeueOneMutation.isPending}
                      onClick={() => requeueOneMutation.mutate(row.id)}
                    />
                  ) : null
                }
                emptyMessage="Outbox kaydı bulunamadı."
              />
            </div>
          </TabPanel>

          {/* Sekme 3: Consumer & Sistem Sağlığı */}
          <TabPanel header="Consumer & Sistem Sağlığı">
            <div className="space-y-6 pt-2">
              <div>
                <h3 className="m-0 mb-3 text-sm font-semibold text-slate-900">
                  Aktif RabbitMQ Consumer Abonelikleri
                </h3>
                {statusQuery.isLoading ? (
                  <Skeleton height="6rem" />
                ) : (status?.subscriptions?.length ?? 0) === 0 ? (
                  <p className="m-0 rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                    Kayıtlı consumer aboneliği bulunmuyor.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          <th className="px-3 py-2.5">Consumer</th>
                          <th className="px-3 py-2.5">Exchange / Routing</th>
                          <th className="px-3 py-2.5">Queue</th>
                          <th className="px-3 py-2.5">DLQ</th>
                          <th className="px-3 py-2.5 text-center">Retry</th>
                          <th className="px-3 py-2.5 text-center">Prefetch</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {status?.subscriptions.map((sub) => (
                          <tr
                            key={`${sub.consumerName}-${sub.queueName}`}
                            className="even:bg-slate-50/50"
                          >
                            <td className="px-3 py-2.5 font-medium text-slate-800">
                              {sub.consumerName}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                              {sub.exchangeName} → {sub.routingKey}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                              {sub.queueName}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-red-700">
                              {sub.deadLetterQueueName}
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums">
                              {sub.maxRetries}
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums">
                              {sub.prefetchCount}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="m-0 text-sm font-semibold text-slate-900">
                    Canlı Sağlık Kontrolleri (/health)
                  </h3>
                  {health ? (
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      Toplam süre: {health.totalDurationMs.toFixed(1)} ms
                    </span>
                  ) : null}
                </div>

                {healthQuery.isLoading ? (
                  <Skeleton height="5rem" />
                ) : healthQuery.isError ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                    Health endpoint yanıtı okunamadı.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {health?.checks.map((check) => (
                      <div
                        key={check.name}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">
                            {check.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {check.durationMs.toFixed(1)} ms
                            </span>
                            <Tag
                              value={healthLabel(check.status)}
                              severity={healthSeverity(check.status)}
                            />
                          </div>
                        </div>
                        {check.description ? (
                          <p className="m-0 mt-1.5 text-[11px] text-slate-600">
                            {check.description}
                          </p>
                        ) : null}
                        {check.error ? (
                          <p className="m-0 mt-1.5 break-words rounded bg-red-50 px-2 py-1 font-mono text-[10px] text-red-700">
                            {check.error}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </TabPanel>
        </TabView>
      </div>

      {/* Hata Detay Diyaloğu */}
      <Dialog
        header="Outbox Hata Detayı"
        visible={Boolean(selectedErrorMsg)}
        onHide={() => setSelectedErrorMsg(null)}
        draggable={false}
        className="w-[92vw] max-w-lg"
      >
        {selectedErrorMsg ? (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3">
              <div>
                <span className="text-slate-400">Routing Key</span>
                <p className="m-0 mt-0.5 font-mono font-semibold text-slate-800">
                  {selectedErrorMsg.routingKey}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Deneme</span>
                <p className="m-0 mt-0.5 font-semibold text-slate-800 tabular-nums">
                  {selectedErrorMsg.attemptCount} /{" "}
                  {selectedErrorMsg.maxAttempts}
                </p>
              </div>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Son Hata:</span>
              <pre className="m-0 mt-1.5 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-red-200 bg-red-50 p-3 font-mono text-[11px] text-red-800">
                {selectedErrorMsg.lastError}
              </pre>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}

export default function AdminMessagingPage() {
  return (
    <PermissionGate
      requireAdmin
      permission={PERMISSIONS.SystemMessagingManage}
      pageLevel
    >
      <AdminMessagingContent />
    </PermissionGate>
  );
}

