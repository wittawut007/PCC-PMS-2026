import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractProjectFieldsLocalFallback,
  normalizeAiExtractionResult,
  normalizeDocumentDate,
  parseMoneyValue,
  type RawAiProjectExtraction,
} from "../src/lib/ai/project-document-extractor";
import {
  DocumentReadError,
  validateAndPrepareDocument,
} from "../src/lib/ai/document-reader";

describe("normalizeDocumentDate", () => {
  it("normalizes ISO and DD/MM/YYYY dates", () => {
    assert.equal(normalizeDocumentDate("2026-10-01"), "2026-10-01");
    assert.equal(normalizeDocumentDate("01/10/2026"), "2026-10-01");
    assert.equal(normalizeDocumentDate("15-11-2026"), "2026-11-15");
  });

  it("converts Buddhist Era years and Thai month names", () => {
    assert.equal(normalizeDocumentDate("15/10/2569"), "2026-10-15");
    assert.equal(normalizeDocumentDate("1 ต.ค. 2569"), "2026-10-01");
    assert.equal(normalizeDocumentDate("30 พฤศจิกายน 2569"), "2026-11-30");
    assert.equal(normalizeDocumentDate("๑๕ มกราคม ๒๕๖๙"), "2026-01-15");
  });

  it("rejects invalid dates", () => {
    assert.equal(normalizeDocumentDate("31/02/2026"), null);
    assert.equal(normalizeDocumentDate("ไม่ระบุ"), null);
  });
});

describe("parseMoneyValue", () => {
  it("parses Thai and comma-formatted money values", () => {
    assert.equal(parseMoneyValue("4,850,000 บาท"), 4850000);
    assert.equal(parseMoneyValue("฿ 3,200,500.50"), 3200500.5);
    assert.equal(parseMoneyValue("๑,๒๐๐,๐๐๐ THB"), 1200000);
    assert.equal(parseMoneyValue(0), null);
    assert.equal(parseMoneyValue("ไม่ระบุ"), null);
  });
});

describe("extractProjectFieldsLocalFallback", () => {
  it("extracts Step 1 and Step 2 fields from Thai contract text", () => {
    const sample = `
ชื่อโครงการ: โครงการก่อสร้างรั้วสำเร็จรูป นิคมบางปะอิน เฟส 2
ผู้ว่าจ้าง: บริษัท อมตะ พัฒนา จำกัด
เลขที่สัญญา: PO-2026-9012
ประเภทสัญญา: จัดหาพร้อมติดตั้ง (Turnkey)
สถานที่ก่อสร้าง: นิคมอุตสาหกรรมบางปะอิน จ.พระนครศรีอยุธยา
วันที่เริ่มสัญญา: 1 ต.ค. 2569
เป้าหมายส่งมอบ: 30 พฤศจิกายน 2569
มูลค่าโครงการ: 4,850,000 บาท
งบประมาณ: 3,200,000 บาท
เงื่อนไขการชำระเงิน: แบ่งจ่ายตามความก้าวหน้าที่ผ่าน QC
จุดขนถ่ายและลงกองชิ้นส่วน: ลานจอดโซน B
เส้นทางเข้า–ออกรถขนส่ง: ประตู 2 ถนนเมน รถ 10 ล้อเข้าได้
เงื่อนไขพื้นที่ก่อนเริ่มติดตั้ง: ปรับระดับดินเรียบร้อยแล้ว
แนวรั้ว: 250 เมตร
แผ่นรั้ว: 500 แผ่น
`;

    const result = extractProjectFieldsLocalFallback(sample, "contract.txt", "text/plain");
    assert.equal(result.mode, "fallback");

    const byKey = new Map(result.fields.map((f) => [f.key, f.value]));
    assert.equal(byKey.get("name"), "โครงการก่อสร้างรั้วสำเร็จรูป นิคมบางปะอิน เฟส 2");
    assert.equal(byKey.get("type"), "F");
    assert.equal(byKey.get("client"), "บริษัท อมตะ พัฒนา จำกัด");
    assert.equal(byKey.get("contract"), "PO-2026-9012");
    assert.equal(byKey.get("start"), "2026-10-01");
    assert.equal(byKey.get("end"), "2026-11-30");
    assert.equal(byKey.get("value"), 4850000);
    assert.equal(byKey.get("budget"), 3200000);
    assert.equal(byKey.get("stagingArea"), "ลานจอดโซน B");
    assert.equal(byKey.get("accessRoute"), "ประตู 2 ถนนเมน รถ 10 ล้อเข้าได้");
    assert.equal(byKey.get("readiness"), "ปรับระดับดินเรียบร้อยแล้ว");

    assert.equal(result.packages.length, 1);
    assert.equal(result.packages[0].weight, 100);
    assert.equal(result.packages[0].quantities.length, 2);
    assert.equal(result.packages[0].quantities[0].qty, 250);
    assert.equal(result.packages[0].quantities[0].unit, "เมตร");
  });
});

