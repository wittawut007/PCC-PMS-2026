export const DOC_BRAND_PRIMARY = "PCC";
export const DOC_BRAND_SECONDARY = "POST-TENSION";
export const DOC_BRAND_TH = "บริษัท พีซีซี โพสเทนชั่น จำกัด";
export const DOC_BRAND_SUBTITLE = "PROJECT MANAGEMENT SYSTEM";

export type Group1DocType =
  | "charter"
  | "drawing-bom"
  | "baseline-plan"
  | "baseline-budget";

export type Group2DocType =
  | "material-request"
  | "material-over-bom"
  | "warehouse-confirm"
  | "production-order"
  | "factory-qc-cert"
  | "material-transfer-return";

export type Group3DocType =
  | "trip-dispatch"
  | "delivery-note"
  | "receiving-mrr"
  | "transport-damage";

export type Group4DocType =
  | "daily-site-log"
  | "survey-foundation-log"
  | "installation-traceability"
  | "pt-concrete-pouring"
  | "pt-stressing-report"
  | "pt-grouting-record";

export type Group5DocType =
  | "qc-inspection"
  | "approval-gate"
  | "ncr-report"
  | "pt-pre-pour"
  | "shoring-stripping-permit";

export type Group6DocType =
  | "expense-approval"
  | "petty-cash-advance"
  | "vendor-payment-voucher"
  | "budget-variation"
  | "progress-billing"
  | "payment-confirmation";

export type Group7DocType =
  | "internal-progress"
  | "owner-progress"
  | "final-punch-list"
  | "handover-dossier"
  | "handover-certificate"
  | "project-closeout";

export type PrintDocType =
  | Group1DocType
  | Group2DocType
  | Group3DocType
  | Group4DocType
  | Group5DocType
  | Group6DocType
  | Group7DocType;

export type DocumentClassification = "INTERNAL" | "CONFIDENTIAL" | "EXTERNAL";

export interface DocumentTypeDefinition<TSlug extends PrintDocType = PrintDocType> {
  group: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  slug: TSlug;
  code: string;
  titleTh: string;
  titleEn: string;
  shortLabel: string;
  description: string;
  classification: DocumentClassification;
  restrictedBudget?: boolean;
}

export const GROUP1_DOCUMENTS: Record<
  Group1DocType,
  DocumentTypeDefinition<Group1DocType>
