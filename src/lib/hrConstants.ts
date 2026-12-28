import type { SelectOption, TagSeverity } from "@/lib/constants";
import type {
  AccountingJournalStatus,
  ApprovalStatus,
  AssetAssignmentStatus,
  AssetType,
  AttendanceStatus,
  CandidateStage,
  ChecklistItemStatus,
  ChecklistProcessType,
  ContractType,
  DeductionInstallmentStatus,
  DeductionStatus,
  DeductionType,
  EmployeeStatus,
  Gender,
  GoalStatus,
  JobOpeningStatus,
  LeaveRenewalPolicy,
  OffboardingReason,
  OffboardingStatus,
  OvertimeType,
  PaymentBatchStatus,
  PaymentItemStatus,
  PayrollExtraItemType,
  PayrollLineCategory,
  PayrollPeriodStatus,
  PerformanceReviewStatus,
  ResponsibleTeam,
  SalaryCalculationBasis,
  SgkEmploymentStatus,
  SgkIncentiveType,
  SurveyConditionOperator,
  SurveyQuestionType,
  SurveyStatus,
  SurveyType,
  TimesheetDayType,
  TimesheetStatus,
} from "@/types/hr";

export interface EnumMeta {
  label: string;
  severity: TagSeverity;
}

function toOptions<T extends string>(
  meta: Record<T, EnumMeta | string>,
): SelectOption<T>[] {
  return (Object.entries(meta) as Array<[T, EnumMeta | string]>).map(
    ([value, entry]) => ({
      value,
      label: typeof entry === "string" ? entry : entry.label,
    }),
  );
}

/** Boşluksuz, büyük harfli TR IBAN üretir. */
export function normalizeTrIban(input: string | null | undefined): string {
  if (!input) return "";
  return input.replace(/\s+/g, "").toUpperCase();
}

export const TR_MONTH_OPTIONS: Array<{ label: string; value: number }> = [
  { value: 1, label: "Ocak" },
  { value: 2, label: "Şubat" },
  { value: 3, label: "Mart" },
  { value: 4, label: "Nisan" },
  { value: 5, label: "Mayıs" },
  { value: 6, label: "Haziran" },
  { value: 7, label: "Temmuz" },
  { value: 8, label: "Ağustos" },
  { value: 9, label: "Eylül" },
  { value: 10, label: "Ekim" },
  { value: 11, label: "Kasım" },
  { value: 12, label: "Aralık" },
];

export const TR_DAY_LABELS: Record<string, string> = {
  Monday: "Pazartesi",
  Tuesday: "Salı",
  Wednesday: "Çarşamba",
  Thursday: "Perşembe",
  Friday: "Cuma",
  Saturday: "Cumartesi",
  Sunday: "Pazar",
};

export const EMPLOYEE_STATUS_META: Record<EmployeeStatus, EnumMeta> = {
  Onboarding: { label: "İşe Başlama", severity: "info" },
  Active: { label: "Aktif", severity: "success" },
  OnLeave: { label: "İzinde", severity: "warning" },
  NoticePeriod: { label: "İhbar Sürecinde", severity: "warning" },
  Terminated: { label: "Ayrıldı", severity: "danger" },
  Suspended: { label: "Askıda", severity: "secondary" },
};
export const EMPLOYEE_STATUS_OPTIONS = toOptions(EMPLOYEE_STATUS_META);

export const GENDER_LABELS: Record<Gender, string> = {
  Unspecified: "Belirtilmedi",
  Female: "Kadın",
  Male: "Erkek",
  Other: "Diğer",
};
export const GENDER_OPTIONS = toOptions(GENDER_LABELS);

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  Indefinite: "Belirsiz Süreli",
  FixedTerm: "Belirli Süreli",
  PartTime: "Kısmi Süreli",
  Internship: "Staj",
  Consultancy: "Danışmanlık",
};
export const CONTRACT_TYPE_OPTIONS = toOptions(CONTRACT_TYPE_LABELS);

export const SALARY_BASIS_LABELS: Record<SalaryCalculationBasis, string> = {
  Gross: "Brüt",
  Net: "Net",
};
export const SALARY_BASIS_OPTIONS = toOptions(SALARY_BASIS_LABELS);

