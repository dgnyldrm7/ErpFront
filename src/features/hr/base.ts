import { loadEndpointManifest } from "@/lib/endpoints";

export type HrSection =
  | "dashboard"
  | "organization"
  | "employees"
  | "timesheets"
  | "leaves"
  | "payroll"
  | "finance"
  | "lifecycle"
  | "engagement";

type HrManifestKey =
  | "hrDashboard"
  | "hrOrganization"
  | "hrEmployees"
  | "hrTimesheets"
  | "hrLeaves"
  | "hrPayroll"
  | "hrFinance"
  | "hrLifecycle"
  | "hrEngagement";

const SECTION_TO_KEY: Record<HrSection, HrManifestKey> = {
  dashboard: "hrDashboard",
  organization: "hrOrganization",
  employees: "hrEmployees",
  timesheets: "hrTimesheets",
  leaves: "hrLeaves",
  payroll: "hrPayroll",
  finance: "hrFinance",
  lifecycle: "hrLifecycle",
  engagement: "hrEngagement",
};

/**
 * Manifest içinde açık HR endpoint varsa onu kullanır;
 * yoksa `{baseUrl}{pathBase}/{routePrefix}/{hrPrefix}/{section}` yolunu üretir.
 */
export async function resolveHrSectionUrl(section: HrSection): Promise<string> {
  const manifest = await loadEndpointManifest();
  const explicit = manifest.endpoints[SECTION_TO_KEY[section]]?.url;
  if (explicit) return explicit.replace(/\/+$/, "");

  const base = manifest.baseUrl.replace(/\/+$/, "");
  const pathBase = manifest.pathBase
    ? `/${manifest.pathBase.replace(/^\/+|\/+$/g, "")}`
    : "";
  const prefix = (manifest.routePrefix || "").replace(/^\/+|\/+$/g, "");
  const hrPrefix = (process.env.NEXT_PUBLIC_HR_MODULE_PREFIX || "hr").replace(
    /^\/+|\/+$/g,
    "",
  );
  return [`${base}${pathBase}`, prefix, hrPrefix, section]
    .filter(Boolean)
    .join("/");
}

