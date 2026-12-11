import * as z from "zod";
import {
  CONTRACT_TYPES,
  PACKAGE_CATALOG,
  PAYMENT_TERMS_LIST,
  WORK_TYPE_NAMES,
  type ExtractionConfidence,
  type ExtractedPackageQuantity,
  type ExtractedPackageSuggestion,
  type ExtractedProjectField,
  type ExtractedScalarFieldKey,
  type ProjectDocumentExtractionResult,
  type WorkTypeCode,
} from "./project-document-types";
import {
  DocumentReadError,
  extractLocalText,
  validateAndPrepareDocument,
} from "./document-reader";
import {
  extractStructuredWithGemini,
  isGeminiConfigured,
} from "./gemini-client";

const THAI_MONTHS: Record<string, number> = {
  "ม.ค.": 1,
  "มค": 1,
  "มกราคม": 1,
  "ก.พ.": 2,
  "กพ": 2,
  "กุมภาพันธ์": 2,
  "มี.ค.": 3,
  "มีค": 3,
  "มีนาคม": 3,
  "เม.ย.": 4,
  "เมย": 4,
  "เมษายน": 4,
  "พ.ค.": 5,
  "พค": 5,
  "พฤษภาคม": 5,
  "มิ.ย.": 6,
  "มิย": 6,
  "มิถุนายน": 6,
  "ก.ค.": 7,
  "กค": 7,
  "กรกฎาคม": 7,
  "ส.ค.": 8,
  "สค": 8,
  "สิงหาคม": 8,
  "ก.ย.": 9,
  "กย": 9,
  "กันยายน": 9,
  "ต.ค.": 10,
  "ตค": 10,
  "ตุลาคม": 10,
  "พ.ย.": 11,
  "พย": 11,
  "พฤศจิกายน": 11,
  "ธ.ค.": 12,
  "ธค": 12,
  "ธันวาคม": 12,
};

const THAI_MONTH_DISPLAY = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

function replaceThaiDigits(str: string): string {
  return str.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatThaiDateDisplay(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const d = Number(parts[2]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || m < 1 || m > 12) {
    return iso;
  }
  return `${d} ${THAI_MONTH_DISPLAY[m - 1]} ${y + 543}`;
}

function formatMoneyDisplay(amount: number): string {
  return `${amount.toLocaleString("th-TH", { maximumFractionDigits: 2 })} บาท`;
}

/**
 * Normalizes ISO, DD/MM/YYYY, and Thai month date strings (including Buddhist Era years >= 2400)
 * into `YYYY-MM-DD`. Returns null for invalid dates.
 */
export function normalizeDocumentDate(raw: string): string | null {
  if (!raw || typeof raw !== "string") return null;
  const s = replaceThaiDigits(raw.trim()).replace(/\s+/g, " ");

  let year: number;
  let month: number;
  let day: number;

  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  } else {
    m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (m) {
      day = Number(m[1]);
      month = Number(m[2]);
      year = Number(m[3]);
    } else {
      const monthNamesPattern = Object.keys(THAI_MONTHS)
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp)
        .join("|");
      const thaiRx = new RegExp(
        `^(?:วันที่\\s*)?(\\d{1,2})\\s*(${monthNamesPattern})\\s*(?:พ\\.ศ\\.\\s*)?(\\d{4})$`
      );
      const tm = s.match(thaiRx);
      if (!tm) return null;
      day = Number(tm[1]);
      month = THAI_MONTHS[tm[2]];
      year = Number(tm[3]);
    }
  }

  if (year >= 2400) year -= 543;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    !Number.isFinite(year) ||
    year < 1900 ||
    year > 2200 ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Parses Thai/English currency numbers into a positive finite number, or null if invalid. */
