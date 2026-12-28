import { z } from "zod";
import { normalizeTrIban } from "@/lib/hrConstants";

export const TR_IBAN_REGEX = /^TR\d{24}$/;
export const TR_TCKN_REGEX = /^\d{11}$/;
export const PHONE_REGEX = /^[+\d\s\-()]{7,25}$/;

const optionalTrIban = z
  .string()
  .optional()
  .nullable()
  .superRefine((val, ctx) => {
    if (!val || !val.trim()) return;
    const cleaned = normalizeTrIban(val);
    if (!cleaned.startsWith("TR")) {
      ctx.addIssue({
        code: "custom",
        message: "TR IBAN 'TR' ile başlamalıdır (örn: TR120006200000012345678901).",
      });
      return;
    }
    if (cleaned.length !== 26) {
      ctx.addIssue({
        code: "custom",
        message: `TR IBAN boşluksuz 26 karakter olmalıdır (girilen: ${cleaned.length} karakter).`,
      });
      return;
    }
    if (!TR_IBAN_REGEX.test(cleaned)) {
      ctx.addIssue({
        code: "custom",
        message: "TR IBAN 'TR' sonrası 24 adet rakam içermelidir (harf/özel karakter kullanılamaz).",
      });
    }
  });

const optionalNationalId = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (v) => !v || TR_TCKN_REGEX.test(v),
    "T.C. Kimlik No 11 haneli rakamlardan oluşmalıdır.",
  );

const optionalPhone = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (v) => !v || (PHONE_REGEX.test(v) && v.replace(/\D/g, "").length >= 7),
    "Geçerli bir telefon numarası giriniz (en az 7 rakam, örn: +905551112233).",
  );

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    "Geçerli bir e-posta adresi giriniz (örn: ad.soyad@firma.com).",
  );

export const hrBranchSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Şube kodu zorunludur.")
    .max(32, "Şube kodu en fazla 32 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "Şube adı zorunludur.")
    .max(150, "Şube adı en fazla 150 karakter olabilir."),
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
});

export const hrDepartmentSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Departman kodu zorunludur.")
    .max(32, "Departman kodu en fazla 32 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "Departman adı zorunludur.")
    .max(150, "Departman adı en fazla 150 karakter olabilir."),
  branchId: z.string().min(1, "Şube seçimi zorunludur."),
});

export const hrPositionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Pozisyon kodu zorunludur.")
    .max(32, "Pozisyon kodu en fazla 32 karakter olabilir."),
  title: z
    .string()
    .trim()
    .min(1, "Pozisyon ünvanı zorunludur.")
    .max(150, "Pozisyon ünvanı en fazla 150 karakter olabilir."),
  departmentId: z.string().min(1, "Departman seçimi zorunludur."),
});

export const hrWorkScheduleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Şablon kodu zorunludur.")
    .max(40, "Şablon kodu en fazla 40 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "Şablon adı zorunludur.")
    .max(150, "Şablon adı en fazla 150 karakter olabilir."),
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
  timeZoneId: z.string().trim().min(1, "Zaman dilimi zorunludur."),
  weeklyHours: z
    .number()
    .positive("Haftalık saat 0'dan büyük olmalıdır.")
    .max(168, "Haftalık saat en fazla 168 olabilir."),
  dailyStandardHours: z
    .number()
    .positive("Günlük standart saat 0'dan büyük olmalıdır.")
    .max(24, "Günlük standart saat en fazla 24 olabilir."),
  breakMinutesPerDay: z
    .number()
    .int("Mola süresi tam sayı olmalıdır.")
    .min(0, "Mola süresi negatif olamaz.")
    .max(480, "Günlük mola süresi en fazla 480 dakika olabilir."),
});

export const hrHolidaySchema = z.object({
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
  date: z.string().min(1, "Tarih zorunludur."),
  name: z
    .string()
    .trim()
    .min(1, "Tatil adı zorunludur.")
    .max(150, "Tatil adı en fazla 150 karakter olabilir."),
  paidHours: z
    .number()
    .min(0, "Ücretli saat negatif olamaz.")
    .max(24, "Ücretli saat en fazla 24 olabilir."),
});