export const SGK_STATUS_LABELS: Record<SgkEmploymentStatus, string> = {
  Normal4A: "Normal (4A)",
  RetiredSgdp: "Emekli (SGDP)",
  Intern: "Stajyer",
};
export const SGK_STATUS_OPTIONS = toOptions(SGK_STATUS_LABELS);

export const SGK_INCENTIVE_LABELS: Record<SgkIncentiveType, string> = {
  None: "Teşvik Yok",
  NonManufacturing2Point: "Hizmet/Diğer (2 Puan)",
  Manufacturing5Point: "İmalat (5 Puan)",
};
export const SGK_INCENTIVE_OPTIONS = toOptions(SGK_INCENTIVE_LABELS);

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  Equipment: "Ekipman",
  Laptop: "Dizüstü Bilgisayar",
  Phone: "Telefon",
  AccessCard: "Giriş Kartı",
  Vehicle: "Araç",
  Other: "Diğer",
};
export const ASSET_TYPE_OPTIONS = toOptions(ASSET_TYPE_LABELS);

export const ASSET_STATUS_META: Record<AssetAssignmentStatus, EnumMeta> = {
  Assigned: { label: "Zimmetli", severity: "info" },
  InspectionPending: { label: "Kontrol Bekliyor", severity: "warning" },
  Returned: { label: "İade Edildi", severity: "success" },
  Damaged: { label: "Hasarlı", severity: "danger" },
  Lost: { label: "Kayıp", severity: "danger" },
};
export const ASSET_STATUS_OPTIONS = toOptions(ASSET_STATUS_META);

export const RESPONSIBLE_TEAM_LABELS: Record<ResponsibleTeam, string> = {
  Hr: "İnsan Kaynakları",
  Manager: "Yönetici",
  It: "Bilgi Teknolojileri (IT)",
  Asset: "Demirbaş Yönetimi",
  Fleet: "Filo Yönetimi",
  Finance: "Finans",
  Payroll: "Bordro",
  Security: "Güvenlik",
};
export const RESPONSIBLE_TEAM_OPTIONS = toOptions(RESPONSIBLE_TEAM_LABELS);

export const TIMESHEET_DAY_TYPE_META: Record<TimesheetDayType, EnumMeta> = {
  Workday: { label: "İş Günü", severity: "success" },
  Weekend: { label: "Hafta Sonu", severity: "secondary" },
  PublicHoliday: { label: "Resmî Tatil", severity: "info" },
  HalfDayHoliday: { label: "Yarım Gün Tatil", severity: "info" },
  PaidLeave: { label: "Ücretli İzin", severity: "info" },
  UnpaidLeave: { label: "Ücretsiz İzin", severity: "warning" },
  SickLeave: { label: "Raporlu", severity: "warning" },
  Absent: { label: "Devamsız", severity: "danger" },
};

export const ATTENDANCE_STATUS_META: Record<AttendanceStatus, EnumMeta> = {
  Present: { label: "Geldi", severity: "success" },
  Late: { label: "Geç Kaldı", severity: "warning" },
  EarlyLeave: { label: "Erken Çıktı", severity: "warning" },
  Remote: { label: "Uzaktan", severity: "info" },
  Absent: { label: "Devamsız", severity: "danger" },
  UnpaidAbsence: { label: "Ücretsiz Devamsızlık", severity: "danger" },
  MedicalReport: { label: "Raporlu", severity: "warning" },
  OnLeave: { label: "İzinli", severity: "info" },
  PublicHoliday: { label: "Resmî Tatil", severity: "info" },
  Weekend: { label: "Hafta Sonu", severity: "secondary" },
};
export const ATTENDANCE_STATUS_OPTIONS = toOptions(ATTENDANCE_STATUS_META);

export const OVERTIME_TYPE_LABELS: Record<OvertimeType, string> = {
  Weekday: "Hafta İçi",
  Weekend: "Hafta Sonu",
  PublicHoliday: "Resmî Tatil",
  Night: "Gece Mesaisi",
};
export const OVERTIME_TYPE_OPTIONS = toOptions(OVERTIME_TYPE_LABELS);

