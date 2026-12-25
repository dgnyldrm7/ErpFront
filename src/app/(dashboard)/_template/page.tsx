"use client";

/**
 * YENİ MODÜL CRUD SAYFA ŞABLONU
 * -------------------------------------------------------------------------
 * Bu klasör Next.js App Router'da alt çizgi (_) ile başladığı için
 * doğrudan URL rotasına dahil edilmez (private folder).
 *
 * Yeni bir modül eklemek için:
 * 1. Bu klasörü `src/app/(dashboard)/<modul-adi>/` olarak kopyalayın.
 * 2. `TemplateRecord` tipini ve `INITIAL_RECORDS` verisini modüle göre güncelleyin.
 * 3. `Sidebar.tsx` içinde ilgili menü bağlantısını tanımlayın.
 * 4. Form alanlarını ve kaydetme/silme işlemlerini gerçek servisinize bağlayın.
 */

import { useMemo, useState } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputTextarea } from "primereact/inputtextarea";
import { confirmDialog } from "primereact/confirmdialog";
import { ErpDataTable } from "@/components/shared/ErpDataTable";
import type { ErpColumnDef } from "@/components/shared/ErpDataTable";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { StatusTag } from "@/components/shared/StatusTag";
import type { ErpStatusKey } from "@/components/shared/StatusTag";
import { showGlobalToast } from "@/app/providers";

interface TemplateRecord {
  id: string;
  code: string;
  name: string;
  category: string;
  owner: string;
  amount: number;
  status: ErpStatusKey;
  updatedAt: string;
  notes: string;
}

interface FormState {
  code: string;
  name: string;
  category: string;
  owner: string;
  amount: number | null;
  status: ErpStatusKey;
  notes: string;
}

interface SelectOption<T extends string> {
  label: string;
  value: T;
}

const CATEGORY_OPTIONS: SelectOption<string>[] = [
  { label: "Kategori A", value: "Kategori A" },
  { label: "Kategori B", value: "Kategori B" },
  { label: "Kategori C", value: "Kategori C" },
];

const STATUS_OPTIONS: SelectOption<ErpStatusKey>[] = [
  { label: "Aktif", value: "active" },
  { label: "Taslak", value: "draft" },
  { label: "Beklemede", value: "pending" },
  { label: "Tamamlandı", value: "completed" },
  { label: "Pasif", value: "passive" },
  { label: "İptal", value: "cancelled" },
];

const INITIAL_RECORDS: TemplateRecord[] = [
  {
    id: "1",
    code: "MOD-001",
    name: "Örnek Kayıt 1",
    category: "Kategori A",
    owner: "Ayşe Demir",
    amount: 12500,
    status: "active",
    updatedAt: "23.12.2026",
    notes: "Örnek açıklama notu.",
  },
  {
    id: "2",
    code: "MOD-002",
    name: "Örnek Kayıt 2",
    category: "Kategori B",
    owner: "Mehmet Yılmaz",
    amount: 7800,
    status: "pending",
    updatedAt: "22.12.2026",
    notes: "İnceleme aşamasında.",
  },
  {
    id: "3",
    code: "MOD-003",
    name: "Örnek Kayıt 3",
    category: "Kategori A",
    owner: "Zeynep Kaya",
    amount: 24300,
    status: "completed",
    updatedAt: "21.12.2026",
    notes: "",
  },
  {
    id: "4",
    code: "MOD-004",
    name: "Örnek Kayıt 4",
    category: "Kategori C",
    owner: "Can Aydın",
    amount: 4950,
    status: "draft",
    updatedAt: "20.12.2026",
    notes: "Taslak olarak oluşturuldu.",
  },
  {
    id: "5",
    code: "MOD-005",
    name: "Örnek Kayıt 5",
    category: "Kategori B",
    owner: "Elif Şahin",
    amount: 16200,
    status: "active",
    updatedAt: "19.12.2026",
    notes: "",
  },
  {
    id: "6",
    code: "MOD-006",
    name: "Örnek Kayıt 6",
    category: "Kategori C",
    owner: "Burak Çelik",
    amount: 9100,
    status: "passive",
    updatedAt: "18.12.2026",
    notes: "Geçici olarak pasife alındı.",
  },
  {
    id: "7",
    code: "MOD-007",
    name: "Örnek Kayıt 7",
    category: "Kategori A",
    owner: "Selin Arslan",
    amount: 31400,
    status: "completed",
    updatedAt: "17.12.2026",
    notes: "",
  },
  {
    id: "8",
    code: "MOD-008",
    name: "Örnek Kayıt 8",
    category: "Kategori B",
    owner: "Emre Koç",
    amount: 2750,
    status: "cancelled",
    updatedAt: "16.12.2026",
    notes: "Kullanıcı talebiyle iptal edildi.",
  },
];

