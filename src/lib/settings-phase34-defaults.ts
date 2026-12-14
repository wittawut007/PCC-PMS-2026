import { z } from "zod";
import {
  CONTRACT_TYPES,
  PAYMENT_TERMS_LIST,
} from "@/lib/ai/project-document-types";
import { documentCategories } from "@/lib/document-library-config";
import { projectPhotoCategories } from "@/lib/project-photo-config";

// =============================================================================
// 3.2 Workflows, WBS, QC Checklists & Handover Templates
// =============================================================================
export interface WbsStepItem {
  code: string;
  title: string;
  type: "Task" | "Milestone" | "Hold Point" | "Summary";
  duration: number;
  predecessor: string;
  responsible: string;
  criteria: string;
}

export interface QcChecklistStepItem {
  code: string;
  item: string;
  standardRef: string;
  required: boolean;
}

export interface HandoverTemplateItem {
  title: string;
  ownerRole: string;
  sortOrder: number;
  notes: string;
}

export interface WorkflowTemplateRecord {
  id: string;
  kind: "WBS" | "QC_CHECKLIST" | "HANDOVER";
  workType: string | null;
  code: string;
  name: string;
  version: string;
  items: unknown[];
  effectiveDate: string | null;
  approvedBy: string | null;
  isActive: boolean;
  notes: string | null;
  updatedAt: string;
}

export const DEFAULT_QC_CHECKLISTS_BY_WORK_TYPE: Record<
  "F" | "RW" | "RWF" | "PT",
  QcChecklistStepItem[]
> = {
  F: [
    {
      code: "QC-F-01",
      item: "ตรวจสอบแนวเขตและระยะตำแหน่งหลุมเสาเข็มตามแบบ",
      standardRef: "Drawing F Rev.02",
      required: true,
    },
    {
      code: "QC-F-02",
      item: "ตรวจสอบแนวดิ่ง (Plumbness) และระดับหัวเสารั้ว",
      standardRef: "Tolerance ±5 mm / 3 m",
      required: true,
    },
    {
      code: "QC-F-03",
      item: "ตรวจสอบรอยต่อแผ่นรั้วสำเร็จรูปและทับหลัง (Capping)",
      standardRef: "PCC-SPEC-F",
      required: true,
    },
    {
      code: "QC-F-04",
      item: "ความเรียบร้อยของการยาแนวและเก็บผิวงาน",
      standardRef: "Final Inspection F",
      required: false,
    },
  ],
  RW: [
    {
      code: "QC-RW-01",
      item: "ตรวจสอบระดับขุดเปิดร่องฐานรากและแนวเสาเข็มคู่",
      standardRef: "Drawing RW",
      required: true,
    },
    {
      code: "QC-RW-02",
      item: "ตรวจสอบการผูกเหล็กเสริมฐานราก Footing Rebar (Pre-Pour)",
      standardRef: "SPEC-RW-REBAR",
      required: true,
    },
    {
      code: "QC-RW-03",
      item: "ตรวจสอบการติดตั้งแผ่น L-Wall แนวและดิ่ง",
      standardRef: "Tolerance ±10 mm",
      required: true,
    },
    {
      code: "QC-RW-04",
      item: "ตรวจสอบการติดตั้ง Weephole, Geotextile และการบดอัดดินถมหลังกำแพง",
      standardRef: "PCC-SPEC-RW",
      required: true,
    },
  ],
  RWF: [
    {
      code: "QC-RWF-01",
      item: "ตรวจสอบแนวผัง ตำแหน่งเสาเข็ม และระดับฐานราก L-Wall",
      standardRef: "Drawing RWF",
      required: true,
    },
    {
      code: "QC-RWF-02",
      item: "ตรวจสอบเหล็กเสริม Pre-Pour และรอยต่อแผ่น L-Wall",
      standardRef: "SPEC-RWF-02",
      required: true,
    },
    {
      code: "QC-RWF-03",
      item: "ตรวจสอบระบบระบายน้ำ Weephole และแผ่นใยสังเคราะห์",
      standardRef: "SPEC-RWF-DRAIN",
      required: true,
    },
    {
      code: "QC-RWF-04",
      item: "ตรวจสอบการติดตั้งเสารั้ว แผ่นรั้ว และทับหลังส่วนบน",
      standardRef: "SPEC-RWF-FENCE",
      required: true,
    },
  ],
  PT: [
    {
      code: "QC-PT-01",
      item: "ตรวจสอบ Layout, Tendon Profile และความพร้อมก่อนวางลวด (AP1)",
      standardRef: "SPEC-PT Rev.02 · AP1",
      required: true,
    },
    {
      code: "QC-PT-02",
      item: "ตรวจสอบ Pre-Pour: Chair height, Bursting steel, Duct sealing (AP2)",
      standardRef: "SPEC-PT Rev.02 · AP2",
      required: true,
    },
    {
      code: "QC-PT-03",
      item: "ตรวจรับรองผลกำลังอัดคอนกรีต Cylinder Test (AP3) และ Calibration Jack (AP4)",
      standardRef: "ASTM C39 · AP3/AP4",
      required: true,
    },
    {
      code: "QC-PT-04",
      item: "ตรวจสอบค่า Elongation & Hydraulic Pressure ระหว่าง Stressing (AP5)",
      standardRef: "Tolerance ±5% - ±7% · AP5",
      required: true,
    },
    {
      code: "QC-PT-05",
      item: "ตรวจสอบงาน Grouting และปิดหัวสมอหลังตัดปลายลวด (AP6–AP7)",
      standardRef: "SPEC-PT Rev.02 · AP6/AP7",
      required: true,
    },
  ],
};