export const hrEmployeeSchema = z
  .object({
    employeeNumber: z
      .string()
      .trim()
      .min(1, "Sicil no zorunludur.")
      .max(50, "Sicil no en fazla 50 karakter olabilir."),
    firstName: z
      .string()
      .trim()
      .min(1, "Ad zorunludur.")
      .max(100, "Ad en fazla 100 karakter olabilir."),
    lastName: z
      .string()
      .trim()
      .min(1, "Soyad zorunludur.")
      .max(100, "Soyad en fazla 100 karakter olabilir."),
    nationalIdNumber: optionalNationalId,
    phone: optionalPhone,
    emergencyContactPhone: optionalPhone,
    email: optionalEmail,
    iban: optionalTrIban,
    countryCode: z
      .string()
      .trim()
      .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
    branchId: z.string().min(1, "Şube seçimi zorunludur."),
    departmentId: z.string().min(1, "Departman seçimi zorunludur."),
    positionId: z.string().min(1, "Pozisyon seçimi zorunludur."),
    hireDate: z.string().min(1, "İşe giriş tarihi zorunludur."),
    probationEndDate: z.string().optional().nullable(),
    disabilityDegree: z
      .number()
      .int("Engellilik derecesi tam sayı olmalıdır.")
      .min(0, "Engellilik derecesi 0 ile 3 arasında olmalıdır.")
      .max(3, "Engellilik derecesi 0 ile 3 arasında olmalıdır."),
  })
  .refine(
    (d) => !d.probationEndDate || d.probationEndDate >= d.hireDate,
    {
      message: "Deneme süresi bitiş tarihi işe giriş tarihinden önce olamaz.",
      path: ["probationEndDate"],
    },
  );

export const hrContractSchema = z
  .object({
    employeeId: z.string().min(1, "Personel zorunludur."),
    contractNumber: z
      .string()
      .trim()
      .min(1, "Sözleşme no zorunludur.")
      .max(64, "Sözleşme no en fazla 64 karakter olabilir."),
    effectiveFrom: z.string().min(1, "Başlangıç tarihi zorunludur."),
    effectiveTo: z.string().optional().nullable(),
    baseSalary: z.number().positive("Ücret 0'dan büyük olmalıdır."),
    standardWeeklyHours: z
      .number()
      .positive("Haftalık saat 0'dan büyük olmalıdır.")
      .max(168, "Haftalık saat en fazla 168 olabilir."),
    standardMonthlyHours: z
      .number()
      .positive("Aylık saat 0'dan büyük olmalıdır.")
      .max(744, "Aylık saat en fazla 744 olabilir."),
  })
  .refine((d) => !d.effectiveTo || d.effectiveTo >= d.effectiveFrom, {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["effectiveTo"],
  });

export const hrDocumentSchema = z
  .object({
    employeeId: z.string().min(1, "Personel zorunludur."),
    documentType: z.string().trim().min(1, "Belge türü zorunludur."),
    title: z
      .string()
      .trim()
      .min(1, "Belge başlığı zorunludur.")
      .max(200, "Belge başlığı en fazla 200 karakter olabilir."),
    fileName: z
      .string()
      .trim()
      .min(1, "Dosya adı zorunludur.")
      .max(255, "Dosya adı en fazla 255 karakter olabilir."),
    storagePathOrUrl: z.string().trim().min(1, "Dosya yolu veya URL zorunludur."),
    issueDate: z.string().optional().nullable(),
    expiryDate: z.string().optional().nullable(),
  })
  .refine(
    (d) => !d.issueDate || !d.expiryDate || d.expiryDate >= d.issueDate,
    {
      message: "Son geçerlilik tarihi düzenleme tarihinden önce olamaz.",
      path: ["expiryDate"],
    },
  );