export const APPROVAL_STATUS_META: Record<ApprovalStatus, EnumMeta> = {
  Pending: { label: "Bekliyor", severity: "warning" },
  Approved: { label: "Onaylandı", severity: "success" },
  Rejected: { label: "Reddedildi", severity: "danger" },
  Cancelled: { label: "İptal", severity: "secondary" },
};
export const APPROVAL_STATUS_OPTIONS = toOptions(APPROVAL_STATUS_META);

export const TIMESHEET_STATUS_META: Record<TimesheetStatus, EnumMeta> = {
  Draft: { label: "Taslak", severity: "info" },
  Reviewed: { label: "İncelendi", severity: "warning" },
  Approved: { label: "Onaylandı", severity: "success" },
  Locked: { label: "Kilitli", severity: "secondary" },
};

export const LEAVE_RENEWAL_LABELS: Record<LeaveRenewalPolicy, string> = {
  HireAnniversary: "İşe Giriş Yıl Dönümü",
  CalendarYear: "Takvim Yılı",
  None: "Yenilenmez",
};
export const LEAVE_RENEWAL_OPTIONS = toOptions(LEAVE_RENEWAL_LABELS);

export const DEDUCTION_TYPE_LABELS: Record<DeductionType, string> = {
  SalaryAdvance: "Maaş Avansı",
  FleetTrafficFine: "Trafik Cezası (Filo)",
  FleetDamage: "Araç Hasarı (Filo)",
  WageGarnishment: "Maaş Haczi / İcra",
  CourtAlimony: "Nafaka",
  LoanInstallment: "Kredi Taksiti",
  UnionDues: "Sendika Aidatı",
  PrivatePensionBes: "BES Kesintisi",
  Other: "Diğer",
};
export const DEDUCTION_TYPE_OPTIONS = toOptions(DEDUCTION_TYPE_LABELS);

export const DEDUCTION_STATUS_META: Record<DeductionStatus, EnumMeta> = {
  Active: { label: "Aktif", severity: "info" },
  Paused: { label: "Duraklatıldı", severity: "warning" },
  Completed: { label: "Tamamlandı", severity: "success" },
  Cancelled: { label: "İptal", severity: "secondary" },
};
export const DEDUCTION_STATUS_OPTIONS = toOptions(DEDUCTION_STATUS_META);

export const DEDUCTION_INSTALLMENT_META: Record<
  DeductionInstallmentStatus,
  EnumMeta
> = {
  Scheduled: { label: "Planlandı", severity: "info" },
  Deducted: { label: "Kesildi", severity: "success" },
  Deferred: { label: "Ertelendi", severity: "warning" },
  Cancelled: { label: "İptal", severity: "secondary" },
};

export const EXTRA_ITEM_TYPE_LABELS: Record<PayrollExtraItemType, string> = {
  Bonus: "İkramiye",
  PerformancePremium: "Performans Primi",
  MealAllowance: "Yemek Yardımı",
  TransportAllowance: "Yol Yardımı",
  UnusedLeavePayout: "Kullanılmayan İzin Ücreti",
  SeverancePay: "Kıdem Tazminatı",
  NoticePay: "İhbar Tazminatı",
  OtherTaxable: "Diğer (Vergiye Tabi)",
  OtherNonTaxable: "Diğer (Vergi Dışı)",
};
export const EXTRA_ITEM_TYPE_OPTIONS = toOptions(EXTRA_ITEM_TYPE_LABELS);

export const PAYROLL_PERIOD_STATUS_META: Record<PayrollPeriodStatus, EnumMeta> =
  {
    Draft: { label: "Taslak", severity: "info" },
    Calculated: { label: "Hesaplandı", severity: "warning" },
    Approved: { label: "Onaylandı", severity: "success" },
    Paid: { label: "Ödendi", severity: "success" },
    Cancelled: { label: "İptal", severity: "danger" },
  };

export const PAYROLL_LINE_CATEGORY_META: Record<PayrollLineCategory, EnumMeta> =
  {
    Earning: { label: "Kazanç", severity: "success" },
    SocialSecurityEmployee: { label: "SGK İşçi", severity: "warning" },
    IncomeTax: { label: "Gelir Vergisi", severity: "warning" },
    StampTax: { label: "Damga Vergisi", severity: "warning" },
    TaxExemption: { label: "İstisna / Teşvik", severity: "info" },
    Deduction: { label: "Kesinti", severity: "danger" },
    EmployerContribution: { label: "İşveren Payı", severity: "secondary" },
  };

