"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { Calendar } from "primereact/calendar";
import { Column } from "primereact/column";
import { confirmDialog } from "primereact/confirmdialog";
import { DataTable } from "primereact/datatable";
import { Dropdown } from "primereact/dropdown";
import { InputNumber } from "primereact/inputnumber";
import { InputText } from "primereact/inputtext";
import { Tag } from "primereact/tag";
import { DetailDrawer } from "@/components/shared/DetailDrawer";
import { FormErrorSummary } from "@/components/shared/FormErrorSummary";
import { FormField } from "@/components/shared/FormField";
import {
  createOrderExpense,
  createOrderPayment,
  deleteOrderExpense,
  deleteOrderPayment,
  getOrderProfitability,
} from "@/features/export/finance/api";
import {
  BALANCE_STATUS_SEVERITY,
  CURRENCY_OPTIONS,
  EXPENSE_TYPE_LABELS,
  EXPENSE_TYPE_OPTIONS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_OPTIONS,
} from "@/lib/constants";
import { mapValidationErrors, showApiErrorToast } from "@/lib/errors";
import {
  formatCurrency,
  formatDate,
  formatPercent,
  formatRate,
  toApiDate,
} from "@/lib/formatters";
import { orderExpenseSchema, orderPaymentSchema, validateWithZod } from "@/lib/zod";
import { showGlobalToast } from "@/app/providers";
import type {
  CurrencyType,
  ExpenseType,
  ExportOrderDetailDto,
  ExportOrderExpenseDto,
  ExportPaymentDto,
  PaymentMethodType,
} from "@/types/api";

