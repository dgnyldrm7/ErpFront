import { z } from "zod";

export const loginSchema = z.object({
  userNameOrEmail: z.string().trim().min(1, "Kullanıcı adı veya e-posta zorunludur."),
  password: z.string().min(1, "Şifre zorunludur."),
});

const passwordRule = z
  .string()
  .min(8, "Şifre en az 8 karakter olmalıdır.")
  .regex(/\d/, "Şifre en az 1 rakam içermelidir.");

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Mevcut şifre zorunludur."),
    newPassword: passwordRule,
    confirmPassword: z.string().min(1, "Şifre tekrarı zorunludur."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Yeni şifreler eşleşmiyor.",
    path: ["confirmPassword"],
  });

export const createUserSchema = z.object({
  userName: z
    .string()
    .trim()
    .min(3, "Kullanıcı adı en az 3 karakter olmalıdır.")
    .max(64, "Kullanıcı adı en fazla 64 karakter olabilir."),
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz.")
    .max(128, "E-posta en fazla 128 karakter olabilir."),
  fullName: z
    .string()
    .trim()
    .min(1, "Ad soyad zorunludur.")
    .max(128, "Ad soyad en fazla 128 karakter olabilir."),
  password: passwordRule,
  department: z.string().max(100, "Departman en fazla 100 karakter olabilir.").optional().nullable(),
  title: z.string().max(100, "Ünvan en fazla 100 karakter olabilir.").optional().nullable(),
  isActive: z.boolean(),
  roles: z.array(z.string()),
});

export const updateUserSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi giriniz.")
    .max(128, "E-posta en fazla 128 karakter olabilir."),
  fullName: z
    .string()
    .trim()
    .min(1, "Ad soyad zorunludur.")
    .max(128, "Ad soyad en fazla 128 karakter olabilir."),
  department: z.string().max(100, "Departman en fazla 100 karakter olabilir.").optional().nullable(),
  title: z.string().max(100, "Ünvan en fazla 100 karakter olabilir.").optional().nullable(),
  isActive: z.boolean(),
  roles: z.array(z.string()),
});

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Rol adı en az 2 karakter olmalıdır.")
    .max(64, "Rol adı en fazla 64 karakter olabilir."),
});

export function isValidAbsoluteHttpUrl(
  value: string,
  allowTemplateBraces = false,
): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  const candidate = allowTemplateBraces
    ? trimmed.replace(/\{[^}]+\}/g, "20260101")
    : trimmed;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const corsOriginSchema = z.object({
  origin: z
    .string()
    .trim()
    .refine(
      (v) => isValidAbsoluteHttpUrl(v),
      "Geçerli bir mutlak http:// veya https:// adresi giriniz.",
    ),
});

export const updateSystemRuntimeSettingsSchema = z.object({
  baseUrl: z
    .string()
    .trim()
    .refine(
      (v) => isValidAbsoluteHttpUrl(v),
      "Base URL geçerli bir http:// veya https:// adresi olmalıdır.",
    ),
  pathBase: z.string().trim(),
  routePrefix: z.string().trim().min(1, "Route prefix zorunludur."),
  chatHubPath: z
    .string()
    .trim()
    .min(1, "Chat hub path zorunludur.")
    .refine((v) => v.startsWith("/"), "Chat hub path '/' ile başlamalıdır."),
  allowedCorsOrigins: z.array(
    z
      .string()
      .trim()
      .refine(
        (v) => isValidAbsoluteHttpUrl(v),
        "Her CORS origin geçerli bir http:// veya https:// adresi olmalıdır.",
      ),
  ),
  allowAllCorsOrigins: z.boolean(),
  enableSwagger: z.boolean(),
  tcmbTodayXmlUrl: z
    .string()
    .trim()
    .refine(
      (v) => isValidAbsoluteHttpUrl(v),
      "TCMB güncel XML URL geçerli bir http:// veya https:// adresi olmalıdır.",
    ),
  tcmbHistoricalXmlUrlTemplate: z
    .string()
    .trim()
    .refine(
      (v) => isValidAbsoluteHttpUrl(v, true),
      "TCMB geçmiş XML şablonu geçerli bir http:// veya https:// adresi olmalıdır.",
    ),
  notes: z.string().optional().nullable(),
});