export const DEFAULT_HANDOVER_TEMPLATE_ITEMS: HandoverTemplateItem[] = [
  {
    title: "Final Inspection / ขอบเขตส่งมอบ",
    ownerRole: "QC / วิศวกร",
    sortOrder: 1,
    notes: "ตรวจรับรองผลงานติดตั้งตามขอบเขตสัญญา",
  },
  {
    title: "NCR และงานแก้ไข",
    ownerRole: "วิศวกรหน้างาน",
    sortOrder: 2,
    notes: "ปิดรายการข้อบกพร่อง NCR ทั้งหมดก่อนส่งมอบ",
  },
  {
    title: "As-built / Dossier",
    ownerRole: "Document Control",
    sortOrder: 3,
    notes: "รวบรวมแบบ As-built, ผลทดสอบ และภาพหลักฐาน",
  },
  {
    title: "คืนวัสดุ / อุปกรณ์ / หลักฐานรับคืน",
    ownerRole: "ผู้ประสาน / คลังภายนอก",
    sortOrder: 4,
    notes: "เคลียร์ยอดวัสดุคงเหลือและคืนอุปกรณ์",
  },
  {
    title: "ต้นทุนคงค้าง / บัญชี / เรียกเก็บ",
    ownerRole: "Cost Control / บัญชี",
    sortOrder: 5,
    notes: "สรุปยอดต้นทุนและเตรียมปิดบัญชีงวดสุดท้าย",
  },
];

export const NcrPolicySchema = z.object({
  criticalSlaDays: z.number().int().min(1).max(90).default(2),
  majorSlaDays: z.number().int().min(1).max(90).default(5),
  minorSlaDays: z.number().int().min(1).max(90).default(10),
  observationSlaDays: z.number().int().min(1).max(90).default(14),
  autoCreateNcrOnReInspect: z.boolean().default(true),
  requirePhotoToCloseNcr: z.boolean().default(true),
});

export type NcrPolicy = z.infer<typeof NcrPolicySchema>;

export const DEFAULT_NCR_POLICY: NcrPolicy = {
  criticalSlaDays: 2,
  majorSlaDays: 5,
  minorSlaDays: 10,
  observationSlaDays: 14,
  autoCreateNcrOnReInspect: true,
  requirePhotoToCloseNcr: true,
};

