import type { PagedRequest } from "@/types/api";

// --- 36 HR Enum (String Union) ---
export type EmployeeStatus =
  | "Onboarding"
  | "Active"
  | "OnLeave"
  | "NoticePeriod"
  | "Terminated"
  | "Suspended";

export type Gender = "Unspecified" | "Female" | "Male" | "Other";

export type ContractType =
  | "Indefinite"
  | "FixedTerm"
  | "PartTime"
  | "Internship"
  | "Consultancy";

export type SalaryCalculationBasis = "Gross" | "Net";

export type SgkEmploymentStatus = "Normal4A" | "RetiredSgdp" | "Intern";

export type SgkIncentiveType =
  | "None"
  | "NonManufacturing2Point"
  | "Manufacturing5Point";

export type AssetType =
  | "Equipment"
  | "Laptop"
  | "Phone"
  | "AccessCard"
  | "Vehicle"
  | "Other";

export type AssetAssignmentStatus =
  | "Assigned"
  | "InspectionPending"
  | "Returned"
  | "Damaged"
  | "Lost";

export type ResponsibleTeam =
  | "Hr"
  | "Manager"
  | "It"
  | "Asset"
  | "Fleet"
  | "Finance"
  | "Payroll"
  | "Security";

export type TimesheetDayType =
  | "Workday"
  | "Weekend"
  | "PublicHoliday"
  | "HalfDayHoliday"
  | "PaidLeave"
  | "UnpaidLeave"
  | "SickLeave"
  | "Absent";

export type AttendanceStatus =
  | "Present"
  | "Late"
  | "EarlyLeave"
  | "Remote"
  | "Absent"
  | "UnpaidAbsence"
  | "MedicalReport"
  | "OnLeave"
  | "PublicHoliday"
  | "Weekend";

export type OvertimeType = "Weekday" | "Weekend" | "PublicHoliday" | "Night";

export type ApprovalStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

export type TimesheetStatus = "Draft" | "Reviewed" | "Approved" | "Locked";

export type LeaveRenewalPolicy = "HireAnniversary" | "CalendarYear" | "None";

export type DeductionType =
  | "SalaryAdvance"
  | "FleetTrafficFine"
  | "FleetDamage"
  | "WageGarnishment"
  | "CourtAlimony"
  | "LoanInstallment"
  | "UnionDues"
  | "PrivatePensionBes"
  | "Other";

export type DeductionStatus = "Active" | "Paused" | "Completed" | "Cancelled";

export type DeductionInstallmentStatus =
  | "Scheduled"
  | "Deducted"
  | "Deferred"
  | "Cancelled";

export type PayrollExtraItemType =
  | "Bonus"
  | "PerformancePremium"
  | "MealAllowance"
  | "TransportAllowance"
  | "UnusedLeavePayout"
  | "SeverancePay"
  | "NoticePay"
  | "OtherTaxable"
  | "OtherNonTaxable";

export type PayrollPeriodStatus =
  | "Draft"
  | "Calculated"
  | "Approved"
  | "Paid"
  | "Cancelled";

export type PayrollLineCategory =
  | "Earning"
  | "SocialSecurityEmployee"
  | "IncomeTax"
  | "StampTax"
  | "TaxExemption"
  | "Deduction"
  | "EmployerContribution";

export type AccountingJournalStatus = "Posted" | "Exported" | "Reversed";

export type PaymentBatchStatus =
  | "Pending"
  | "Exported"
  | "PartiallyPaid"
  | "Paid"
  | "Cancelled";

export type PaymentItemStatus = "Pending" | "Paid" | "Failed" | "Cancelled";

export type JobOpeningStatus = "Draft" | "Open" | "OnHold" | "Closed";

export type CandidateStage =
  | "Applied"
  | "Screening"
  | "Interview"
  | "OfferSent"
  | "OfferAccepted"
  | "Hired"
  | "Rejected"
  | "Withdrawn";

export type ChecklistProcessType = "Onboarding" | "Offboarding";

export type ChecklistItemStatus =
  | "Pending"
  | "InProgress"
  | "Completed"
  | "NotApplicable";

export type OffboardingReason =
  | "Resignation"
  | "MutualAgreement"
  | "EmployerTermination"
  | "Retirement"
  | "ContractExpired"
  | "Other";

export type OffboardingStatus =
  | "Initiated"
  | "ClearanceInProgress"
  | "ReadyForFinalPayroll"
  | "Completed"
  | "Cancelled";

export type GoalStatus =
  | "Draft"
  | "Active"
  | "Achieved"
  | "PartiallyAchieved"
  | "Missed"
  | "Cancelled";

export type PerformanceReviewStatus =
  | "Draft"
  | "SelfSubmitted"
  | "ManagerReviewed"
  | "Calibrated"
  | "Completed";

export type SurveyType =
  | "ENps"
  | "Pulse"
  | "ExitSurvey"
  | "OnboardingSurvey"
  | "AnnualEngagement";

export type SurveyStatus = "Draft" | "Active" | "Closed";

export type SurveyQuestionType =
  | "Nps0To10"
  | "Scale1To5"
  | "SingleChoice"
  | "MultipleChoice"
  | "OpenText";

export type SurveyConditionOperator =
  | "Equals"
  | "NotEquals"
  | "LessThanOrEqual"
  | "GreaterThanOrEqual"
  | "Contains";

