export interface WorkPackageQuantity {
  id: string;
  kind: string;
  name: string;
  qty: number;
  unit: string;
  primary: boolean;
}

export interface WorkPackagePlanItem {
  code: string;
  title: string;
  type: string;
  responsible: string;
  duration: number;
  start: string;
  end: string;
  predecessor?: string;
}

export interface WorkPackageItem {
  id?: string;
  name: string;
  zone: string;
  target: number;
  unit: string;
  weight: number;
  siteStatus: string;
  scope?: string;
  readyDate?: string;
  readinessDetail?: string;
  constraints?: string;
  quantities: WorkPackageQuantity[];
  plan: WorkPackagePlanItem[];
  crew: string;
  crewContact: string;
  crewUserId: string;
}

export interface ProjectForm {
  name: string;
  type: "F" | "RW" | "RWF" | "PT";
  client: string;
  location: string;
  siteLat?: string;
  siteLng?: string;
  contract: string;
  contractType: string;
  paymentTerms: string;
  value: number;
  budget: number;
  start: string;
  end: string;
  stagingArea: string;
  accessRoute: string;
  readiness: string;
  packages: WorkPackageItem[];
  personnel: {
    pm: string;
    engineer: string;
    site: string;
    qc: string;
    logistics: string;
    cost: string;
  };
}

export const personnelRoles = {
  pm: "PM", engineer: "ENGINEER", site: "SITE_ENGINEER", qc: "QC_INSPECTOR",
  logistics: "WAREHOUSE", cost: "COST_CONTROLLER",
} as const;

export function canManageProjects(role?: string | null) {
  return role === "SYSTEM_ADMIN" || role === "PM";
}