const EMPTY_FORM: FormState = {
  code: "",
  name: "",
  category: "Kategori A",
  owner: "",
  amount: 0,
  status: "draft",
  notes: "",
};

const CURRENCY_FORMATTER = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 0,
});

function formatTodayTr(): string {
  return new Intl.DateTimeFormat("tr-TR").format(new Date());
}

export default function ModuleTemplatePage() {
  const [records, setRecords] = useState<TemplateRecord[]>(INITIAL_RECORDS);
  const [drawerVisible, setDrawerVisible] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<TemplateRecord | null>(
    null,
  );
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const openCreateDrawer = () => {
    setEditingRecord(null);
    setForm({
      ...EMPTY_FORM,
      code: `MOD-${String(records.length + 1).padStart(3, "0")}`,
    });
    setDrawerVisible(true);
  };

  const openEditDrawer = (record: TemplateRecord) => {
    setEditingRecord(record);
    setForm({
      code: record.code,
      name: record.name,
      category: record.category,
      owner: record.owner,
      amount: record.amount,
      status: record.status,
      notes: record.notes,
    });
    setDrawerVisible(true);
  };

  const closeDrawer = () => {
    setDrawerVisible(false);
    setEditingRecord(null);
  };

  const handleSave = () => {
    if (!form.code.trim() || !form.name.trim()) {
      showGlobalToast({
        severity: "warn",
        summary: "Eksik Bilgi",
        detail: "Kayıt kodu ve kayıt adı alanları zorunludur.",
        life: 3000,
      });
      return;
    }

    const today = formatTodayTr();
    const numericAmount = form.amount ?? 0;

    if (editingRecord) {
      setRecords((prev) =>
        prev.map((item) =>
          item.id === editingRecord.id
            ? {
                ...item,
                code: form.code.trim(),
                name: form.name.trim(),
                category: form.category,
                owner: form.owner.trim() || "Atanmadı",
                amount: numericAmount,
                status: form.status,
                notes: form.notes.trim(),
                updatedAt: today,
              }
            : item,
        ),
      );
      showGlobalToast({
        severity: "success",
        summary: "Kayıt Güncellendi",
        detail: `${form.code} başarıyla güncellendi (yerel örnek veri).`,
        life: 2500,
      });
    } else {
      const nextRecord: TemplateRecord = {
        id: String(Date.now()),
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.category,
        owner: form.owner.trim() || "Atanmadı",
        amount: numericAmount,
        status: form.status,
        notes: form.notes.trim(),
        updatedAt: today,
      };
      setRecords((prev) => [nextRecord, ...prev]);
      showGlobalToast({
        severity: "success",
        summary: "Kayıt Eklendi",
        detail: `${nextRecord.code} listeye eklendi (yerel örnek veri).`,
        life: 2500,
      });
    }

    closeDrawer();
  };

  const handleDeleteConfirm = (record: TemplateRecord) => {
    confirmDialog({
      header: "Silme Onayı",
      message: `"${record.code} - ${record.name}" kaydını silmek istediğinize emin misiniz?`,
      icon: "pi pi-exclamation-triangle",
      acceptLabel: "Evet, Sil",
      rejectLabel: "Vazgeç",
      acceptClassName: "p-button-danger",
      accept: () => {
        setRecords((prev) => prev.filter((item) => item.id !== record.id));
        if (editingRecord?.id === record.id) {
          closeDrawer();
        }
        showGlobalToast({
          severity: "success",
          summary: "Kayıt Silindi",
          detail: `${record.code} örnek listeden kaldırıldı.`,
          life: 2500,
        });
      },
    });
  };

  const columns = useMemo<ErpColumnDef<TemplateRecord>[]>(
    () => [
      {
        field: "code",
        header: "Kod",
        width: "8rem",
        body: (row) => (
          <span className="font-medium text-blue-700 tabular-nums">
            {row.code}
          </span>
        ),
      },
      {
        field: "name",
        header: "Kayıt Adı",
        width: "14rem",
      },
      {
        field: "category",
        header: "Kategori",
        width: "10rem",
      },
      {
        field: "owner",
        header: "Sorumlu",
        width: "10rem",
      },
      {
        field: "amount",
        header: "Tutar",
        align: "right",
        width: "9rem",
        body: (row) => (
          <span className="font-medium tabular-nums">
            {CURRENCY_FORMATTER.format(row.amount)}
          </span>
        ),
      },
      {
        field: "status",
        header: "Durum",
        width: "9rem",
        body: (row) => <StatusTag status={row.status} />,
      },
      {
        field: "updatedAt",
        header: "Son Güncelleme",
        width: "9.5rem",
        body: (row) => <span className="tabular-nums">{row.updatedAt}</span>,
      },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      {/* 1. Üst Başlık ve Birincil Aksiyon */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900">
            Modül Başlığı (Şablon)
          </h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            Yeni ERP modülleri için kopyalanabilir boş CRUD sayfa iskeleti.
          </p>
        </div>

        <Button
          type="button"
          label="Yeni Ekle"
          icon="pi pi-plus"
          size="small"
          onClick={openCreateDrawer}
          className="self-start sm:self-auto"
        />
      </div>

      {/* 2. Veri Tablosu */}
      <ErpDataTable<TemplateRecord>
        data={records}
        columns={columns}
        dataKey="id"
        exportFilename="modul-sablon-kayitlari"
        searchPlaceholder="Kayıtlarda ara..."
        onRowClick={openEditDrawer}
        rowActions={(row) => (
          <>
            <Button
              type="button"
              icon="pi pi-pencil"
              text
              rounded
              severity="secondary"
              size="small"
              aria-label={`${row.code} düzenle`}
              onClick={() => openEditDrawer(row)}
            />
            <Button
              type="button"
              icon="pi pi-trash"
              text
              rounded
              severity="danger"
              size="small"
              aria-label={`${row.code} sil`}
              onClick={() => handleDeleteConfirm(row)}
            />
          </>
        )}
      />

      {/* 3. Sağdan Açılan Detay / Form Çekmecesi */}
      <DetailDrawer
        visible={drawerVisible}
        onHide={closeDrawer}
        title={editingRecord ? `${editingRecord.code} Detayı` : "Yeni Kayıt"}
        subtitle={
          editingRecord
            ? "Mevcut kayıt bilgilerini görüntüleyebilir veya güncelleyebilirsiniz."
            : "Örnek listeye eklenecek kayıt bilgilerini girin."
        }
        onSave={handleSave}
        onCancel={closeDrawer}
        saveLabel="Kaydet"
        cancelLabel="İptal"
        footerExtra={
          editingRecord ? (
            <Button
              type="button"
              label="Sil"
              icon="pi pi-trash"
              severity="danger"
              text
              size="small"
              onClick={() => handleDeleteConfirm(editingRecord)}
            />
          ) : undefined
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="template-code"
                className="text-xs font-medium text-slate-700"
              >
                Kayıt Kodu <span className="text-red-500">*</span>
              </label>
              <InputText
                id="template-code"
                value={form.code}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, code: event.target.value }))
                }
                placeholder="Örn: MOD-009"
                className="w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="template-status"
                className="text-xs font-medium text-slate-700"
              >
                Durum
              </label>
              <Dropdown
                inputId="template-status"
                value={form.status}
                options={STATUS_OPTIONS}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    status: event.value as ErpStatusKey,
                  }))
                }
                placeholder="Durum seçiniz"
                className="w-full"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="template-name"
              className="text-xs font-medium text-slate-700"
            >
              Kayıt Adı <span className="text-red-500">*</span>
            </label>
            <InputText
              id="template-name"
              value={form.name}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, name: event.target.value }))
              }
              placeholder="Kayıt adını girin"
              className="w-full"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="template-category"
                className="text-xs font-medium text-slate-700"
              >
                Kategori
              </label>
              <Dropdown
                inputId="template-category"
                value={form.category}
                options={CATEGORY_OPTIONS}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    category: String(event.value),
                  }))
                }
                placeholder="Kategori seçiniz"
                className="w-full"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="template-amount"
                className="text-xs font-medium text-slate-700"
              >
                Tutar (TRY)
              </label>
              <InputNumber
                inputId="template-amount"
                value={form.amount}
                onValueChange={(event) =>
                  setForm((prev) => ({ ...prev, amount: event.value ?? 0 }))
                }
                mode="currency"
                currency="TRY"
                locale="tr-TR"
                min={0}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="template-owner"
              className="text-xs font-medium text-slate-700"
            >
              Sorumlu
            </label>
            <InputText
              id="template-owner"
              value={form.owner}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, owner: event.target.value }))
              }
              placeholder="Sorumlu kişi adı"
              className="w-full"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="template-notes"
              className="text-xs font-medium text-slate-700"
            >
              Notlar
            </label>
            <InputTextarea
              id="template-notes"
              value={form.notes}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, notes: event.target.value }))
              }
              rows={4}
              autoResize
              placeholder="İsteğe bağlı açıklama..."
              className="w-full"
            />
          </div>
        </div>
      </DetailDrawer>
    </div>
  );
}