export function parseMoneyValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) / 100 : null;
  }

  const cleaned = replaceThaiDigits(String(raw))
    .replace(/(?:บาท|THB|฿|,-)/gi, "")
    .replace(/\s+/g, "")
    .trim();

  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }

  const parsed = Number(cleaned.replaceAll(",", ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeWorkType(raw: string | null | undefined): WorkTypeCode | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (upper === "F" || upper === "RW" || upper === "RWF" || upper === "PT") {
    return upper;
  }
  const lower = raw.toLowerCase();
  const hasFence = lower.includes("รั้ว") || lower.includes("เสารั้ว") || lower.includes("fence");
  const hasWall = lower.includes("กำแพง") || lower.includes("l-wall") || lower.includes("retaining");
  const hasPt =
    lower.includes("โพสเทนชั่น") ||
    lower.includes("post-tension") ||
    lower.includes("post tension") ||
    lower.includes("tendon");
  if (hasPt) return "PT";
  if (hasWall && hasFence) return "RWF";
  if (hasWall) return "RW";
  if (hasFence) return "F";
  return null;
}

function matchPresetOrClean(raw: string, presets: readonly string[]): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const exact = presets.find((p) => p.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;
  const partial = presets.find(
    (p) =>
      p.toLowerCase().includes(trimmed.toLowerCase()) ||
      trimmed.toLowerCase().includes(p.toLowerCase())
  );
  return partial || trimmed;
}

const SCALAR_FIELD_META: Record<
  ExtractedScalarFieldKey,
  { label: string; section: "general" | "site"; aliases: string[] }
> = {
  name: {
    label: "ชื่อโครงการ",
    section: "general",
    aliases: ["ชื่อโครงการ", "โครงการ", "project name", "project title"],
  },
  type: {
    label: "หมวดหมู่งาน",
    section: "general",
    aliases: ["หมวดหมู่งาน", "ประเภทงาน", "work type"],
  },
  client: {
    label: "ผู้ว่าจ้าง / ลูกค้า",
    section: "general",
    aliases: ["ผู้ว่าจ้าง / ลูกค้า", "ผู้ว่าจ้าง", "ลูกค้า", "client", "employer", "owner"],
  },
  contract: {
    label: "เลขที่สัญญา / PO",
    section: "general",
    aliases: [
      "เลขที่สัญญา / PO",
      "เลขที่สัญญา",
      "สัญญาเลขที่",
      "เลขที่ใบสั่งซื้อ",
      "เลขที่ PO",
      "PO",
      "contract number",
      "contract no",
      "po number",
    ],
  },
  contractType: {
    label: "ประเภทสัญญา",
    section: "general",
    aliases: ["ประเภทสัญญา", "รูปแบบสัญญา", "contract type"],
  },
  location: {
    label: "สถานที่ก่อสร้าง / ไซต์งาน",
    section: "general",
    aliases: [
      "สถานที่ก่อสร้าง / ไซต์งาน",
      "สถานที่ก่อสร้าง",
      "สถานที่ตั้งโครงการ",
      "ไซต์งาน",
      "สถานที่",
      "location",
      "site address",
    ],
  },
  start: {
    label: "วันที่เริ่มสัญญา",
    section: "general",
    aliases: [
      "วันที่เริ่มสัญญา",
      "วันที่เริ่มโครงการ",
      "วันเริ่มงาน",
      "วันที่เริ่มต้น",
      "start date",
    ],
  },
  end: {
    label: "เป้าหมายส่งมอบ",
    section: "general",
    aliases: [
      "เป้าหมายส่งมอบ",
      "วันที่สิ้นสุดสัญญา",
      "วันสิ้นสุด",
      "วันที่ส่งมอบ",
      "กำหนดแล้วเสร็จ",
      "end date",
      "delivery date",
    ],
  },
  value: {
    label: "มูลค่าโครงการโดยประมาณ",
    section: "general",
    aliases: [
      "มูลค่าโครงการโดยประมาณ",
      "มูลค่าโครงการ",
      "มูลค่าสัญญา",
      "วงเงินสัญญา",
      "ราคารวม",
      "contract value",
      "project value",
    ],
  },
  budget: {
    label: "งบประมาณที่อนุมัติ",
    section: "general",
    aliases: ["งบประมาณที่อนุมัติ", "งบประมาณโครงการ", "งบประมาณ", "budget"],
  },
  paymentTerms: {
    label: "เงื่อนไขการชำระเงิน",
    section: "general",
    aliases: ["เงื่อนไขการชำระเงิน", "การชำระเงิน", "payment terms"],
  },
  stagingArea: {
    label: "จุดขนถ่ายและลงกองชิ้นส่วน",
    section: "site",
    aliases: ["จุดขนถ่ายและลงกองชิ้นส่วน", "จุดลงกองวัสดุ", "จุดขนถ่าย", "staging area"],
  },
  accessRoute: {
    label: "เส้นทางเข้า–ออกรถขนส่ง",
    section: "site",
    aliases: ["เส้นทางเข้า–ออกรถขนส่ง", "เส้นทางเข้า-ออกรถขนส่ง", "เส้นทางขนส่ง", "access route"],
  },
  readiness: {
    label: "เงื่อนไขพื้นที่ก่อนเริ่มติดตั้ง",
    section: "site",
    aliases: [
      "เงื่อนไขพื้นที่ก่อนเริ่มติดตั้ง",
      "ความพร้อมพื้นที่",
      "สภาพพื้นที่",
      "site readiness",
    ],
  },
};

const QUANTITY_KEYWORDS: Array<{
  pattern: RegExp;
  kind: string;
  name: string;
  defaultUnit: string;
  preferredTypes: WorkTypeCode[];
}> = [
  {
    pattern: /^(?:แนวรั้ว|ความยาวรั้ว|พื้นที่รั้ว)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(เมตร|ตร\.ม\.|ม\.)?/i,
    kind: "fence",
    name: "แนวรั้ว / พื้นที่รั้ว",
    defaultUnit: "เมตร",
    preferredTypes: ["F", "RWF"],
  },
  {
    pattern: /^(?:แนวกำแพง|ความยาวกำแพง|พื้นที่กำแพง)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(เมตร|ตร\.ม\.|ม\.)?/i,
    kind: "wallLength",
    name: "แนวกำแพง / พื้นที่กำแพง",
    defaultUnit: "เมตร",
    preferredTypes: ["RW", "RWF"],
  },
  {
    pattern: /^(?:พื้นที่พื้น\s*PT|พื้นที่โพสเทนชั่น|พื้นที่พื้น)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(ตร\.ม\.|sqm)?/i,
    kind: "floor",
    name: "พื้นที่พื้น PT",
    defaultUnit: "ตร.ม.",
    preferredTypes: ["PT"],
  },
  {
    pattern: /^(?:เสาเข็ม)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(ต้น)?/i,
    kind: "pile",
    name: "เสาเข็ม",
    defaultUnit: "ต้น",
    preferredTypes: ["F", "RW", "RWF"],
  },
  {
    pattern: /^(?:แผ่นรั้ว)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(แผ่น)?/i,
    kind: "panel",
    name: "แผ่นรั้ว",
    defaultUnit: "แผ่น",
    preferredTypes: ["F", "RWF"],
  },
  {
    pattern: /^(?:ชิ้นส่วน\s*L-Wall|L-Wall)\s*(?:[:：=]|-)?\s*([\d,๐-๙]+(?:\.\d+)?)\s*(ชิ้น|แผ่น)?/i,
    kind: "wall",
    name: "ชิ้นส่วน L-Wall",
    defaultUnit: "ชิ้น",
    preferredTypes: ["RW", "RWF"],
  },
];

function buildDisplayValue(key: ExtractedScalarFieldKey, value: string | number): string {
  if (key === "type" && typeof value === "string" && value in WORK_TYPE_NAMES) {
    return `${WORK_TYPE_NAMES[value as WorkTypeCode]} (${value})`;
  }
  if ((key === "start" || key === "end") && typeof value === "string") {
    return formatThaiDateDisplay(value);
  }
  if ((key === "value" || key === "budget") && typeof value === "number") {
    return formatMoneyDisplay(value);
  }
  return String(value);
}

/**
 * Deterministic regex/keyword extractor used when GEMINI_API_KEY is absent
 * or as a fallback if the Gemini API is temporarily unreachable.
 */
export function extractProjectFieldsLocalFallback(
  text: string,
  filename: string,
  mimeType: string,
  extraWarnings: string[] = []
): ProjectDocumentExtractionResult {
  const normalized = text.normalize("NFC").replace(/\u0000/g, "");
  const lines = normalized
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const fields: ExtractedProjectField[] = [];
  const warnings: string[] = [...extraWarnings];
  const allAliases = Object.values(SCALAR_FIELD_META).flatMap((f) => f.aliases);
  const anyLabel = new RegExp(
    `^(?:${allAliases.map(escapeRegExp).join("|")})\\s*(?:[:：=]|$)`,
    "i"
  );

  for (const [keyStr, meta] of Object.entries(SCALAR_FIELD_META)) {
    const key = keyStr as ExtractedScalarFieldKey;
    const sortedAliases = [...meta.aliases].sort((a, b) => b.length - a.length);
    const rx = new RegExp(
      `^(?:${sortedAliases.map(escapeRegExp).join("|")})\\s*(?:[:：=]|\\t|\\s+[–—-]\\s+)\\s*(.+)$`,
      "i"
    );
    const exact = new RegExp(`^(?:${sortedAliases.map(escapeRegExp).join("|")})\\s*[:：=]?$`, "i");

    const matches = lines
      .map(
        (line, i) =>
          line.match(rx)?.[1]?.trim() ||
          (exact.test(line) && lines[i + 1] && !anyLabel.test(lines[i + 1]) ? lines[i + 1] : null)
      )
      .filter((v): v is string => Boolean(v));

    if (!matches.length) continue;
    if (new Set(matches).size > 1) {
      warnings.push(`พบ ${meta.label} หลายค่าในเอกสาร กรุณาตรวจสอบและกรอกเอง`);
      continue;
    }

    const raw = matches[0];
    let value: string | number | null = raw;

    if (key === "type") {
      value = normalizeWorkType(raw);
    } else if (key === "start" || key === "end") {
      value = normalizeDocumentDate(raw);
    } else if (key === "value" || key === "budget") {
      value = parseMoneyValue(raw);
    } else if (key === "contractType") {
      value = matchPresetOrClean(raw, CONTRACT_TYPES);
    } else if (key === "paymentTerms") {
      value = matchPresetOrClean(raw, PAYMENT_TERMS_LIST);
    } else if (raw.length > 240) {
      value = null;
    }

    if (value === null || value === "") {
      warnings.push(`อ่าน ${meta.label} ได้ แต่รูปแบบไม่ชัดเจน กรุณากรอกเอง`);
      continue;
    }

    fields.push({
      key,
      section: meta.section,
      label: meta.label,
      value,
      displayValue: buildDisplayValue(key, value),
      source: raw,
      confidence: "medium",
    });
  }

  // Infer work type from overall text if not explicitly labelled
  let inferredType = fields.find((f) => f.key === "type")?.value as WorkTypeCode | undefined;
  if (!inferredType) {
    const inferred = normalizeWorkType(normalized);
    if (inferred) {
      inferredType = inferred;
      fields.push({
        key: "type",
        section: "general",
        label: SCALAR_FIELD_META.type.label,
        value: inferred,
        displayValue: buildDisplayValue("type", inferred),
        source: "ตรวจพบคำสำคัญประเภทงานในเนื้อหาเอกสาร",
        confidence: "low",
      });
    }
  }

  // Extract simple labelled quantities if present
  const detectedQuantities: ExtractedPackageQuantity[] = [];
  const quantitySources: string[] = [];
  for (const line of lines) {
    for (const spec of QUANTITY_KEYWORDS) {
      const m = line.match(spec.pattern);
      if (!m) continue;
      const qty = parseMoneyValue(m[1]);
      if (!qty) continue;
      const unitRaw = m[2]?.trim();
      const unit = unitRaw === "ม." ? "เมตร" : unitRaw === "sqm" ? "ตร.ม." : unitRaw || spec.defaultUnit;
      if (!detectedQuantities.some((q) => q.kind === spec.kind)) {
        detectedQuantities.push({
          kind: spec.kind,
          name: spec.name,
          qty,
          unit,
          primary: detectedQuantities.length === 0,
        });
        quantitySources.push(line);
      }
    }
  }

  const packages: ExtractedPackageSuggestion[] = [];
  if (detectedQuantities.length > 0) {
    const pkgType = inferredType || "F";
    packages.push({
      name: `ชุดงาน${WORK_TYPE_NAMES[pkgType]}`,
      zone: "พื้นที่หลัก",
      weight: 100,
      siteStatus: "ready",
      scope: "",
      readyDate: "",
      readinessDetail: "",
      constraints: "",
      quantities: detectedQuantities,
      source: quantitySources.join(" · ").slice(0, 200),
      confidence: "medium",
    });
  }

  return {
    filename,
    mimeType,
    mode: "fallback",
    model: null,
    summary: null,
    fields,
    packages,
    warnings,
  };
}

// ─── Gemini Structured Output Schema & Normalizer ────────────────────────────

const confidenceSchema = z.enum(["high", "medium", "low"]);

const stringExtractionSchema = z
  .object({
    value: z.string().nullable(),
    source: z.string(),
    confidence: confidenceSchema,
  })
  .nullable();

const numberExtractionSchema = z
  .object({
    value: z.number().nullable(),
    source: z.string(),
    confidence: confidenceSchema,
  })
  .nullable();

const aiPackageQuantitySchema = z.object({
  kind: z.string(),
  name: z.string(),
  qty: z.number(),
  unit: z.string(),
  primary: z.boolean(),
});

const aiPackageSchema = z.object({
  name: z.string(),
  zone: z.string(),
  weight: z.number(),
  siteStatus: z.enum(["ready", "partial", "pending"]),
  scope: z.string(),
  readyDate: z.string(),
  readinessDetail: z.string(),
  constraints: z.string(),
  quantities: z.array(aiPackageQuantitySchema),
  source: z.string(),
  confidence: confidenceSchema,
});

export const aiProjectExtractionSchema = z.object({
  summary: z.string().nullable(),
  fields: z.object({
    name: stringExtractionSchema,
    type: stringExtractionSchema,
    client: stringExtractionSchema,
    contract: stringExtractionSchema,
    contractType: stringExtractionSchema,
    paymentTerms: stringExtractionSchema,
    location: stringExtractionSchema,
    start: stringExtractionSchema,
    end: stringExtractionSchema,
    value: numberExtractionSchema,
    budget: numberExtractionSchema,
    stagingArea: stringExtractionSchema,
    accessRoute: stringExtractionSchema,
    readiness: stringExtractionSchema,
  }),
  packages: z.array(aiPackageSchema),
  warnings: z.array(z.string()),
});

export type RawAiProjectExtraction = z.infer<typeof aiProjectExtractionSchema>;

const AI_SYSTEM_INSTRUCTION = `คุณคือผู้ช่วยอ่านเอกสารสัญญา ใบสั่งซื้อ (PO) ใบเสนอราคา และเอกสารขอบเขตงาน (TOR/BOQ) สำหรับระบบบริหารงานก่อสร้าง PCC PMS 2026 (Precast Concrete Co., Ltd.)

กฎสำคัญที่สุด (ต้องปฏิบัติตามอย่างเคร่งครัด):
1. ดึงข้อมูลเฉพาะที่มีระบุชัดเจนในเอกสารเท่านั้น ห้ามเดา ห้ามแต่งเติม และห้ามคำนวณ budget จาก value หากไม่มีระบุในเอกสาร ให้ใส่ null
2. วันที่ (start, end, readyDate) ต้องแปลงเป็นรูปแบบ ISO "YYYY-MM-DD" ปี ค.ศ. เสมอ (หากเอกสารระบุ พ.ศ. ให้ลบ 543 เช่น 1 ต.ค. 2569 -> "2026-10-01") หากไม่ชัดเจนให้ใส่ null
3. จำนวนเงิน (value, budget) ต้องเป็นตัวเลขล้วน (ไม่มีเครื่องหมายจุลภาคหรือคำว่าบาท) เช่น 4850000
4. หมวดหมู่งาน (fields.type.value) ต้องเลือกจากรหัส 1 ใน 4 ค่านี้เท่านั้นเมื่อมีหลักฐานชัดเจน:
   - "RW": งานกำแพงกันดิน / L-Wall (Retaining Wall)
   - "RWF": งานกำแพงกันดินพร้อมเสารั้ว แผ่นรั้ว ทับหลัง (ทั้ง Retaining Wall และ Fence)
   - "F": งานเสารั้ว แผ่นรั้ว ทับหลัง (Precast Fence)
   - "PT": งานพื้นโพสเทนชั่น (Post-Tension Slab / Tendon / Strand / Grouting)
5. ประเภทสัญญา (contractType) หากสอดคล้องให้เลือกจาก:
   ${CONTRACT_TYPES.map((t) => `- "${t}"`).join("\n   ")}
6. เงื่อนไขการชำระเงิน (paymentTerms) หากสอดคล้องให้เลือกจาก:
   ${PAYMENT_TERMS_LIST.map((t) => `- "${t}"`).join("\n   ")}
7. สำหรับ Step 2 (packages):
   - หากเอกสารมีการแบ่งโซน/อาคาร หรือมีรายการปริมาณงาน (BOQ/Scope เช่น แนวรั้ว เมตร, แผ่นรั้ว แผ่น, เสาเข็ม ต้น, พื้นที่พื้น PT ตร.ม., คอนกรีต ลบ.ม., ชิ้นส่วน L-Wall ชิ้น) ให้สกัดออกมาเป็น packages (สูงสุด 10 ชุดงาน)
   - ชนิดรายการปริมาณงาน (kind) ให้เทียบกับหมวดหมู่งานที่ตรวจพบ หรือใช้ "other" หากเป็นรายการเฉพาะทาง
   - ระบุ primary: true อย่างน้อย 1 รายการต่อชุดงานสำหรับรายการหลักที่ใช้วัดความก้าวหน้า
   - น้ำหนัก (weight) ของชุดงานทั้งหมดควรรวมเป็น 100
8. ทุกฟิลด์ที่ดึงได้ต้องแนบ source เป็นข้อความสั้นๆ ที่ยกมาจากเอกสารจริง (ไม่เกิน 140 ตัวอักษร) และระบุ confidence ("high" | "medium" | "low")
9. สรุปเอกสาร (summary) 1 ประโยคภาษาไทยสั้นกระชับ หรือ null หากไม่สามารถสรุปได้`;

const AI_PROMPT = `วิเคราะห์เอกสารโครงการก่อสร้างที่แนบมานี้ แล้วส่งคืนข้อมูลตาม JSON schema ที่กำหนดอย่างถูกต้อง`;

function normalizePackageWeights(packages: ExtractedPackageSuggestion[]): ExtractedPackageSuggestion[] {
  if (packages.length === 0) return [];
  if (packages.length === 1) {
    return [{ ...packages[0], weight: 100 }];
  }

  const rawWeights = packages.map((p) => (Number.isFinite(p.weight) && p.weight > 0 ? p.weight : 0));
  const sum = rawWeights.reduce((acc, w) => acc + w, 0);

  if (Math.abs(sum - 100) <= 0.01) {
    return packages.map((p, idx) => ({ ...p, weight: Math.round(rawWeights[idx] * 100) / 100 }));
  }

  if (sum <= 0) {
    const base = Math.floor(100 / packages.length);
    const remainder = 100 - base * packages.length;
    return packages.map((p, idx) => ({
      ...p,
      weight: idx === 0 ? base + remainder : base,
    }));
  }

  const scaled = rawWeights.map((w) => Math.round((w / sum) * 100));
  const diff = 100 - scaled.reduce((acc, w) => acc + w, 0);
  if (diff !== 0) {
    scaled[0] = Math.max(1, scaled[0] + diff);
  }
  return packages.map((p, idx) => ({ ...p, weight: scaled[idx] }));
}

function normalizeAiPackages(
  rawPackages: RawAiProjectExtraction["packages"],
  workType: WorkTypeCode
): ExtractedPackageSuggestion[] {
  const catalog = PACKAGE_CATALOG[workType] || PACKAGE_CATALOG.F;
  const catalogByKind = new Map(catalog.map((item) => [item[0], item]));

  const normalized: ExtractedPackageSuggestion[] = [];
  for (const pkg of rawPackages.slice(0, 10)) {
    const name = pkg.name?.trim();
    if (!name) continue;

    const quantities: ExtractedPackageQuantity[] = [];
    for (const q of pkg.quantities ?? []) {
      const qtyNum = Number(q.qty);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) continue;
      const catalogMatch = catalogByKind.get(q.kind);
      const kind = catalogMatch ? catalogMatch[0] : "other";
      const qName = q.name?.trim() || catalogMatch?.[1] || "รายการตามขอบเขตงาน";
      const qUnit = q.unit?.trim() || catalogMatch?.[2]?.[0] || "หน่วย";
      quantities.push({
        kind,
        name: qName,
        qty: Math.round(qtyNum * 100) / 100,
        unit: qUnit,
        primary: Boolean(q.primary),
      });
    }

    if (quantities.length === 0) continue;
    if (!quantities.some((q) => q.primary)) {
      quantities[0].primary = true;
    }

    const readyDate = pkg.readyDate ? normalizeDocumentDate(pkg.readyDate) || "" : "";

    normalized.push({
      name,
      zone: pkg.zone?.trim() || `โซน ${String.fromCharCode(65 + normalized.length)}`,
      weight: Number.isFinite(pkg.weight) && pkg.weight > 0 ? pkg.weight : 0,
      siteStatus: pkg.siteStatus || "ready",
      scope: pkg.scope?.trim() || "",
      readyDate,
      readinessDetail: pkg.readinessDetail?.trim() || "",
      constraints: pkg.constraints?.trim() || "",
      quantities,
      source: (pkg.source || "").trim().slice(0, 200) || "สกัดจากรายการปริมาณงานในเอกสาร",
      confidence: pkg.confidence || "medium",
    });
  }

  return normalizePackageWeights(normalized);
}

