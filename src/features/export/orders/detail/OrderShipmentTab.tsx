"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { FormField } from "@/components/shared/FormField";
import { upsertOrderShipment } from "@/features/export/orders/api";
import { TRANSPORT_DOC_OPTIONS, TRANSPORT_MODE_OPTIONS } from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { fromApiDate, toApiDate } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  ExportOrderDetailDto,
  TransportDocumentType,
  TransportMode,
} from "@/types/api";

export function OrderShipmentTab({
  order,
  canEdit,
}: {
  order: ExportOrderDetailDto;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const s = order.shipment;

  const [transportMode, setTransportMode] = useState<TransportMode>(
    s?.transportMode ?? "Road",
  );
  const [transportDocumentType, setTransportDocumentType] =
    useState<TransportDocumentType>(s?.transportDocumentType ?? "CMR");
  const [transportDocumentNumber, setTransportDocumentNumber] = useState(
    s?.transportDocumentNumber ?? "",
  );
  const [vehiclePlateOrContainerNo, setVehiclePlateOrContainerNo] = useState(
    s?.vehiclePlateOrContainerNo ?? "",
  );
  const [sealNumber, setSealNumber] = useState(s?.sealNumber ?? "");
  const [customsBrokerName, setCustomsBrokerName] = useState(
    s?.customsBrokerName ?? "",
  );
  const [customsBrokerEmail, setCustomsBrokerEmail] = useState(
    s?.customsBrokerEmail ?? "",
  );
  const [customsDeclarationNumber, setCustomsDeclarationNumber] = useState(
    s?.customsDeclarationNumber ?? "",
  );
  const [estimatedDepartureDate, setEstimatedDepartureDate] =
    useState<Date | null>(fromApiDate(s?.estimatedDepartureDate));
  const [estimatedArrivalDate, setEstimatedArrivalDate] = useState<Date | null>(
    fromApiDate(s?.estimatedArrivalDate),
  );
  const [actualDepartureDate, setActualDepartureDate] = useState<Date | null>(
    fromApiDate(s?.actualDepartureDate),
  );
  const [actualDepartureExchangeRate, setActualDepartureExchangeRate] =
    useState<number | null>(s?.actualDepartureExchangeRate ?? null);
  const [deliveredDate, setDeliveredDate] = useState<Date | null>(
    fromApiDate(s?.deliveredDate),
  );
  const [notes, setNotes] = useState(s?.notes ?? "");

  const saveMutation = useMutation({
    mutationFn: () =>
      upsertOrderShipment(order.id, {
        transportMode,
        transportDocumentType,
        transportDocumentNumber: transportDocumentNumber.trim() || null,
        vehiclePlateOrContainerNo: vehiclePlateOrContainerNo.trim() || null,
        sealNumber: sealNumber.trim() || null,
        customsBrokerName: customsBrokerName.trim() || null,
        customsBrokerEmail: customsBrokerEmail.trim() || null,
        customsDeclarationNumber: customsDeclarationNumber.trim() || null,
        estimatedDepartureDate: toApiDate(estimatedDepartureDate),
        estimatedArrivalDate: toApiDate(estimatedArrivalDate),
        actualDepartureDate: toApiDate(actualDepartureDate),
        actualDepartureExchangeRate: actualDepartureExchangeRate || null,
        deliveredDate: toApiDate(deliveredDate),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["export", "orders", order.id],
      });
      void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
      showGlobalToast({
        severity: "success",
        summary: "Kaydedildi",
        detail: "Sevkiyat ve gümrük bilgileri güncellendi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <FormField label="Taşıma Şekli" htmlFor="sh-mode">
          <Dropdown
            inputId="sh-mode"
            value={transportMode}
            options={TRANSPORT_MODE_OPTIONS}
            disabled={!canEdit}
            onChange={(e) => setTransportMode(e.value as TransportMode)}
            className="w-full"
          />
        </FormField>
        <FormField label="Taşıma Belgesi Tipi" htmlFor="sh-dtype">
          <Dropdown
            inputId="sh-dtype"
            value={transportDocumentType}
            options={TRANSPORT_DOC_OPTIONS}
            disabled={!canEdit}
            onChange={(e) =>
              setTransportDocumentType(e.value as TransportDocumentType)
            }
            className="w-full"
          />
        </FormField>
        <FormField label="Taşıma Belgesi No (CMR / B/L / AWB)" htmlFor="sh-dno">
          <InputText
            id="sh-dno"
            value={transportDocumentNumber}
            disabled={!canEdit}
            onChange={(e) => setTransportDocumentNumber(e.target.value)}
            className="w-full"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <FormField label="Araç Plakası / Konteyner No" htmlFor="sh-plate">
          <InputText
            id="sh-plate"
            value={vehiclePlateOrContainerNo}
            disabled={!canEdit}
            onChange={(e) => setVehiclePlateOrContainerNo(e.target.value)}
            className="w-full"
          />
        </FormField>
        <FormField label="Mühür (Seal) No" htmlFor="sh-seal">
          <InputText
            id="sh-seal"
            value={sealNumber}
            disabled={!canEdit}
            onChange={(e) => setSealNumber(e.target.value)}
            className="w-full"
          />
        </FormField>
        <FormField label="Gümrük Beyanname No" htmlFor="sh-decl">
          <InputText
            id="sh-decl"
            value={customsDeclarationNumber}
            disabled={!canEdit}
            onChange={(e) => setCustomsDeclarationNumber(e.target.value)}
            className="w-full"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <FormField label="Gümrük Müşaviri Adı" htmlFor="sh-broker">
          <InputText
            id="sh-broker"
            value={customsBrokerName}
            disabled={!canEdit}
            onChange={(e) => setCustomsBrokerName(e.target.value)}
            className="w-full"
          />
        </FormField>
        <FormField label="Gümrük Müşaviri E-posta" htmlFor="sh-bemail">
          <InputText
            id="sh-bemail"
            type="email"
            value={customsBrokerEmail}
            disabled={!canEdit}
            onChange={(e) => setCustomsBrokerEmail(e.target.value)}
            placeholder="musavir@gumruk.com"
            className="w-full"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Tahmini Çıkış (ETD)" htmlFor="sh-etd">
          <Calendar
            inputId="sh-etd"
            value={estimatedDepartureDate}
            disabled={!canEdit}
            onChange={(e) =>
              setEstimatedDepartureDate((e.value as Date) ?? null)
            }
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
        <FormField label="Tahmini Varış (ETA)" htmlFor="sh-eta">
          <Calendar
            inputId="sh-eta"
            value={estimatedArrivalDate}
            disabled={!canEdit}
            onChange={(e) => setEstimatedArrivalDate((e.value as Date) ?? null)}
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
        <FormField label="Fiili Çıkış Tarihi" htmlFor="sh-atd">
          <Calendar
            inputId="sh-atd"
            value={actualDepartureDate}
            disabled={!canEdit}
            onChange={(e) => setActualDepartureDate((e.value as Date) ?? null)}
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
        <FormField label="Teslim Tarihi" htmlFor="sh-deliv">
          <Calendar
            inputId="sh-deliv"
            value={deliveredDate}
            disabled={!canEdit}
            onChange={(e) => setDeliveredDate((e.value as Date) ?? null)}
            dateFormat="dd.mm.yy"
            showIcon
            showButtonBar
            className="w-full"
          />
        </FormField>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <FormField
          label="Fiili Çıkış Kuru"
          htmlFor="sh-rate"
          hint="Fiili çıkış tarihi girilip boş bırakılırsa TCMB kuru otomatik kaydedilir."
        >
          <InputNumber
            inputId="sh-rate"
            value={actualDepartureExchangeRate}
            disabled={!canEdit}
            onValueChange={(e) =>
              setActualDepartureExchangeRate(e.value ?? null)
            }
            maxFractionDigits={4}
            placeholder="Otomatik TCMB"
            className="w-full"
            inputClassName="w-full tabular-nums"
          />
        </FormField>
        <FormField
          label="Sevkiyat Notları"
          htmlFor="sh-notes"
          className="md:col-span-2"
        >
          <InputTextarea
            id="sh-notes"
            value={notes}
            disabled={!canEdit}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            autoResize
            className="w-full"
          />
        </FormField>
      </div>

      {canEdit ? (
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <Button
            type="button"
            label="Sevkiyat Bilgilerini Kaydet"
            icon="pi pi-check"
            size="small"
            loading={saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
          />
        </div>
      ) : null}
    </div>
  );
}