// --- 4.1 Dashboard ---
export interface HrHeadcountByBranchDto {
  branchId: string;
  branchName: string;
  activeEmployees: number;
}

export interface HrHeadcountByDepartmentDto {
  departmentId: string;
  departmentName: string;
  activeEmployees: number;
}

export interface HrDashboardDto {
  totalActiveEmployees: number;
  onboardingEmployees: number;
  noticePeriodEmployees: number;
  terminatedLast12Months: number;
  openJobOpenings: number;
  pendingCandidates: number;
  pendingLeaveRequests: number;
  pendingOvertimeRequests: number;
  pendingAssetReturns: number;
  expiringDocumentsOrCertificatesNext30Days: number;
  turnoverRatePercent: number;
  absenteeismRatePercent: number;
  latestPayrollGrossTotal: number;
  latestPayrollNetTotal: number;
  latestPayrollEmployerCostTotal: number;
  latestPayrollPeriodCode: string | null;
  latestEnpsScore: number | null;
  headcountByBranch: HrHeadcountByBranchDto[];
  headcountByDepartment: HrHeadcountByDepartmentDto[];
}

// --- 4.2 Organization ---
export interface HrBranchDto {
  id: string;
  code: string;
  name: string;
  countryCode: string;
  city: string | null;
  address: string | null;
  costCenterCode: string | null;
  defaultIncentiveType: SgkIncentiveType;
  isActive: boolean;
  createdAt: string;
}

export interface CreateHrBranchRequest {
  code: string;
  name: string;
  countryCode: string;
  city?: string | null;
  address?: string | null;
  costCenterCode?: string | null;
  defaultIncentiveType: SgkIncentiveType;
  isActive: boolean;
}

export type UpdateHrBranchRequest = Omit<CreateHrBranchRequest, "code">;