/** Validates, normalizes, and cleans raw Gemini structured extraction output into UI-ready items. */
export function normalizeAiExtractionResult(
  raw: RawAiProjectExtraction,
  meta: { filename: string; mimeType: string; model: string }
): ProjectDocumentExtractionResult {
  const fields: ExtractedProjectField[] = [];
  const warnings = (raw.warnings ?? []).map((w) => w.trim()).filter(Boolean);

  const orderedKeys: ExtractedScalarFieldKey[] = [
    "name",
    "type",
    "client",
    "contract",
    "contractType",
    "start",
    "end",
    "location",
    "value",
    "budget",
    "paymentTerms",
    "stagingArea",
    "accessRoute",
    "readiness",
  ];

  let resolvedWorkType: WorkTypeCode = "F";

  for (const key of orderedKeys) {
    const entry = raw.fields[key];
    if (!entry || entry.value === null || entry.value === undefined) continue;

    const fieldMeta = SCALAR_FIELD_META[key];
    const source = (entry.source || "").trim().slice(0, 200);
    const confidence: ExtractionConfidence = entry.confidence || "medium";
    let normalizedValue: string | number | null = null;

    if (key === "type") {
      const wt = normalizeWorkType(String(entry.value));
      if (wt) {
        normalizedValue = wt;
        resolvedWorkType = wt;
      }
    } else if (key === "start" || key === "end") {
      normalizedValue = normalizeDocumentDate(String(entry.value));
      if (!normalizedValue) {
        warnings.push(`AI อ่าน${fieldMeta.label}ได้ "${entry.value}" แต่รูปแบบวันที่ไม่ชัดเจน กรุณาตรวจสอบเอง`);
      }
    } else if (key === "value" || key === "budget") {
      normalizedValue = parseMoneyValue(entry.value as string | number);
    } else if (key === "contractType") {
      const str = String(entry.value).trim();
      normalizedValue = str ? matchPresetOrClean(str, CONTRACT_TYPES) : null;
    } else if (key === "paymentTerms") {
      const str = String(entry.value).trim();
      normalizedValue = str ? matchPresetOrClean(str, PAYMENT_TERMS_LIST) : null;
    } else {
      const str = String(entry.value).trim();
      normalizedValue = str ? str.slice(0, 300) : null;
    }

    if (normalizedValue === null || normalizedValue === "") continue;

    fields.push({
      key,
      section: fieldMeta.section,
      label: fieldMeta.label,
      value: normalizedValue,
      displayValue: buildDisplayValue(key, normalizedValue),
      source: source || String(entry.value),
      confidence,
    });
  }

  const packages = normalizeAiPackages(raw.packages ?? [], resolvedWorkType);

  return {
    filename: meta.filename,
    mimeType: meta.mimeType,
    mode: "ai",
    model: meta.model,
    summary: raw.summary?.trim() || null,
    fields,
    packages,
    warnings,
  };
}

