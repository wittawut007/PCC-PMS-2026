export const CONTRACT_TYPES = [
  "จัดหาพร้อมติดตั้ง (Turnkey)",
  "จัดหาวัสดุเท่านั้น (Supply Only)",
  "ติดตั้งเท่านั้น (Installation Only)",
  "เหมารวม (Lump Sum)",
  "ตามราคาต่อหน่วย (Unit Price)",
] as const;

export const PAYMENT_TERMS_LIST = [
  "แบ่งจ่ายตามความก้าวหน้าที่ผ่าน QC",
  "มัดจำ 30% / ส่งมอบวัสดุ 40% / ตรวจรับงาน 30%",
  "ชำระเมื่อส่งมอบและตรวจรับงานครบถ้วน",
  "เครดิต 30 วันหลังตรวจรับและรับใบแจ้งหนี้",
  "เครดิต 60 วันหลังตรวจรับและรับใบแจ้งหนี้",
] as const;

export type WorkTypeCode = "F" | "RW" | "RWF" | "PT";

export const WORK_TYPE_NAMES: Record<WorkTypeCode, string> = {
  RW: "งานกำแพงกันดิน",
  RWF: "งานกำแพงกันดิน เสารั้ว แผ่นรั้ว ทับหลัง",
  F: "งานเสารั้ว แผ่นรั้ว ทับหลัง",
  PT: "งานพื้นโพสเทนชั่น",
};

export const PACKAGE_CATALOG: Record<WorkTypeCode, Array<[string, string, string[]]>> = {
  F: [
    ["fence", "แนวรั้ว / พื้นที่รั้ว", ["เมตร", "ตร.ม."]],
    ["pile", "เสาเข็ม", ["ต้น"]],
    ["post", "เสารั้ว", ["ต้น"]],
    ["foundation", "ฐานราก", ["ฐาน", "ลบ.ม."]],
    ["panel", "แผ่นรั้ว", ["แผ่น"]],
    ["capping", "ทับหลัง", ["ชิ้น", "เมตร"]],
    ["other", "รายการอื่นตามขอบเขตงาน", ["เมตร", "ตร.ม.", "ลบ.ม.", "ต้น", "แผ่น", "ชิ้น", "ชุด"]],
  ],
  RW: [
    ["wallLength", "แนวกำแพง / พื้นที่กำแพง", ["เมตร", "ตร.ม."]],
    ["wall", "ชิ้นส่วน L-Wall", ["ชิ้น", "แผ่น"]],
    ["pile", "เสาเข็ม", ["ต้น"]],
    ["foundation", "คอนกรีตฐานราก", ["ลบ.ม."]],
    ["drainage", "ระบบระบายน้ำ", ["เมตร", "ชุด"]],
    ["backfill", "งานถมดิน", ["ลบ.ม."]],
    ["other", "รายการอื่นตามขอบเขตงาน", ["เมตร", "ตร.ม.", "ลบ.ม.", "ต้น", "แผ่น", "ชิ้น", "ชุด"]],
  ],
  RWF: [
    ["wallLength", "แนวกำแพง / พื้นที่กำแพง", ["เมตร", "ตร.ม."]],
    ["wall", "ชิ้นส่วน L-Wall", ["ชิ้น", "แผ่น"]],
    ["fence", "แนวรั้ว / พื้นที่รั้ว", ["เมตร", "ตร.ม."]],
    ["pile", "เสาเข็ม", ["ต้น"]],
    ["foundation", "คอนกรีตฐานราก", ["ลบ.ม."]],
    ["post", "เสารั้ว", ["ต้น"]],
    ["panel", "แผ่นรั้ว", ["แผ่น"]],
    ["capping", "ทับหลัง", ["ชิ้น", "เมตร"]],
    ["drainage", "ระบบระบายน้ำ", ["เมตร", "ชุด"]],
    ["backfill", "งานถมดิน", ["ลบ.ม."]],
    ["other", "รายการอื่นตามขอบเขตงาน", ["เมตร", "ตร.ม.", "ลบ.ม.", "ต้น", "แผ่น", "ชิ้น", "ชุด"]],
  ],
  PT: [
    ["floor", "พื้นที่พื้น PT", ["ตร.ม."]],
    ["concrete", "คอนกรีตพื้น", ["ลบ.ม."]],
    ["tendon", "Tendon", ["เส้น", "ชุด"]],
    ["strand", "Strand", ["เมตร", "กก."]],
    ["duct", "Duct", ["เมตร"]],
    ["anchorage", "Anchorage", ["ชุด"]],
    ["grout", "งาน Grouting", ["ชุด", "ลบ.ม."]],
    ["other", "รายการอื่นตามขอบเขตงาน", ["เมตร", "ตร.ม.", "ลบ.ม.", "ต้น", "แผ่น", "ชิ้น", "ชุด"]],
  ],
};

export type DocumentExtractionMode = "ai" | "fallback";
export type ExtractionConfidence = "high" | "medium" | "low";
export type ExtractedFieldSection = "general" | "site";

export type ExtractedScalarFieldKey =
  | "name"
  | "type"
  | "client"
  | "contract"
  | "contractType"
  | "paymentTerms"
  | "location"
  | "start"
  | "end"
  | "value"
  | "budget"
  | "stagingArea"
  | "accessRoute"
  | "readiness";

export interface ExtractedProjectField {
  key: ExtractedScalarFieldKey;
  section: ExtractedFieldSection;
  label: string;
  value: string | number;
  displayValue: string;
  source: string;
  confidence: ExtractionConfidence;
}

export interface ExtractedPackageQuantity {
  kind: string;
  name: string;
  qty: number;
  unit: string;
  primary: boolean;
}

export interface ExtractedPackageSuggestion {
  name: string;
  zone: string;
  weight: number;
  siteStatus: "ready" | "partial" | "pending";
  scope: string;
  readyDate: string;
  readinessDetail: string;
  constraints: string;
  quantities: ExtractedPackageQuantity[];
  source: string;
  confidence: ExtractionConfidence;
}

export interface ProjectDocumentExtractionResult {
  filename: string;
  mimeType: string;
  mode: DocumentExtractionMode;
  model: string | null;
  summary: string | null;
  fields: ExtractedProjectField[];
  packages: ExtractedPackageSuggestion[];
  warnings: string[];
}

export const MAX_EXTRACTION_FILE_SIZE_MB = 8;

export const ALLOWED_EXTRACTION_EXTENSIONS = [
  ".pdf",
  ".docx",
  ".txt",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
] as const;

export type AllowedExtractionExtension = (typeof ALLOWED_EXTRACTION_EXTENSIONS)[number];
