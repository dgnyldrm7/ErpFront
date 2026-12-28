import { z } from "zod";
import { normalizeTrIban } from "@/lib/hrConstants";

export const TR_IBAN_REGEX = /^TR\d{24}$/;

const optionalTrIban = z
  .string()
  .optional()
  .nullable()
  .refine((val) => {
    if (!val || !val.trim()) return true;
    return TR_IBAN_REGEX.test(normalizeTrIban(val));
  }, "TR IBAN formatı 'TR' ile başlayıp 26 karakter olmalıdır (boşluksuz).");

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    "Geçerli bir e-posta adresi giriniz.",
  );

export const hrBranchSchema = z.object({
  code: z.string().trim().min(1, "Şube kodu zorunludur.").max(32),
  name: z.string().trim().min(1, "Şube adı zorunludur.").max(150),
  countryCode: z.string().trim().length(2, "Ülke kodu 2 harf olmalıdır (örn: TR)."),
});

export const hrDepartmentSchema = z.object({
  code: z.string().trim().min(1, "Departman kodu zorunludur.").max(32),
  name: z.string().trim().min(1, "Departman adı zorunludur.").max(150),
  branchId: z.string().min(1, "Şube seçimi zorunludur."),
});

export const hrPositionSchema = z.object({
  code: z.string().trim().min(1, "Pozisyon kodu zorunludur.").max(32),
  title: z.string().trim().min(1, "Pozisyon ünvanı zorunludur.").max(150),
  departmentId: z.string().min(1, "Departman seçimi zorunludur."),
});

export const hrHolidaySchema = z.object({
  countryCode: z.string().trim().length(2, "Ülke kodu 2 harf olmalıdır."),
  date: z.string().min(1, "Tarih zorunludur."),
  name: z.string().trim().min(1, "Tatil adı zorunludur."),
  paidHours: z.number().min(0, "Ücretli saat negatif olamaz.").max(24),
});

export const hrEmployeeSchema = z.object({
  employeeNumber: z.string().trim().min(1, "Sicil no zorunludur.").max(50),
  firstName: z.string().trim().min(1, "Ad zorunludur.").max(100),
  lastName: z.string().trim().min(1, "Soyad zorunludur.").max(100),
  email: optionalEmail,
  iban: optionalTrIban,
  countryCode: z.string().trim().length(2, "Ülke kodu 2 harf olmalıdır."),
  branchId: z.string().min(1, "Şube seçimi zorunludur."),
  departmentId: z.string().min(1, "Departman seçimi zorunludur."),
  positionId: z.string().min(1, "Pozisyon seçimi zorunludur."),
  hireDate: z.string().min(1, "İşe giriş tarihi zorunludur."),
  disabilityDegree: z.number().int().min(0).max(3),
});

export const hrContractSchema = z.object({
  employeeId: z.string().min(1, "Personel zorunludur."),
  contractNumber: z.string().trim().min(1, "Sözleşme no zorunludur."),
  effectiveFrom: z.string().min(1, "Başlangıç tarihi zorunludur."),
  effectiveTo: z.string().optional().nullable(),
  baseSalary: z.number().positive("Ücret 0'dan büyük olmalıdır."),
  standardWeeklyHours: z.number().positive("Haftalık saat 0'dan büyük olmalıdır."),
  standardMonthlyHours: z.number().positive("Aylık saat 0'dan büyük olmalıdır."),
}).refine(
  (d) => !d.effectiveTo || d.effectiveTo >= d.effectiveFrom,
  {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["effectiveTo"],
  },
);

export const hrDocumentSchema = z.object({
  employeeId: z.string().min(1, "Personel zorunludur."),
  documentType: z.string().trim().min(1, "Belge türü zorunludur."),
  title: z.string().trim().min(1, "Belge başlığı zorunludur."),
  fileName: z.string().trim().min(1, "Dosya adı zorunludur."),
  storagePathOrUrl: z.string().trim().min(1, "Dosya yolu veya URL zorunludur."),
});