export const JOURNAL_STATUS_META: Record<AccountingJournalStatus, EnumMeta> = {
  Posted: { label: "İşlendi", severity: "info" },
  Exported: { label: "Dışa Aktarıldı", severity: "success" },
  Reversed: { label: "Ters Kayıt", severity: "danger" },
};

export const PAYMENT_BATCH_STATUS_META: Record<PaymentBatchStatus, EnumMeta> = {
  Pending: { label: "Bekliyor", severity: "warning" },
  Exported: { label: "Dışa Aktarıldı", severity: "info" },
  PartiallyPaid: { label: "Kısmen Ödendi", severity: "warning" },
  Paid: { label: "Ödendi", severity: "success" },
  Cancelled: { label: "İptal", severity: "danger" },
};

export const PAYMENT_ITEM_STATUS_META: Record<PaymentItemStatus, EnumMeta> = {
  Pending: { label: "Bekliyor", severity: "warning" },
  Paid: { label: "Ödendi", severity: "success" },
  Failed: { label: "Başarısız", severity: "danger" },
  Cancelled: { label: "İptal", severity: "secondary" },
};
export const PAYMENT_ITEM_STATUS_OPTIONS = toOptions(PAYMENT_ITEM_STATUS_META);

export const JOB_OPENING_STATUS_META: Record<JobOpeningStatus, EnumMeta> = {
  Draft: { label: "Taslak", severity: "secondary" },
  Open: { label: "Açık", severity: "success" },
  OnHold: { label: "Beklemede", severity: "warning" },
  Closed: { label: "Kapalı", severity: "danger" },
};
export const JOB_OPENING_STATUS_OPTIONS = toOptions(JOB_OPENING_STATUS_META);

export const CANDIDATE_STAGE_META: Record<CandidateStage, EnumMeta> = {
  Applied: { label: "Başvurdu", severity: "secondary" },
  Screening: { label: "Ön Eleme", severity: "info" },
  Interview: { label: "Mülakat", severity: "info" },
  OfferSent: { label: "Teklif Gönderildi", severity: "warning" },
  OfferAccepted: { label: "Teklif Kabul", severity: "success" },
  Hired: { label: "İşe Alındı", severity: "success" },
  Rejected: { label: "Reddedildi", severity: "danger" },
  Withdrawn: { label: "Aday Vazgeçti", severity: "secondary" },
};
export const CANDIDATE_STAGE_OPTIONS = toOptions(CANDIDATE_STAGE_META);

export const CHECKLIST_PROCESS_LABELS: Record<ChecklistProcessType, string> = {
  Onboarding: "İşe Başlama (Onboarding)",
  Offboarding: "İşten Çıkış (Offboarding)",
};
export const CHECKLIST_PROCESS_OPTIONS = toOptions(CHECKLIST_PROCESS_LABELS);

export const CHECKLIST_ITEM_STATUS_META: Record<ChecklistItemStatus, EnumMeta> =
  {
    Pending: { label: "Bekliyor", severity: "warning" },
    InProgress: { label: "Devam Ediyor", severity: "info" },
    Completed: { label: "Tamamlandı", severity: "success" },
    NotApplicable: { label: "Uygulanmaz", severity: "secondary" },
  };
export const CHECKLIST_ITEM_STATUS_OPTIONS = toOptions(
  CHECKLIST_ITEM_STATUS_META,
);

export const OFFBOARDING_REASON_LABELS: Record<OffboardingReason, string> = {
  Resignation: "İstifa",
  MutualAgreement: "İkale (Karşılıklı Anlaşma)",
  EmployerTermination: "İşveren Feshi",
  Retirement: "Emeklilik",
  ContractExpired: "Sözleşme Bitişi",
  Other: "Diğer",
};
export const OFFBOARDING_REASON_OPTIONS = toOptions(OFFBOARDING_REASON_LABELS);