export interface HrDepartmentDto {
  id: string;
  code: string;
  name: string;
  branchId: string;
  branchName: string | null;
  parentDepartmentId: string | null;
  managerEmployeeId: string | null;
  costCenterCode: string | null;
  expenseAccountCode: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateHrDepartmentRequest {
  code: string;
  name: string;
  branchId: string;
  parentDepartmentId?: string | null;
  managerEmployeeId?: string | null;
  costCenterCode?: string | null;
  expenseAccountCode?: string | null;
  isActive: boolean;
}

export type UpdateHrDepartmentRequest = Omit<CreateHrDepartmentRequest, "code">;

export interface HrPositionDto {
  id: string;
  code: string;
  title: string;
  departmentId: string;
  departmentName: string | null;
  gradeLevel: string | null;
  description: string | null;
  defaultResponsibilities: string | null;
  requiredCompetenciesJson: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateHrPositionRequest {
  code: string;
  title: string;
  departmentId: string;
  gradeLevel?: string | null;
  description?: string | null;
  defaultResponsibilities?: string | null;
  requiredCompetenciesJson?: string | null;
  isActive: boolean;
}

export type UpdateHrPositionRequest = Omit<CreateHrPositionRequest, "code">;

export interface HrWorkScheduleDayDto {
  dayOfWeek: string;
  isWorkingDay: boolean;
  startTime: string | null;
  endTime: string | null;
  standardHours: number;
}

export interface HrWorkScheduleTemplateDto {
  id: string;
  code: string;
  name: string;
  countryCode: string;
  timeZoneId: string;
  weeklyHours: number;
  dailyStandardHours: number;
  breakMinutesPerDay: number;
  workingDays: HrWorkScheduleDayDto[];
  isDefault: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface CreateHrWorkScheduleTemplateRequest {
  code: string;
  name: string;
  countryCode: string;
  timeZoneId: string;
  weeklyHours: number;
  dailyStandardHours: number;
  breakMinutesPerDay: number;
  workingDays?: HrWorkScheduleDayDto[] | null;
  isDefault: boolean;
  isActive: boolean;
}

export interface HrPublicHolidayDto {
  id: string;
  countryCode: string;
  date: string;
  name: string;
  isHalfDay: boolean;
  paidHours: number;
}

export interface CreateHrPublicHolidayRequest {
  countryCode: string;
  date: string;
  name: string;
  isHalfDay: boolean;
  paidHours: number;
}

// --- 4.3 Employees, 360, Contracts, Documents, Competencies & Assets ---
export interface HrEmployeeListDto {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  branchId: string;
  branchName: string | null;
  departmentId: string;
  departmentName: string | null;
  positionId: string;
  positionTitle: string | null;
  managerEmployeeId: string | null;
  hireDate: string;
  status: EmployeeStatus;
  countryCode: string;
}

export interface HrEmployeeDetailDto {
  id: string;
  userId: string | null;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  fullName: string;
  nationalIdNumber: string | null;
  dateOfBirth: string | null;
  gender: Gender;
  email: string | null;
  phone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  address: string | null;
  iban: string | null;
  bankName: string | null;
  countryCode: string;
  branchId: string;
  branchName?: string | null;
  departmentId: string;
  departmentName?: string | null;
  positionId: string;
  positionTitle?: string | null;
  managerEmployeeId: string | null;
  hireDate: string;
  probationEndDate: string | null;
  terminationDate?: string | null;
  status: EmployeeStatus;
  sgkRegistrationNumber: string | null;
  disabilityDegree: number;
  notes: string | null;
  createdAt?: string;
}

export interface HrEmployeeFilterRequest extends PagedRequest {
  branchId?: string;
  departmentId?: string;
  positionId?: string;
  managerEmployeeId?: string;
  status?: EmployeeStatus;
  countryCode?: string;
}

export interface CreateHrEmployeeRequest {
  userId?: string | null;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  nationalIdNumber?: string | null;
  dateOfBirth?: string | null;
  gender: Gender;
  email?: string | null;
  phone?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  address?: string | null;
  iban?: string | null;
  bankName?: string | null;
  countryCode: string;
  branchId: string;
  departmentId: string;
  positionId: string;
  managerEmployeeId?: string | null;
  hireDate: string;
  probationEndDate?: string | null;
  status: EmployeeStatus;
  sgkRegistrationNumber?: string | null;
  disabilityDegree: number;
  notes?: string | null;
}

export type UpdateHrEmployeeRequest = Omit<
  CreateHrEmployeeRequest,
  "employeeNumber"
>;

export interface HrEmploymentContractDto {
  id: string;
  employeeId: string;
  contractNumber: string;
  contractType: ContractType;
  effectiveFrom: string;
  effectiveTo: string | null;
  workScheduleTemplateId: string | null;
  leavePolicyId: string | null;
  baseSalary: number;
  salaryCalculationBasis: SalaryCalculationBasis;
  currency: string;
  standardWeeklyHours: number;
  standardMonthlyHours: number;
  weekdayOvertimeMultiplier: number;
  weekendOvertimeMultiplier: number;
  holidayOvertimeMultiplier: number;
  nightOvertimeMultiplier: number;
  monthlyMealAllowance: number;
  monthlyTransportAllowance: number;
  sgkStatus: SgkEmploymentStatus;
  countryCode: string;
  isCurrent: boolean;
  notes: string | null;
  createdAt?: string;
}

export interface CreateHrEmploymentContractRequest {
  employeeId: string;
  contractNumber: string;
  contractType: ContractType;
  effectiveFrom: string;
  effectiveTo?: string | null;
  workScheduleTemplateId?: string | null;
  leavePolicyId?: string | null;
  baseSalary: number;
  salaryCalculationBasis: SalaryCalculationBasis;
  currency: string;
  standardWeeklyHours: number;
  standardMonthlyHours: number;
  weekdayOvertimeMultiplier: number;
  weekendOvertimeMultiplier: number;
  holidayOvertimeMultiplier: number;
  nightOvertimeMultiplier: number;
  monthlyMealAllowance: number;
  monthlyTransportAllowance: number;
  sgkStatus: SgkEmploymentStatus;
  countryCode: string;
  notes?: string | null;
}

export interface HrEmployeeDocumentDto {
  id: string;
  employeeId: string;
  documentType: string;
  title: string;
  fileName: string;
  storagePathOrUrl: string;
  issueDate: string | null;
  expiryDate: string | null;
  isVerified: boolean;
  verifiedByUserId: string | null;
  verifiedAt?: string | null;
  notes: string | null;
  createdAt?: string;
}

export interface CreateHrEmployeeDocumentRequest {
  employeeId: string;
  documentType: string;
  title: string;
  fileName: string;
  storagePathOrUrl: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  isVerified: boolean;
  notes?: string | null;
}

export interface HrEmployeeCompetencyDto {
  id: string;
  employeeId: string;
  competencyName: string;
  category: string;
  proficiencyLevel: number;
  certificateNumber: string | null;
  issuedBy: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  notes: string | null;
}

export interface CreateHrEmployeeCompetencyRequest {
  employeeId: string;
  competencyName: string;
  category: string;
  proficiencyLevel: number;
  certificateNumber?: string | null;
  issuedBy?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  notes?: string | null;
}

export interface HrExpiringItemDto {
  itemType: string;
  itemId: string;
  employeeId: string;
  employeeFullName: string;
  title: string;
  expiryDate: string;
  daysRemaining: number;
}

export interface HrEmployeeAssetAssignmentDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  assetType: AssetType;
  assetCode: string;
  assetName: string;
  serialOrPlateNumber: string | null;
  externalAssetReferenceId: string | null;
  assignedDate: string;
  expectedReturnDate: string | null;
  returnedDate: string | null;
  conditionOnAssign: string | null;
  conditionOnReturn: string | null;
  responsibleTeam: ResponsibleTeam;
  status: AssetAssignmentStatus;
  notes: string | null;
}

export interface CreateHrEmployeeAssetAssignmentRequest {
  employeeId: string;
  assetType: AssetType;
  assetCode: string;
  assetName: string;
  serialOrPlateNumber?: string | null;
  externalAssetReferenceId?: string | null;
  assignedDate: string;
  expectedReturnDate?: string | null;
  conditionOnAssign?: string | null;
  responsibleTeam: ResponsibleTeam;
  notes?: string | null;
}

export interface ReturnHrEmployeeAssetRequest {
  status: AssetAssignmentStatus;
  returnedDate: string;
  conditionOnReturn?: string | null;
  notes?: string | null;
}

export interface EmployeeProfile360Dto {
  employee: HrEmployeeDetailDto;
  currentContract: HrEmploymentContractDto | null;
  contractHistory: HrEmploymentContractDto[];
  documents: HrEmployeeDocumentDto[];
  competencies: HrEmployeeCompetencyDto[];
  assets: HrEmployeeAssetAssignmentDto[];
  leaveBalances: HrLeaveBalanceDto[];
  latestTimesheet: HrTimesheetSummaryDto | null;
}

// --- 4.4 Timesheets ---
export interface HrShiftPlanDto {
  id: string;
  branchId: string | null;
  departmentId: string | null;
  employeeId: string;
  employeeFullName?: string | null;
  shiftDate: string;
  shiftName: string;
  plannedStartTime: string;
  plannedEndTime: string;
  breakMinutes: number;
  plannedHours: number;
  notes: string | null;
}

export interface CreateHrShiftPlanRequest {
  branchId?: string | null;
  departmentId?: string | null;
  employeeId: string;
  shiftDate: string;
  shiftName: string;
  plannedStartTime: string;
  plannedEndTime: string;
  breakMinutes: number;
  notes?: string | null;
}

export interface HrAttendanceRecordDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  workDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workedMinutes: number;
  breakMinutes: number;
  status: AttendanceStatus;
  sgkMissingDayCode: string | null;
  isExceptionFlagged: boolean;
  exceptionNote: string | null;
  isManualAdjustment?: boolean;
  adjustmentReason?: string | null;
}

export interface CreateHrAttendanceRecordRequest {
  employeeId: string;
  workDate: string;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  status: AttendanceStatus;
  breakMinutes: number;
  sgkMissingDayCode?: string | null;
  isExceptionFlagged: boolean;
  exceptionNote?: string | null;
}

export interface AdjustHrAttendanceRecordRequest {
  checkInTime?: string | null;
  checkOutTime?: string | null;
  workedMinutes: number;
  status: AttendanceStatus;
  adjustmentReason: string;
  sgkMissingDayCode?: string | null;
  resolveException: boolean;
}

export interface HrOvertimeRequestDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  workDate: string;
  requestedHours: number;
  approvedHours: number | null;
  overtimeType: OvertimeType;
  multiplier: number;
  reason: string;
  status: ApprovalStatus;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
}

