"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Tag } from "primereact/tag";
import { FormField } from "@/components/shared/FormField";
import {
  downloadCirculationDraftPdf,
  downloadCommercialInvoiceExcel,
  downloadCommercialInvoicePdf,
  downloadCustomsBrokerZip,
  downloadPackingListExcel,
  downloadPackingListPdf,
  downloadProformaPdf,
  sendBrokerPackageEmail,
} from "@/features/export/orders/api";
import { CIRCULATION_DOC_LABELS, TRADE_ZONE_LABELS } from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type { ExportOrderDetailDto } from "@/types/api";

export function OrderDocumentsTab({
  order,
  canGenerate,
  canSendEmail,
}: {
  order: ExportOrderDetailDto;
  canGenerate: boolean;
  canSendEmail: boolean;
}) {
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [brokerEmail, setBrokerEmail] = useState(
    order.shipment?.customsBrokerEmail ?? "",
  );
  const [ccEmail, setCcEmail] = useState("");
  const [subject, setSubject] = useState(
    `${order.orderNumber} Gümrük Evrak Paketi`,
  );
  const [note, setNote] = useState("");

  const circ = order.circulationRecommendation;

  const runDownload = async (key: string, fn: () => Promise<void>) => {
    setDownloadingKey(key);
    try {
      await fn();
      showGlobalToast({
        severity: "success",
        summary: "İndirme Başlatıldı",
        detail: "Belge başarıyla oluşturuldu.",
        life: 2500,
      });
    } catch (err) {
      showApiErrorToast(err, "Belge İndirilemedi");
    } finally {
      setDownloadingKey(null);
    }
  };

  const sendEmailMutation = useMutation({
    mutationFn: () =>
      sendBrokerPackageEmail(order.id, {
        brokerEmail: brokerEmail.trim() || null,
        ccEmail: ccEmail.trim() || null,
        subject: subject.trim() || null,
        note: note.trim() || null,
      }),
    onSuccess: () => {
      setEmailDialogOpen(false);
      showGlobalToast({
        severity: "success",
        summary: "E-posta Gönderildi",
        detail: "Gümrük müşaviri evrak paketi başarıyla iletildi.",
        life: 3500,
      });
    },
    onError: (err) => showApiErrorToast(err, "E-posta Gönderilemedi"),
  });

  const docCards = [
    {
      key: "proforma-pdf",
      title: "Proforma Fatura",
      subtitle: "PDF",
      icon: "pi pi-file-pdf",
      iconColor: "text-red-600 bg-red-50",
      action: () => downloadProformaPdf(order.id, order.orderNumber),
    },
    {
      key: "ci-pdf",
      title: "Ticari Fatura (Commercial Invoice)",
      subtitle: "PDF",
      icon: "pi pi-file-pdf",
      iconColor: "text-red-600 bg-red-50",
      action: () => downloadCommercialInvoicePdf(order.id, order.orderNumber),
    },
    {
      key: "ci-xlsx",
      title: "Ticari Fatura (Commercial Invoice)",
      subtitle: "Excel (.xlsx)",
      icon: "pi pi-file-excel",
      iconColor: "text-emerald-600 bg-emerald-50",
      action: () => downloadCommercialInvoiceExcel(order.id, order.orderNumber),
    },
    {
      key: "pl-pdf",
      title: "Çeki Listesi (Packing List)",
      subtitle: "PDF",
      icon: "pi pi-file-pdf",
      iconColor: "text-red-600 bg-red-50",
      action: () => downloadPackingListPdf(order.id, order.orderNumber),
    },
    {
      key: "pl-xlsx",
      title: "Çeki Listesi (Packing List)",
      subtitle: "Excel (.xlsx)",
      icon: "pi pi-file-excel",
      iconColor: "text-emerald-600 bg-emerald-50",
      action: () => downloadPackingListExcel(order.id, order.orderNumber),
    },
    {
      key: "circ-pdf",
      title: CIRCULATION_DOC_LABELS[circ.requiredDocumentType] ?? circ.documentTitle,
      subtitle: "Taslak PDF",
      icon: "pi pi-verified",
      iconColor: "text-blue-600 bg-blue-50",
      action: () => downloadCirculationDraftPdf(order.id, order.orderNumber),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Dolaşım Belgesi Önerisi */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 text-sm font-semibold text-slate-900">
                {circ.documentTitle}
              </h3>
              <Tag value={circ.requiredDocumentType} severity="info" />
              <Tag
                value={TRADE_ZONE_LABELS[circ.tradeZone]}
                severity="secondary"
              />
            </div>
            <p className="m-0 mt-1 text-xs text-slate-600">
              {circ.warningMessage}
            </p>
          </div>
        </div>

        <p className="m-0 rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs text-slate-700">
          <strong>Müşavir Talimatı:</strong> {circ.brokerInstruction}
        </p>

        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="rounded-lg bg-white p-2.5 border border-blue-100">
            <span className="text-slate-400">Toplam Paket</span>
            <p className="m-0 mt-0.5 font-semibold text-slate-800 tabular-nums">
              {circ.totalPackages}
            </p>
          </div>
          <div className="rounded-lg bg-white p-2.5 border border-blue-100">
            <span className="text-slate-400">Net / Brüt (kg)</span>
            <p className="m-0 mt-0.5 font-semibold text-slate-800 tabular-nums">
              {formatNumber(circ.totalNetWeightKg)} /{" "}
              {formatNumber(circ.totalGrossWeightKg)}
            </p>
          </div>
          <div className="rounded-lg bg-white p-2.5 border border-blue-100">
            <span className="text-slate-400">Hacim (CBM)</span>
            <p className="m-0 mt-0.5 font-semibold text-slate-800 tabular-nums">
              {formatNumber(circ.totalVolumeCbm, 4)}
            </p>
          </div>
          <div className="rounded-lg bg-white p-2.5 border border-blue-100">
            <span className="text-slate-400">Fatura Tutarı</span>
            <p className="m-0 mt-0.5 font-semibold text-slate-800 tabular-nums">
              {formatCurrency(circ.totalInvoiceAmount, circ.currency)}
            </p>
          </div>
        </div>

        {circ.hsCodes.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-medium text-slate-600">GTİP Kodları:</span>
            {circ.hsCodes.map((code) => (
              <span
                key={code}
                className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
              >
                {code}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Evrak İndirme Kartları */}
      {!canGenerate ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
          Evrak üretme ve indirme yetkiniz (<code>Export.Documents.Generate</code>)
          bulunmuyor.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {docCards.map((doc) => (
              <div
                key={doc.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${doc.iconColor}`}
                  >
                    <i className={`${doc.icon} text-base`} />
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 truncate text-xs font-semibold text-slate-800">
                      {doc.title}
                    </p>
                    <p className="m-0 text-[11px] text-slate-400">
                      {doc.subtitle}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  icon="pi pi-download"
                  size="small"
                  outlined
                  severity="secondary"
                  loading={downloadingKey === doc.key}
                  disabled={Boolean(downloadingKey && downloadingKey !== doc.key)}
                  onClick={() => void runDownload(doc.key, doc.action)}
                />
              </div>
            ))}
          </div>

          {/* Gümrük Müşaviri ZIP Paketi */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="m-0 text-sm font-semibold text-slate-900">
                Gümrük Müşaviri Tam Evrak Paketi (ZIP — 6 Dosya)
              </h3>
              <p className="m-0 mt-1 text-xs text-slate-500">
                Commercial Invoice (PDF+Excel), Packing List (PDF+Excel),
                Dolaşım Taslağı (PDF) ve CustomsSummary JSON tek arşivde.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                type="button"
                label="ZIP İndir"
                icon="pi pi-download"
                size="small"
                loading={downloadingKey === "zip"}
                onClick={() =>
                  void runDownload("zip", () =>
                    downloadCustomsBrokerZip(order.id, order.orderNumber),
                  )
                }
              />
              {canSendEmail ? (
                <Button
                  type="button"
                  label="Müşavire E-posta Gönder"
                  icon="pi pi-send"
                  size="small"
                  severity="secondary"
                  outlined
                  onClick={() => {
                    setBrokerEmail(order.shipment?.customsBrokerEmail ?? "");
                    setEmailDialogOpen(true);
                  }}
                />
              ) : null}
            </div>
          </div>
        </>
      )}

      <Dialog
        header="Gümrük Müşavirine Evrak Paketi Gönder"
        visible={emailDialogOpen}
        onHide={() => setEmailDialogOpen(false)}
        draggable={false}
        className="w-[92vw] max-w-lg"
      >
        <div className="space-y-4 pt-1">
          <FormField
            label="Müşavir E-posta"
            htmlFor="br-email"
            hint="Boş bırakılırsa sevkiyat kartındaki e-posta kullanılır."
          >
            <InputText
              id="br-email"
              type="email"
              value={brokerEmail}
              onChange={(e) => setBrokerEmail(e.target.value)}
              placeholder="musavir@gumruk.com"
              className="w-full"
            />
          </FormField>
          <FormField label="CC E-posta (Opsiyonel)" htmlFor="br-cc">
            <InputText
              id="br-cc"
              type="email"
              value={ccEmail}
              onChange={(e) => setCcEmail(e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Konu" htmlFor="br-subj">
            <InputText
              id="br-subj"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Ek Not" htmlFor="br-note">
            <InputTextarea
              id="br-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              autoResize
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
              onClick={() => setEmailDialogOpen(false)}
            />
            <Button
              type="button"
              label="Gönder"
              icon="pi pi-send"
              size="small"
              loading={sendEmailMutation.isPending}
              onClick={() => sendEmailMutation.mutate()}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
}