export const OFFBOARDING_STATUS_META: Record<OffboardingStatus, EnumMeta> = {
  Initiated: { label: "Başlatıldı", severity: "info" },
  ClearanceInProgress: { label: "İlişik Kesme Sürüyor", severity: "warning" },
  ReadyForFinalPayroll: { label: "Son Bordroya Hazır", severity: "info" },
  Completed: { label: "Tamamlandı", severity: "success" },
  Cancelled: { label: "İptal", severity: "secondary" },
};
export const OFFBOARDING_STATUS_OPTIONS = toOptions(OFFBOARDING_STATUS_META);

export const GOAL_STATUS_META: Record<GoalStatus, EnumMeta> = {
  Draft: { label: "Taslak", severity: "secondary" },
  Active: { label: "Aktif", severity: "info" },
  Achieved: { label: "Ulaşıldı", severity: "success" },
  PartiallyAchieved: { label: "Kısmen Ulaşıldı", severity: "warning" },
  Missed: { label: "Ulaşılamadı", severity: "danger" },
  Cancelled: { label: "İptal", severity: "secondary" },
};
export const GOAL_STATUS_OPTIONS = toOptions(GOAL_STATUS_META);

export const PERFORMANCE_REVIEW_STATUS_META: Record<
  PerformanceReviewStatus,
  EnumMeta
> = {
  Draft: { label: "Taslak", severity: "secondary" },
  SelfSubmitted: { label: "Öz Değerlendirme", severity: "info" },
  ManagerReviewed: { label: "Yönetici Değerlendirdi", severity: "warning" },
  Calibrated: { label: "Kalibre Edildi", severity: "info" },
  Completed: { label: "Tamamlandı", severity: "success" },
};
export const PERFORMANCE_REVIEW_STATUS_OPTIONS = toOptions(
  PERFORMANCE_REVIEW_STATUS_META,
);

export const SURVEY_TYPE_LABELS: Record<SurveyType, string> = {
  ENps: "eNPS Anketi",
  Pulse: "Nabız (Pulse)",
  ExitSurvey: "Çıkış Anketi",
  OnboardingSurvey: "İşe Başlama Anketi",
  AnnualEngagement: "Yıllık Bağlılık",
};
export const SURVEY_TYPE_OPTIONS = toOptions(SURVEY_TYPE_LABELS);

export const SURVEY_STATUS_META: Record<SurveyStatus, EnumMeta> = {
  Draft: { label: "Taslak", severity: "secondary" },
  Active: { label: "Aktif", severity: "success" },
  Closed: { label: "Kapalı", severity: "danger" },
};
export const SURVEY_STATUS_OPTIONS = toOptions(SURVEY_STATUS_META);

export const SURVEY_QUESTION_TYPE_LABELS: Record<SurveyQuestionType, string> = {
  Nps0To10: "NPS (0–10)",
  Scale1To5: "Ölçek (1–5)",
  SingleChoice: "Tek Seçim",
  MultipleChoice: "Çoklu Seçim",
  OpenText: "Açık Uçlu Metin",
};
export const SURVEY_QUESTION_TYPE_OPTIONS = toOptions(
  SURVEY_QUESTION_TYPE_LABELS,
);

export const SURVEY_CONDITION_OPERATOR_LABELS: Record<
  SurveyConditionOperator,
  string
> = {
  Equals: "Eşittir (=)",
  NotEquals: "Eşit Değildir (≠)",
  LessThanOrEqual: "Küçük veya Eşittir (≤)",
  GreaterThanOrEqual: "Büyük veya Eşittir (≥)",
  Contains: "İçerir",
};
export const SURVEY_CONDITION_OPERATOR_OPTIONS = toOptions(
  SURVEY_CONDITION_OPERATOR_LABELS,
);

export const DOCUMENT_TYPE_OPTIONS: SelectOption<string>[] = [
  { label: "Sağlık Raporu", value: "HealthReport" },
  { label: "İkametgah", value: "ResidenceCertificate" },
  { label: "Adli Sicil Kaydı", value: "CriminalRecord" },
  { label: "Kimlik Fotokopisi", value: "IdCopy" },
  { label: "Diploma", value: "Diploma" },
  { label: "Sertifika", value: "Certificate" },
  { label: "SGK Bildirgesi", value: "SgkDeclaration" },
  { label: "İş Sözleşmesi", value: "Contract" },
  { label: "Diğer", value: "Other" },
];

