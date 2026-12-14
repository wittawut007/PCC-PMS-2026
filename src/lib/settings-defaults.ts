import { z } from "zod";

export const WORKING_DAY_OPTIONS = [
  { code: "MON", label: "จันทร์" },
  { code: "TUE", label: "อังคาร" },
  { code: "WED", label: "พุธ" },
  { code: "THU", label: "พฤหัสบดี" },
  { code: "FRI", label: "ศุกร์" },
  { code: "SAT", label: "เสาร์" },
  { code: "SUN", label: "อาทิตย์" },
] as const;

export const OrganizationSettingsSchema = z.object({
  companyNameTh: z.string().trim().min(1, "กรุณาระบุชื่อบริษัท (ภาษาไทย)").max(200),
  companyNameEn: z.string().trim().max(200).default(""),
  taxId: z.string().trim().max(32).default(""),
  address: z.string().trim().max(500).default(""),
  phone: z.string().trim().max(64).default(""),
  email: z.string().trim().max(120).default(""),
  systemName: z.string().trim().min(1, "กรุณาระบุชื่อย่อระบบ").max(32),
  systemFullName: z.string().trim().min(1, "กรุณาระบุชื่อระบบ").max(100),
  tagline: z.string().trim().max(64).default("PROJECT MANAGEMENT"),
  logoUrl: z.string().trim().max(500).default(""),
  timezone: z.string().trim().min(1).default("Asia/Bangkok"),
  calendarEra: z.enum(["BE", "AD"]).default("BE"),
  currency: z.string().trim().min(1).max(10).default("THB"),
  budgetDisplayUnit: z.enum(["MILLION", "BAHT"]).default("MILLION"),
  workingDays: z.array(z.enum(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"])).min(1),
});

export type OrganizationSettings = z.infer<typeof OrganizationSettingsSchema>;

export const DEFAULT_ORGANIZATION_SETTINGS: OrganizationSettings = {
  companyNameTh: "บริษัท พีซีซี คอนสตรัคชั่น จำกัด",
  companyNameEn: "PCC Construction Co., Ltd.",
  taxId: "",
  address: "",
  phone: "",
  email: "admin@pcc.co.th",
  systemName: "PCC",
  systemFullName: "PCC PMS 2026",
  tagline: "PROJECT MANAGEMENT",
  logoUrl: "",
  timezone: "Asia/Bangkok",
  calendarEra: "BE",
  currency: "THB",
  budgetDisplayUnit: "MILLION",
  workingDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
};

export const MANDATORY_REASON_ACTION_OPTIONS = [
  { code: "USER_SUSPEND", label: "ระงับหรือเปิดใช้งานบัญชีผู้ใช้" },
  { code: "USER_ROLE_CHANGE", label: "เปลี่ยนบทบาท (Role) ของผู้ใช้งาน" },
  { code: "PERMISSION_CHANGE", label: "แก้ไขสิทธิ์การเข้าถึงและวงเงินอนุมัติ" },
  { code: "PROJECT_STATUS_CHANGE", label: "เปลี่ยนสถานะหรือลบโครงการ" },
  { code: "WORKFLOW_CHANGE", label: "แก้ไขแม่แบบ Workflow / WBS / QC" },
  { code: "BUDGET_CHANGE", label: "ปรับปรุงงบประมาณหรือสัญญา" },
  { code: "SETTINGS_CHANGE", label: "แก้ไขการตั้งค่าระบบและนโยบาย Log" },
] as const;

export const RETENTION_DAY_OPTIONS = [
  { value: 90, label: "90 วัน (3 เดือน)" },
  { value: 180, label: "180 วัน (6 เดือน)" },
  { value: 365, label: "365 วัน (1 ปี)" },
  { value: 1095, label: "1,095 วัน (3 ปี)" },
  { value: 0, label: "เก็บถาวร (ไม่ลบอัตโนมัติ)" },
] as const;

export const ActivityLogPolicySchema = z.object({
  captureAuthEvents: z.boolean().default(true),
  captureSensitiveViews: z.boolean().default(true),
  captureDocumentDownloads: z.boolean().default(true),
  captureMobileActions: z.boolean().default(true),
  retentionDays: z.number().int().min(0).max(3650).default(365),
  autoArchiveBeforePurge: z.boolean().default(true),
  mandatoryReasonActions: z.array(z.string()).default([
    "USER_SUSPEND",
    "USER_ROLE_CHANGE",
    "PERMISSION_CHANGE",
    "PROJECT_STATUS_CHANGE",
    "WORKFLOW_CHANGE",
    "BUDGET_CHANGE",
    "SETTINGS_CHANGE",
  ]),
  alertOnFailedLoginCount: z.number().int().min(1).max(50).default(5),
  alertOnSodViolation: z.boolean().default(true),
  alertOnAdminRoleChange: z.boolean().default(true),
});

export type ActivityLogPolicy = z.infer<typeof ActivityLogPolicySchema>;

export const DEFAULT_ACTIVITY_LOG_POLICY: ActivityLogPolicy = {
  captureAuthEvents: true,
  captureSensitiveViews: true,
  captureDocumentDownloads: true,
  captureMobileActions: true,
  retentionDays: 365,
  autoArchiveBeforePurge: true,
  mandatoryReasonActions: [
    "USER_SUSPEND",
    "USER_ROLE_CHANGE",
    "PERMISSION_CHANGE",
    "PROJECT_STATUS_CHANGE",
    "WORKFLOW_CHANGE",
    "BUDGET_CHANGE",
    "SETTINGS_CHANGE",
  ],
  alertOnFailedLoginCount: 5,
  alertOnSodViolation: true,
  alertOnAdminRoleChange: true,
};

export type SettingsSectionId =
  | "general"
  | "menus"
  | "users"
  | "roles"
  | "projects"
  | "workflows"
  | "master-data"
  | "numbering"
  | "portal-alerts"
  | "activity-log"
  | "maps"
  | "security"
  | "system-health";

export interface SettingsMenuItemDef {
  id: SettingsSectionId;
  code: string;
  label: string;
  description: string;
  phase: 1 | 2 | 3 | 4;
  keywords: string[];
}

export interface SettingsMenuGroupDef {
  groupId: string;
  title: string;
  items: SettingsMenuItemDef[];
}

export const SETTINGS_MENU_GROUPS: SettingsMenuGroupDef[] = [
  {
    groupId: "org",
    title: "1. องค์กรและหน้าจอ",
    items: [
      {
        id: "general",
        code: "1.1",
        label: "ข้อมูลองค์กรและระบบ",
        description: "ชื่อบริษัท โลโก้ Branding เขตเวลา ปี พ.ศ./ค.ศ. สกุลเงิน และวันทำงาน",
        phase: 1,
        keywords: ["บริษัท", "โลโก้", "branding", "ชื่อระบบ", "สกุลเงิน", "วันทำงาน", "ทั่วไป"],
      },
      {
        id: "menus",
        code: "1.2",
        label: "เมนูและการแสดงผล",
        description: "จัดการเมนู Sidebar 13 เมนู แท็บโครงการ 11 แท็บ และโมดูลมือถือ",
        phase: 2,
        keywords: ["เมนู", "sidebar", "แท็บ", "tab", "มือถือ", "mobile", "landing"],
      },
    ],
  },
  {
    groupId: "access",
    title: "2. ผู้ใช้และสิทธิ์",
    items: [
      {
        id: "users",
        code: "2.1",
        label: "บัญชีผู้ใช้",
        description: "สร้าง แก้ไข ระงับบัญชี รีเซ็ตรหัสผ่าน กำหนดบทบาท และโครงการที่สังกัด",
        phase: 1,
        keywords: ["ผู้ใช้", "user", "บัญชี", "รหัสผ่าน", "ระงับ", "สมาชิก", "โอนงาน"],
      },
      {
        id: "roles",
        code: "2.2",
        label: "บทบาท สิทธิ์ และมอบอำนาจ",
        description: "Permission Matrix กฎ SoD วงเงินอนุมัติ และการมอบอำนาจชั่วคราว",
        phase: 2,
        keywords: ["บทบาท", "role", "สิทธิ์", "permission", "sod", "มอบอำนาจ", "วงเงิน"],
      },
    ],
  },
  {
    groupId: "projects",
    title: "3. โครงการและกระบวนการ",
    items: [
      {
        id: "projects",
        code: "3.1",
        label: "จัดการรายละเอียดโครงการ",
        description: "รายชื่อโครงการทั้งหมด สถานะ ทีมงาน และแต่งตั้งผู้อนุมัติ Gate",
        phase: 2,
        keywords: ["โครงการ", "project", "gate", "ap1", "ap7", "ทีมงาน", "สถานะ"],
      },
      {
        id: "workflows",
        code: "3.2",
        label: "Workflow, WBS & QC",
        description: "แม่แบบ WBS (F/RW/RWF/PT) QC Checklist เกณฑ์ NCR และรายการส่งมอบ",
        phase: 3,
        keywords: ["workflow", "wbs", "template", "qc", "ncr", "handover", "ส่งมอบ"],
      },
    ],
  },
  {
    groupId: "master",
    title: "4. ข้อมูลหลักและระบบงาน",
    items: [
      {
        id: "master-data",
        code: "4.1",
        label: "ข้อมูลหลัก (Master Data)",
        description: "หน่วยนับ ประเภทสัญญา Cost Code คลังสินค้า โรงงาน รถขนส่ง หมวดเอกสาร",
        phase: 3,
        keywords: ["master", "ข้อมูลหลัก", "หน่วยนับ", "cost code", "คลัง", "โรงงาน", "รถ"],
      },
      {
        id: "numbering",
        code: "4.2",
        label: "รูปแบบรหัสเอกสาร",
        description: "Prefix และเลขรันอัตโนมัติของ PCC, CTR, MR, PRD, TR, IR, NCR",
        phase: 3,
        keywords: ["รหัสเอกสาร", "prefix", "numbering", "mr", "prd", "ir", "ncr"],
      },
      {
        id: "portal-alerts",
        code: "4.3",
        label: "พอร์ทัลเจ้าของและการแจ้งเตือน",
        description: "นโยบายเผยแพร่ Owner Portal และกฎการแจ้งเตือนงบ/NCR/งานค้าง",
        phase: 4,
        keywords: ["owner", "พอร์ทัล", "แจ้งเตือน", "notification", "alert", "publish"],
      },
    ],
  },
  {
    groupId: "audit-ops",
    title: "5. ประวัติการทำงานและการเชื่อมต่อ",
    items: [
      {
        id: "activity-log",
        code: "5.1",
        label: "ประวัติการทำงาน (Activity Log)",
        description: "ตรวจสอบประวัติการทำงานละเอียด Before/After Diff, Export และนโยบายเก็บ Log",
        phase: 1,
        keywords: ["activity", "audit", "log", "ประวัติ", "diff", "export", "csv", "ย้อนหลัง"],
      },
      {
        id: "maps",
        code: "5.2",
        label: "แผนที่ AI และพื้นที่เก็บไฟล์",
        description: "Map Provider (OSM/Google Maps), Gemini AI และนโยบายไฟล์/GPS",
        phase: 4,
        keywords: ["map", "แผนที่", "google", "osm", "ai", "gemini", "upload", "gps"],
      },
      {
        id: "security",
        code: "5.3",
        label: "ความปลอดภัย (Security)",
        description: "นโยบายรหัสผ่าน Session Timeout และ Shorthand Login",
        phase: 4,
        keywords: ["security", "ความปลอดภัย", "session", "รหัสผ่าน", "login"],
      },
      {
        id: "system-health",
        code: "5.4",
        label: "สถานะระบบและสำรองข้อมูล",
        description: "สุขภาพฐานข้อมูล พื้นที่เก็บไฟล์ Maintenance Banner และ Export/Import",
        phase: 4,
        keywords: ["health", "สถานะ", "backup", "สำรอง", "maintenance", "export", "import"],
      },
    ],
  },
];

export const ALL_SETTINGS_SECTION_IDS = new Set<SettingsSectionId>(
  SETTINGS_MENU_GROUPS.flatMap((g) => g.items.map((i) => i.id))
);