> = {
  charter: {
    group: 1,
    slug: "charter",
    code: "DOC-PRJ-01",
    titleTh: "ใบสรุปเปิดโครงการและแต่งตั้งทีมงาน",
    titleEn: "PROJECT CHARTER & TEAM MATRIX",
    shortLabel: "DOC-PRJ-01 · เปิดโครงการ",
    description: "ข้อมูลหลักสัญญา ขอบเขตชุดงาน และคณะทำงาน 6 บทบาทประจำโครงการ",
    classification: "INTERNAL",
  },
  "drawing-bom": {
    group: 1,
    slug: "drawing-bom",
    code: "DOC-ENG-01",
    titleTh: "ใบนำส่งแบบก่อสร้างและรายการถอดวัสดุ",
    titleEn: "DRAWING TRANSMITTAL & BOM",
    shortLabel: "DOC-ENG-01 · แบบและ BOM",
    description: "ทะเบียนแบบก่อสร้าง Revision ล่าสุด และรายการปริมาณวัสดุตาม BOM",
    classification: "INTERNAL",
  },
  "baseline-plan": {
    group: 1,
    slug: "baseline-plan",
    code: "DOC-PLN-01",
    titleTh: "แผนงานติดตั้งหลักและตารางน้ำหนักความก้าวหน้า",
    titleEn: "BASELINE SCHEDULE & WEIGHT",
    shortLabel: "DOC-PLN-01 · แผนงานหลัก",
    description: "น้ำหนักชุดงาน ลำดับขั้นตอน WBS กำหนดการ และจุดอนุมัติ (Hold Point)",
    classification: "INTERNAL",
  },
  "baseline-budget": {
    group: 1,
    slug: "baseline-budget",
    code: "DOC-FIN-01",
    titleTh: "ใบขออนุมัติงบประมาณฐานโครงการ",
    titleEn: "BASELINE BUDGET APPROVAL",
    shortLabel: "DOC-FIN-01 · งบประมาณฐาน",
    description: "งบประมาณต้นทุนฐาน มูลค่าสัญญา งวดเรียกเก็บ และประมาณการเมื่อจบงาน",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
};

export const GROUP2_DOCUMENTS: Record<
  Group2DocType,
  DocumentTypeDefinition<Group2DocType>
> = {
  "material-request": {
    group: 2,
    slug: "material-request",
    code: "DOC-MAT-01",
    titleTh: "ใบขอเบิกวัสดุ / จัดชุดวัสดุตามชุดงาน",
    titleEn: "MATERIAL REQUISITION — MR",
    shortLabel: "DOC-MAT-01 · ขอเบิกวัสดุ (MR)",
    description: "คำขอเบิกวัสดุเทียบ BOM ยอดจัดสรรจากคลัง และเกณฑ์อนุมัติ Gate",
    classification: "INTERNAL",
  },
  "material-over-bom": {
    group: 2,
    slug: "material-over-bom",
    code: "DOC-MAT-02",
    titleTh: "ใบขอเบิกวัสดุเกิน BOM / ขอใช้วัสดุทดแทน",
    titleEn: "OVER-BOM & SUBSTITUTION REQUEST",
    shortLabel: "DOC-MAT-02 · เกิน BOM / ทดแทน",
    description: "รายการปรับเพิ่มเกินแบบหรือทดแทนวัสดุ ต้องอนุมัติทั้งวิศวกรรมและงบประมาณ",
    classification: "INTERNAL",
  },
  "warehouse-confirm": {
    group: 2,
    slug: "warehouse-confirm",
    code: "DOC-MAT-03",
    titleTh: "ใบสรุปยืนยันการจัดสรรสินค้าจากคลังภายนอก",
    titleEn: "EXTERNAL WAREHOUSE CONFIRMATION",
    shortLabel: "DOC-MAT-03 · ยืนยันคลังภายนอก",
    description: "ผลยืนยันยอดพร้อมส่ง ตำแหน่งจัดเก็บ และส่วนขาดที่ต้องสั่งผลิตเพิ่ม",
    classification: "INTERNAL",
  },
  "production-order": {
    group: 2,
    slug: "production-order",
    code: "DOC-PRD-01",
    titleTh: "ใบคำขอผลิตส่วนขาด / ใบสั่งผลิตชิ้นส่วน",
    titleEn: "PRODUCTION ORDER — PRD",
    shortLabel: "DOC-PRD-01 · สั่งผลิต (PRD)",
    description: "คำสั่งผลิตชิ้นส่วนพรีคาสท์ โรงผลิต กำหนดพร้อมส่ง และประวัติคิวงาน",
    classification: "INTERNAL",
  },
  "factory-qc-cert": {
    group: 2,
    slug: "factory-qc-cert",
    code: "DOC-PRD-02",
    titleTh: "ทะเบียนตรวจปล่อยผลผลิตและใบรับรองวัสดุต้นทาง",
    titleEn: "FACTORY QC & MILL CERT REGISTER",
    shortLabel: "DOC-PRD-02 · QC โรงงาน / Mill Cert",
    description: "การตรวจปล่อยสินค้าผลิตเอง (Lot/Piece) และใบรับรองคุณภาพวัสดุต้นทาง",
    classification: "INTERNAL",
  },
  "material-transfer-return": {
    group: 2,
    slug: "material-transfer-return",
    code: "DOC-MAT-04",
    titleTh: "ใบขอโอนวัสดุข้ามโซน / ใบส่งคืนวัสดุคงเหลือ",
    titleEn: "MATERIAL TRANSFER & RETURN FORM",
    shortLabel: "DOC-MAT-04 · โอน / ส่งคืนวัสดุ",
    description: "กระทบยอดรับดี ใช้จริง ชำรุด และโอนย้ายหรือส่งคืนวัสดุ/อุปกรณ์คงเหลือ",
    classification: "INTERNAL",
  },
};

export const GROUP3_DOCUMENTS: Record<
  Group3DocType,
  DocumentTypeDefinition<Group3DocType>
> = {
  "trip-dispatch": {
    group: 3,
    slug: "trip-dispatch",
    code: "DOC-TRN-01",
    titleTh: "ใบสั่งงานเที่ยวขนส่ง / แผนปล่อยรถ",
    titleEn: "TRIP DISPATCH SHEET",
    shortLabel: "DOC-TRN-01 · สั่งงานเที่ยวรถ",
    description: "ข้อมูลรถ ทะเบียน พนักงานขับรถ เส้นทางขนส่ง และเช็กลิสต์ความพร้อมก่อนปล่อยรถ",
    classification: "INTERNAL",
  },
  "delivery-note": {
    group: 3,
    slug: "delivery-note",
    code: "DOC-TRN-02",
    titleTh: "ใบส่งของ / ใบกำกับสินค้า",
    titleEn: "DELIVERY NOTE — DN",
    shortLabel: "DOC-TRN-02 · ใบส่งของ (DN)",
    description: "เอกสารกำกับสินค้าสำหรับส่งมอบหน้างาน (หัวกระดาษทางการ ไม่แสดงราคาทุน)",
    classification: "EXTERNAL",
  },
  "receiving-mrr": {
    group: 3,
    slug: "receiving-mrr",
    code: "DOC-TRN-03",
    titleTh: "ใบตรวจรับวัสดุที่หน้างาน",
    titleEn: "MATERIAL RECEIVING REPORT — MRR",
    shortLabel: "DOC-TRN-03 · ตรวจรับหน้างาน (MRR)",
    description: "บันทึกตรวจนับจำนวนรับดี ชำรุด ขาดส่ง และหลักฐานเอกสาร/ภาพถ่ายปลายทาง",
    classification: "INTERNAL",
  },
  "transport-damage": {
    group: 3,
    slug: "transport-damage",
    code: "DOC-TRN-04",
    titleTh: "รายงานสินค้าเสียหาย / ขาดจำนวนระหว่างขนส่ง",
    titleEn: "TRANSPORT DAMAGE & SHORTAGE REPORT",
    shortLabel: "DOC-TRN-04 · เสียหาย / ขาดส่ง",
    description: "สรุปรายการชำรุดและขาดส่ง การกักกัน การเคลม และเชื่อมโยงเที่ยวจัดส่งทดแทน",
    classification: "INTERNAL",
  },
};

export const GROUP4_DOCUMENTS: Record<
  Group4DocType,
  DocumentTypeDefinition<Group4DocType>
> = {
  "daily-site-log": {
    group: 4,
    slug: "daily-site-log",
    code: "DOC-OPS-01",
    titleTh: "บันทึกการทำงานประจำวัน",
    titleEn: "DAILY SITE OPERATION LOG",
    shortLabel: "DOC-OPS-01 · บันทึกประจำวัน",
    description: "สรุปกิจกรรมหน้างาน ปริมาณงาน กำลังพล เครื่องจักร ปัญหาติดตาม และภาพถ่าย",
    classification: "INTERNAL",
  },
  "survey-foundation-log": {
    group: 4,
    slug: "survey-foundation-log",
    code: "DOC-OPS-02",
    titleTh: "บันทึกการสำรวจวางผังและงานฐานราก/เสาเข็ม",
    titleEn: "SURVEY, PILE & SOCKET LOG",
    shortLabel: "DOC-OPS-02 · สำรวจและฐานราก",
    description: "ตรวจสอบแนววางผัง ค่าระดับ ฐานราก/เสาเข็ม/เบ้ารับเสา และความพร้อมก่อนติดตั้ง",
    classification: "INTERNAL",
  },
  "installation-traceability": {
    group: 4,
    slug: "installation-traceability",
    code: "DOC-OPS-03",
    titleTh: "บันทึกการติดตั้งชิ้นส่วนและ Traceability",
    titleEn: "COMPONENT INSTALLATION & TRACEABILITY LOG",
    shortLabel: "DOC-OPS-03 · ติดตั้ง / Traceability",
    description: "เชื่อมโยงชิ้นส่วนจาก BOM ใบสั่งผลิต เที่ยวส่งของ จุดติดตั้ง และสถานะ QC / NCR",
    classification: "INTERNAL",
  },
  "pt-concrete-pouring": {
    group: 4,
    slug: "pt-concrete-pouring",
    code: "FM-PTC-PRD-06",
    titleTh: "แบบฟอร์มบันทึกการเทคอนกรีตพื้น PT",
    titleEn: "PT CONCRETE POURING RECORD",
    shortLabel: "FM-PTC-PRD-06 · เทคอนกรีต PT",
    description: "บันทึกรถคอนกรีต Batch/Slump/เวลาเท และเก็บตัวอย่างลูกปูนเพื่อปลดล็อก PT-AP3",
    classification: "EXTERNAL",
  },
  "pt-stressing-report": {
    group: 4,
    slug: "pt-stressing-report",
    code: "FM-PTC-PRD-04",
    titleTh: "รายงานผลการดึงลวดอัดแรง",
    titleEn: "POST-TENSION STRESSING REPORT",
    shortLabel: "FM-PTC-PRD-04 · ดึงลวด PT",
    description: "บันทึกแรงดึง ค่าเกจสอบเทียบ AIT ระยะยืด Elongation (±7%) และ Slip (PT-AP5)",
    classification: "EXTERNAL",
  },
  "pt-grouting-record": {
    group: 4,
    slug: "pt-grouting-record",
    code: "FM-DSN-07",
    titleTh: "รายงานการอัดน้ำปูนเกร้าท์",
    titleEn: "POST-TENSION GROUTING RECORD",
    shortLabel: "FM-DSN-07 · อัดเกร้าท์ PT",
    description: "บันทึกสัดส่วนผสมน้ำปูนเกร้าท์ Fluidity/Bleeding แรงดัน และผลออกช่อง Vent (PT-AP6)",
    classification: "EXTERNAL",
  },
};

export const GROUP5_DOCUMENTS: Record<
  Group5DocType,
  DocumentTypeDefinition<Group5DocType>
> = {
  "qc-inspection": {
    group: 5,
    slug: "qc-inspection",
    code: "DOC-QC-01",
    titleTh: "ใบขอเข้าตรวจงานและเช็กลิสต์คุณภาพ",
    titleEn: "INSPECTION REQUEST & QC CHECKLIST — IR",
    shortLabel: "DOC-QC-01 · ตรวจคุณภาพ (IR)",
    description: "คำขอเข้าตรวจคุณภาพงานติดตั้ง เช็กลิสต์ ผลตรวจ และหลักฐานภาพถ่ายหน้างาน",
    classification: "INTERNAL",
  },
  "approval-gate": {
    group: 5,
    slug: "approval-gate",
    code: "DOC-QC-02",
    titleTh: "ใบรับรองจุดอนุมัติทางวิศวกรรม",
    titleEn: "APPROVAL GATE CERTIFICATE — AP1–AP7",
    shortLabel: "DOC-QC-02 · จุดอนุมัติ (AP)",
    description: "ตารางสถานะจุดอนุมัติทางวิศวกรรม ผลทดสอบ มาตรฐานอ้างอิง และกิจกรรมที่ปลดล็อก",
    classification: "EXTERNAL",
  },
  "ncr-report": {
    group: 5,
    slug: "ncr-report",
    code: "DOC-NCR-01",
    titleTh: "รายงานข้อบกพร่องและการแก้ไข",
    titleEn: "NON-CONFORMANCE REPORT — NCR",
    shortLabel: "DOC-NCR-01 · ข้อบกพร่อง (NCR)",
    description: "รายละเอียดข้อบกพร่อง ระดับความรุนแรง แนวทางแก้ไข และประวัติการตรวจซ้ำ",
    classification: "INTERNAL",
  },
  "pt-pre-pour": {
    group: 5,
    slug: "pt-pre-pour",
    code: "FM-PTC-PRD-07",
    titleTh: "ใบตรวจความพร้อมก่อนเทคอนกรีต PT",
    titleEn: "PT PRE-POUR INSPECTION — PT-AP2",
    shortLabel: "FM-PTC-PRD-07 · ก่อนเท PT",
    description: "แบบฟอร์มตรวจความพร้อมแนวลวด สมอ ช่องเปิด และค้ำยันก่อนเทคอนกรีต (PT-AP2)",
    classification: "EXTERNAL",
  },
  "shoring-stripping-permit": {
    group: 5,
    slug: "shoring-stripping-permit",
    code: "DOC-QC-03",
    titleTh: "หนังสืออนุญาตถอดค้ำยันท้องพื้น",
    titleEn: "SHORING STRIPPING PERMIT — PT-AP7",
    shortLabel: "DOC-QC-03 · ถอดค้ำยัน (AP7)",
    description: "หนังสืออนุญาตปลด/ถอดค้ำยันท้องพื้นหลังผ่านเงื่อนไขกำลังคอนกรีตและแรงดึงลวด",
    classification: "EXTERNAL",
  },
};

export const GROUP6_DOCUMENTS: Record<
  Group6DocType,
  DocumentTypeDefinition<Group6DocType>
> = {
  "expense-approval": {
    group: 6,
    slug: "expense-approval",
    code: "DOC-FIN-02",
    titleTh: "ใบขออนุมัติค่าใช้จ่าย / ขอจ้างบริการ",
    titleEn: "EXPENSE & SERVICE APPROVAL REQUEST",
    shortLabel: "DOC-FIN-02 · ขออนุมัติค่าใช้จ่าย",
    description: "ขออนุมัติค่าขนส่ง เครน ผู้รับเหมา หรือทดสอบ Lab เทียบกรอบงบประมาณ (ลับเฉพาะภายใน)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
  "petty-cash-advance": {
    group: 6,
    slug: "petty-cash-advance",
    code: "DOC-FIN-03",
    titleTh: "ใบขอเบิกและเคลียร์เงินทดรองจ่ายหน้างาน",
    titleEn: "SITE ADVANCE & PETTY CASH CLEARANCE",
    shortLabel: "DOC-FIN-03 · เงินทดรองจ่าย",
    description: "ขอเบิกและสรุปเคลียร์เงินทดรองจ่ายหน้างานพร้อมรายการใบเสร็จประกอบ (ลับเฉพาะภายใน)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
  "vendor-payment-voucher": {
    group: 6,
    slug: "vendor-payment-voucher",
    code: "DOC-FIN-04",
    titleTh: "ใบตรวจรับบริการและขออนุมัติจ่ายผู้ขาย/ผู้รับเหมา",
    titleEn: "VENDOR PAYMENT & 3-WAY MATCH VOUCHER",
    shortLabel: "DOC-FIN-04 · ขอจ่าย 3-Way Match",
    description: "ตรวจรับสินค้า/บริการเทียบ PO, MRR และใบแจ้งหนี้ก่อนอนุมัติจ่าย (ลับเฉพาะภายใน)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
  "budget-variation": {
    group: 6,
    slug: "budget-variation",
    code: "DOC-FIN-05",
    titleTh: "ใบขอเปลี่ยนแปลงงบประมาณ / งานเพิ่ม-ลด",
    titleEn: "BUDGET REVISION & VARIATION ORDER — VO",
    shortLabel: "DOC-FIN-05 · ปรับงบ / VO",
    description: "เปรียบเทียบงบเดิมกับประมาณการใหม่และคำขอปรับงบ/VO (ลับเฉพาะภายใน · ห้ามอนุมัติเอง)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
  "progress-billing": {
    group: 6,
    slug: "progress-billing",
    code: "DOC-BIL-01",
    titleTh: "ใบสรุปผลงานและใบแจ้งหนี้งวดงาน",
    titleEn: "PROGRESS BILLING & PAYMENT CERTIFICATE",
    shortLabel: "DOC-BIL-01 · ใบแจ้งหนี้งวดงาน",
    description: "สรุปผลงานผ่าน QC และยอดเรียกเก็บเงินงวดงานตามสัญญาสำหรับผู้ว่าจ้าง",
    classification: "EXTERNAL",
  },
  "payment-confirmation": {
    group: 6,
    slug: "payment-confirmation",
    code: "DOC-BIL-02",
    titleTh: "หลักฐานบันทึกการรับชำระเงินงวดงาน",
    titleEn: "PAYMENT RECEIPT CONFIRMATION",
    shortLabel: "DOC-BIL-02 · หลักฐานรับชำระ",
    description: "สรุปยอดรับชำระเงินงวดงานและยอดคงค้างตามสัญญาสำหรับกระทบยอดกับผู้ว่าจ้าง",
    classification: "EXTERNAL",
  },
};

export const GROUP7_DOCUMENTS: Record<
  Group7DocType,
  DocumentTypeDefinition<Group7DocType>
> = {
  "internal-progress": {
    group: 7,
    slug: "internal-progress",
    code: "DOC-RPT-01",
    titleTh: "รายงานสรุปความก้าวหน้าโครงการ (ฉบับภายใน)",
    titleEn: "INTERNAL PROJECT PROGRESS REPORT",
    shortLabel: "DOC-RPT-01 · รายงานภายใน",
    description: "สรุป % ทำแล้ว vs % ผ่าน QC งบประมาณเทียบต้นทุนจริง และข้อบกพร่อง NCR (ลับเฉพาะภายใน)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
  "owner-progress": {
    group: 7,
    slug: "owner-progress",
    code: "DOC-RPT-02",
    titleTh: "รายงานความก้าวหน้าเผยแพร่ลูกค้า",
    titleEn: "OWNER PROGRESS REPORT",
    shortLabel: "DOC-RPT-02 · รายงานลูกค้า",
    description: "รายงานผลความก้าวหน้าเฉพาะส่วนที่ผ่าน QC แผนส่งมอบ และภาพถ่าย (ไม่แสดงต้นทุนภายใน)",
    classification: "EXTERNAL",
  },
  "final-punch-list": {
    group: 7,
    slug: "final-punch-list",
    code: "DOC-HND-01",
    titleTh: "ใบตรวจงานสุดท้ายและรายการเก็บงาน",
    titleEn: "FINAL INSPECTION & PUNCH LIST",
    shortLabel: "DOC-HND-01 · ตรวจส่งมอบ / Punch",
    description: "รายการตรวจความพร้อมก่อนส่งมอบงาน และรายการเก็บงาน/ข้อบกพร่อง (Punch List & NCR)",
    classification: "INTERNAL",
  },
  "handover-dossier": {
    group: 7,
    slug: "handover-dossier",
    code: "DOC-HND-02",
    titleTh: "หน้าปกและสารบัญชุดเอกสารส่งมอบงานคุณภาพ",
    titleEn: "QA/QC HANDOVER DOSSIER INDEX",
    shortLabel: "DOC-HND-02 · สารบัญ Dossier",
    description: "สารบัญแฟ้มเอกสาร As-Built Drawing, ใบตรวจ IR, จุดอนุมัติ Gate, Mill Cert และ NCR ที่ปิดแล้ว",
    classification: "EXTERNAL",
  },
  "handover-certificate": {
    group: 7,
    slug: "handover-certificate",
    code: "DOC-HND-03",
    titleTh: "ใบส่งมอบและตรวจรับงานติดตั้ง",
    titleEn: "HANDOVER & ACCEPTANCE CERTIFICATE",
    shortLabel: "DOC-HND-03 · ใบส่งมอบงาน",
    description: "หนังสือรับรองการส่งมอบและตรวจรับงานติดตั้งครบขอบเขต พร้อมช่องลงนาม 4 ฝ่ายรวมผู้ว่าจ้าง",
    classification: "EXTERNAL",
  },
  "project-closeout": {
    group: 7,
    slug: "project-closeout",
    code: "DOC-CLS-01",
    titleTh: "รายงานกระทบยอดวัสดุและสรุปปิดโครงการ",
    titleEn: "MATERIAL RECONCILIATION & PROJECT CLOSEOUT",
    shortLabel: "DOC-CLS-01 · ปิดโครงการ",
    description: "สรุปกระทบยอดวัสดุ BOM vs รับจริง/คงเหลือ และสรุปปิดบัญชีต้นทุนโครงการ (ลับเฉพาะภายใน)",
    classification: "CONFIDENTIAL",
    restrictedBudget: true,
  },
};

export const GROUP1_DOC_LIST: DocumentTypeDefinition<Group1DocType>[] = [
  GROUP1_DOCUMENTS.charter,
  GROUP1_DOCUMENTS["drawing-bom"],
  GROUP1_DOCUMENTS["baseline-plan"],
  GROUP1_DOCUMENTS["baseline-budget"],
];

export const GROUP2_DOC_LIST: DocumentTypeDefinition<Group2DocType>[] = [
  GROUP2_DOCUMENTS["material-request"],
  GROUP2_DOCUMENTS["material-over-bom"],
  GROUP2_DOCUMENTS["warehouse-confirm"],
  GROUP2_DOCUMENTS["production-order"],
  GROUP2_DOCUMENTS["factory-qc-cert"],
  GROUP2_DOCUMENTS["material-transfer-return"],
];

export const GROUP3_DOC_LIST: DocumentTypeDefinition<Group3DocType>[] = [
  GROUP3_DOCUMENTS["trip-dispatch"],
  GROUP3_DOCUMENTS["delivery-note"],
  GROUP3_DOCUMENTS["receiving-mrr"],
  GROUP3_DOCUMENTS["transport-damage"],
];

export const GROUP4_DOC_LIST: DocumentTypeDefinition<Group4DocType>[] = [
  GROUP4_DOCUMENTS["daily-site-log"],
  GROUP4_DOCUMENTS["survey-foundation-log"],
  GROUP4_DOCUMENTS["installation-traceability"],
  GROUP4_DOCUMENTS["pt-concrete-pouring"],
  GROUP4_DOCUMENTS["pt-stressing-report"],
  GROUP4_DOCUMENTS["pt-grouting-record"],
];

export const GROUP5_DOC_LIST: DocumentTypeDefinition<Group5DocType>[] = [
  GROUP5_DOCUMENTS["qc-inspection"],
  GROUP5_DOCUMENTS["approval-gate"],
  GROUP5_DOCUMENTS["ncr-report"],
  GROUP5_DOCUMENTS["pt-pre-pour"],
  GROUP5_DOCUMENTS["shoring-stripping-permit"],
];

export const GROUP6_DOC_LIST: DocumentTypeDefinition<Group6DocType>[] = [
  GROUP6_DOCUMENTS["expense-approval"],
  GROUP6_DOCUMENTS["petty-cash-advance"],
  GROUP6_DOCUMENTS["vendor-payment-voucher"],
  GROUP6_DOCUMENTS["budget-variation"],
  GROUP6_DOCUMENTS["progress-billing"],
  GROUP6_DOCUMENTS["payment-confirmation"],
];

export const GROUP7_DOC_LIST: DocumentTypeDefinition<Group7DocType>[] = [
  GROUP7_DOCUMENTS["internal-progress"],
  GROUP7_DOCUMENTS["owner-progress"],
  GROUP7_DOCUMENTS["final-punch-list"],
  GROUP7_DOCUMENTS["handover-dossier"],
  GROUP7_DOCUMENTS["handover-certificate"],
  GROUP7_DOCUMENTS["project-closeout"],
];

export const ALL_PRINT_DOCUMENTS: Record<PrintDocType, DocumentTypeDefinition> = {
  ...GROUP1_DOCUMENTS,
  ...GROUP2_DOCUMENTS,
  ...GROUP3_DOCUMENTS,
  ...GROUP4_DOCUMENTS,
  ...GROUP5_DOCUMENTS,
  ...GROUP6_DOCUMENTS,
  ...GROUP7_DOCUMENTS,
};

export const PRINT_DOCUMENT_GROUPS = [
  {
    group: 1 as const,
    label: "กลุ่มที่ 1: เปิดโครงการ / แผน / BOM",
    shortTitle: "กลุ่ม 1: เปิดโครงการ",
    defaultSlug: "charter" as PrintDocType,
    docs: GROUP1_DOC_LIST,
  },
  {
    group: 2 as const,
    label: "กลุ่มที่ 2: วัสดุ / คลัง / สั่งผลิต",
    shortTitle: "กลุ่ม 2: วัสดุและผลิต",
    defaultSlug: "material-request" as PrintDocType,
    docs: GROUP2_DOC_LIST,
  },
  {
    group: 3 as const,
    label: "กลุ่มที่ 3: ขนส่งและตรวจรับหน้างาน",
    shortTitle: "กลุ่ม 3: ขนส่งและตรวจรับ",
    defaultSlug: "trip-dispatch" as PrintDocType,
    docs: GROUP3_DOC_LIST,
  },
  {
    group: 4 as const,
    label: "กลุ่มที่ 4: การปฏิบัติงานหน้างานและงาน PT",
    shortTitle: "กลุ่ม 4: หน้างานและ PT",
    defaultSlug: "daily-site-log" as PrintDocType,
    docs: GROUP4_DOC_LIST,
  },
  {
    group: 5 as const,
    label: "กลุ่มที่ 5: ตรวจคุณภาพ (QC / Gate / NCR)",
    shortTitle: "กลุ่ม 5: QC / Gate / NCR",
    defaultSlug: "qc-inspection" as PrintDocType,
    docs: GROUP5_DOC_LIST,
  },
  {
    group: 6 as const,
    label: "กลุ่มที่ 6: การเงิน การวางบิล และเบิกจ่าย",
    shortTitle: "กลุ่ม 6: การเงินและวางบิล",
    defaultSlug: "progress-billing" as PrintDocType,
    docs: GROUP6_DOC_LIST,
  },
  {
    group: 7 as const,
    label: "กลุ่มที่ 7: รายงาน ส่งมอบ และปิดโครงการ",
    shortTitle: "กลุ่ม 7: รายงานและปิดงาน",
    defaultSlug: "owner-progress" as PrintDocType,
    docs: GROUP7_DOC_LIST,
  },
];

export function isGroup1DocType(value: string): value is Group1DocType {
  return value in GROUP1_DOCUMENTS;
}

export function isGroup2DocType(value: string): value is Group2DocType {
  return value in GROUP2_DOCUMENTS;
}

export function isGroup3DocType(value: string): value is Group3DocType {
  return value in GROUP3_DOCUMENTS;
}

export function isGroup4DocType(value: string): value is Group4DocType {
  return value in GROUP4_DOCUMENTS;
}

export function isGroup5DocType(value: string): value is Group5DocType {
  return value in GROUP5_DOCUMENTS;
}

export function isGroup6DocType(value: string): value is Group6DocType {
  return value in GROUP6_DOCUMENTS;
}

export function isGroup7DocType(value: string): value is Group7DocType {
  return value in GROUP7_DOCUMENTS;
}

export function isPrintDocType(value: string): value is PrintDocType {
  return value in ALL_PRINT_DOCUMENTS;
}

/**
 * Checks whether a user may view confidential internal cost/budget documents (DOC-FIN-01).
 * Restricted to SYSTEM_ADMIN, EXECUTIVE, PM, ENGINEER, or project COST_CONTROLLER.
 */
export function canViewBudgetDocument(
  userRole?: string | null,
  projectMemberRole?: string | null
): boolean {
  if (!userRole) return false;
  if (["OWNER", "TRANSPORT", "SITE_ENGINEER"].includes(userRole)) {
    return projectMemberRole === "COST_CONTROLLER";
  }
  if (["SYSTEM_ADMIN", "EXECUTIVE", "PM", "ENGINEER"].includes(userRole)) {
    return true;
  }
  return projectMemberRole === "COST_CONTROLLER";
}

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

const THAI_MONTHS_SHORT = [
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
] as const;

function bangkokDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const pad = (type: string) =>
    (parts.find((p) => p.type === type)?.value ?? "00").padStart(2, "0");

  return {
    day: get("day"),
    month: get("month"),
    yearBe: get("year") + 543,
    hour: pad("hour") === "24" ? "00" : pad("hour"),
    minute: pad("minute"),
  };
}

/** Formats a Date as full Thai Buddhist Era date: e.g. "16 ธันวาคม 2569". */
export function formatThaiFullDate(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  const { day, month, yearBe } = bangkokDateParts(d);
  const monthName = THAI_MONTHS_FULL[month - 1] ?? "";
  return `${day} ${monthName} ${yearBe}`;
}

/** Formats a Date as compact Thai Buddhist Era date: e.g. "20 พ.ย. 2569". */
export function formatThaiShortDate(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  const { day, month, yearBe } = bangkokDateParts(d);
  const monthName = THAI_MONTHS_SHORT[month - 1] ?? "";
  return `${day} ${monthName} ${yearBe}`;
}

/** Formats a Date as full Thai Buddhist Era date & time: e.g. "16 ธันวาคม 2569 เวลา 10:18 น.". */
export function formatThaiFullDateTime(
  value: Date | string | null | undefined
): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  const { day, month, yearBe, hour, minute } = bangkokDateParts(d);
  const monthName = THAI_MONTHS_FULL[month - 1] ?? "";
  return `${day} ${monthName} ${yearBe} เวลา ${hour}:${minute} น.`;
}

export function formatDocNumber(
  value: number | string | null | undefined,
  decimals = 0
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDocCurrency(
  value: number | string | null | undefined,
  currency = "THB"
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num)) return "—";
  const formatted = num.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "THB" ? `${formatted} บาท` : `${formatted} ${currency}`;
}