export interface CreateHrOvertimeRequest {
  employeeId: string;
  workDate: string;
  requestedHours: number;
  overtimeType: OvertimeType;
  reason: string;
}

export interface ReviewHrOvertimeRequest {
  decision: ApprovalStatus;
  approvedHours?: number | null;
  comment?: string | null;
}

export interface RebuildHrTimesheetsRequest {
  year: number;
  month: number;
  employeeId?: string | null;
  branchId?: string | null;
}

export interface HrTimesheetSummaryDto {
  id: string;
  employeeId: string;
  employeeNumber?: string | null;
  employeeFullName?: string | null;
  branchId?: string | null;
  departmentId?: string | null;
  year: number;
  month: number;
  contractId?: string | null;
  status: TimesheetStatus;
  plannedWorkDays: number;
  actualWorkedDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  sickLeaveDays: number;
  publicHolidayDays: number;
  absentDays: number;
  sgkWorkedDays: number;
  sgkMissingDays: number;
  primarySgkMissingDayCode: string | null;
  normalWorkedHours: number;
  weekdayOvertimeHours: number;
  weekendOvertimeHours: number;
  holidayOvertimeHours: number;
  nightOvertimeHours: number;
  exceptionCount: number;
  lastRecalculatedAt: string | null;
  approvedByUserId: string | null;
  approvedAt: string | null;
}

export interface HrTimesheetDayDto {
  id: string;
  workDate: string;
  dayType: TimesheetDayType;
  plannedHours: number;
  actualWorkedHours: number;
  overtimeHours: number;
  leaveTypeCode: string | null;
  isPaid: boolean;
  sgkDayCount: number;
  sgkMissingDayCode: string | null;
  hasException: boolean;
  exceptionNote: string | null;
  sourceSummary: string | null;
}

export interface HrTimesheetDetailDto {
  summary: HrTimesheetSummaryDto;
  days: HrTimesheetDayDto[];
}

export interface ApproveHrTimesheetRequest {
  notes?: string | null;
}

// --- 4.5 Leaves ---
export interface HrLeaveTypeDto {
  id: string;
  code: string;
  name: string;
  isPaid: boolean;
  isAnnualEntitlementBased: boolean;
  annualLimitDays: number | null;
  renewalPolicy: LeaveRenewalPolicy;
  requiresDocument: boolean;
  sgkMissingDayCode: string | null;
  allowCarryOver: boolean;
  maxCarryOverDays: number;
  isActive: boolean;
}

export interface CreateHrLeaveTypeRequest {
  code: string;
  name: string;
  isPaid: boolean;
  isAnnualEntitlementBased: boolean;
  annualLimitDays?: number | null;
  renewalPolicy: LeaveRenewalPolicy;
  requiresDocument: boolean;
  sgkMissingDayCode?: string | null;
  allowCarryOver: boolean;
  maxCarryOverDays: number;
  isActive: boolean;
}

export interface HrLeavePolicyRuleDto {
  id?: string;
  ruleName: string;
  minSeniorityYears: number | null;
  maxSeniorityYears: number | null;
  minAge: number | null;
  maxAge: number | null;
  entitledDays: number;
  minimumDaysFloor: number | null;
  priority: number;
}

export interface HrLeavePolicyDto {
  id: string;
  code: string;
  name: string;
  countryCode: string;
  description: string | null;
  isDefault: boolean;
  rules: HrLeavePolicyRuleDto[];
}