export const hrCompetencySchema = z.object({
  employeeId: z.string().min(1, "Personel zorunludur."),
  competencyName: z.string().trim().min(1, "Yetkinlik/sertifika adı zorunludur."),
  category: z.string().trim().min(1, "Kategori zorunludur."),
  proficiencyLevel: z.number().int().min(1).max(5),
});

export const hrAssetSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  assetCode: z.string().trim().min(1, "Zimmet kodu zorunludur."),
  assetName: z.string().trim().min(1, "Zimmet / araç adı zorunludur."),
  assignedDate: z.string().min(1, "Teslim tarihi zorunludur."),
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
  requestedHours: z.number().positive("Saat 0'dan büyük olmalıdır.").max(24),
  reason: z.string().trim().min(1, "Gerekçe zorunludur."),
});

export const hrDeductionSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  description: z.string().trim().min(1, "Açıklama zorunludur."),
  totalAmount: z.number().positive("Toplam tutar 0'dan büyük olmalıdır."),
  installmentCount: z.number().int().min(1, "Taksit sayısı en az 1 olmalıdır."),
  installmentAmount: z.number().positive("Taksit tutarı 0'dan büyük olmalıdır."),
  priorityOrder: z.number().int().min(1),
  startYear: z.number().int().min(2020).max(2100),
  startMonth: z.number().int().min(1).max(12),
});

export const hrExtraItemSchema = z.object({
  employeeId: z.string().min(1, "Personel seçimi zorunludur."),
  year: z.number().int().min(2020).max(2100),
  month: z.number().int().min(1).max(12),
  description: z.string().trim().min(1, "Açıklama zorunludur."),
  amount: z.number().positive("Tutar 0'dan büyük olmalıdır."),
});

export const hrJobOpeningSchema = z.object({
  openingCode: z.string().trim().min(1, "İlan kodu zorunludur."),
  title: z.string().trim().min(1, "İlan başlığı zorunludur."),
  branchId: z.string().min(1, "Şube seçimi zorunludur."),
  departmentId: z.string().min(1, "Departman seçimi zorunludur."),
  positionId: z.string().min(1, "Pozisyon seçimi zorunludur."),
  headcount: z.number().int().min(1, "Kontenjan en az 1 olmalıdır."),
});

export const hrCandidateSchema = z.object({
  jobOpeningId: z.string().min(1, "İş ilanı seçimi zorunludur."),
  firstName: z.string().trim().min(1, "Ad zorunludur."),
  lastName: z.string().trim().min(1, "Soyad zorunludur."),
  email: z.string().trim().email("Geçerli bir e-posta adresi giriniz."),
});

export const hrHireCandidateSchema = z.object({
  employeeNumber: z.string().trim().min(1, "Sicil no zorunludur."),
  hireDate: z.string().min(1, "İşe başlama tarihi zorunludur."),
  baseSalary: z.number().positive("Maaş 0'dan büyük olmalıdır."),
  iban: optionalTrIban,
});

export const hrOffboardingStartSchema = z
  .object({
    employeeId: z.string().min(1, "Personel seçimi zorunludur."),
    noticeDate: z.string().min(1, "İhbar/bildirim tarihi zorunludur."),
    lastWorkingDay: z.string().min(1, "Son çalışma günü zorunludur."),
  })
  .refine((d) => d.lastWorkingDay >= d.noticeDate, {
    message: "Son çalışma günü bildirim tarihinden önce olamaz.",
    path: ["lastWorkingDay"],
  });

export const hrSurveySchema = z
  .object({
    code: z.string().trim().min(1, "Anket kodu zorunludur."),
    title: z.string().trim().min(1, "Anket başlığı zorunludur."),
    startDate: z.string().min(1, "Başlangıç tarihi zorunludur."),
    endDate: z.string().min(1, "Bitiş tarihi zorunludur."),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    path: ["endDate"],
  });