export const exportCustomerSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, "Firma adı zorunludur.")
    .max(200, "Firma adı en fazla 200 karakter olabilir."),
  contactPerson: z.string().optional().nullable(),
  email: z
    .string()
    .trim()
    .refine(
      (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Geçerli bir e-posta adresi giriniz.",
    )
    .optional()
    .nullable(),
  phone: z.string().optional().nullable(),
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: DE, GB, US)."),
  countryName: z
    .string()
    .trim()
    .min(1, "Ülke adı zorunludur.")
    .max(100, "Ülke adı en fazla 100 karakter olabilir."),
  tradeZone: z.enum(["EuropeanUnion", "EftaOrFta", "Other"]),
  address: z.string().optional().nullable(),
  taxOrEoriNumber: z.string().optional().nullable(),
  defaultCurrency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  paymentTermDays: z
    .number()
    .int("Vade günü tam sayı olmalıdır.")
    .min(0, "Vade günü 0 ile 365 arasında olmalıdır.")
    .max(365, "Vade günü 0 ile 365 arasında olmalıdır."),
  riskLimit: z.number().min(0, "Risk limiti negatif olamaz."),
  notes: z.string().optional().nullable(),
});

export const logisticsContactSchema = z.object({
  companyName: z.string().trim().min(1, "Firma adı zorunludur."),
  contactFullName: z.string().trim().min(1, "İlgili kişi zorunludur."),
  phone: z.string().optional().nullable(),
  email: z
    .string()
    .trim()
    .refine(
      (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Geçerli bir e-posta adresi giriniz.",
    )
    .optional()
    .nullable(),
  transportModesNote: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const supplierStockItemSchema = z.object({
  supplierName: z.string().trim().min(1, "Tedarikçi adı zorunludur."),
  productCode: z.string().optional().nullable(),
  productName: z.string().trim().min(1, "Ürün adı zorunludur."),
  color: z.string().optional().nullable(),
  sizeOrWidth: z.string().optional().nullable(),
  quantity: z.number().positive("Miktar 0'dan büyük olmalıdır."),
  unit: z.string().trim().min(1, "Birim zorunludur."),
  warehouse: z.string().optional().nullable(),
  unitPrice: z.number().min(0, "Birim fiyat negatif olamaz.").optional().nullable(),
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]).optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const createExportProductSchema = z.object({
  productCode: z.string().trim().max(64, "Ürün kodu en fazla 64 karakter olabilir.").optional().nullable(),
  name: z
    .string()
    .trim()
    .min(1, "Ürün adı zorunludur.")
    .max(250, "Ürün adı en fazla 250 karakter olabilir."),
  description: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  hsCode: z.string().optional().nullable(),
  originCountry: z.string().optional().nullable(),
  fabricOrMaterial: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  sizeOrWidth: z.string().optional().nullable(),
  defaultUnit: z
    .string()
    .trim()
    .min(1, "Varsayılan birim zorunludur.")
    .max(30, "Birim en fazla 30 karakter olabilir."),
  defaultUnitPrice: z.number().min(0, "Birim satış fiyatı negatif olamaz."),
  defaultUnitCost: z.number().min(0, "Birim maliyet negatif olamaz."),
  defaultCurrency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  unitNetWeightKg: z
    .number()
    .min(0, "Net ağırlık negatif olamaz.")
    .optional()
    .nullable(),
  defaultSupplierName: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  notes: z.string().optional().nullable(),
});

export const updateExportProductSchema = createExportProductSchema.extend({
  productCode: z
    .string()
    .trim()
    .min(1, "Ürün kodu zorunludur.")
    .max(64, "Ürün kodu en fazla 64 karakter olabilir."),
  isActive: z.boolean(),
});

const baseSampleFields = z.object({
  exportProductId: z.string().optional().nullable(),
  productDescription: z.string().optional().nullable(),
  fabricOrMaterial: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  quantity: z.number().positive("Miktar 0'dan büyük olmalıdır."),
  unit: z.string().optional().nullable(),
  courierCompany: z.string().optional().nullable(),
  trackingNumber: z.string().optional().nullable(),
  sentDate: z.string().optional().nullable(),
  status: z.enum(["Preparing", "Sent", "Approved", "RevisionRequested", "Rejected"]),
  notes: z.string().optional().nullable(),
});

function refineSampleProductFields(
  data: {
    exportProductId?: string | null;
    productDescription?: string | null;
    unit?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (!data.exportProductId) {
    if (!data.productDescription || !data.productDescription.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["productDescription"],
        message: "Ürün kartı seçilmediğinde ürün açıklaması zorunludur.",
      });
    }
    if (!data.unit || !data.unit.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["unit"],
        message: "Ürün kartı seçilmediğinde birim zorunludur.",
      });
    }
  }
}

export const exportSampleSchema = baseSampleFields
  .extend({
    customerId: z.string().min(1, "Müşteri seçimi zorunludur."),
  })
  .superRefine(refineSampleProductFields);

export const updateSampleSchema = baseSampleFields.superRefine(
  refineSampleProductFields,
);