export interface CreateHrLeavePolicyRequest {
  code: string;
  name: string;
  countryCode: string;
  description?: string | null;
  isDefault: boolean;
  rules: HrLeavePolicyRuleDto[];
}

export interface HrLeaveEntitlementPreviewDto {
  employeeId: string;
  employeeFullName: string;
  policyCode: string;
  policyName: string;
  age: number | null;
  seniorityYears: number;
  entitledDays: number;
  ageFloorApplied: number | null;
  explanation: string;
}

export interface HrLeaveBalanceDto {
  id?: string;
  employeeId?: string;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  year: number;
  entitledDays: number;
  carriedOverDays: number;
  usedDays: number;
  pendingDays: number;
  adjustedDays: number;
  remainingDays: number;
}

export interface HrLeaveRequestDto {
  id: string;
  employeeId: string;
  employeeFullName: string;
  departmentId: string | null;
  departmentName: string | null;
  leaveTypeId: string;
  leaveTypeCode: string;
  leaveTypeName: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  requestedDays: number;
  isHalfDay: boolean;
  reason: string | null;
  documentReference: string | null;
  status: ApprovalStatus;
  entitlementSnapshotDays: number | null;
  balanceBeforeRequestDays: number | null;
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewComment: string | null;
  createdAt: string;
}

export interface CreateHrLeaveRequest {
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reason?: string | null;
  documentReference?: string | null;
}

export interface ReviewHrLeaveRequest {
  decision: ApprovalStatus;
  comment?: string | null;
}

export interface HrTeamOverlappingLeaveDto {
  employeeId: string;
  employeeFullName: string;
  positionTitle: string | null;
  startDate: string;
  endDate: string;
  leaveTypeName: string;
  status: ApprovalStatus;
}

export interface HrTeamAvailabilityDto {
  departmentId: string;
  startDate: string;
  endDate: string;
  totalDepartmentEmployees: number;
  overlappingLeaveCount: number;
  overlappingLeaves: HrTeamOverlappingLeaveDto[];
}

// --- 4.6 Payroll ---
export interface HrPayrollTaxBracketDto {
  id?: string;
  bracketOrder: number;
  upperLimit: number | null;
  rate: number;
}

export interface HrPayrollParameterSetDto {
  id: string;
  countryCode: string;
  year: number;
  name: string;
  currency: string;
  monthlyMinimumWageGross: number;
  sgkMonthlyFloor: number;
  sgkMonthlyCeiling: number;
  employeeSgkRate: number;
  employeeUnemploymentRate: number;
  retiredSgdpEmployeeRate: number;
  employerSgkRate: number;
  employerUnemploymentRate: number;
  retiredSgdpEmployerRate: number;
  stampTaxRate: number;
  nonManufacturingIncentivePoints: number;
  manufacturingIncentivePoints: number;
  disabilityExemptionDegree1: number;
  disabilityExemptionDegree2: number;
  disabilityExemptionDegree3: number;
  isDefault: boolean;
  taxBrackets: HrPayrollTaxBracketDto[];
}

export interface CreateHrPayrollParameterSetRequest {
  countryCode: string;
  year: number;
  name: string;
  currency: string;
  monthlyMinimumWageGross: number;
  sgkMonthlyFloor: number;
  sgkMonthlyCeiling: number;
  employeeSgkRate: number;
  employeeUnemploymentRate: number;
  retiredSgdpEmployeeRate: number;
  employerSgkRate: number;
  employerUnemploymentRate: number;
  retiredSgdpEmployerRate: number;
  stampTaxRate: number;
  nonManufacturingIncentivePoints: number;
  manufacturingIncentivePoints: number;
  disabilityExemptionDegree1: number;
  disabilityExemptionDegree2: number;
  disabilityExemptionDegree3: number;
  isDefault: boolean;
  taxBrackets: HrPayrollTaxBracketDto[];
}

export interface HrDeductionInstallmentDto {
  id: string;
  installmentNumber: number;
  year: number;
  month: number;
  plannedAmount: number;
  deductedAmount: number;
  status: DeductionInstallmentStatus;
}

export interface HrEmployeeDeductionDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  deductionType: DeductionType;
  referenceNumber: string | null;
  description: string;
  sourceModule: string | null;
  totalAmount: number;
  remainingAmount: number;
  installmentCount: number;
  installmentAmount: number;
  priorityOrder: number;
  legalMaxNetRatio: number | null;
  startYear: number;
  startMonth: number;
  status: DeductionStatus;
  installments: HrDeductionInstallmentDto[];
}

export interface CreateHrEmployeeDeductionRequest {
  employeeId: string;
  deductionType: DeductionType;
  referenceNumber?: string | null;
  description: string;
  sourceModule?: string | null;
  totalAmount: number;
  installmentCount: number;
  installmentAmount: number;
  priorityOrder: number;
  legalMaxNetRatio?: number | null;
  startYear: number;
  startMonth: number;
}

export interface HrPayrollExtraItemDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  year: number;
  month: number;
  itemType: PayrollExtraItemType;
  description: string;
  amount: number;
  isTaxable: boolean;
  isSgkSubject: boolean;
  isProcessed?: boolean;
}

export interface CreateHrPayrollExtraItemRequest {
  employeeId: string;
  year: number;
  month: number;
  itemType: PayrollExtraItemType;
  description: string;
  amount: number;
  isTaxable: boolean;
  isSgkSubject: boolean;
}