export const hrCompetencySchema = z
  .object({
    employeeId: z.string().min(1, "Personel zorunludur."),
    competencyName: z
      .string()
      .trim()
      .min(1, "Yetkinlik/sertifika adı zorunludur.")
      .max(150, "Yetkinlik/sertifika adı en fazla 150 karakter olabilir."),
    category: z.string().trim().min(1, "Kategori zorunludur."),
    proficiencyLevel: z
      .number()
      .int("Düzey tam sayı olmalıdır.")
      .min(1, "Yetkinlik düzeyi 1 ile 5 arasında olmalıdır.")
      .max(5, "Yetkinlik düzeyi 1 ile 5 arasında olmalıdır."),
    issueDate: z.string().optional().nullable(),
    expiryDate: z.string().optional().nullable(),
  })
  .refine(
    (d) => !d.issueDate || !d.expiryDate || d.expiryDate >= d.issueDate,
    {
      message: "Son geçerlilik tarihi düzenleme tarihinden önce olamaz.",
      path: ["expiryDate"],
    },
  );

export const hrAssetSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  assetCode: z
    .string()
    .trim()
    .min(1, "Zimmet kodu zorunludur.")
    .max(64, "Zimmet kodu en fazla 64 karakter olabilir."),
  assetName: z
    .string()
    .trim()
    .min(1, "Zimmet / araç adı zorunludur.")
    .max(150, "Zimmet / araç adı en fazla 150 karakter olabilir."),
  assignedDate: z.string().min(1, "Teslim tarihi zorunludur."),
});

export const hrShiftSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  shiftDate: z.string().min(1, "Vardiya tarihi zorunludur."),
  shiftName: z
    .string()
    .trim()
    .min(1, "Vardiya adı zorunludur.")
    .max(100, "Vardiya adı en fazla 100 karakter olabilir."),
  plannedStartTime: z.string().min(1, "Başlangıç saati zorunludur."),
  plannedEndTime: z.string().min(1, "Bitiş saati zorunludur."),
  breakMinutes: z
    .number()
    .int("Mola süresi tam sayı olmalıdır.")
    .min(0, "Mola süresi negatif olamaz.")
    .max(480, "Mola süresi en fazla 480 dakika olabilir."),
});

export const hrAttendanceSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  workDate: z.string().min(1, "Çalışma tarihi zorunludur."),
  breakMinutes: z
    .number()
    .int("Mola süresi tam sayı olmalıdır.")
    .min(0, "Mola süresi negatif olamaz.")
    .max(480, "Mola süresi en fazla 480 dakika olabilir."),
});

export const hrAttendanceAdjustSchema = z.object({
  workedMinutes: z
    .number()
    .int("Çalışılan dakika tam sayı olmalıdır.")
    .min(0, "Çalışılan dakika negatif olamaz.")
    .max(1440, "Çalışılan dakika 1440'tan (24 saat) fazla olamaz."),
  adjustmentReason: z
    .string()
    .trim()
    .min(3, "Düzeltme gerekçesi en az 3 karakter olmalıdır."),
});

export const hrLeaveTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "İzin kodu zorunludur.")
    .max(40, "İzin kodu en fazla 40 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "İzin türü adı zorunludur.")
    .max(120, "İzin türü adı en fazla 120 karakter olabilir."),
  annualLimitDays: z
    .number()
    .min(0, "Yıllık limit negatif olamaz.")
    .max(365, "Yıllık limit en fazla 365 gün olabilir.")
    .optional()
    .nullable(),
  maxCarryOverDays: z
    .number()
    .min(0, "Maksimum devir günü negatif olamaz.")
    .max(365, "Maksimum devir günü en fazla 365 gün olabilir."),
});

export const hrLeavePolicySchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Politika kodu zorunludur.")
    .max(40, "Politika kodu en fazla 40 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "Politika adı zorunludur.")
    .max(150, "Politika adı en fazla 150 karakter olabilir."),
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
  rules: z
    .array(
      z.object({
        ruleName: z.string().trim().min(1, "Kural adı zorunludur."),
        entitledDays: z
          .number()
          .min(0, "Hak ediş günü negatif olamaz.")
          .max(365, "Hak ediş günü en fazla 365 olabilir."),
      }),
    )
    .min(1, "En az 1 izin kuralı tanımlanmalıdır."),
});