export const convertSampleSchema = z.object({
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  incoterm: z.enum(["EXW", "FCA", "FOB", "CFR", "CIF", "DAP", "DDP"]),
  paymentMethod: z.enum([
    "Advance",
    "LetterOfCredit",
    "CashAgainstDocuments",
    "CashAgainstGoods",
    "OpenAccount",
  ]),
  unitPrice: z.number().positive("Birim satış fiyatı 0'dan büyük olmalıdır."),
  unitCost: z.number().min(0, "Birim maliyet negatif olamaz."),
  quantity: z.number().positive("Miktar 0'dan büyük olmalıdır."),
  hsCode: z.string().optional().nullable(),
  deliveryDeadline: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const orderItemSchema = z
  .object({
    exportProductId: z.string().optional().nullable(),
    productCode: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    hsCode: z.string().optional().nullable(),
    originCountry: z.string().optional().nullable(),
    color: z.string().optional().nullable(),
    size: z.string().optional().nullable(),
    quantity: z.number().positive("Miktar 0'dan büyük olmalıdır."),
    unit: z.string().optional().nullable(),
    unitPrice: z.number().min(0, "Birim fiyat negatif olamaz."),
    unitCost: z.number().min(0, "Birim maliyet negatif olamaz."),
  })
  .superRefine((data, ctx) => {
    if (!data.exportProductId) {
      if (!data.description || !data.description.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["description"],
          message: "Ürün kartı seçilmediğinde kalem açıklaması zorunludur.",
        });
      }
      if (!data.unit || !data.unit.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["unit"],
          message: "Ürün kartı seçilmediğinde birim zorunludur.",
        });
      }
    }
  });

export const packingItemSchema = z
  .object({
    packageNumber: z.string().trim().min(1, "Koli/Paket no zorunludur."),
    packageType: z.string().trim().min(1, "Paket tipi zorunludur."),
    productDescription: z.string().trim().min(1, "Ürün açıklaması zorunludur."),
    color: z.string().optional().nullable(),
    size: z.string().optional().nullable(),
    quantity: z.number().positive("Miktar 0'dan büyük olmalıdır."),
    unit: z.string().trim().min(1, "Birim zorunludur."),
    netWeightKg: z.number().min(0, "Net ağırlık negatif olamaz."),
    grossWeightKg: z.number().min(0, "Brüt ağırlık negatif olamaz."),
    lengthCm: z.number().min(0, "Uzunluk negatif olamaz.").optional().nullable(),
    widthCm: z.number().min(0, "Genişlik negatif olamaz.").optional().nullable(),
    heightCm: z.number().min(0, "Yükseklik negatif olamaz.").optional().nullable(),
    volumeCbm: z.number().min(0, "Hacim negatif olamaz.").optional().nullable(),
  })
  .refine((data) => data.grossWeightKg >= data.netWeightKg, {
    message: "Brüt ağırlık net ağırlıktan küçük olamaz.",
    path: ["grossWeightKg"],
  });

export const exportOrderHeaderSchema = z.object({
  customerId: z.string().min(1, "Müşteri seçimi zorunludur."),
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  incoterm: z.enum(["EXW", "FCA", "FOB", "CFR", "CIF", "DAP", "DDP"]),
  paymentMethod: z.enum([
    "Advance",
    "LetterOfCredit",
    "CashAgainstDocuments",
    "CashAgainstGoods",
    "OpenAccount",
  ]),
  priority: z.enum(["Low", "Normal", "High", "Urgent"]),
});

export const orderExpenseSchema = z.object({
  expenseType: z.enum([
    "Freight",
    "Insurance",
    "Customs",
    "BankFee",
    "Storage",
    "Commission",
    "Other",
  ]),
  description: z.string().trim().min(1, "Masraf açıklaması zorunludur."),
  amount: z.number().positive("Tutar 0'dan büyük olmalıdır."),
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  exchangeRateToTry: z.number().positive("Döviz kuru 0'dan büyük olmalıdır.").optional().nullable(),
  expenseDate: z.string().min(1, "Masraf tarihi zorunludur."),
  invoiceOrReceiptNo: z.string().optional().nullable(),
});