// =============================================================================
// 4.1 Master Data Catalog
// =============================================================================
export const MASTER_DATA_CATEGORIES = [
  {
    code: "UNIT",
    label: "หน่วยนับมาตรฐาน",
    description: "หน่วยนับที่ใช้ในปริมาณชุดงาน BOM และการเบิกวัสดุ",
  },
  {
    code: "CONTRACT_TYPE",
    label: "ประเภทสัญญา",
    description: "ตัวเลือกประเภทสัญญาในหน้าสร้างและแก้ไขโครงการ",
  },
  {
    code: "PAYMENT_TERM",
    label: "เงื่อนไขการชำระเงิน",
    description: "ตัวเลือกเงื่อนไขงวดชำระเงินมาตรฐาน",
  },
  {
    code: "COST_CODE",
    label: "รหัสต้นทุน (Cost Codes)",
    description: "รหัสหมวดบัญชีต้นทุนสำหรับค่าแรง วัสดุ และเครื่องจักร",
  },
  {
    code: "WAREHOUSE",
    label: "คลังสินค้าและโรงงานผลิต",
    description: "รายชื่อคลังภายนอกและโรงงานพรีคาสท์ พร้อมพิกัด GPS ต้นทาง",
  },
  {
    code: "VEHICLE",
    label: "ทะเบียนรถขนส่งและคนขับ",
    description: "ข้อมูลรถบรรทุก ทะเบียน และพนักงานขับรถสำหรับจัดเที่ยวขนส่ง",
  },
  {
    code: "DOC_CATEGORY",
    label: "หมวดหมู่เอกสารโครงการ",
    description: "หมวดจัดเก็บไฟล์เอกสารและแบบก่อสร้าง",
  },
  {
    code: "PHOTO_CATEGORY",
    label: "หมวดหมู่รูปภาพโครงการ",
    description: "หมวดภาพถ่ายและสีป้ายกำกับในแกลเลอรี",
  },
  {
    code: "SITE_READINESS",
    label: "สถานะความพร้อมพื้นที่",
    description: "สถานะพื้นที่หน้างานและเหตุผลประกอบ",
  },
] as const;

export type MasterDataCategoryCode = (typeof MASTER_DATA_CATEGORIES)[number]["code"];

export interface MasterDataItemRow {
  id: string;
  category: string;
  code: string;
  label: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  sortOrder: number;
  isActive: boolean;
}