export function OrderFinanceTab({
  order,
  canViewFinance,
  canManageFinance,
}: {
  order: ExportOrderDetailDto;
  canViewFinance: boolean;
  canManageFinance: boolean;
}) {
  const queryClient = useQueryClient();
  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Expense form
  const [expType, setExpType] = useState<ExpenseType>("Freight");
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expCurrency, setExpCurrency] = useState<CurrencyType>(order.currency);
  const [expRate, setExpRate] = useState<number | null>(null);
  const [expDate, setExpDate] = useState<Date | null>(new Date());
  const [expInvoiceNo, setExpInvoiceNo] = useState("");

  // Payment form
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payCurrency, setPayCurrency] = useState<CurrencyType>(order.currency);
  const [payRate, setPayRate] = useState<number | null>(null);
  const [payDate, setPayDate] = useState<Date | null>(new Date());
  const [payDueDate, setPayDueDate] = useState<Date | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethodType>(
    order.paymentMethod,
  );
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");

  const profitabilityQuery = useQuery({
    queryKey: ["export", "orders", order.id, "profitability"],
    queryFn: () => getOrderProfitability(order.id),
    enabled: canViewFinance,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id],
    });
    void queryClient.invalidateQueries({
      queryKey: ["export", "orders", order.id, "profitability"],
    });
    void queryClient.invalidateQueries({ queryKey: ["export", "orders"] });
    void queryClient.invalidateQueries({ queryKey: ["export", "dashboard"] });
  };

  const addExpenseMutation = useMutation({
    mutationFn: () =>
      createOrderExpense(order.id, {
        expenseType: expType,
        description: expDesc.trim(),
        amount: expAmount,
        currency: expCurrency,
        exchangeRateToTry: expRate || null,
        expenseDate: toApiDate(expDate) ?? "",
        invoiceOrReceiptNo: expInvoiceNo.trim() || null,
      }),
    onSuccess: () => {
      setExpenseDrawerOpen(false);
      setExpDesc("");
      setExpAmount(0);
      setExpRate(null);
      setExpInvoiceNo("");
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Masraf Eklendi",
        detail: "Sipariş masrafı kaydedildi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: (id: string) => deleteOrderExpense(order.id, id),
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Masraf kaydı silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  const addPaymentMutation = useMutation({
    mutationFn: () =>
      createOrderPayment(order.id, {
        amount: payAmount,
        currency: payCurrency,
        exchangeRateToTry: payRate || null,
        paymentDate: toApiDate(payDate) ?? "",
        dueDate: toApiDate(payDueDate),
        paymentMethod: payMethod,
        referenceNumber: payRef.trim() || null,
        notes: payNotes.trim() || null,
      }),
    onSuccess: () => {
      setPaymentDrawerOpen(false);
      setPayAmount(0);
      setPayRate(null);
      setPayRef("");
      setPayNotes("");
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Tahsilat Eklendi",
        detail: "Tahsilat kaydı başarıyla işlendi.",
        life: 2500,
      });
    },
    onError: (err) => {
      const apiErr = showApiErrorToast(err);
      setErrors(mapValidationErrors(apiErr));
    },
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (id: string) => deleteOrderPayment(order.id, id),
    onSuccess: () => {
      invalidate();
      showGlobalToast({
        severity: "success",
        summary: "Silindi",
        detail: "Tahsilat kaydı silindi.",
        life: 2500,
      });
    },
    onError: (err) => showApiErrorToast(err),
  });

  if (!canViewFinance) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
        Finans ve kârlılık bilgilerini görüntüleme yetkiniz bulunmuyor.
      </div>
    );
  }

  const prof = profitabilityQuery.data;

  const handleSaveExpense = () => {
    const val = validateWithZod(orderExpenseSchema, {
      expenseType: expType,
      description: expDesc,
      amount: expAmount,
      currency: expCurrency,
      exchangeRateToTry: expRate,
      expenseDate: toApiDate(expDate) ?? "",
      invoiceOrReceiptNo: expInvoiceNo || null,
    });
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    addExpenseMutation.mutate();
  };

  const handleSavePayment = () => {
    const val = validateWithZod(orderPaymentSchema, {
      amount: payAmount,
      currency: payCurrency,
      exchangeRateToTry: payRate,
      paymentDate: toApiDate(payDate) ?? "",
      dueDate: toApiDate(payDueDate),
      paymentMethod: payMethod,
      referenceNumber: payRef || null,
      notes: payNotes || null,
    });
    if (!val.success) {
      setErrors(val.fieldErrors);
      return;
    }
    setErrors({});
    addPaymentMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Kârlılık Özeti */}
      {prof ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="m-0 text-sm font-semibold text-slate-900">
              Sipariş Kârlılık Analizi (TRY)
            </h3>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Sipariş Kuru: {formatRate(prof.exchangeRateAtOrder)}</span>
              <span>·</span>
              <span>
                Referans Kur: {formatRate(prof.referenceCurrentOrDepartureRate)}
              </span>
              <Tag
                value={prof.balanceStatus}
                severity={BALANCE_STATUS_SEVERITY[prof.balanceStatus]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="m-0 text-[11px] text-slate-500">Satış Geliri (Ref)</p>
              <p className="m-0 mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {formatCurrency(prof.salesRevenueAtReferenceRateTry, "TRY")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="m-0 text-[11px] text-slate-500">Ürün Maliyeti</p>
              <p className="m-0 mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {formatCurrency(prof.totalProductCostTry, "TRY")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="m-0 text-[11px] text-slate-500">Toplam Masraf</p>
              <p className="m-0 mt-1 text-sm font-semibold text-slate-900 tabular-nums">
                {formatCurrency(prof.totalExpensesTry, "TRY")}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="m-0 text-[11px] text-slate-500">Kur Farkı Kâr/Zarar</p>
              <p
                className={`m-0 mt-1 text-sm font-semibold tabular-nums ${
                  prof.fxGainLossTry >= 0 ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {formatCurrency(prof.fxGainLossTry, "TRY")}
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                prof.netProfitTry >= 0
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-red-200 bg-red-50"
              }`}
            >
              <p className="m-0 text-[11px] text-slate-600">
                Net Kâr ({formatPercent(prof.profitMarginPercent)})
              </p>
              <p
                className={`m-0 mt-1 text-sm font-bold tabular-nums ${
                  prof.netProfitTry >= 0 ? "text-emerald-800" : "text-red-800"
                }`}
              >
                {formatCurrency(prof.netProfitTry, "TRY")}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Masraflar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="m-0 text-sm font-semibold text-slate-900">
            Sipariş Masrafları ({order.expenses.length})
          </h3>
          {canManageFinance ? (
            <Button
              type="button"
              label="Masraf Ekle"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setExpenseDrawerOpen(true);
              }}
            />
          ) : null}
        </div>

        <DataTable
          value={order.expenses}
          dataKey="id"
          size="small"
          stripedRows
          emptyMessage="Kayıtlı masraf bulunmuyor."
          className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
        >
          <Column
            header="Kategori"
            body={(r: ExportOrderExpenseDto) =>
              EXPENSE_TYPE_LABELS[r.expenseType]
            }
          />
          <Column field="description" header="Açıklama" />
          <Column
            header="Tarih"
            body={(r: ExportOrderExpenseDto) => formatDate(r.expenseDate)}
          />
          <Column
            header="Tutar"
            align="right"
            body={(r: ExportOrderExpenseDto) => (
              <span className="tabular-nums">
                {formatCurrency(r.amount, r.currency)}
              </span>
            )}
          />
          <Column
            header="TRY Karşılığı"
            align="right"
            body={(r: ExportOrderExpenseDto) => (
              <span className="font-semibold tabular-nums">
                {formatCurrency(r.amountInTry, "TRY")}
              </span>
            )}
          />
          {canManageFinance ? (
            <Column
              header="Sil"
              align="right"
              body={(r: ExportOrderExpenseDto) => (
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  onClick={() =>
                    confirmDialog({
                      header: "Masraf Sil",
                      message: `"${r.description}" masrafını silmek istiyor musunuz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deleteExpenseMutation.mutate(r.id),
                    })
                  }
                />
              )}
            />
          ) : null}
        </DataTable>
      </div>

      {/* Tahsilatlar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="m-0 text-sm font-semibold text-slate-900">
            Tahsilatlar ({order.payments.length})
          </h3>
          {canManageFinance ? (
            <Button
              type="button"
              label="Tahsilat Ekle"
              icon="pi pi-plus"
              size="small"
              onClick={() => {
                setErrors({});
                setPayAmount(
                  order.remainingBalance > 0 ? order.remainingBalance : 0,
                );
                setPaymentDrawerOpen(true);
              }}
            />
          ) : null}
        </div>

        <DataTable
          value={order.payments}
          dataKey="id"
          size="small"
          stripedRows
          emptyMessage="Henüz tahsilat kaydı bulunmuyor."
          className="erp-datatable rounded-lg border border-slate-200 overflow-hidden"
        >
          <Column
            header="Tarih"
            body={(r: ExportPaymentDto) => formatDate(r.paymentDate)}
          />
          <Column
            header="Ödeme Şekli"
            body={(r: ExportPaymentDto) =>
              PAYMENT_METHOD_LABELS[r.paymentMethod]
            }
          />
          <Column
            field="referenceNumber"
            header="Referans / Dekont"
            body={(r: ExportPaymentDto) => r.referenceNumber || "-"}
          />
          <Column
            header="Kur"
            align="right"
            body={(r: ExportPaymentDto) => (
              <span className="tabular-nums">
                {formatRate(r.exchangeRateToTry)}
              </span>
            )}
          />
          <Column
            header="Tutar"
            align="right"
            body={(r: ExportPaymentDto) => (
              <span className="font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(r.amount, r.currency)}
              </span>
            )}
          />
          {canManageFinance ? (
            <Column
              header="Sil"
              align="right"
              body={(r: ExportPaymentDto) => (
                <Button
                  type="button"
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  size="small"
                  onClick={() =>
                    confirmDialog({
                      header: "Tahsilat Sil",
                      message: `Bu tahsilat kaydını silmek istiyor musunuz?`,
                      acceptLabel: "Sil",
                      rejectLabel: "Vazgeç",
                      acceptClassName: "p-button-danger",
                      accept: () => deletePaymentMutation.mutate(r.id),
                    })
                  }
                />
              )}
            />
          ) : null}
        </DataTable>
      </div>

      {/* Masraf Drawer */}
      <DetailDrawer
        visible={expenseDrawerOpen}
        onHide={() => setExpenseDrawerOpen(false)}
        title="Yeni Masraf Ekle"
        onSave={handleSaveExpense}
        saving={addExpenseMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <FormField label="Masraf Tipi" htmlFor="ex-type" required>
            <Dropdown
              inputId="ex-type"
              value={expType}
              options={EXPENSE_TYPE_OPTIONS}
              onChange={(e) => setExpType(e.value as ExpenseType)}
              className="w-full"
            />
          </FormField>
          <FormField
            label="Açıklama"
            htmlFor="ex-desc"
            required
            error={errors.description}
          >
            <InputText
              id="ex-desc"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              className="w-full"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Tutar"
              htmlFor="ex-amt"
              required
              error={errors.amount}
            >
              <InputNumber
                inputId="ex-amt"
                value={expAmount}
                onValueChange={(e) => setExpAmount(e.value ?? 0)}
                min={0.01}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Döviz" htmlFor="ex-cur">
              <Dropdown
                inputId="ex-cur"
                value={expCurrency}
                options={CURRENCY_OPTIONS}
                onChange={(e) => setExpCurrency(e.value as CurrencyType)}
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Tarih"
              htmlFor="ex-date"
              required
              error={errors.expenseDate}
            >
              <Calendar
                inputId="ex-date"
                value={expDate}
                onChange={(e) => setExpDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
            <FormField label="TRY Kuru (Opsiyonel)" htmlFor="ex-rate">
              <InputNumber
                inputId="ex-rate"
                value={expRate}
                onValueChange={(e) => setExpRate(e.value ?? null)}
                maxFractionDigits={4}
                placeholder="Otomatik TCMB"
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <FormField label="Fatura / Makbuz No" htmlFor="ex-inv">
            <InputText
              id="ex-inv"
              value={expInvoiceNo}
              onChange={(e) => setExpInvoiceNo(e.target.value)}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>

      {/* Tahsilat Drawer */}
      <DetailDrawer
        visible={paymentDrawerOpen}
        onHide={() => setPaymentDrawerOpen(false)}
        title="Yeni Tahsilat Ekle"
        onSave={handleSavePayment}
        saving={addPaymentMutation.isPending}
      >
        <div className="space-y-4">
          <FormErrorSummary errors={errors} />
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Tutar"
              htmlFor="py-amt"
              required
              error={errors.amount}
            >
              <InputNumber
                inputId="py-amt"
                value={payAmount}
                onValueChange={(e) => setPayAmount(e.value ?? 0)}
                min={0.01}
                maxFractionDigits={2}
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
            <FormField label="Döviz" htmlFor="py-cur">
              <Dropdown
                inputId="py-cur"
                value={payCurrency}
                options={CURRENCY_OPTIONS}
                onChange={(e) => setPayCurrency(e.value as CurrencyType)}
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label="Tahsilat Tarihi"
              htmlFor="py-date"
              required
              error={errors.paymentDate}
            >
              <Calendar
                inputId="py-date"
                value={payDate}
                onChange={(e) => setPayDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                className="w-full"
              />
            </FormField>
            <FormField label="Vade Tarihi" htmlFor="py-due">
              <Calendar
                inputId="py-due"
                value={payDueDate}
                onChange={(e) => setPayDueDate((e.value as Date) ?? null)}
                dateFormat="dd.mm.yy"
                showIcon
                showButtonBar
                className="w-full"
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Ödeme Şekli" htmlFor="py-method">
              <Dropdown
                inputId="py-method"
                value={payMethod}
                options={PAYMENT_METHOD_OPTIONS}
                onChange={(e) => setPayMethod(e.value as PaymentMethodType)}
                className="w-full"
              />
            </FormField>
            <FormField label="TRY Kuru (Opsiyonel)" htmlFor="py-rate">
              <InputNumber
                inputId="py-rate"
                value={payRate}
                onValueChange={(e) => setPayRate(e.value ?? null)}
                maxFractionDigits={4}
                placeholder="Otomatik TCMB"
                className="w-full"
                inputClassName="w-full tabular-nums"
              />
            </FormField>
          </div>
          <FormField label="Referans / Dekont No" htmlFor="py-ref">
            <InputText
              id="py-ref"
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              className="w-full"
            />
          </FormField>
          <FormField label="Not" htmlFor="py-note">
            <InputText
              id="py-note"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full"
            />
          </FormField>
        </div>
      </DetailDrawer>
    </div>
  );
}