export const orderPaymentSchema = z.object({
  amount: z.number().positive("Tahsilat tutarı 0'dan büyük olmalıdır."),
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  exchangeRateToTry: z.number().positive("Döviz kuru 0'dan büyük olmalıdır.").optional().nullable(),
  paymentDate: z.string().min(1, "Ödeme tarihi zorunludur."),
  dueDate: z.string().optional().nullable(),
  paymentMethod: z.enum([
    "Advance",
    "LetterOfCredit",
    "CashAgainstDocuments",
    "CashAgainstGoods",
    "OpenAccount",
  ]),
  referenceNumber: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const createIbkbSchema = z.object({
  exportOrderId: z.string().min(1, "Sipariş seçimi zorunludur."),
  documentNumber: z.string().trim().min(1, "Belge numarası zorunludur."),
  bankName: z.string().optional().nullable(),
  actualDepartureDate: z.string().min(1, "Fiili çıkış tarihi zorunludur."),
  expectedAmount: z.number().positive("Beklenen tutar 0'dan büyük olmalıdır."),
  convertedAmount: z.number().min(0, "Bozdurulan tutar negatif olamaz."),
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  conversionRate: z.number().positive("Dönüşüm kuru 0'dan büyük olmalıdır.").optional().nullable(),
  closedDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateIbkbSchema = z.object({
  documentNumber: z.string().trim().min(1, "Belge numarası zorunludur."),
  bankName: z.string().optional().nullable(),
  expectedAmount: z.number().positive("Beklenen tutar 0'dan büyük olmalıdır."),
  convertedAmount: z.number().min(0, "Bozdurulan tutar negatif olamaz."),
  conversionRate: z.number().positive("Dönüşüm kuru 0'dan büyük olmalıdır.").optional().nullable(),
  closedDate: z.string().optional().nullable(),
  status: z.enum(["Open", "PartiallyClosed", "Closed", "Overdue"]),
  notes: z.string().optional().nullable(),
});

export const manualExchangeRateSchema = z.object({
  currency: z.enum(["USD", "EUR", "GBP", "TRY"]),
  rateDate: z.string().min(1, "Kur tarihi zorunludur."),
  forexBuying: z.number().positive("Döviz alış kuru 0'dan büyük olmalıdır."),
  forexSelling: z.number().positive("Döviz satış kuru 0'dan büyük olmalıdır."),
  banknoteBuying: z.number().positive("Efektif alış kuru 0'dan büyük olmalıdır.").optional().nullable(),
  banknoteSelling: z.number().positive("Efektif satış kuru 0'dan büyük olmalıdır.").optional().nullable(),
});

function localizeZodIssue(issue: z.core.$ZodIssue): string {
  const raw = issue.message?.trim() ?? "";
  const isDefaultEnglish =
    !raw ||
    /^Invalid input/i.test(raw) ||
    /^Too small/i.test(raw) ||
    /^Too big/i.test(raw) ||
    /^Invalid string/i.test(raw) ||
    /^Required$/i.test(raw) ||
    /^Expected /i.test(raw);

  if (!isDefaultEnglish) return raw;

  switch (issue.code) {
    case "invalid_type":
      return "Bu alan zorunludur veya geçerli bir değer girilmelidir.";
    case "too_small": {
      const min = (issue as { minimum?: number | bigint }).minimum;
      if (min !== undefined) {
        return `En az ${String(min)} olmalıdır.`;
      }
      return "Girilen değer izin verilen alt sınırın altında.";
    }
    case "too_big": {
      const max = (issue as { maximum?: number | bigint }).maximum;
      if (max !== undefined) {
        return `En fazla ${String(max)} olabilir.`;
      }
      return "Girilen değer izin verilen üst sınırı aşıyor.";
    }
    case "invalid_format":
      return "Geçerli formatta bir değer giriniz.";
    case "invalid_value":
      return "Lütfen geçerli bir seçenek belirleyiniz.";
    default:
      return raw || "Geçersiz değer.";
  }
}

function appendFieldMessage(
  map: Record<string, string>,
  key: string,
  message: string,
): void {
  if (!key || !message) return;
  const existing = map[key];
  if (!existing) {
    map[key] = message;
    return;
  }
  if (!existing.includes(message)) {
    map[key] = `${existing} ${message}`;
  }
}

export function validateWithZod<T>(
  schema: z.ZodType<T>,
  data: unknown,
): { success: true; data: T } | { success: false; fieldErrors: Record<string, string> } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const message = localizeZodIssue(issue);
    const fullPath =
      issue.path.length > 0 ? issue.path.map((p) => String(p)).join(".") : "_form";
    const topKey = issue.path.length > 0 ? String(issue.path[0]) : "_form";

    appendFieldMessage(fieldErrors, fullPath, message);
    if (topKey !== fullPath && !fieldErrors[topKey]) {
      fieldErrors[topKey] = message;
    }
  }

  return { success: false, fieldErrors };
}

export function clearFieldError(
  errors: Record<string, string>,
  field: string,
): Record<string, string> {
  const pascal = field.length > 0 ? field[0].toUpperCase() + field.slice(1) : field;
  if (!errors[field] && !errors[pascal] && !errors._form && !errors.form) {
    return errors;
  }
  const next = { ...errors };
  delete next[field];
  delete next[pascal];
  delete next._form;
  delete next.form;
  return next;
}

export function validateFieldWithZod<T>(
  schema: z.ZodType<T>,
  data: unknown,
  field: string,
): string | undefined {
  const result = validateWithZod(schema, data);
  if (result.success) return undefined;
  return result.fieldErrors[field];
}