/**
 * Main entrypoint for extracting project setup fields (Step 1 & Step 2) from an uploaded file.
 * Uses Gemini API when GEMINI_API_KEY is set, and falls back to local deterministic parsing otherwise.
 */
export async function extractProjectFromDocument(
  file: File
): Promise<ProjectDocumentExtractionResult> {
  const doc = await validateAndPrepareDocument(file);

  let preExtractedText = "";
  if (doc.kind === "txt" || doc.kind === "docx") {
    const local = await extractLocalText(doc);
    preExtractedText = local.text;
    if (!preExtractedText.trim()) {
      throw new DocumentReadError("ไม่พบข้อความในเอกสารนี้ กรุณาตรวจสอบไฟล์หรือกรอกข้อมูลเอง", 400);
    }
  }

  if (isGeminiConfigured()) {
    try {
      const { data, model } = await extractStructuredWithGemini({
        doc,
        extractedText: preExtractedText,
        systemInstruction: AI_SYSTEM_INSTRUCTION,
        prompt: AI_PROMPT,
        schema: aiProjectExtractionSchema,
      });

      return normalizeAiExtractionResult(data, {
        filename: doc.filename,
        mimeType: doc.mimeType,
        model,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown Gemini error";
      console.warn("[extractProjectFromDocument] Gemini extraction failed, checking fallback:", reason);

      if (doc.kind === "image") {
        throw new DocumentReadError(
          "AI ไม่สามารถอ่านไฟล์รูปภาพได้ชั่วคราว กรุณาลองใหม่อีกครั้งหรือตรวจสอบ GEMINI_API_KEY",
          502
        );
      }

      const fallbackText =
        doc.kind === "pdf" ? (await extractLocalText(doc)).text : preExtractedText;

      if (!fallbackText.trim()) {
        throw new DocumentReadError(
          "AI ไม่สามารถประมวลผลไฟล์สแกนนี้ได้ชั่วคราว และไม่พบข้อความในไฟล์ PDF กรุณาลองใหม่อีกครั้ง",
          502
        );
      }

      return extractProjectFieldsLocalFallback(fallbackText, doc.filename, doc.mimeType, [
        "เชื่อมต่อ Gemini AI ไม่สำเร็จชั่วคราว — ระบบสลับมาใช้โหมดอ่านข้อความพื้นฐานสำรอง",
      ]);
    }
  }

  // Fallback mode (GEMINI_API_KEY not configured)
  if (doc.kind === "image") {
    throw new DocumentReadError(
      "ไฟล์รูปภาพจำเป็นต้องใช้ AI API ในการอ่านข้อมูล กรุณาตั้งค่า GEMINI_API_KEY ในไฟล์ .env.local ก่อนใช้งาน",
      400
    );
  }

  const localText =
    doc.kind === "pdf" ? (await extractLocalText(doc)).text : preExtractedText;

  if (!localText.trim()) {
    throw new DocumentReadError(
      "เอกสาร PDF นี้เป็นไฟล์สแกนหรือรูปภาพ ไม่พบข้อความที่อ่านได้โดยตรง กรุณาตั้งค่า GEMINI_API_KEY ในไฟล์ .env.local เพื่อให้ AI อ่านไฟล์สแกนได้",
      400
    );
  }

  return extractProjectFieldsLocalFallback(localText, doc.filename, doc.mimeType, [
    "ยังไม่ได้ตั้งค่า GEMINI_API_KEY — กำลังใช้โหมดอ่านข้อความพื้นฐานสำรอง (ตั้งค่า GEMINI_API_KEY ใน .env.local เพื่อเปิดใช้ Gemini AI อ่านเอกสารอัจฉริยะและไฟล์สแกน/รูปภาพ)",
  ]);
}