describe("normalizeAiExtractionResult", () => {
  it("normalizes Gemini output and balances package weights to 100", () => {
    const mockRaw: RawAiProjectExtraction = {
      summary: "สัญญาจ้างงานพื้นโพสเทนชั่น อาคารคลังสินค้า 2 โซน",
      fields: {
        name: { value: "อาคารคลังสินค้า LogiHub", source: "ชื่อโครงการ อาคารคลังสินค้า LogiHub", confidence: "high" },
        type: { value: "PT", source: "งานพื้นโพสเทนชั่น (Post-Tension Slab)", confidence: "high" },
        client: { value: "บริษัท โลจิฮับ จำกัด", source: "ผู้ว่าจ้าง บริษัท โลจิฮับ จำกัด", confidence: "high" },
        contract: { value: "CTR-2569-77", source: "สัญญาเลขที่ CTR-2569-77", confidence: "high" },
        contractType: { value: "Turnkey", source: "จัดหาพร้อมติดตั้ง", confidence: "medium" },
        paymentTerms: { value: null, source: "", confidence: "low" },
        location: { value: "อ.บางพลี จ.สมุทรปราการ", source: "สถานที่ตั้ง อ.บางพลี จ.สมุทรปราการ", confidence: "high" },
        start: { value: "10/10/2569", source: "เริ่มงาน 10/10/2569", confidence: "high" },
        end: { value: "2026-12-20", source: "แล้วเสร็จ 2026-12-20", confidence: "high" },
        value: { value: 9500000, source: "มูลค่ารวม 9,500,000 บาท", confidence: "high" },
        budget: { value: null, source: "", confidence: "low" },
        stagingArea: { value: "โซนทิศเหนือ", source: "จุดลงวัสดุ โซนทิศเหนือ", confidence: "medium" },
        accessRoute: null,
        readiness: null,
      },
      packages: [
        {
          name: "พื้น PT โซน A",
          zone: "Zone A",
          weight: 30,
          siteStatus: "ready",
          scope: "ชั้น 1",
          readyDate: "10/10/2569",
          readinessDetail: "พร้อมเท",
          constraints: "",
          quantities: [{ kind: "floor", name: "พื้นที่พื้น PT", qty: 1800, unit: "ตร.ม.", primary: false }],
          source: "Zone A 1,800 ตร.ม.",
          confidence: "high",
        },
        {
          name: "พื้น PT โซน B",
          zone: "Zone B",
          weight: 20,
          siteStatus: "partial",
          scope: "ชั้น 2",
          readyDate: "",
          readinessDetail: "",
          constraints: "รอแบบอนุมัติ",
          quantities: [{ kind: "floor", name: "พื้นที่พื้น PT", qty: 1200, unit: "ตร.ม.", primary: true }],
          source: "Zone B 1,200 ตร.ม.",
          confidence: "medium",
        },
      ],
      warnings: [],
    };

    const result = normalizeAiExtractionResult(mockRaw, {
      filename: "tor.pdf",
      mimeType: "application/pdf",
      model: "gemini-4-hydrogen",
    });

    assert.equal(result.mode, "ai");
    assert.equal(result.model, "gemini-4-hydrogen");

    const byKey = new Map(result.fields.map((f) => [f.key, f.value]));
    assert.equal(byKey.get("start"), "2026-10-10");
    assert.equal(byKey.get("end"), "2026-12-20");
    assert.equal(byKey.get("contractType"), "จัดหาพร้อมติดตั้ง (Turnkey)");
    assert.equal(byKey.has("budget"), false);

    assert.equal(result.packages.length, 2);
    const totalWeight = result.packages.reduce((sum, p) => sum + p.weight, 0);
    assert.equal(totalWeight, 100);
    assert.equal(result.packages[0].weight, 60);
    assert.equal(result.packages[1].weight, 40);
    assert.equal(result.packages[0].readyDate, "2026-10-10");
    assert.equal(result.packages[0].quantities[0].primary, true);
  });
});

describe("validateAndPrepareDocument", () => {
  it("accepts valid TXT, PNG, PDF, and DOCX headers", async () => {
    const txt = new File(["ชื่อโครงการ: ทดสอบ"], "test.txt", { type: "text/plain" });
    const preparedTxt = await validateAndPrepareDocument(txt);
    assert.equal(preparedTxt.kind, "txt");

    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "scan.png", {
      type: "image/png",
    });
    const preparedPng = await validateAndPrepareDocument(png);
    assert.equal(preparedPng.kind, "image");

    const pdf = new File(["%PDF-1.4\n%test"], "contract.pdf", { type: "application/pdf" });
    const preparedPdf = await validateAndPrepareDocument(pdf);
    assert.equal(preparedPdf.kind, "pdf");

    const docx = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "scope.docx");
    const preparedDocx = await validateAndPrepareDocument(docx);
    assert.equal(preparedDocx.kind, "docx");
  });

  it("rejects unsupported extension, oversized files, and invalid magic bytes", async () => {
    const exe = new File(["MZ"], "bad.exe");
    await assert.rejects(() => validateAndPrepareDocument(exe), DocumentReadError);

    const fakePdf = new File(["not-a-pdf"], "fake.pdf", { type: "application/pdf" });
    await assert.rejects(() => validateAndPrepareDocument(fakePdf), DocumentReadError);

    const huge = new File([new Uint8Array(9 * 1024 * 1024)], "huge.txt", { type: "text/plain" });
    await assert.rejects(() => validateAndPrepareDocument(huge), (err: unknown) => {
      return err instanceof DocumentReadError && err.status === 413;
    });
  });
});
