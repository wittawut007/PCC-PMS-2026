import type { UserRole, ProjectMemberRole } from "@prisma/client";
import { z } from "zod";
import { CONTRACT_TYPES, PAYMENT_TERMS_LIST } from "@/lib/ai/project-document-types";

export type MenuScope = "DESKTOP_SIDEBAR" | "PROJECT_TAB" | "MOBILE_MODULE";

export const ALL_USER_ROLES: UserRole[] = [
  "SYSTEM_ADMIN",
  "EXECUTIVE",
  "PM",
  "ENGINEER",
  "SITE_ENGINEER",
  "QC_INSPECTOR",
  "WAREHOUSE",
  "TRANSPORT",
  "OWNER",
  "STAFF",
];

export const DESKTOP_STANDARD_ROLES: UserRole[] = [
  "SYSTEM_ADMIN",
  "EXECUTIVE",
  "PM",
  "ENGINEER",
  "WAREHOUSE",
  "STAFF",
];

export const QC_ALLOWED_SIDEBAR_CODES = new Set([
  "projects",
  "transport",
  "installation",
  "reports",
  "approvals",
]);

export interface MenuConfigItem {
  scope: MenuScope;
  code: string;
  label: string;
  href: string | null;
  icon: string | null;
  sortOrder: number;
  isVisible: boolean;
  allowedRoles: UserRole[];
}

export const SIDEBAR_ICON_OPTIONS = [
  { code: "Home", label: "หน้าหลัก" },
  { code: "Folder", label: "โครงการ" },
  { code: "Plus", label: "เพิ่ม / สร้าง" },
  { code: "Calendar", label: "ปฏิทิน" },
  { code: "Box", label: "วัสดุ / กล่อง" },
  { code: "Factory", label: "โรงงาน / ผลิต" },
  { code: "Truck", label: "ขนส่ง" },
  { code: "ShieldCheck", label: "QC / ตรวจสอบ" },
  { code: "Money", label: "งบประมาณ / การเงิน" },
  { code: "BarChart3", label: "รายงาน / กราฟ" },
  { code: "User", label: "ผู้ใช้งาน / เจ้าของ" },
  { code: "Check", label: "ส่งมอบ / อนุมัติ" },
  { code: "Bell", label: "แจ้งเตือน" },
  { code: "Layers", label: "ชุดงาน / ชั้น" },
  { code: "FileText", label: "เอกสาร" },
  { code: "Wrench", label: "ติดตั้ง / เครื่องมือ" },
] as const;

export const DESKTOP_SIDEBAR_DEFAULTS: MenuConfigItem[] = [
  {
    scope: "DESKTOP_SIDEBAR",
    code: "dashboard",
    label: "หน้าหลัก",
    href: "/dashboard",
    icon: "Home",
    sortOrder: 1,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "projects",
    label: "โครงการทั้งหมด",
    href: "/projects",
    icon: "Folder",
    sortOrder: 2,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES, "QC_INSPECTOR"],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "projects_new",
    label: "สร้างโครงการ",
    href: "/projects/new",
    icon: "Plus",
    sortOrder: 3,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "planning",
    label: "แผนงาน / ปฏิทิน",
    href: "/planning",
    icon: "Calendar",
    sortOrder: 4,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "materials",
    label: "วัสดุและคลัง",
    href: "/materials",
    icon: "Box",
    sortOrder: 5,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "production",
    label: "ติดตามการผลิต",
    href: "/production",
    icon: "Box",
    sortOrder: 6,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "transport",
    label: "ขนส่งและตรวจรับ",
    href: "/transport",
    icon: "Truck",
    sortOrder: 7,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES, "QC_INSPECTOR"],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "installation",
    label: "ติดตั้งและ QC",
    href: "/installation",
    icon: "ShieldCheck",
    sortOrder: 8,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES, "QC_INSPECTOR"],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "costs",
    label: "งบประมาณ / ต้นทุน",
    href: "/costs",
    icon: "Money",
    sortOrder: 9,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "reports",
    label: "รายงานสรุป",
    href: "/reports",
    icon: "BarChart3",
    sortOrder: 10,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES, "QC_INSPECTOR"],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "owner",
    label: "พอร์ทัลเจ้าของ",
    href: "/owner",
    icon: "User",
    sortOrder: 11,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "handover",
    label: "ส่งมอบโครงการ",
    href: "/handover",
    icon: "Check",
    sortOrder: 12,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES],
  },
  {
    scope: "DESKTOP_SIDEBAR",
    code: "approvals",
    label: "งานรออนุมัติ",
    href: "/approvals",
    icon: "Bell",
    sortOrder: 13,
    isVisible: true,
    allowedRoles: [...DESKTOP_STANDARD_ROLES, "QC_INSPECTOR"],
  },
];