export interface HrPayrollSimulationRequest {
  countryCode: string;
  year: number;
  month: number;
  baseSalary: number;
  calculationBasis: SalaryCalculationBasis;
  sgkWorkedDays: number;
  standardMonthlyHours: number;
  weekdayOvertimeHours: number;
  weekendOvertimeHours: number;
  holidayOvertimeHours: number;
  nightOvertimeHours: number;
  extraTaxableEarnings: number;
  extraNonTaxableEarnings: number;
  deductionsAmount: number;
  sgkStatus: SgkEmploymentStatus;
  incentiveType: SgkIncentiveType;
  disabilityDegree: number;
  applyExtrasToAllMonths: boolean;
}

export interface HrPayrollMonthSummaryDto {
  month: number;
  monthName: string;
  totalGrossEarnings: number;
  sgkBaseAmount: number;
  employeeSgkAndUnemployment: number;
  cumulativeIncomeTaxBaseBefore: number;
  cumulativeIncomeTaxBaseAfter: number;
  appliedTaxBracketRate: number;
  netIncomeTax: number;
  minWageIncomeTaxExemption: number;
  netStampTax: number;
  minWageStampTaxExemption: number;
  totalDeductions: number;
  netPayable: number;
  employerCost: number;
}

export interface HrPayrollLineItemDto {
  sortOrder: number;
  category: PayrollLineCategory;
  code: string;
  description: string;
  amount: number;
  sourceEntityId: string | null;
}

export interface HrPayrollTaxBracketSliceDto {
  rate: number;
  taxableAmountInBracket: number;
  taxAmount: number;
}

export interface HrPayrollSimulationResultDto {
  countryCode: string;
  year: number;
  selectedMonth: number;
  parameterSetName: string;
  currency: string;
  selectedMonthSummary: HrPayrollMonthSummaryDto;
  selectedMonthLineItems: HrPayrollLineItemDto[];
  selectedMonthTaxBrackets: HrPayrollTaxBracketSliceDto[];
  yearlySchedule: HrPayrollMonthSummaryDto[];
  annualGrossTotal: number;
  annualNetTotal: number;
  annualEmployerCostTotal: number;
}

export interface HrPayrollPeriodSummaryDto {
  id: string;
  periodCode: string;
  countryCode: string;
  year: number;
  month: number;
  branchId: string | null;
  branchName?: string | null;
  parameterSetId: string | null;
  status: PayrollPeriodStatus;
  employeeCount: number;
  totalGrossEarnings: number;
  totalDeductions: number;
  totalNetPayable: number;
  totalEmployerCost: number;
  journalEntryId: string | null;
  paymentBatchId: string | null;
  notes?: string | null;
  calculatedAt?: string | null;
  approvedAt?: string | null;
}

export interface CreateHrPayrollPeriodRequest {
  countryCode: string;
  year: number;
  month: number;
  branchId?: string | null;
  parameterSetId?: string | null;
  notes?: string | null;
}

export interface HrPayrollRecordDto {
  id: string;
  periodId: string;
  employeeId: string;
  employeeNumber: string;
  employeeFullName: string;
  branchId: string | null;
  branchName?: string | null;
  departmentId: string | null;
  departmentName?: string | null;
  sgkWorkedDays: number;
  totalGrossEarnings: number;
  sgkBaseAmount: number;
  employeeSgkAndUnemployment: number;
  netIncomeTax: number;
  netStampTax: number;
  totalDeductions: number;
  netPayable: number;
  employerCost: number;
  appliedTaxBracketRate: number;
  currency?: string;
  taxBracketSlices: HrPayrollTaxBracketSliceDto[];
  lineItems: HrPayrollLineItemDto[];
}

export interface HrPayrollPeriodDetailDto {
  period: HrPayrollPeriodSummaryDto;
  records: HrPayrollRecordDto[];
}

export interface HrPayrollApprovalResultDto {
  period: HrPayrollPeriodSummaryDto;
  journalEntry: HrAccountingJournalEntryDto;
  branchExpenses: HrBranchExpenseRecordDto[];
  paymentBatch: HrPaymentBatchDto;
}

// --- 4.7 Finance ---
export interface HrAccountingAccountMappingDto {
  id: string;
  countryCode: string;
  mappingKey: string;
  departmentId: string | null;
  departmentName?: string | null;
  accountCode: string;
  accountName: string;
  isActive: boolean;
}

export interface UpsertHrAccountingAccountMappingRequest {
  countryCode: string;
  mappingKey: string;
  departmentId?: string | null;
  accountCode: string;
  accountName: string;
  isActive: boolean;
}

export interface HrAccountingJournalLineDto {
  lineNumber: number;
  accountCode: string;
  accountName: string;
  branchId?: string | null;
  departmentId?: string | null;
  costCenterCode?: string | null;
  debit: number;
  credit: number;
  description?: string | null;
}

export interface HrAccountingJournalEntryDto {
  id: string;
  periodId?: string | null;
  entryNumber: string;
  entryDate: string;
  totalDebit: number;
  totalCredit: number;
  status: AccountingJournalStatus;
  lines: HrAccountingJournalLineDto[];
}

export interface HrBranchExpenseRecordDto {
  id: string;
  branchId: string;
  branchName: string;
  departmentId: string | null;
  departmentName: string | null;
  costCenterCode: string | null;
  year: number;
  month: number;
  employeeCount: number;
  grossWagesTotal: number;
  employerSocialSecurityTotal: number;
  totalPersonnelCost: number;
  currency: string;
}