export const DEFAULT_MASTER_DATA_ITEMS: Array<Omit<MasterDataItemRow, "id">> = [
  // UNIT
  ...["เมตร", "ตร.ม.", "ลบ.ม.", "ต้น", "แผ่น", "ชิ้น", "ชุด", "เส้น", "กก."].map(
    (u, idx) => ({
      category: "UNIT",
      code: `UNIT-${String(idx + 1).padStart(2, "0")}`,
      label: u,
      description: "หน่วยนับมาตรฐานในชุดงานและ BOM",
      metadata: null,
      sortOrder: idx + 1,
      isActive: true,
    })
  ),
  // CONTRACT_TYPE
  ...CONTRACT_TYPES.map((ct, idx) => ({
    category: "CONTRACT_TYPE",
    code: `CT-${String(idx + 1).padStart(2, "0")}`,
    label: ct,
    description: "ประเภทสัญญาโครงการ",
    metadata: null,
    sortOrder: idx + 1,
    isActive: true,
  })),
  // PAYMENT_TERM
  ...PAYMENT_TERMS_LIST.map((pt, idx) => ({
    category: "PAYMENT_TERM",
    code: `PAY-${String(idx + 1).padStart(2, "0")}`,
    label: pt,
    description: "เงื่อนไขการชำระเงินตามสัญญา",
    metadata: null,
    sortOrder: idx + 1,
    isActive: true,
  })),
  // COST_CODE
  {
    category: "COST_CODE",
    code: "CC-F-LAB",
    label: "ค่าแรงติดตั้งงานเสารั้ว (F)",
    description: "หมวดค่าแรงติดตั้งรั้วสำเร็จรูป",
    metadata: { workType: "F", costGroup: "LABOR" },
    sortOrder: 1,
    isActive: true,
  },
  {
    category: "COST_CODE",
    code: "CC-RW-LAB",
    label: "ค่าแรงติดตั้งกำแพงกันดิน (RW)",
    description: "หมวดค่าแรงติดตั้ง L-Wall และฐานราก",
    metadata: { workType: "RW", costGroup: "LABOR" },
    sortOrder: 2,
    isActive: true,
  },
  {
    category: "COST_CODE",
    code: "CC-PT-STR",
    label: "วัสดุลวดอัดแรง & Anchorage (PT)",
    description: "หมวดวัสดุ Strand, Duct, Wedge และ Grout",
    metadata: { workType: "PT", costGroup: "MATERIAL" },
    sortOrder: 3,
    isActive: true,
  },
  {
    category: "COST_CODE",
    code: "CC-F-EQP",
    label: "ค่าเครื่องจักร รถยก และเครนสนาม",
    description: "หมวดค่าเช่าเครื่องจักรและขนส่งหน้างาน",
    metadata: { workType: "ALL", costGroup: "EQUIPMENT" },
    sortOrder: 4,
    isActive: true,
  },
  // WAREHOUSE
  {
    category: "WAREHOUSE",
    code: "WH-BPI-01",
    label: "คลังหลักบางปะอิน",
    description: "คลังจัดเก็บชิ้นส่วนพรีคาสท์และวัสดุหลัก (จ.พระนครศรีอยุธยา)",
    metadata: { lat: 14.239, lng: 100.605, kind: "WAREHOUSE" },
    sortOrder: 1,
    isActive: true,
  },
  {
    category: "WAREHOUSE",
    code: "FAC-PCC-01",
    label: "โรงงานพรีคาสท์ PCC",
    description: "โรงงานผลิตแผ่นรั้ว เสาเข็ม และชิ้นส่วน L-Wall",
    metadata: { lat: 14.242, lng: 100.601, kind: "FACTORY" },
    sortOrder: 2,
    isActive: true,
  },
  // VEHICLE
  {
    category: "VEHICLE",
    code: "TRK-01",
    label: "70-8812 กทม. (รถเทรลเลอร์ 18 ล้อ)",
    description: "สำหรับขนส่งแผ่นผนัง L-Wall และเสารั้วขนาดใหญ่",
    metadata: { plateNo: "70-8812 กทม.", driverName: "สมศักดิ์ ขนส่ง", driverPhone: "081-234-5678" },
    sortOrder: 1,
    isActive: true,
  },
  {
    category: "VEHICLE",
    code: "TRK-02",
    label: "71-4409 อยุธยา (รถบรรทุก 10 ล้อติดเครน)",
    description: "รถเฮี๊ยบพร้อมเครนยก 5 ตัน",
    metadata: { plateNo: "71-4409 อยุธยา", driverName: "วิชัย ขับดี", driverPhone: "089-765-4321" },
    sortOrder: 2,
    isActive: true,
  },
  // DOC_CATEGORY
  ...documentCategories.map((dc, idx) => ({
    category: "DOC_CATEGORY",
    code: dc.id,
    label: dc.name,
    description: "หมวดหมู่เอกสารในคลังเอกสารโครงการ",
    metadata: null,
    sortOrder: idx + 1,
    isActive: true,
  })),
  // PHOTO_CATEGORY
  ...projectPhotoCategories.map((pc, idx) => ({
    category: "PHOTO_CATEGORY",
    code: pc.id,
    label: pc.name,
    description: "หมวดหมู่ภาพถ่ายหน้างาน",
    metadata: { color: pc.color, documentCategory: pc.documentCategory },
    sortOrder: idx + 1,
    isActive: true,
  })),
  // SITE_READINESS
  {
    category: "SITE_READINESS",
    code: "ready",
    label: "พื้นที่พร้อม",
    description: "เข้าติดตั้งได้ทันทีตามแผน",
    metadata: { tone: "green" },
    sortOrder: 1,
    isActive: true,
  },
  {
    category: "SITE_READINESS",
    code: "partial",
    label: "พร้อมบางส่วน",
    description: "เข้าทำงานได้บางโซน รอเคลียร์พื้นที่ส่วนที่เหลือ",
    metadata: { tone: "amber" },
    sortOrder: 2,
    isActive: true,
  },
  {
    category: "SITE_READINESS",
    code: "pending",
    label: "ยังไม่พร้อม",
    description: "ติดอุปสรรคหน้างานหรือรอส่งมอบพื้นที่",
    metadata: { tone: "rose" },
    sortOrder: 3,
    isActive: true,
  },
];