export const hrLeaveRequestSchema = z
  .object({
    employeeId: z.string().min(1, "Personel seçimi zorunludur."),
    leaveTypeId: z.string().min(1, "İzin türü seçimi zorunludur."),
    startDate: z.string().min(1, "Başlangıç tarihi zorunludur."),
    endDate: z.string().min(1, "Bitiş tarihi zorunludur."),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["endDate"],
  });

export const hrOvertimeSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  workDate: z.string().min(1, "Çalışma tarihi zorunludur."),
  requestedHours: z
    .number()
    .positive("Talep edilen saat 0'dan büyük olmalıdır.")
    .max(24, "Günlük fazla mesai en fazla 24 saat olabilir."),
  reason: z.string().trim().min(1, "Gerekçe zorunludur."),
});

export const hrDeductionSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  description: z
    .string()
    .trim()
    .min(1, "Açıklama zorunludur.")
    .max(250, "Açıklama en fazla 250 karakter olabilir."),
  totalAmount: z.number().positive("Toplam tutar 0'dan büyük olmalıdır."),
  installmentCount: z
    .number()
    .int("Taksit sayısı tam sayı olmalıdır.")
    .min(1, "Taksit sayısı en az 1 olmalıdır.")
    .max(120, "Taksit sayısı en fazla 120 olabilir."),
  installmentAmount: z.number().positive("Taksit tutarı 0'dan büyük olmalıdır."),
  priorityOrder: z
    .number()
    .int("Öncelik sırası tam sayı olmalıdır.")
    .min(1, "Öncelik sırası en az 1 olmalıdır."),
  startYear: z
    .number()
    .int("Başlangıç yılı tam sayı olmalıdır.")
    .min(2020, "Başlangıç yılı 2020 veya sonrası olmalıdır.")
    .max(2100, "Başlangıç yılı en fazla 2100 olabilir."),
  startMonth: z
    .number()
    .int("Başlangıç ayı tam sayı olmalıdır.")
    .min(1, "Başlangıç ayı 1 ile 12 arasında olmalıdır.")
    .max(12, "Başlangıç ayı 1 ile 12 arasında olmalıdır."),
});

export const hrExtraItemSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  year: z
    .number()
    .int("Yıl tam sayı olmalıdır.")
    .min(2020, "Yıl 2020 veya sonrası olmalıdır.")
    .max(2100, "Yıl en fazla 2100 olabilir."),
  month: z
    .number()
    .int("Ay tam sayı olmalıdır.")
    .min(1, "Ay 1 ile 12 arasında olmalıdır.")
    .max(12, "Ay 1 ile 12 arasında olmalıdır."),
  description: z
    .string()
    .trim()
    .min(1, "Açıklama zorunludur.")
    .max(250, "Açıklama en fazla 250 karakter olabilir."),
  amount: z.number().positive("Tutar 0'dan büyük olmalıdır."),
});

export const hrPayrollParameterSetSchema = z
  .object({
    countryCode: z
      .string()
      .trim()
      .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
    year: z
      .number()
      .int("Yıl tam sayı olmalıdır.")
      .min(2020, "Yıl 2020 veya sonrası olmalıdır.")
      .max(2100, "Yıl en fazla 2100 olabilir."),
    currency: z
      .string()
      .trim()
      .length(3, "Para birimi 3 harfli ISO kodu olmalıdır (örn: TRY)."),
    name: z
      .string()
      .trim()
      .min(1, "Parametre seti adı zorunludur.")
      .max(150, "Parametre seti adı en fazla 150 karakter olabilir."),
    monthlyMinimumWageGross: z
      .number()
      .positive("Asgari ücret (brüt) 0'dan büyük olmalıdır."),
    sgkMonthlyFloor: z.number().min(0, "SGK taban tutarı negatif olamaz."),
    sgkMonthlyCeiling: z
      .number()
      .positive("SGK tavan tutarı 0'dan büyük olmalıdır."),
  })
  .refine((d) => d.sgkMonthlyCeiling >= d.sgkMonthlyFloor, {
    message: "SGK tavan tutarı taban tutardan küçük olamaz.",
    path: ["sgkMonthlyCeiling"],
  });