export interface HrPaymentBatchItemDto {
  id: string;
  employeeId?: string | null;
  employeeNumber: string;
  employeeFullName: string;
  iban: string | null;
  bankName: string | null;
  amount: number;
  currency: string;
  status: PaymentItemStatus;
  paymentReference?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
}

export interface HrPaymentBatchDto {
  id: string;
  periodId?: string | null;
  batchNumber: string;
  paymentDate: string;
  totalAmount: number;
  employeeCount: number;
  status: PaymentBatchStatus;
  currency?: string;
  items: HrPaymentBatchItemDto[];
}

export interface UpdateHrPaymentItemStatusRequest {
  status: PaymentItemStatus;
  paymentReference?: string | null;
  failureReason?: string | null;
}

// --- 4.8 Lifecycle ---
export interface HrJobOpeningDto {
  id: string;
  openingCode: string;
  title: string;
  branchId: string;
  branchName?: string | null;
  departmentId: string;
  departmentName?: string | null;
  positionId: string;
  positionTitle?: string | null;
  hiringManagerEmployeeId: string | null;
  recruiterUserId: string | null;
  headcount: number;
  hiredCount?: number;
  proposedWorkScheduleTemplateId: string | null;
  proposedLeavePolicyId: string | null;
  salaryRangeMin: number | null;
  salaryRangeMax: number | null;
  currency: string;
  requiredQualifications: string | null;
  agreedWorkingConditions: string | null;
  status: JobOpeningStatus;
  createdAt?: string;
}

export interface CreateHrJobOpeningRequest {
  openingCode: string;
  title: string;
  branchId: string;
  departmentId: string;
  positionId: string;
  hiringManagerEmployeeId?: string | null;
  recruiterUserId?: string | null;
  headcount: number;
  proposedWorkScheduleTemplateId?: string | null;
  proposedLeavePolicyId?: string | null;
  salaryRangeMin?: number | null;
  salaryRangeMax?: number | null;
  currency: string;
  requiredQualifications?: string | null;
  agreedWorkingConditions?: string | null;
}

export interface HrCandidateApplicationDto {
  id: string;
  jobOpeningId: string;
  jobOpeningTitle?: string | null;
  firstName: string;
  lastName: string;
  fullName?: string;
  email: string;
  phone: string | null;
  nationalIdNumber: string | null;
  dateOfBirth: string | null;
  qualificationsSummary: string | null;
  stage: CandidateStage;
  interviewNotes: string | null;
  agreedGrossSalary: number | null;
  agreedCurrency: string | null;
  proposedStartDate: string | null;
  agreedConditionsNotes: string | null;
  hiredEmployeeId: string | null;
  createdAt?: string;
}

export interface CreateHrCandidateApplicationRequest {
  jobOpeningId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  nationalIdNumber?: string | null;
  dateOfBirth?: string | null;
  qualificationsSummary?: string | null;
}

export interface UpdateHrCandidateStageRequest {
  stage: CandidateStage;
  interviewNotes?: string | null;
  agreedGrossSalary?: number | null;
  agreedCurrency?: string | null;
  proposedStartDate?: string | null;
  agreedConditionsNotes?: string | null;
}

export interface HireHrCandidateRequest {
  employeeNumber: string;
  hireDate: string;
  dateOfBirth?: string | null;
  gender: Gender;
  nationalIdNumber?: string | null;
  iban?: string | null;
  bankName?: string | null;
  workScheduleTemplateId?: string | null;
  leavePolicyId?: string | null;
  baseSalary: number;
  salaryCalculationBasis: SalaryCalculationBasis;
  onboardingChecklistTemplateId?: string | null;
}

export interface HireCandidateResultDto {
  candidate: HrCandidateApplicationDto;
  employee: HrEmployeeDetailDto;
  contract: HrEmploymentContractDto;
  onboardingChecklist: HrEmployeeChecklistDto | null;
}

export interface HrChecklistTemplateItemDto {
  id?: string;
  sortOrder: number;
  title: string;
  description: string | null;
  responsibleTeam: ResponsibleTeam;
  isMandatory: boolean;
  dueOffsetDays: number;
}

export interface HrChecklistTemplateDto {
  id: string;
  code: string;
  name: string;
  processType: ChecklistProcessType;
  branchId: string | null;
  departmentId: string | null;
  positionId: string | null;
  items: HrChecklistTemplateItemDto[];
}

export interface CreateHrChecklistTemplateRequest {
  code: string;
  name: string;
  processType: ChecklistProcessType;
  branchId?: string | null;
  departmentId?: string | null;
  positionId?: string | null;
  items: HrChecklistTemplateItemDto[];
}

export interface HrEmployeeChecklistItemDto {
  id: string;
  sortOrder: number;
  title: string;
  description: string | null;
  responsibleTeam: ResponsibleTeam;
  isMandatory: boolean;
  dueDate: string | null;
  status: ChecklistItemStatus;
  notes: string | null;
  completedAt: string | null;
}

export interface HrEmployeeChecklistDto {
  id: string;
  employeeId: string;
  processType: ChecklistProcessType;
  templateName: string | null;
  status: string;
  items: HrEmployeeChecklistItemDto[];
}

export interface UpdateHrChecklistItemRequest {
  status: ChecklistItemStatus;
  notes?: string | null;
}

