import type { TagProps } from "primereact/tag";
import type {
  CirculationDocumentType,
  CountryTradeZone,
  CurrencyType,
  ExpenseType,
  ExportOrderStatus,
  IbkbStatus,
  IncotermType,
  OrderPriority,
  PaymentMethodType,
  SampleStatus,
  StockFileFormat,
  TransportDocumentType,
  TransportMode,
} from "@/types/api";
import type {
  ChatRoomType,
  OutboxMessageStatus,
  SystemRole,
} from "@/types/chat";

export const BRAND_NAME = "MsbAlfa Plastik";
export const BRAND_LOGO_URL = "/msb-logo.png";

export type TagSeverity = NonNullable<TagProps["severity"]>;

export interface SelectOption<T extends string> {
  label: string;
  value: T;
}

export const PERMISSIONS = {
  UsersView: "Users.View",
  UsersManage: "Users.Manage",
  RolesView: "Roles.View",
  RolesManage: "Roles.Manage",
  AuditView: "Audit.View",
  SystemSettingsManage: "System.Settings.Manage",
  SystemMessagingManage: "System.Messaging.Manage",
  ChatAccess: "Chat.Access",
  ChatModerate: "Chat.Moderate",
  ExportDashboardView: "Export.Dashboard.View",
  ExportCustomersView: "Export.Customers.View",
  ExportCustomersManage: "Export.Customers.Manage",
  ExportLogisticsView: "Export.Logistics.View",
  ExportLogisticsManage: "Export.Logistics.Manage",
  ExportProductsView: "Export.Products.View",
  ExportProductsManage: "Export.Products.Manage",
  ExportStocksView: "Export.Stocks.View",
  ExportStocksImport: "Export.Stocks.Import",
  ExportStocksManage: "Export.Stocks.Manage",
  ExportSamplesView: "Export.Samples.View",
  ExportSamplesManage: "Export.Samples.Manage",
  ExportOrdersView: "Export.Orders.View",
  ExportOrdersCreate: "Export.Orders.Create",
  ExportOrdersEdit: "Export.Orders.Edit",
  ExportOrdersDelete: "Export.Orders.Delete",
  ExportOrdersKanbanMove: "Export.Orders.KanbanMove",
  ExportDocumentsGenerate: "Export.Documents.Generate",
  ExportDocumentsSendEmail: "Export.Documents.SendEmail",
  ExportFinanceView: "Export.Finance.View",
  ExportFinanceManage: "Export.Finance.Manage",
  ExportIbkbView: "Export.Ibkb.View",
  ExportIbkbManage: "Export.Ibkb.Manage",
  HrDashboardView: "Hr.Dashboard.View",
  HrOrganizationView: "Hr.Organization.View",
  HrOrganizationManage: "Hr.Organization.Manage",
  HrSelfServiceAccess: "Hr.SelfService.Access",
  HrEmployeesView: "Hr.Employees.View",
  HrEmployeesManage: "Hr.Employees.Manage",
  HrContractsView: "Hr.Contracts.View",
  HrContractsManage: "Hr.Contracts.Manage",
  HrAssetsView: "Hr.Assets.View",
  HrAssetsManage: "Hr.Assets.Manage",
  HrTimesheetsView: "Hr.Timesheets.View",
  HrTimesheetsManage: "Hr.Timesheets.Manage",
  HrTimesheetsApprove: "Hr.Timesheets.Approve",
  HrLeavesView: "Hr.Leaves.View",
  HrLeavesManagePolicies: "Hr.Leaves.ManagePolicies",
  HrLeavesRequest: "Hr.Leaves.Request",
  HrLeavesApprove: "Hr.Leaves.Approve",
  HrPayrollView: "Hr.Payroll.View",
  HrPayrollManageConfig: "Hr.Payroll.ManageConfig",
  HrPayrollSimulate: "Hr.Payroll.Simulate",
  HrPayrollCalculate: "Hr.Payroll.Calculate",
  HrPayrollApprove: "Hr.Payroll.Approve",
  HrDeductionsView: "Hr.Deductions.View",
  HrDeductionsManage: "Hr.Deductions.Manage",
  HrFinanceView: "Hr.Finance.View",
  HrFinanceManage: "Hr.Finance.Manage",
  HrRecruitmentView: "Hr.Recruitment.View",
  HrRecruitmentManage: "Hr.Recruitment.Manage",
  HrLifecycleView: "Hr.Lifecycle.View",
  HrLifecycleManage: "Hr.Lifecycle.Manage",
  HrPerformanceView: "Hr.Performance.View",
  HrPerformanceManage: "Hr.Performance.Manage",
  HrSurveysView: "Hr.Surveys.View",
  HrSurveysManage: "Hr.Surveys.Manage",
  HrSurveysRespond: "Hr.Surveys.Respond",
  HrSurveysAnalytics: "Hr.Surveys.Analytics",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ORDER_STATUS_LIST: ExportOrderStatus[] = [
  "Quote",
  "ConfirmedOrder",
  "InProductionOrWarehouse",
  "DocumentsReady",
  "InCustoms",
  "InTransit",
  "AwaitingPayment",
  "Closed",
];

export const ORDER_STATUS_META: Record<
  ExportOrderStatus,
  { label: string; severity: TagSeverity; accentClass: string; badgeClass: string }
> = {
  Quote: {
    label: "Teklif",
    severity: "info",
    accentClass: "border-t-sky-500",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  ConfirmedOrder: {
    label: "Onaylı Sipariş",
    severity: "info",
    accentClass: "border-t-blue-500",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  InProductionOrWarehouse: {
    label: "Üretimde / Depoda",
    severity: "warning",
    accentClass: "border-t-indigo-500",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  DocumentsReady: {
    label: "Evrak Hazır",
    severity: "info",
    accentClass: "border-t-cyan-500",
    badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  InCustoms: {
    label: "Gümrükte",
    severity: "warning",
    accentClass: "border-t-amber-500",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  InTransit: {
    label: "Yolda",
    severity: "info",
    accentClass: "border-t-violet-500",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
  AwaitingPayment: {
    label: "Tahsilat Bekliyor",
    severity: "warning",
    accentClass: "border-t-orange-500",
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
  },
  Closed: {
    label: "Kapandı",
    severity: "success",
    accentClass: "border-t-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export const ORDER_STATUS_OPTIONS: SelectOption<ExportOrderStatus>[] =
  ORDER_STATUS_LIST.map((value) => ({
    label: ORDER_STATUS_META[value].label,
    value,
  }));

export const ORDER_PRIORITY_META: Record<
  OrderPriority,
  { label: string; severity: TagSeverity; pillClass: string }
> = {
  Low: {
    label: "Düşük",
    severity: "secondary",
    pillClass: "bg-slate-100 text-slate-600",
  },
  Normal: {
    label: "Normal",
    severity: "info",
    pillClass: "bg-blue-50 text-blue-700",
  },
  High: {
    label: "Yüksek",
    severity: "warning",
    pillClass: "bg-amber-50 text-amber-700",
  },
  Urgent: {
    label: "Acil",
    severity: "danger",
    pillClass: "bg-red-50 text-red-700",
  },
};

export const ORDER_PRIORITY_OPTIONS: SelectOption<OrderPriority>[] = [
  { label: "Düşük", value: "Low" },
  { label: "Normal", value: "Normal" },
  { label: "Yüksek", value: "High" },
  { label: "Acil", value: "Urgent" },
];

export const SAMPLE_STATUS_META: Record<
  SampleStatus,
  { label: string; severity: TagSeverity }
> = {
  Preparing: { label: "Hazırlanıyor", severity: "info" },
  Sent: { label: "Gönderildi", severity: "warning" },
  Approved: { label: "Onaylandı", severity: "success" },
  RevisionRequested: { label: "Revizyon İstendi", severity: "warning" },
  Rejected: { label: "Reddedildi", severity: "danger" },
};

export const SAMPLE_STATUS_OPTIONS: SelectOption<SampleStatus>[] = [
  { label: "Hazırlanıyor", value: "Preparing" },
  { label: "Gönderildi", value: "Sent" },
  { label: "Onaylandı", value: "Approved" },
  { label: "Revizyon İstendi", value: "RevisionRequested" },
  { label: "Reddedildi", value: "Rejected" },
];

export const CURRENCY_OPTIONS: SelectOption<CurrencyType>[] = [
  { label: "USD ($)", value: "USD" },
  { label: "EUR (€)", value: "EUR" },
  { label: "GBP (£)", value: "GBP" },
  { label: "TRY (₺)", value: "TRY" },
];

export const INCOTERM_OPTIONS: SelectOption<IncotermType>[] = [
  { label: "EXW", value: "EXW" },
  { label: "FCA", value: "FCA" },
  { label: "FOB", value: "FOB" },
  { label: "CFR", value: "CFR" },
  { label: "CIF", value: "CIF" },
  { label: "DAP", value: "DAP" },
  { label: "DDP", value: "DDP" },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodType, string> = {
  Advance: "Peşin",
  LetterOfCredit: "Akreditif (L/C)",
  CashAgainstDocuments: "Vesaik Mukabili",
  CashAgainstGoods: "Mal Mukabili",
  OpenAccount: "Açık Hesap",
};

export const PAYMENT_METHOD_OPTIONS: SelectOption<PaymentMethodType>[] = [
  { label: "Peşin", value: "Advance" },
  { label: "Akreditif (L/C)", value: "LetterOfCredit" },
  { label: "Vesaik Mukabili", value: "CashAgainstDocuments" },
  { label: "Mal Mukabili", value: "CashAgainstGoods" },
  { label: "Açık Hesap", value: "OpenAccount" },
];

export const TRADE_ZONE_LABELS: Record<CountryTradeZone, string> = {
  EuropeanUnion: "Avrupa Birliği",
  EftaOrFta: "EFTA / STA",
  Other: "Diğer",
};

export const TRADE_ZONE_OPTIONS: SelectOption<CountryTradeZone>[] = [
  { label: "Avrupa Birliği", value: "EuropeanUnion" },
  { label: "EFTA / STA", value: "EftaOrFta" },
  { label: "Diğer", value: "Other" },
];

export const TRANSPORT_MODE_LABELS: Record<TransportMode, string> = {
  Road: "Karayolu",
  Sea: "Denizyolu",
  Air: "Havayolu",
  Multimodal: "Multimodal",
};

export const TRANSPORT_MODE_OPTIONS: SelectOption<TransportMode>[] = [
  { label: "Karayolu", value: "Road" },
  { label: "Denizyolu", value: "Sea" },
  { label: "Havayolu", value: "Air" },
  { label: "Multimodal", value: "Multimodal" },
];

export const TRANSPORT_DOC_LABELS: Record<TransportDocumentType, string> = {
  CMR: "CMR",
  BillOfLading: "Konşimento (B/L)",
  AWB: "Hava Konşimentosu (AWB)",
};

export const TRANSPORT_DOC_OPTIONS: SelectOption<TransportDocumentType>[] = [
  { label: "CMR", value: "CMR" },
  { label: "Konşimento (B/L)", value: "BillOfLading" },
  { label: "Hava Konşimentosu (AWB)", value: "AWB" },
];

export const CIRCULATION_DOC_LABELS: Record<CirculationDocumentType, string> = {
  ATR: "A.TR Dolaşım Belgesi",
  EUR1: "EUR.1 Dolaşım Belgesi",
  CertificateOfOrigin: "Menşe Şahadetnamesi",
};

export const EXPENSE_TYPE_LABELS: Record<ExpenseType, string> = {
  Freight: "Navlun",
  Insurance: "Sigorta",
  Customs: "Gümrük",
  BankFee: "Banka Masrafı",
  Storage: "Depolama",
  Commission: "Komisyon",
  Other: "Diğer",
};

export const EXPENSE_TYPE_OPTIONS: SelectOption<ExpenseType>[] = [
  { label: "Navlun", value: "Freight" },
  { label: "Sigorta", value: "Insurance" },
  { label: "Gümrük", value: "Customs" },
  { label: "Banka Masrafı", value: "BankFee" },
  { label: "Depolama", value: "Storage" },
  { label: "Komisyon", value: "Commission" },
  { label: "Diğer", value: "Other" },
];

export const IBKB_STATUS_META: Record<
  IbkbStatus,
  { label: string; severity: TagSeverity }
> = {
  Open: { label: "Açık", severity: "info" },
  PartiallyClosed: { label: "Kısmen Kapalı", severity: "warning" },
  Closed: { label: "Kapalı", severity: "success" },
  Overdue: { label: "Süresi Dolmuş", severity: "danger" },
};

export const IBKB_STATUS_OPTIONS: SelectOption<IbkbStatus>[] = [
  { label: "Açık", value: "Open" },
  { label: "Kısmen Kapalı", value: "PartiallyClosed" },
  { label: "Kapalı", value: "Closed" },
  { label: "Süresi Dolmuş", value: "Overdue" },
];

export const STOCK_FORMAT_LABELS: Record<StockFileFormat, string> = {
  Excel: "Excel",
  Pdf: "PDF",
  Csv: "CSV",
  Manual: "Manuel",
};

export const PACKAGE_TYPE_OPTIONS: SelectOption<string>[] = [
  { label: "Koli", value: "Koli" },
  { label: "Rulo", value: "Rulo" },
  { label: "Top", value: "Top" },
  { label: "Palet", value: "Palet" },
];

export const BALANCE_STATUS_SEVERITY: Record<
  "Borçlu" | "Alacaklı" | "Kapalı",
  TagSeverity
> = {
  Borçlu: "warning",
  Alacaklı: "info",
  Kapalı: "success",
};

export const ALERT_SEVERITY_META: Record<
  "Critical" | "Warning" | "Info",
  { label: string; severity: TagSeverity }
> = {
  Critical: { label: "Kritik", severity: "danger" },
  Warning: { label: "Uyarı", severity: "warning" },
  Info: { label: "Bilgi", severity: "info" },
};

export const STATUS_REQUIRING_DOC_CHECK: ExportOrderStatus[] = [
  "DocumentsReady",
  "InCustoms",
  "InTransit",
];

// --- Chat & Messaging ---
export const OUTBOX_STATUS_META: Record<
  OutboxMessageStatus,
  { label: string; severity: TagSeverity }
> = {
  Pending: { label: "Bekliyor", severity: "info" },
  Processing: { label: "İşleniyor", severity: "warning" },
  Processed: { label: "İşlendi", severity: "success" },
  Failed: { label: "Başarısız", severity: "danger" },
  DeadLettered: { label: "Dead-Letter", severity: "danger" },
};

export const OUTBOX_STATUS_OPTIONS: SelectOption<OutboxMessageStatus>[] = [
  { label: "Bekliyor", value: "Pending" },
  { label: "İşleniyor", value: "Processing" },
  { label: "İşlendi", value: "Processed" },
  { label: "Başarısız", value: "Failed" },
  { label: "Dead-Letter", value: "DeadLettered" },
];

export const CHAT_ROOM_TYPE_OPTIONS: SelectOption<ChatRoomType>[] = [
  { label: "Genel (Herkes)", value: "General" },
  { label: "Rol Bazlı", value: "RoleBased" },
];

export const ROLE_LABELS_TR: Record<string, string> = {
  Admin: "Yönetici",
  ExportManager: "İhracat Müdürü",
  ExportSpecialist: "İhracat Uzmanı",
  HrManager: "İK Müdürü",
  HrSpecialist: "İK Uzmanı",
  DepartmentManager: "Departman Yöneticisi",
  Finance: "Finans",
  Employee: "Çalışan",
  Viewer: "İzleyici",
};

export function formatRoleLabel(role: string): string {
  return ROLE_LABELS_TR[role] ?? role;
}

export const SYSTEM_ROLE_OPTIONS: SelectOption<SystemRole>[] = [
  { label: "Yönetici", value: "Admin" },
  { label: "İhracat Müdürü", value: "ExportManager" },
  { label: "İhracat Uzmanı", value: "ExportSpecialist" },
  { label: "İK Müdürü", value: "HrManager" },
  { label: "İK Uzmanı", value: "HrSpecialist" },
  { label: "Departman Yöneticisi", value: "DepartmentManager" },
  { label: "Finans", value: "Finance" },
  { label: "Çalışan", value: "Employee" },
  { label: "İzleyici", value: "Viewer" },
];