export const hrPayrollPeriodSchema = z.object({
  year: z
    .number()
    .int("Yıl tam sayı olmalıdır.")
    .min(2020, "Yıl 2020 veya sonrası olmalıdır.")
    .max(2100, "Yıl en fazla 2100 olabilir."),
  month: z
    .number()
    .int("Ay tam sayı olmalıdır.")
    .min(1, "Ay 1 ile 12 arasında olmalıdır.")
    .max(12, "Ay 1 ile 12 arasında olmalıdır."),
});

export const hrAccountMappingSchema = z.object({
  countryCode: z
    .string()
    .trim()
    .length(2, "Ülke kodu 2 harfli ISO kodu olmalıdır (örn: TR)."),
  mappingKey: z.string().trim().min(1, "Eşleştirme anahtarı zorunludur."),
  accountCode: z.string().trim().min(1, "Hesap kodu zorunludur."),
  accountName: z.string().trim().min(1, "Hesap adı zorunludur."),
});

export const hrPaymentItemStatusSchema = z
  .object({
    status: z.enum(["Pending", "Paid", "Failed", "Cancelled"]),
    paymentReference: z.string().optional().nullable(),
    failureReason: z.string().optional().nullable(),
  })
  .refine(
    (d) =>
      d.status !== "Failed" ||
      Boolean(d.failureReason && d.failureReason.trim().length > 0),
    {
      message: "Başarısız durum seçildiğinde başarısızlık nedeni zorunludur.",
      path: ["failureReason"],
    },
  );

export const hrJobOpeningSchema = z
  .object({
    openingCode: z
      .string()
      .trim()
      .min(1, "İlan kodu zorunludur.")
      .max(40, "İlan kodu en fazla 40 karakter olabilir."),
    title: z
      .string()
      .trim()
      .min(1, "İlan başlığı zorunludur.")
      .max(150, "İlan başlığı en fazla 150 karakter olabilir."),
    branchId: z.string().min(1, "Şube seçimi zorunludur."),
    departmentId: z.string().min(1, "Departman seçimi zorunludur."),
    positionId: z.string().min(1, "Pozisyon seçimi zorunludur."),
    headcount: z
      .number()
      .int("Kontenjan tam sayı olmalıdır.")
      .min(1, "Kontenjan en az 1 olmalıdır."),
    salaryRangeMin: z.number().min(0, "Alt ücret negatif olamaz.").optional().nullable(),
    salaryRangeMax: z.number().min(0, "Üst ücret negatif olamaz.").optional().nullable(),
  })
  .refine(
    (d) =>
      d.salaryRangeMin == null ||
      d.salaryRangeMax == null ||
      d.salaryRangeMax >= d.salaryRangeMin,
    {
      message: "Üst ücret aralığı alt ücret aralığından küçük olamaz.",
      path: ["salaryRangeMax"],
    },
  );

export const hrCandidateSchema = z.object({
  jobOpeningId: z.string().min(1, "İş ilanı seçimi zorunludur."),
  firstName: z
    .string()
    .trim()
    .min(1, "Ad zorunludur.")
    .max(100, "Ad en fazla 100 karakter olabilir."),
  lastName: z
    .string()
    .trim()
    .min(1, "Soyad zorunludur.")
    .max(100, "Soyad en fazla 100 karakter olabilir."),
  email: z.string().trim().email("Geçerli bir e-posta adresi giriniz."),
  phone: optionalPhone,
  nationalIdNumber: optionalNationalId,
});

export const hrHireCandidateSchema = z.object({
  employeeNumber: z
    .string()
    .trim()
    .min(1, "Sicil no zorunludur.")
    .max(50, "Sicil no en fazla 50 karakter olabilir."),
  hireDate: z.string().min(1, "İşe başlama tarihi zorunludur."),
  baseSalary: z.number().positive("Maaş 0'dan büyük olmalıdır."),
  nationalIdNumber: optionalNationalId,
  iban: optionalTrIban,
});

