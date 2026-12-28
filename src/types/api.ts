// --- Ortak Zarflar ---
export interface ProblemDetails {
  status: number;
  title: string;
  detail: string;
  errors?: Record<string, string[]>;
  extensions?: {
    errors?: Record<string, string[]>;
  };
}

export interface GenericResult<T> {
  isSuccess: boolean;
  errorMessage: string | null;
  data: T | null;
  statusCode: string;
  problemDetails: ProblemDetails | null;
}

export interface PagedRequest {
  pageNumber?: number;
  pageSize?: number; // max 200
  search?: string;
  sortBy?: string;
  sortDescending?: boolean;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// --- Enum'lar (String Union) ---
export type CurrencyType = "USD" | "EUR" | "GBP" | "TRY";

export type IncotermType = "EXW" | "FCA" | "FOB" | "CFR" | "CIF" | "DAP" | "DDP";

export type PaymentMethodType =
  | "Advance"
  | "LetterOfCredit"
  | "CashAgainstDocuments"
  | "CashAgainstGoods"
  | "OpenAccount";

export type ExportOrderStatus =
  | "Quote"
  | "ConfirmedOrder"
  | "InProductionOrWarehouse"
  | "DocumentsReady"
  | "InCustoms"
  | "InTransit"
  | "AwaitingPayment"
  | "Closed";

export type OrderPriority = "Low" | "Normal" | "High" | "Urgent";

export type SampleStatus =
  | "Preparing"
  | "Sent"
  | "Approved"
  | "RevisionRequested"
  | "Rejected";

export type TransportMode = "Road" | "Sea" | "Air" | "Multimodal";
export type TransportDocumentType = "CMR" | "BillOfLading" | "AWB";
export type CirculationDocumentType = "ATR" | "EUR1" | "CertificateOfOrigin";
export type CountryTradeZone = "EuropeanUnion" | "EftaOrFta" | "Other";

export type ExpenseType =
  | "Freight"
  | "Insurance"
  | "Customs"
  | "BankFee"
  | "Storage"
  | "Commission"
  | "Other";

export type IbkbStatus = "Open" | "PartiallyClosed" | "Closed" | "Overdue";
export type StockFileFormat = "Excel" | "Pdf" | "Csv" | "Manual";

// --- System Discovery ---
export interface EndpointLinkDto {
  relativePath: string;
  url: string;
}

export type EndpointKey =
  | "systemEndpoints"
  | "auth"
  | "users"
  | "roles"
  | "auditLogs"
  | "exportCustomers"
  | "exportLogistics"
  | "exportProducts"
  | "exportSupplierStocks"
  | "exportSamples"
  | "exportOrders"
  | "exportKanban"
  | "exportIbkb"
  | "exportExchangeRates"
  | "exportDashboardSummary"
  | "exportDashboardAlerts";

export interface ApiEndpointManifestDto {
  environment: string;
  baseUrl: string;
  pathBase: string;
  routePrefix: string;
  chatHubUrl: string;
  endpoints: Record<EndpointKey, EndpointLinkDto> & {
    adminSystemSettings?: EndpointLinkDto;
    chat?: EndpointLinkDto;
    adminMessaging?: EndpointLinkDto;
    hrDashboard?: EndpointLinkDto;
    hrOrganization?: EndpointLinkDto;
    hrEmployees?: EndpointLinkDto;
    hrTimesheets?: EndpointLinkDto;
    hrLeaves?: EndpointLinkDto;
    hrPayroll?: EndpointLinkDto;
    hrFinance?: EndpointLinkDto;
    hrLifecycle?: EndpointLinkDto;
    hrEngagement?: EndpointLinkDto;
  };
}

// --- Identity ---
export interface LoginRequest {
  userNameOrEmail: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface CurrentUserDto {
  id: string;
  userName: string;
  email: string;
  fullName: string;
  department: string | null;
  title: string | null;
  isActive: boolean;
  roles: string[];
  permissions: string[];
  lastLoginAt: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  user: CurrentUserDto;
}

export interface UserListDto {
  id: string;
  userName: string;
  email: string;
  fullName: string;
  department: string | null;
  title: string | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  roles: string[];
}

export interface UserFilterRequest extends PagedRequest {
  isActive?: boolean;
  role?: string;
}

export interface CreateUserRequest {
  userName: string;
  email: string;
  fullName: string;
  password: string;
  department?: string | null;
  title?: string | null;
  isActive: boolean;
  roles: string[];
}

export interface UpdateUserRequest {
  email: string;
  fullName: string;
  department?: string | null;
  title?: string | null;
  isActive: boolean;
  roles: string[];
}

export interface RoleDto {
  id: string;
  name: string;
  permissions: string[];
}

export interface CreateRoleRequest {
  name: string;
  permissions?: string[] | null;
}

export interface UpdateRolePermissionsRequest {
  permissions: string[];
}

export interface PermissionDefinitionDto {
  code: string;
  module: string;
  description: string;
}

// --- Audit ---
export interface AuditLogDto {
  id: string;
  userId: string | null;
  userName: string | null;
  action: string;
  module: string;
  entityName: string;
  entityId: string | null;
  oldValues: string | null; // JSON string
  newValues: string | null; // JSON string
  summary: string | null;
  ipAddress: string | null;
  endpoint: string | null;
  httpMethod: string | null;
  timestamp: string;
}

export interface AuditLogFilterRequest extends PagedRequest {
  userId?: string;
  userName?: string;
  module?: string;
  action?: string;
  entityName?: string;
  entityId?: string;
  fromDate?: string;
  toDate?: string;
}

// --- Admin: System Runtime Settings ---
export interface SystemRuntimeSettingsDto {
  baseUrl: string;
  pathBase: string;
  routePrefix: string;
  chatHubPath: string;
  allowedCorsOrigins: string[];
  allowAllCorsOrigins: boolean;
  enableSwagger: boolean;
  tcmbTodayXmlUrl: string;
  tcmbHistoricalXmlUrlTemplate: string;
  notes: string | null;
  requiresRestart: boolean;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface UpdateSystemRuntimeSettingsRequest {
  baseUrl: string;
  pathBase: string;
  routePrefix: string;
  chatHubPath: string;
  allowedCorsOrigins: string[];
  allowAllCorsOrigins: boolean;
  enableSwagger: boolean;
  tcmbTodayXmlUrl: string;
  tcmbHistoricalXmlUrlTemplate: string;
  notes?: string | null;
}

export interface AddCorsOriginRequest {
  origin: string;
}

// --- Export: Customers ---
export interface ExportCustomerDto {
  id: string;
  companyName: string;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  countryCode: string;
  countryName: string;
  tradeZone: CountryTradeZone;
  address: string | null;
  taxOrEoriNumber: string | null;
  defaultCurrency: CurrencyType;
  paymentTermDays: number;
  riskLimit: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateExportCustomerRequest {
  companyName: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  countryCode: string; // 2-char ISO (DE, GB, US)
  countryName: string;
  tradeZone: CountryTradeZone;
  address?: string | null;
  taxOrEoriNumber?: string | null;
  defaultCurrency: CurrencyType;
  paymentTermDays: number; // 0..365
  riskLimit: number; // >= 0
  notes?: string | null;
}

export type UpdateExportCustomerRequest = CreateExportCustomerRequest;

export interface ExportCustomerFilterRequest extends PagedRequest {
  countryCode?: string;
  tradeZone?: CountryTradeZone;
}

export interface CustomerBalanceSummaryDto {
  customerId: string;
  companyName: string;
  currency: CurrencyType;
  totalOrderedAmount: number;
  totalPaidAmount: number;
  remainingBalance: number;
  balanceStatus: "Borçlu" | "Alacaklı" | "Kapalı";
  overdueAmount: number;
  openOrderCount: number;
  overdueOrderCount: number;
}

export interface CustomerRiskSummaryDto {
  customerId: string;
  companyName: string;
  currency: CurrencyType;
  riskLimit: number;
  currentExposure: number;
  availableRiskLimit: number;
  riskUtilizationPercent: number;
  isRiskLimitExceeded: boolean;
  isNearRiskLimit: boolean; // >= %85
  overdueAmount: number;
  balancesByCurrency: CustomerBalanceSummaryDto[];
}

// --- Export: Logistics ---
export interface LogisticsContactDto {
  id: string;
  companyName: string;
  contactFullName: string;
  phone: string | null;
  email: string | null;
  transportModesNote: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateLogisticsContactRequest {
  companyName: string;
  contactFullName: string;
  phone?: string | null;
  email?: string | null;
  transportModesNote?: string | null;
  notes?: string | null;
}

export type UpdateLogisticsContactRequest = CreateLogisticsContactRequest;

// --- Export: Products (Ürün Kartı / Kataloğu) ---
export interface ExportProductDto {
  id: string;
  productCode: string;
  name: string;
  description: string | null;
  category: string | null;
  hsCode: string | null;
  originCountry: string;
  fabricOrMaterial: string | null;
  color: string | null;
  sizeOrWidth: string | null;
  defaultUnit: string;
  defaultUnitPrice: number;
  defaultUnitCost: number;
  defaultCurrency: CurrencyType;
  unitNetWeightKg: number | null;
  defaultSupplierName: string | null;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface ExportProductLookupDto {
  id: string;
  productCode: string;
  name: string;
  hsCode: string | null;
  originCountry: string;
  fabricOrMaterial: string | null;
  color: string | null;
  sizeOrWidth: string | null;
  defaultUnit: string;
  defaultUnitPrice: number;
  defaultUnitCost: number;
  defaultCurrency: CurrencyType;
}

export interface CreateExportProductRequest {
  productCode?: string | null; // boşsa PRD-YYYY-0001 otomatik üretilir
  name: string;
  description?: string | null;
  category?: string | null;
  hsCode?: string | null;
  originCountry?: string | null; // default: "Made in Turkey"
  fabricOrMaterial?: string | null;
  color?: string | null;
  sizeOrWidth?: string | null;
  defaultUnit: string;
  defaultUnitPrice: number;
  defaultUnitCost: number;
  defaultCurrency: CurrencyType;
  unitNetWeightKg?: number | null;
  defaultSupplierName?: string | null;
  isActive?: boolean;
  notes?: string | null;
}

export interface UpdateExportProductRequest
  extends Omit<CreateExportProductRequest, "productCode" | "isActive"> {
  productCode: string;
  isActive: boolean;
}

export interface ToggleExportProductStatusRequest {
  isActive: boolean;
}

export interface ExportProductFilterRequest extends PagedRequest {
  category?: string;
  supplierName?: string;
  hsCode?: string;
  isActive?: boolean;
}

// --- Export: Supplier Stocks ---
export interface SupplierStockImportDto {
  id: string;
  supplierName: string;
  fileName: string;
  fileFormat: StockFileFormat;
  importedAt: string;
  totalRows: number;
  notes: string | null;
  createdBy: string | null;
}

export interface SupplierStockItemDto {
  id: string;
  importId: string | null;
  supplierName: string;
  productCode: string | null;
  productName: string;
  color: string | null;
  sizeOrWidth: string | null;
  quantity: number;
  unit: string;
  warehouse: string | null;
  unitPrice: number | null;
  currency: CurrencyType | null;
  notes: string | null;
  createdAt: string;
}

export interface CreateSupplierStockItemRequest {
  supplierName: string;
  productCode?: string | null;
  productName: string;
  color?: string | null;
  sizeOrWidth?: string | null;
  quantity: number;
  unit: string;
  warehouse?: string | null;
  unitPrice?: number | null;
  currency?: CurrencyType | null;
  notes?: string | null;
}

export type UpdateSupplierStockItemRequest = CreateSupplierStockItemRequest;

export interface SupplierStockFilterRequest extends PagedRequest {
  supplierName?: string;
  importId?: string;
  productCode?: string;
  color?: string;
  minQuantity?: number;
}

export interface SupplierStockOfferDto {
  supplierName: string;
  productCode: string | null;
  productName: string;
  color: string | null;
  sizeOrWidth: string | null;
  totalQuantity: number;
  unit: string;
  latestUnitPrice: number | null;
  currency: CurrencyType | null;
  lastUpdatedAt: string;
}

export interface SupplierStockComparisonDto {
  query: string;
  offers: SupplierStockOfferDto[];
  totalCombinedQuantity: number;
}

// --- Export: Samples ---
export interface ExportSampleDto {
  id: string;
  sampleCode: string;
  customerId: string;
  customerName: string;
  exportProductId: string | null;
  productDescription: string;
  fabricOrMaterial: string | null;
  color: string | null;
  size: string | null;
  quantity: number;
  unit: string;
  courierCompany: string | null;
  trackingNumber: string | null;
  sentDate: string | null;
  status: SampleStatus;
  notes: string | null;
  convertedOrderId: string | null;
  createdAt: string;
}

export interface CreateExportSampleRequest {
  customerId: string;
  exportProductId?: string | null; // seçilirse boş bırakılan alanlar ürün kartından otomatik dolar
  productDescription?: string | null;
  fabricOrMaterial?: string | null;
  color?: string | null;
  size?: string | null;
  quantity: number;
  unit?: string | null;
  courierCompany?: string | null;
  trackingNumber?: string | null;
  sentDate?: string | null;
  status: SampleStatus;
  notes?: string | null;
}

export type UpdateExportSampleRequest = Omit<CreateExportSampleRequest, "customerId">;

export interface UpdateSampleStatusRequest {
  status: SampleStatus;
  notes?: string | null;
}

export interface ConvertSampleToOrderRequest {
  currency: CurrencyType;
  incoterm: IncotermType;
  paymentMethod: PaymentMethodType;
  unitPrice: number;
  unitCost: number;
  quantity: number;
  hsCode?: string | null;
  deliveryDeadline?: string | null;
  notes?: string | null;
}

export interface ExportSampleFilterRequest extends PagedRequest {
  customerId?: string;
  status?: SampleStatus;
}

// --- Export: Orders, Packing, Notes, Shipment & Kanban ---
export interface ExportOrderItemDto {
  id: string;
  exportProductId: string | null;
  productCode: string | null;
  description: string;
  hsCode: string | null;
  originCountry: string;
  color: string | null;
  size: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  lineCostTotal: number;
}

export interface UpsertExportOrderItemRequest {
  exportProductId?: string | null; // seçilirse boş/0 alanlar ürün kartından otomatik dolar
  productCode?: string | null;
  description?: string | null;
  hsCode?: string | null;
  originCountry?: string | null; // default: "Made in Turkey"
  color?: string | null;
  size?: string | null;
  quantity: number;
  unit?: string | null;
  unitPrice: number;
  unitCost: number;
}

export interface ExportOrderNoteDto {
  id: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
  createdBy: string | null;
}

export interface CreateExportOrderNoteRequest {
  content: string;
  isPinned?: boolean;
}

export interface ExportPackingItemDto {
  id: string;
  packageNumber: string;
  packageType: string; // "Koli" | "Rulo" | "Top" | "Palet"
  productDescription: string;
  color: string | null;
  size: string | null;
  quantity: number;
  unit: string;
  netWeightKg: number;
  grossWeightKg: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  volumeCbm: number;
}

export interface UpsertExportPackingItemRequest {
  packageNumber: string;
  packageType: string;
  productDescription: string;
  color?: string | null;
  size?: string | null;
  quantity: number;
  unit: string;
  netWeightKg: number;
  grossWeightKg: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  volumeCbm?: number | null; // null/0 ise L*W*H/1_000_000 otomatik hesaplanır
}

export interface ExportShipmentDto {
  id: string;
  exportOrderId: string;
  transportMode: TransportMode;
  transportDocumentType: TransportDocumentType;
  transportDocumentNumber: string | null;
  vehiclePlateOrContainerNo: string | null;
  sealNumber: string | null;
  customsBrokerName: string | null;
  customsBrokerEmail: string | null;
  customsDeclarationNumber: string | null;
  estimatedDepartureDate: string | null;
  estimatedArrivalDate: string | null;
  actualDepartureDate: string | null;
  actualDepartureExchangeRate: number | null;
  deliveredDate: string | null;
  notes: string | null;
}

export type UpsertExportShipmentRequest = Omit<ExportShipmentDto, "id" | "exportOrderId">;

export interface CirculationDocumentDraftDto {
  orderId: string;
  orderNumber: string;
  customerName: string;
  countryCode: string;
  countryName: string;
  tradeZone: CountryTradeZone;
  requiredDocumentType: CirculationDocumentType;
  documentTitle: string;
  warningMessage: string;
  brokerInstruction: string;
  hsCodes: string[];
  originCountries: string[];
  totalNetWeightKg: number;
  totalGrossWeightKg: number;
  totalVolumeCbm: number;
  totalPackages: number;
  totalInvoiceAmount: number;
  currency: CurrencyType;
  incoterm: IncotermType;
  transportDocumentNumber: string | null;
  vehiclePlateOrContainerNo: string | null;
}

export interface SendBrokerPackageRequest {
  brokerEmail?: string | null;
  ccEmail?: string | null;
  subject?: string | null;
  note?: string | null;
}

export interface ExportOrderListDto {
  id: string;
  orderNumber: string;
  proformaNumber: string | null;
  customerId: string;
  customerName: string;
  countryCode: string;
  logisticsCompany: string | null;
  logisticsContactName: string | null;
  status: ExportOrderStatus;
  kanbanOrder: number;
  priority: OrderPriority;
  orderDate: string;
  deliveryDeadline: string | null;
  paymentDueDate: string | null;
  currency: CurrencyType;
  incoterm: IncotermType;
  paymentMethod: PaymentMethodType;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  balanceStatus: "Borçlu" | "Alacaklı" | "Kapalı";
  hasMissingDocuments: boolean;
  actualDepartureDate: string | null;
}

export interface ExportOrderDetailDto {
  id: string;
  orderNumber: string;
  proformaNumber: string | null;
  proformaValidUntil: string | null;
  customerId: string;
  customerName: string;
  countryCode: string;
  countryName: string;
  tradeZone: CountryTradeZone;
  logisticsContactId: string | null;
  logisticsContact: LogisticsContactDto | null;
  sampleId: string | null;
  status: ExportOrderStatus;
  kanbanOrder: number;
  priority: OrderPriority;
  orderDate: string;
  deliveryDeadline: string | null;
  paymentDueDate: string | null;
  currency: CurrencyType;
  incoterm: IncotermType;
  paymentMethod: PaymentMethodType;
  lcNumber: string | null;
  lcExpiryDate: string | null;
  exchangeRateAtOrder: number;
  notes: string | null;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  balanceStatus: "Borçlu" | "Alacaklı" | "Kapalı";
  missingDocumentWarnings: string[];
  circulationRecommendation: CirculationDocumentDraftDto;
  items: ExportOrderItemDto[];
  orderNotes: ExportOrderNoteDto[];
  packingItems: ExportPackingItemDto[];
  shipment: ExportShipmentDto | null;
  expenses: ExportOrderExpenseDto[];
  payments: ExportPaymentDto[];
  ibkbDabRecords: ExportIbkbDabDto[];
  createdAt: string;
  updatedAt: string | null;
}

export interface CreateExportOrderRequest {
  customerId: string;
  logisticsContactId?: string | null;
  status: ExportOrderStatus;
  priority: OrderPriority;
  orderDate?: string | null;
  deliveryDeadline?: string | null;
  paymentDueDate?: string | null;
  proformaValidUntil?: string | null;
  currency: CurrencyType;
  incoterm: IncotermType;
  paymentMethod: PaymentMethodType;
  lcNumber?: string | null;
  lcExpiryDate?: string | null;
  exchangeRateAtOrder?: number | null; // null ise TCMB kuru otomatik alınır
  notes?: string | null;
  items?: UpsertExportOrderItemRequest[] | null;
}

export interface UpdateExportOrderRequest {
  customerId: string;
  logisticsContactId?: string | null;
  priority: OrderPriority;
  deliveryDeadline?: string | null;
  paymentDueDate?: string | null;
  proformaValidUntil?: string | null;
  currency: CurrencyType;
  incoterm: IncotermType;
  paymentMethod: PaymentMethodType;
  lcNumber?: string | null;
  lcExpiryDate?: string | null;
  exchangeRateAtOrder?: number | null;
  notes?: string | null;
}

export interface UpdatePriorityDeadlineRequest {
  priority: OrderPriority;
  deliveryDeadline?: string | null;
  paymentDueDate?: string | null;
}

export interface ExportOrderFilterRequest extends PagedRequest {
  customerId?: string;
  status?: ExportOrderStatus;
  priority?: OrderPriority;
  currency?: CurrencyType;
  deadlineFrom?: string;
  deadlineTo?: string;
}

export interface KanbanCardDto {
  id: string;
  orderNumber: string;
  customerName: string;
  countryCode: string;
  status: ExportOrderStatus;
  kanbanOrder: number;
  priority: OrderPriority;
  deliveryDeadline: string | null;
  currency: CurrencyType;
  totalAmount: number;
  remainingBalance: number;
  hasMissingDocuments: boolean;
  noteCount: number;
}

export interface KanbanColumnDto {
  status: ExportOrderStatus;
  title: string;
  count: number;
  cards: KanbanCardDto[];
}

export interface KanbanBoardDto {
  columns: KanbanColumnDto[];
}

export interface KanbanMoveRequest {
  targetStatus: ExportOrderStatus;
  targetIndex: number; // 0-tabanlı sıra indeksi (backend clamp eder)
}

// --- Export: Finance, İBKB/DAB & TCMB ---
export interface ExportOrderExpenseDto {
  id: string;
  exportOrderId: string;
  expenseType: ExpenseType;
  description: string;
  amount: number;
  currency: CurrencyType;
  exchangeRateToTry: number;
  amountInTry: number;
  expenseDate: string;
  invoiceOrReceiptNo: string | null;
}

export interface CreateExportOrderExpenseRequest {
  expenseType: ExpenseType;
  description: string;
  amount: number;
  currency: CurrencyType;
  exchangeRateToTry?: number | null;
  expenseDate: string;
  invoiceOrReceiptNo?: string | null;
}

export interface ExportPaymentDto {
  id: string;
  exportOrderId: string;
  amount: number;
  currency: CurrencyType;
  exchangeRateToTry: number;
  paymentDate: string;
  dueDate: string | null;
  paymentMethod: PaymentMethodType;
  referenceNumber: string | null;
  notes: string | null;
}

export interface CreateExportPaymentRequest {
  amount: number;
  currency: CurrencyType;
  exchangeRateToTry?: number | null;
  paymentDate: string;
  dueDate?: string | null;
  paymentMethod: PaymentMethodType;
  referenceNumber?: string | null;
  notes?: string | null;
}

export interface ExpenseCategorySummaryDto {
  expenseType: ExpenseType;
  totalInTry: number;
}

export interface OrderProfitabilityDto {
  orderId: string;
  orderNumber: string;
  currency: CurrencyType;
  totalSalesAmountFx: number;
  exchangeRateAtOrder: number;
  referenceCurrentOrDepartureRate: number;
  salesRevenueAtOrderRateTry: number;
  salesRevenueAtReferenceRateTry: number;
  totalProductCostFx: number;
  totalProductCostTry: number;
  totalExpensesTry: number;
  expensesByCategory: ExpenseCategorySummaryDto[];
  fxGainLossTry: number;
  netProfitTry: number;
  profitMarginPercent: number;
  totalPaidFx: number;
  remainingBalanceFx: number;
  balanceStatus: "Borçlu" | "Alacaklı" | "Kapalı";
}

export interface ExportIbkbDabDto {
  id: string;
  exportOrderId: string;
  orderNumber: string;
  customerName: string;
  documentNumber: string;
  bankName: string | null;
  actualDepartureDate: string;
  legalDeadlineDate: string; // actualDepartureDate + 180 gün
  remainingDays: number;
  isOverdue: boolean;
  isDueSoon: boolean; // <= 30 gün
  expectedAmount: number;
  convertedAmount: number;
  remainingAmount: number;
  currency: CurrencyType;
  conversionRate: number | null;
  closedDate: string | null;
  status: IbkbStatus;
  notes: string | null;
}

export interface CreateIbkbDabRequest {
  exportOrderId: string;
  documentNumber: string;
  bankName?: string | null;
  actualDepartureDate: string;
  expectedAmount: number;
  convertedAmount: number;
  currency: CurrencyType;
  conversionRate?: number | null;
  closedDate?: string | null;
  notes?: string | null;
}

export interface UpdateIbkbDabRequest {
  documentNumber: string;
  bankName?: string | null;
  expectedAmount: number;
  convertedAmount: number;
  conversionRate?: number | null;
  closedDate?: string | null;
  status: IbkbStatus;
  notes?: string | null;
}

export interface ExchangeRateDto {
  currency: CurrencyType;
  rateDate: string;
  forexBuying: number;
  forexSelling: number;
  banknoteBuying: number | null;
  banknoteSelling: number | null;
  source: "TCMB" | "Manual";
  fetchedAt: string;
}

export interface ManualExchangeRateRequest {
  currency: CurrencyType;
  rateDate: string;
  forexBuying: number;
  forexSelling: number;
  banknoteBuying?: number | null;
  banknoteSelling?: number | null;
}

// --- Export: Dashboard & Alerts ---
export interface CurrencyVolumeDto {
  currency: CurrencyType;
  totalOrderAmount: number;
  totalCollected: number;
  totalPending: number;
}

export interface StatusCountDto {
  status: ExportOrderStatus;
  title: string;
  count: number;
}

export interface ExportDashboardSummaryDto {
  totalActiveOrders: number;
  totalClosedOrders: number;
  totalCustomers: number;
  openSamplesCount: number;
  thisMonthShipmentsCount: number;
  criticalAlertsCount: number;
  ordersByStatus: StatusCountDto[];
  volumeByCurrency: CurrencyVolumeDto[];
}

export interface AlertItemDto {
  category:
    | "LoadingThisWeek"
    | "MissingDocuments"
    | "PaymentDue"
    | "RiskLimit"
    | "IbkbDeadline"
    | "LcExpiry"
    | "ExpiringProforma";
  severity: "Critical" | "Warning" | "Info";
  referenceId: string;
  referenceCode: string;
  title: string;
  message: string;
  dueDate: string | null;
}

export interface ExportCriticalAlertsDto {
  loadingThisWeek: AlertItemDto[];
  missingDocuments: AlertItemDto[];
  upcomingAndOverduePayments: AlertItemDto[];
  riskLimitAlerts: AlertItemDto[];
  ibkbDeadlines: AlertItemDto[];
  lcExpiryAlerts: AlertItemDto[];
  expiringProformas: AlertItemDto[];
}