// =============================================================================
// 4.2 Document Numbering
// =============================================================================
export const DocumentNumberingRuleSchema = z.object({
  docType: z.enum([
    "PROJECT",
    "CONTRACT",
    "MATERIAL_REQUEST",
    "PRODUCTION_ORDER",
    "TRANSPORT_TRIP",
    "QC_INSPECTION",
    "NCR",
  ]),
  label: z.string().trim().min(1),
  prefix: z.string().trim().min(1).max(16),
  separator: z.string().max(4).default("-"),
  yearFormat: z.enum(["YY_AD", "YYYY_AD", "YY_BE", "NONE"]).default("YY_AD"),
  digits: z.number().int().min(3).max(6).default(3),
  nextNumber: z.number().int().min(1).default(1),
  resetCycle: z.enum(["NEVER", "YEARLY", "MONTHLY"]).default("YEARLY"),
});

export type DocumentNumberingRule = z.infer<typeof DocumentNumberingRuleSchema>;

export const NumberingSettingsSchema = z.object({
  rules: z.array(DocumentNumberingRuleSchema).min(1),
});

export type NumberingSettings = z.infer<typeof NumberingSettingsSchema>;

export const DEFAULT_NUMBERING_SETTINGS: NumberingSettings = {
  rules: [
    {
      docType: "PROJECT",
      label: "รหัสโครงการ",
      prefix: "PCC",
      separator: "-",
      yearFormat: "YY_AD",
      digits: 3,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "CONTRACT",
      label: "เลขที่สัญญา (กรณีไม่ระบุ)",
      prefix: "CTR",
      separator: "-",
      yearFormat: "YY_AD",
      digits: 3,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "MATERIAL_REQUEST",
      label: "ใบขอเบิกวัสดุ (MR)",
      prefix: "MR",
      separator: "-",
      yearFormat: "YY_AD",
      digits: 4,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "PRODUCTION_ORDER",
      label: "ใบสั่งผลิต (PRD)",
      prefix: "PRD",
      separator: "-",
      yearFormat: "YY_AD",
      digits: 4,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "TRANSPORT_TRIP",
      label: "ใบจัดเที่ยวรถ (TR)",
      prefix: "TR",
      separator: "-",
      yearFormat: "YY_AD",
      digits: 4,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "QC_INSPECTION",
      label: "ใบตรวจคุณภาพ (IR)",
      prefix: "IR",
      separator: "-",
      yearFormat: "YYYY_AD",
      digits: 4,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
    {
      docType: "NCR",
      label: "บันทึกข้อบกพร่อง (NCR)",
      prefix: "NCR",
      separator: "-",
      yearFormat: "YYYY_AD",
      digits: 4,
      nextNumber: 1,
      resetCycle: "YEARLY",
    },
  ],
};

export function formatDocumentCodePreview(
  rule: DocumentNumberingRule,
  now = new Date()
): string {
  const yearAd = now.getFullYear();
  let yearPart = "";
  if (rule.yearFormat === "YY_AD") yearPart = String(yearAd).slice(-2);
  else if (rule.yearFormat === "YYYY_AD") yearPart = String(yearAd);
  else if (rule.yearFormat === "YY_BE") yearPart = String(yearAd + 543).slice(-2);

  const seq = String(Math.max(1, rule.nextNumber)).padStart(rule.digits, "0");
  if (!yearPart) {
    return `${rule.prefix}${rule.separator}${seq}`;
  }
  if (rule.yearFormat === "YYYY_AD") {
    return `${rule.prefix}${rule.separator}${yearPart}${rule.separator}${seq}`;
  }
  return `${rule.prefix}${rule.separator}${yearPart}${seq}`;
}

// =============================================================================
// 4.3 Owner Portal & Notifications
// =============================================================================
export const OwnerPortalPolicySchema = z.object({
  showQcProgress: z.boolean().default(true),
  showDeliverySchedule: z.boolean().default(true),
  showPublishedDocuments: z.boolean().default(true),
  showPublishedPhotos: z.boolean().default(true),
  showBillingPeriods: z.boolean().default(true),
  hideInternalCostsAndProfit: z.boolean().default(true),
  hideDraftDocuments: z.boolean().default(true),
  hideDriverPhoneNumbers: z.boolean().default(true),
  requireApprovalBeforePublish: z.boolean().default(true),
  welcomeMessage: z
    .string()
    .trim()
    .max(300)
    .default("แสดงเฉพาะข้อมูลที่เผยแพร่ให้คุณ (ไม่มีต้นทุนภายใน)"),
});

export type OwnerPortalPolicy = z.infer<typeof OwnerPortalPolicySchema>;

export const DEFAULT_OWNER_PORTAL_POLICY: OwnerPortalPolicy = {
  showQcProgress: true,
  showDeliverySchedule: true,
  showPublishedDocuments: true,
  showPublishedPhotos: true,
  showBillingPeriods: true,
  hideInternalCostsAndProfit: true,
  hideDraftDocuments: true,
  hideDriverPhoneNumbers: true,
  requireApprovalBeforePublish: true,
  welcomeMessage: "แสดงเฉพาะข้อมูลที่เผยแพร่ให้คุณ (ไม่มีต้นทุนภายใน)",
};

export const NotificationPolicySchema = z.object({
  budgetWarningThresholdPct: z.number().int().min(50).max(100).default(85),
  ncrDueSoonDays: z.number().int().min(1).max(30).default(3),
  billingOverdueReminder: z.boolean().default(true),
  notifyOnTransportArrival: z.boolean().default(true),
  notifyOnApprovalPending: z.boolean().default(true),
  notifyOnQcResult: z.boolean().default(true),
  notifyRolesOnBudgetAlert: z.array(z.string()).default(["EXECUTIVE", "PM"]),
  notifyRolesOnNcrAlert: z
    .array(z.string())
    .default(["PM", "QC_INSPECTOR", "SITE_ENGINEER"]),
});

export type NotificationPolicy = z.infer<typeof NotificationPolicySchema>;

export const DEFAULT_NOTIFICATION_POLICY: NotificationPolicy = {
  budgetWarningThresholdPct: 85,
  ncrDueSoonDays: 3,
  billingOverdueReminder: true,
  notifyOnTransportArrival: true,
  notifyOnApprovalPending: true,
  notifyOnQcResult: true,
  notifyRolesOnBudgetAlert: ["EXECUTIVE", "PM"],
  notifyRolesOnNcrAlert: ["PM", "QC_INSPECTOR", "SITE_ENGINEER"],
};

// =============================================================================
// 5.2 Integrations (Maps, AI & Storage)
// =============================================================================
export const MapsIntegrationSchema = z.object({
  provider: z.enum(["osm", "google"]).default("osm"),
  googleMapsApiKey: z.string().trim().max(300).default(""),
  googleMapId: z.string().trim().max(120).default("DEMO_MAP_ID"),
  defaultOriginLabel: z
    .string()
    .trim()
    .max(200)
    .default("โรงงานพรีคาสท์ PCC (บางปะอิน)"),
  defaultOriginLat: z.number().min(-90).max(90).default(14.239),
  defaultOriginLng: z.number().min(-180).max(180).default(100.605),
});

export type MapsIntegrationSettings = z.infer<typeof MapsIntegrationSchema>;

export const DEFAULT_MAPS_INTEGRATION: MapsIntegrationSettings = {
  provider: "osm",
  googleMapsApiKey: "",
  googleMapId: "DEMO_MAP_ID",
  defaultOriginLabel: "โรงงานพรีคาสท์ PCC (บางปะอิน)",
  defaultOriginLat: 14.239,
  defaultOriginLng: 100.605,
};

export const GEMINI_MODEL_OPTIONS = [
  { value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (แนะนำ · เร็วและประหยัด)" },
  { value: "gemini-3.5-flash", label: "Gemini 3.5 Flash (สมดุล · เอกสารซับซ้อน)" },
  { value: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
] as const;

export const AiIntegrationSchema = z.object({
  enabled: z.boolean().default(true),
  model: z.string().trim().min(1).default("gemini-3.5-flash-lite"),
  maxFileSizeMb: z.number().int().min(1).max(25).default(8),
  allowedExtensions: z
    .array(z.string())
    .default([".pdf", ".docx", ".txt", ".jpg", ".jpeg", ".png", ".webp"]),
});

export type AiIntegrationSettings = z.infer<typeof AiIntegrationSchema>;

export const DEFAULT_AI_INTEGRATION: AiIntegrationSettings = {
  enabled: true,
  model: "gemini-3.5-flash-lite",
  maxFileSizeMb: 8,
  allowedExtensions: [".pdf", ".docx", ".txt", ".jpg", ".jpeg", ".png", ".webp"],
};

export const StoragePolicySchema = z.object({
  maxDocumentSizeMb: z.number().int().min(1).max(100).default(20),
  maxMobilePhotoSizeMb: z.number().int().min(1).max(30).default(8),
  requireGpsOnFieldPhoto: z.boolean().default(false),
  autoCompressMobilePhoto: z.boolean().default(true),
  allowedDocumentExtensions: z
    .array(z.string())
    .default([".pdf", ".docx", ".xlsx", ".jpg", ".jpeg", ".png", ".webp", ".dwg"]),
});

export type StoragePolicy = z.infer<typeof StoragePolicySchema>;

export const DEFAULT_STORAGE_POLICY: StoragePolicy = {
  maxDocumentSizeMb: 20,
  maxMobilePhotoSizeMb: 8,
  requireGpsOnFieldPhoto: false,
  autoCompressMobilePhoto: true,
  allowedDocumentExtensions: [
    ".pdf",
    ".docx",
    ".xlsx",
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".dwg",
  ],
};

// =============================================================================
// 5.3 Security Policy
// =============================================================================
export const SecurityPolicySchema = z.object({
  minPasswordLength: z.number().int().min(6).max(32).default(8),
  requireUppercaseAndNumber: z.boolean().default(true),
  sessionTimeoutHours: z.number().int().min(1).max(720).default(24),
  maxFailedLoginAttempts: z.number().int().min(3).max(20).default(5),
  lockoutMinutes: z.number().int().min(1).max(1440).default(15),
  allowShorthandLogin: z.boolean().default(true),
  requireReasonForSensitiveChanges: z.boolean().default(true),
});

export type SecurityPolicy = z.infer<typeof SecurityPolicySchema>;

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  minPasswordLength: 8,
  requireUppercaseAndNumber: true,
  sessionTimeoutHours: 24,
  maxFailedLoginAttempts: 5,
  lockoutMinutes: 15,
  allowShorthandLogin: true,
  requireReasonForSensitiveChanges: true,
};

// =============================================================================
// 5.4 System Maintenance & Health
// =============================================================================
export const MaintenancePolicySchema = z.object({
  bannerEnabled: z.boolean().default(false),
  bannerMessage: z.string().trim().max(400).default(""),
  bannerTone: z.enum(["info", "warning", "danger"]).default("info"),
  maintenanceMode: z.boolean().default(false),
  maintenanceMessage: z
    .string()
    .trim()
    .max(500)
    .default("ระบบอยู่ระหว่างการปรับปรุงชั่วคราว กรุณาลองใหม่ภายหลัง"),
});

export type MaintenancePolicy = z.infer<typeof MaintenancePolicySchema>;

export const DEFAULT_MAINTENANCE_POLICY: MaintenancePolicy = {
  bannerEnabled: false,
  bannerMessage: "",
  bannerTone: "info",
  maintenanceMode: false,
  maintenanceMessage: "ระบบอยู่ระหว่างการปรับปรุงชั่วคราว กรุณาลองใหม่ภายหลัง",
};

export interface SystemHealthStats {
  dbStatus: "OK" | "ERROR";
  dbLatencyMs: number;
  checkedAt: string;
  counts: {
    users: number;
    activeUsers: number;
    projects: number;
    workPackages: number;
    tasks: number;
    auditLogs: number;
    evidenceFiles: number;
    systemSettings: number;
  };
  storage: {
    directory: string;
    fileCount: number;
    totalBytes: number;
  };
}

export interface EnvIntegrationStatus {
  geminiConfigured: boolean;
  geminiEnvModel: string | null;
  mapsEnvProvider: string;
  hasMapsEnvKey: boolean;
}