export const hrChecklistTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Şablon kodu zorunludur.")
    .max(40, "Şablon kodu en fazla 40 karakter olabilir."),
  name: z
    .string()
    .trim()
    .min(1, "Şablon adı zorunludur.")
    .max(150, "Şablon adı en fazla 150 karakter olabilir."),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Madde başlığı zorunludur."),
      }),
    )
    .min(1, "En az 1 kontrol maddesi eklenmelidir."),
});

export const hrOffboardingStartSchema = z
  .object({
    employeeId: z.string().min(1, "Personel seçimi zorunludur."),
    noticeDate: z.string().min(1, "İhbar/bildirim tarihi zorunludur."),
    lastWorkingDay: z.string().min(1, "Son çalışma günü zorunludur."),
    severancePayAmount: z.number().min(0, "Kıdem tazminatı negatif olamaz.").optional(),
    noticePayAmount: z.number().min(0, "İhbar tazminatı negatif olamaz.").optional(),
  })
  .refine((d) => d.lastWorkingDay >= d.noticeDate, {
    message: "Son çalışma günü bildirim tarihinden önce olamaz.",
    path: ["lastWorkingDay"],
  });

export const hrPerformanceCycleSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Dönem kodu zorunludur.")
      .max(40, "Dönem kodu en fazla 40 karakter olabilir."),
    name: z
      .string()
      .trim()
      .min(1, "Dönem adı zorunludur.")
      .max(150, "Dönem adı en fazla 150 karakter olabilir."),
    year: z
      .number()
      .int("Yıl tam sayı olmalıdır.")
      .min(2020, "Yıl 2020 veya sonrası olmalıdır.")
      .max(2100, "Yıl en fazla 2100 olabilir."),
    startDate: z.string().min(1, "Başlangıç tarihi zorunludur."),
    endDate: z.string().min(1, "Bitiş tarihi zorunludur."),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["endDate"],
  });

export const hrGoalSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  cycleId: z.string().min(1, "Performans dönemi seçimi zorunludur."),
  title: z
    .string()
    .trim()
    .min(1, "Hedef başlığı zorunludur.")
    .max(200, "Hedef başlığı en fazla 200 karakter olabilir."),
  weightPercent: z
    .number()
    .min(1, "Ağırlık en az %1 olmalıdır.")
    .max(100, "Ağırlık en fazla %100 olabilir."),
});

export const hrGoalUpdateSchema = z.object({
  progressPercent: z
    .number()
    .min(0, "İlerleme %0'dan küçük olamaz.")
    .max(100, "İlerleme %100'den büyük olamaz."),
});

export const hrPerformanceReviewSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  cycleId: z.string().min(1, "Performans dönemi seçimi zorunludur."),
  selfRating: z
    .number()
    .min(0, "Öz puan 0 ile 5 arasında olmalıdır.")
    .max(5, "Öz puan 0 ile 5 arasında olmalıdır."),
  managerRating: z
    .number()
    .min(0, "Yönetici puanı 0 ile 5 arasında olmalıdır.")
    .max(5, "Yönetici puanı 0 ile 5 arasında olmalıdır."),
  overallRating: z
    .number()
    .min(0, "Genel puan 0 ile 5 arasında olmalıdır.")
    .max(5, "Genel puan 0 ile 5 arasında olmalıdır."),
});

export const hrSurveySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, "Anket kodu zorunludur.")
      .max(40, "Anket kodu en fazla 40 karakter olabilir."),
    title: z
      .string()
      .trim()
      .min(1, "Anket başlığı zorunludur.")
      .max(180, "Anket başlığı en fazla 180 karakter olabilir."),
    startDate: z.string().min(1, "Başlangıç tarihi zorunludur."),
    endDate: z.string().min(1, "Bitiş tarihi zorunludur."),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["endDate"],
  });