export interface HrOffboardingProcessDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  employeeNumber?: string | null;
  noticeDate: string;
  lastWorkingDay: string;
  reason: OffboardingReason;
  reasonDetails: string | null;
  status: OffboardingStatus;
  allAssetsReturned: boolean;
  pendingAssetCount: number;
  remainingAnnualLeaveDays: number;
  unusedLeavePayoutAmount: number;
  severancePayAmount: number;
  noticePayAmount: number;
  finalPayrollQueued: boolean;
  exitSurveyResponseId: string | null;
  completedAt: string | null;
}

export interface StartHrOffboardingRequest {
  employeeId: string;
  noticeDate: string;
  lastWorkingDay: string;
  reason: OffboardingReason;
  reasonDetails?: string | null;
  offboardingChecklistTemplateId?: string | null;
  severancePayAmount: number;
  noticePayAmount: number;
  queueFinalPayrollItems: boolean;
}

export interface CompleteHrOffboardingRequest {
  forceCompleteWithPendingItems: boolean;
  exitSurveyResponseId?: string | null;
  notes?: string | null;
}

// --- 4.9 Engagement (Performance & Surveys) ---
export interface HrPerformanceCycleDto {
  id: string;
  code: string;
  name: string;
  year: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface CreateHrPerformanceCycleRequest {
  code: string;
  name: string;
  year: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface HrEmployeeGoalDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  cycleId: string;
  cycleName?: string | null;
  title: string;
  description: string | null;
  targetMetric: string | null;
  weightPercent: number;
  dueDate: string | null;
  progressPercent: number;
  actualResult: string | null;
  status: GoalStatus;
}

export interface CreateHrEmployeeGoalRequest {
  employeeId: string;
  cycleId: string;
  title: string;
  description?: string | null;
  targetMetric?: string | null;
  weightPercent: number;
  dueDate?: string | null;
}

export interface UpdateHrEmployeeGoalRequest {
  progressPercent: number;
  actualResult?: string | null;
  status: GoalStatus;
}

export interface HrPerformanceReviewDto {
  id: string;
  employeeId: string;
  employeeFullName?: string | null;
  cycleId: string;
  cycleName?: string | null;
  reviewerEmployeeId: string | null;
  reviewerFullName?: string | null;
  selfRating: number | null;
  managerRating: number | null;
  overallRating: number | null;
  positionResponsibilityEvaluation: string | null;
  managerEvaluationNotes: string | null;
  strengths: string | null;
  developmentNeeds: string | null;
  trainingNeeds: string | null;
  recommendedConditionsChange: string | null;
  status: PerformanceReviewStatus;
  createdAt?: string;
}

export interface CreateHrPerformanceReviewRequest {
  employeeId: string;
  cycleId: string;
  reviewerEmployeeId?: string | null;
  selfRating?: number | null;
  managerRating?: number | null;
  overallRating?: number | null;
  positionResponsibilityEvaluation?: string | null;
  managerEvaluationNotes?: string | null;
  strengths?: string | null;
  developmentNeeds?: string | null;
  trainingNeeds?: string | null;
  recommendedConditionsChange?: string | null;
  status: PerformanceReviewStatus;
}

export interface HrSurveyQuestionDto {
  id: string;
  sortOrder: number;
  text: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options: string[] | null;
  conditionQuestionSortOrder: number | null;
  conditionOperator: SurveyConditionOperator | null;
  conditionValue: string | null;
}

export interface HrSurveyDto {
  id: string;
  code: string;
  title: string;
  description: string | null;
  surveyType: SurveyType;
  isAnonymous: boolean;
  targetBranchId: string | null;
  targetDepartmentId: string | null;
  startDate: string;
  endDate: string;
  status: SurveyStatus;
  questions: HrSurveyQuestionDto[];
  responseCount?: number;
}

export interface CreateHrSurveyQuestionRequest {
  sortOrder: number;
  text: string;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options?: string[] | null;
  conditionQuestionSortOrder?: number | null;
  conditionOperator?: SurveyConditionOperator | null;
  conditionValue?: string | null;
}

export interface CreateHrSurveyRequest {
  code: string;
  title: string;
  description?: string | null;
  surveyType: SurveyType;
  isAnonymous: boolean;
  targetBranchId?: string | null;
  targetDepartmentId?: string | null;
  startDate: string;
  endDate: string;
  status: SurveyStatus;
  questions: CreateHrSurveyQuestionRequest[];
}

export interface HrSurveyAnswerInput {
  questionId: string;
  answerText?: string | null;
  numericValue?: number | null;
  selectedOptions?: string[] | null;
}

export interface SubmitHrSurveyResponseRequest {
  employeeId?: string | null;
  answers: HrSurveyAnswerInput[];
}

export interface HrSurveyDepartmentAnalyticsDto {
  departmentId: string | null;
  departmentName: string;
  responseCount: number;
  promoterCount: number;
  passiveCount: number;
  detractorCount: number;
  enpsScore: number;
  averageScaleScore: number | null;
}

export interface HrSurveyAnalyticsDto {
  surveyId: string;
  surveyTitle: string;
  surveyType: SurveyType;
  isAnonymous: boolean;
  totalResponses: number;
  overallEnpsScore: number | null;
  promoters: number;
  passives: number;
  detractors: number;
  turnoverRatePercent: number;
  absenteeismRatePercent: number;
  departmentBreakdown: HrSurveyDepartmentAnalyticsDto[];
}