export const PROJECT_TAB_DEFAULTS: MenuConfigItem[] = [
  {
    scope: "PROJECT_TAB",
    code: "overview",
    label: "ภาพรวม",
    href: null,
    icon: "FolderKanban",
    sortOrder: 1,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "planning",
    label: "แผนงาน",
    href: null,
    icon: "ListTodo",
    sortOrder: 2,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "calendar",
    label: "ปฏิทิน",
    href: null,
    icon: "Calendar",
    sortOrder: 3,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "details",
    label: "รายละเอียด",
    href: null,
    icon: "FileText",
    sortOrder: 4,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "materials",
    label: "วัสดุและคลัง",
    href: null,
    icon: "Warehouse",
    sortOrder: 5,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "transport",
    label: "การขนส่ง & ตรวจรับ",
    href: null,
    icon: "Truck",
    sortOrder: 6,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "installation",
    label: "การติดตั้ง & QC",
    href: null,
    icon: "ShieldCheck",
    sortOrder: 7,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "costs",
    label: "งบประมาณ ต้นทุน",
    href: null,
    icon: "Wallet",
    sortOrder: 8,
    isVisible: true,
    allowedRoles: ["SYSTEM_ADMIN", "EXECUTIVE", "PM", "ENGINEER", "WAREHOUSE", "STAFF"],
  },
  {
    scope: "PROJECT_TAB",
    code: "documents",
    label: "เอกสาร",
    href: null,
    icon: "FileCheck",
    sortOrder: 9,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "photos",
    label: "รูปภาพโครงการ",
    href: null,
    icon: "Image",
    sortOrder: 10,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
  {
    scope: "PROJECT_TAB",
    code: "history",
    label: "ประวัติการดำเนินงาน",
    href: null,
    icon: "History",
    sortOrder: 11,
    isVisible: true,
    allowedRoles: [...ALL_USER_ROLES],
  },
];

export const MOBILE_MODULE_DEFAULTS: MenuConfigItem[] = [
  {
    scope: "MOBILE_MODULE",
    code: "site",
    label: "หน้างาน",
    href: "/m/site",
    icon: "Wrench",
    sortOrder: 1,
    isVisible: true,
    allowedRoles: ["SITE_ENGINEER", "SYSTEM_ADMIN", "PM", "EXECUTIVE", "ENGINEER"],
  },
  {
    scope: "MOBILE_MODULE",
    code: "qc",
    label: "QC",
    href: "/m/qc",
    icon: "ShieldCheck",
    sortOrder: 2,
    isVisible: true,
    allowedRoles: ["QC_INSPECTOR", "SYSTEM_ADMIN", "PM", "EXECUTIVE", "ENGINEER"],
  },
  {
    scope: "MOBILE_MODULE",
    code: "transport",
    label: "ขนส่ง",
    href: "/m/transport",
    icon: "Truck",
    sortOrder: 3,
    isVisible: true,
    allowedRoles: ["TRANSPORT", "SYSTEM_ADMIN", "PM", "EXECUTIVE", "WAREHOUSE"],
  },
  {
    scope: "MOBILE_MODULE",
    code: "owner",
    label: "เจ้าของ",
    href: "/m/owner",
    icon: "User",
    sortOrder: 4,
    isVisible: true,
    allowedRoles: ["OWNER", "SYSTEM_ADMIN", "PM", "EXECUTIVE"],
  },
];

export function getMenuDefaultsForScope(scope: MenuScope): MenuConfigItem[] {
  if (scope === "DESKTOP_SIDEBAR") return DESKTOP_SIDEBAR_DEFAULTS;
  if (scope === "PROJECT_TAB") return PROJECT_TAB_DEFAULTS;
  return MOBILE_MODULE_DEFAULTS;
}

export const LANDING_ROUTE_OPTIONS = [
  { value: "/dashboard", label: "หน้าหลัก Desktop (/dashboard)" },
  { value: "/projects", label: "โครงการทั้งหมด (/projects)" },
  { value: "/installation", label: "ติดตั้งและ QC (/installation)" },
  { value: "/materials", label: "วัสดุและคลัง (/materials)" },
  { value: "/transport", label: "ขนส่งและตรวจรับ (/transport)" },
  { value: "/approvals", label: "งานรออนุมัติ (/approvals)" },
  { value: "/m/site", label: "Mobile หน้างาน (/m/site)" },
  { value: "/m/qc", label: "Mobile QC (/m/qc)" },
  { value: "/m/transport", label: "Mobile ขนส่ง (/m/transport)" },
  { value: "/m/owner", label: "Mobile เจ้าของ (/m/owner)" },
] as const;

export const RoleRoutingSettingsSchema = z.object({
  landingRoutes: z.record(z.string(), z.string()),
  mobileOnlyRoles: z.array(z.string()),
  mobilePreviewRoles: z.array(z.string()),
});

export type RoleRoutingSettings = z.infer<typeof RoleRoutingSettingsSchema>;

export const DEFAULT_ROLE_ROUTING_SETTINGS: RoleRoutingSettings = {
  landingRoutes: {
    SYSTEM_ADMIN: "/dashboard",
    EXECUTIVE: "/dashboard",
    PM: "/dashboard",
    ENGINEER: "/dashboard",
    SITE_ENGINEER: "/m/site",
    QC_INSPECTOR: "/m/qc",
    WAREHOUSE: "/dashboard",
    TRANSPORT: "/m/transport",
    OWNER: "/m/owner",
    STAFF: "/dashboard",
  },
  mobileOnlyRoles: ["SITE_ENGINEER", "TRANSPORT", "OWNER"],
  mobilePreviewRoles: ["SYSTEM_ADMIN", "PM", "EXECUTIVE"],
};

export const PERMISSION_MODULES = [
  { code: "projects", label: "โครงการและขอบเขตงาน" },
  { code: "planning", label: "แผนงานและปฏิทิน" },
  { code: "materials", label: "วัสดุและคลัง" },
  { code: "production", label: "ติดตามการผลิต" },
  { code: "transport", label: "ขนส่งและตรวจรับ" },
  { code: "installation", label: "ติดตั้งหน้างาน & Daily Log" },
  { code: "qc", label: "ตรวจคุณภาพ QC / NCR / Gates" },
  { code: "costs", label: "งบประมาณ สัญญา และต้นทุน" },
  { code: "reports", label: "รายงานสรุปโครงการ" },
  { code: "owner_portal", label: "พอร์ทัลเจ้าของโครงการ" },
  { code: "handover", label: "ส่งมอบและปิดโครงการ" },
  { code: "approvals", label: "งานรออนุมัติ (Approvals)" },
  { code: "settings", label: "ตั้งค่าระบบและผู้ใช้" },
] as const;

export type PermissionActionCode =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "publish"
  | "export";

export const PERMISSION_ACTIONS: Array<{ code: PermissionActionCode; label: string }> = [
  { code: "view", label: "ดู" },
  { code: "create", label: "สร้าง" },
  { code: "edit", label: "แก้ไข" },
  { code: "delete", label: "ลบ/ยกเลิก" },
  { code: "approve", label: "อนุมัติ" },
  { code: "publish", label: "เผยแพร่" },
  { code: "export", label: "ส่งออก" },
];

export interface RolePermissionRow {
  role: UserRole;
  module: string;
  actions: PermissionActionCode[];
  canViewCost: boolean;
  maxApproveAmount: number | null;
  notes: string | null;
}

function buildDefaultRolePolicies(): RolePermissionRow[] {
  const rows: RolePermissionRow[] = [];
  const fullActions: PermissionActionCode[] = [
    "view",
    "create",
    "edit",
    "delete",
    "approve",
    "publish",
    "export",
  ];

  for (const role of ALL_USER_ROLES) {
    for (const mod of PERMISSION_MODULES) {
      let actions: PermissionActionCode[] = ["view"];
      let canViewCost = false;
      let maxApproveAmount: number | null = null;

      if (role === "SYSTEM_ADMIN") {
        // Doc 11: Admin manages accounts/settings; does not automatically approve business/cost or view all project profits
        if (mod.code === "settings") {
          actions = ["view", "create", "edit", "delete", "export"];
        } else if (mod.code === "projects" || mod.code === "approvals") {
          actions = ["view", "create", "edit"];
        } else {
          actions = ["view"];
        }
        canViewCost = false;
      } else if (role === "EXECUTIVE") {
        actions =
          mod.code === "settings"
            ? ["view"]
            : ["view", "approve", "export"];
        canViewCost = true;
        maxApproveAmount = null;
      } else if (role === "PM") {
        actions =
          mod.code === "settings"
            ? ["view"]
            : mod.code === "owner_portal"
              ? ["view", "publish", "export"]
              : ["view", "create", "edit", "approve", "export"];
        canViewCost = true;
        maxApproveAmount = mod.code === "costs" || mod.code === "materials" ? 500000 : null;
      } else if (role === "ENGINEER") {
        if (["projects", "planning", "materials", "installation", "qc", "reports"].includes(mod.code)) {
          actions = ["view", "create", "edit"];
        } else if (mod.code === "approvals") {
          actions = ["view", "approve"];
        } else if (mod.code === "costs" || mod.code === "settings") {
          actions = [];
        }
      } else if (role === "SITE_ENGINEER") {
        if (["materials", "transport", "installation", "qc"].includes(mod.code)) {
          actions = ["view", "create", "edit"];
        } else if (["projects", "planning"].includes(mod.code)) {
          actions = ["view"];
        } else {
          actions = [];
        }
      } else if (role === "QC_INSPECTOR") {
        if (mod.code === "qc") {
          actions = ["view", "create", "edit", "approve"];
        } else if (["installation", "transport", "approvals"].includes(mod.code)) {
          actions = ["view", "create", "approve"];
        } else if (["projects", "reports"].includes(mod.code)) {
          actions = ["view"];
        } else {
          actions = [];
        }
      } else if (role === "WAREHOUSE") {
        if (["materials", "production"].includes(mod.code)) {
          actions = ["view", "create", "edit"];
        } else if (["transport", "projects", "approvals"].includes(mod.code)) {
          actions = ["view"];
        } else {
          actions = [];
        }
      } else if (role === "TRANSPORT") {
        if (mod.code === "transport") {
          actions = ["view", "create", "edit"];
        } else {
          actions = [];
        }
      } else if (role === "OWNER") {
        if (mod.code === "owner_portal") {
          actions = ["view"];
        } else {
          actions = [];
        }
      } else if (role === "STAFF") {
        actions = mod.code === "costs" || mod.code === "settings" ? [] : ["view"];
      }

      // Ensure actions are valid values from fullActions
      actions = actions.filter((a) => fullActions.includes(a));

      rows.push({
        role,
        module: mod.code,
        actions,
        canViewCost,
        maxApproveAmount,
        notes: null,
      });
    }
  }
  return rows;
}

export const DEFAULT_ROLE_PERMISSION_POLICIES: RolePermissionRow[] =
  buildDefaultRolePolicies();

export const InternalControlPolicySchema = z.object({
  enforceSod: z.boolean().default(true),
  separateBusinessAndEngineeringApproval: z.boolean().default(true),
  requirePublishApprovalBeforeOwnerView: z.boolean().default(true),
  defaultMaxApproveAmountPm: z.number().min(0).default(500000),
  defaultMaxApproveAmountExec: z.number().min(0).default(0),
});

export type InternalControlPolicy = z.infer<typeof InternalControlPolicySchema>;

export const DEFAULT_INTERNAL_CONTROL_POLICY: InternalControlPolicy = {
  enforceSod: true,
  separateBusinessAndEngineeringApproval: true,
  requirePublishApprovalBeforeOwnerView: true,
  defaultMaxApproveAmountPm: 500000,
  defaultMaxApproveAmountExec: 0,
};

export const DELEGATION_SCOPE_OPTIONS = [
  { code: "ALL_APPROVALS", label: "งานรออนุมัติทั้งหมด (Approvals)" },
  { code: "MATERIAL_APPROVAL", label: "อนุมัติใบเบิกวัสดุและสั่งผลิต" },
  { code: "BUDGET_APPROVAL", label: "อนุมัติงบประมาณและค่าใช้จ่าย" },
  { code: "QC_GATE", label: "อนุมัติ Quality Gate ทางวิศวกรรม" },
  { code: "PUBLICATION", label: "อนุมัติเผยแพร่ข้อมูลให้เจ้าของโครงการ" },
] as const;

export interface DelegationRuleItem {
  id: string;
  delegatorId: string;
  delegatorName: string;
  delegatorRole: string;
  delegateeId: string;
  delegateeName: string;
  delegateeRole: string;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  scope: string;
  maxAmount: number | null;
  validFrom: string;
  validTo: string;
  reason: string | null;
  isActive: boolean;
  createdAt: string;
}

export const ProjectWizardDefaultsSchema = z.object({
  defaultWorkType: z.enum(["F", "RW", "RWF", "PT"]).default("F"),
  defaultContractType: z
    .string()
    .trim()
    .min(1)
    .default(CONTRACT_TYPES[0]),
  defaultPaymentTerms: z
    .string()
    .trim()
    .min(1)
    .default(PAYMENT_TERMS_LIST[0]),
  defaultSiteReadiness: z.enum(["ready", "partial", "pending"]).default("ready"),
  defaultLocation: z
    .string()
    .trim()
    .max(300)
    .default("นิคมอุตสาหกรรมบางปะอิน จ.พระนครศรีอยุธยา"),
  defaultSiteLat: z.string().trim().max(40).default(""),
  defaultSiteLng: z.string().trim().max(40).default(""),
  enableAiExtraction: z.boolean().default(true),
  autoCreateHandoverChecklist: z.boolean().default(true),
});

export type ProjectWizardDefaults = z.infer<typeof ProjectWizardDefaultsSchema>;

export const DEFAULT_PROJECT_WIZARD_DEFAULTS: ProjectWizardDefaults = {
  defaultWorkType: "F",
  defaultContractType: CONTRACT_TYPES[0],
  defaultPaymentTerms: PAYMENT_TERMS_LIST[0],
  defaultSiteReadiness: "ready",
  defaultLocation: "นิคมอุตสาหกรรมบางปะอิน จ.พระนครศรีอยุธยา",
  defaultSiteLat: "",
  defaultSiteLng: "",
  enableAiExtraction: true,
  autoCreateHandoverChecklist: true,
};

export interface StandardGateDef {
  gateCode: string;
  title: string;
  unlockedAction: string;
  standardRef: string;
}

export const STANDARD_GATES_BY_WORK_TYPE: Record<
  "F" | "RW" | "RWF" | "PT",
  StandardGateDef[]
> = {
  PT: [
    {
      gateCode: "AP1",
      title: "AP1 · อนุมัติ Layout และความพร้อมไซต์",
      unlockedAction: "เบิกและส่งวัสดุ PT เข้าโซนที่อนุมัติ",
      standardRef: "SPEC-PT Rev.02 · Layout & Shop Drawing",
    },
    {
      gateCode: "AP2",
      title: "AP2 · อนุมัติตรวจสอบก่อนเทคอนกรีต (Pre-Pour)",
      unlockedAction: "ยืนยันส่งคอนกรีตเข้าเทและเริ่มเทใน Pour Zone",
      standardRef: "SPEC-PT Rev.02 · Pre-Pour Inspection",
    },
    {
      gateCode: "AP3",
      title: "AP3 · รับรองผลกำลังอัดคอนกรีต (Cylinder Test)",
      unlockedAction: "Assign Jack และเข้าสู่ขั้นตอนตรวจสอบ AP4",
      standardRef: "ASTM C39 / Cylinder 75-80% f'c",
    },
    {
      gateCode: "AP4",
      title: "AP4 · รับรองชุดอุปกรณ์และใบ Calibration",
      unlockedAction: "เริ่มดึงลวดอัดแรง (Stressing) ด้วยชุด Jack ที่อนุมัติ",
      standardRef: "Calibration Cert (ไม่เกิน 6 เดือน)",
    },
    {
      gateCode: "AP5",
      title: "AP5 · รับรองผล Stressing & Elongation",
      unlockedAction: "เข้าสู่ขั้นตอน Grouting ในโซนที่ผ่านการตรวจ",
      standardRef: "Elongation Tolerance ±5% - ±7%",
    },
    {
      gateCode: "AP6",
      title: "AP6 · ตรวจรับงาน Grouting",
      unlockedAction: "อนุญาตตัดปลายลวดและอุดหัวสมอ (Anchor Pocket)",
      standardRef: "SPEC-PT Rev.02 · Grouting & Tendon Cut",
    },
    {
      gateCode: "AP7",
      title: "AP7 · รับมอบงานพื้น PT และถอดค้ำยัน",
      unlockedAction: "บันทึกรับมอบงานและอนุญาตถอดค้ำยันตามลำดับ",
      standardRef: "SPEC-PT Rev.02 · Final Sign-Off",
    },
  ],
  RW: [
    {
      gateCode: "RW-AP1",
      title: "RW-AP1 · อนุมัติแนวผังและตำแหน่งเสาเข็ม",
      unlockedAction: "เจาะหลุมและหย่อนเสาเข็มสำเร็จรูป",
      standardRef: "Drawing RW · Survey Alignment",
    },
    {
      gateCode: "RW-AP2",
      title: "RW-AP2 · อนุมัติความพร้อมฐานราก",
      unlockedAction: "ผูกเหล็กเสริมฐานราก Footing Rebar",
      standardRef: "Drawing RW · Pile Cut-off & Lean",
    },
    {
      gateCode: "RW-AP3",
      title: "RW-AP3 · อนุมัติตรวจสอบก่อนเทคอนกรีต Footing",
      unlockedAction: "เทคอนกรีตฐานราก Footing หุ้มขา L-Wall",
      standardRef: "Pre-Pour Checklist RW",
    },
    {
      gateCode: "RW-AP4",
      title: "RW-AP4 · อนุมัติส่งมอบงานกำแพงกันดิน",
      unlockedAction: "ปิดงานและส่งมอบโซนกำแพงกันดิน",
      standardRef: "Final QC RW",
    },
  ],
  RWF: [
    {
      gateCode: "RWF-AP1",
      title: "RWF-AP1 · อนุมัติแนวผังและตำแหน่งเสาเข็ม",
      unlockedAction: "เจาะหลุมและติดตั้งเสาเข็ม",
      standardRef: "Drawing RWF · Alignment",
    },
    {
      gateCode: "RWF-AP2",
      title: "RWF-AP2 · อนุมัติความพร้อมฐานราก",
      unlockedAction: "ผูกเหล็กและตั้งแบบฐานราก L-Wall",
      standardRef: "Drawing RWF · Foundation",
    },
    {
      gateCode: "RWF-AP3",
      title: "RWF-AP3 · อนุมัติตรวจสอบก่อนเทคอนกรีตฐานราก",
      unlockedAction: "เทคอนกรีตฐานรากและติดตั้ง L-Wall",
      standardRef: "Pre-Pour Checklist RWF",
    },
    {
      gateCode: "RWF-AP4",
      title: "RWF-AP4 · อนุมัติความพร้อมติดตั้งรั้วส่วนบน",
      unlockedAction: "ติดตั้งเสารั้ว แผ่นรั้ว และทับหลังส่วนบน",
      standardRef: "Joint & Plumb Check RWF",
    },
    {
      gateCode: "RWF-AP5",
      title: "RWF-AP5 · อนุมัติส่งมอบกำแพงกันดินพร้อมรั้ว",
      unlockedAction: "ปิดงานและส่งมอบโครงการ",
      standardRef: "Final QC RWF",
    },
  ],
  F: [
    {
      gateCode: "F-AP1",
      title: "F-AP1 · อนุมัติแนวเขตและตำแหน่งหลุมเสาเข็ม",
      unlockedAction: "ขุด/เจาะหลุมและลงเสาเข็มรั้ว",
      standardRef: "Drawing F · Line & Level",
    },
    {
      gateCode: "F-AP2",
      title: "F-AP2 · อนุมัติตั้งดิ่งเสารั้วและเทฐานราก",
      unlockedAction: "ประกอบแผ่นรั้วสำเร็จรูปและทับหลัง",
      standardRef: "Plumb & Alignment Check F",
    },
    {
      gateCode: "F-AP3",
      title: "F-AP3 · อนุมัติส่งมอบงานรั้วสำเร็จรูป",
      unlockedAction: "ปิดงานและส่งมอบแนวรั้ว",
      standardRef: "Final QC F",
    },
  ],
};

export interface AdminProjectMemberRow {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  roleInProject: ProjectMemberRole;
}

export interface AdminProjectGateRow {
  id: string;
  gateCode: string;
  title: string;
  unlockedAction: string;
  status: string;
  pourZone: string | null;
  standardRef: string | null;
  approver: string | null;
  notes: string | null;
  updatedAt: string;
}

export interface AdminProjectRow {
  id: string;
  code: string;
  name: string;
  workType: "F" | "RW" | "RWF" | "PT";
  status: "DRAFT" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CLOSED";
  clientName: string;
  contractNo: string | null;
  siteAddress: string | null;
  startDate: string | null;
  targetDate: string | null;
  notes: string | null;
  packageCount: number;
  taskCount: number;
  openNcrCount: number;
  members: AdminProjectMemberRow[];
  gates: AdminProjectGateRow[];
}
