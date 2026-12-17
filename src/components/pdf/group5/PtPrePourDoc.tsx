import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP5_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group5DocumentData } from "@/lib/pdf/group5-data";
import {
  findGateByCode,
  gateStatusToneClass,
  resolveGroup5TeamName,
} from "./group5-helpers";

interface PtPrePourDocProps {
  data: Group5DocumentData;
}

const PT_PREPOUR_CHECKLIST = [
  {
    group: "แบบและแนวลวด",
    item: "ตรวจสอบแนววางท่อร้อยลวด (Duct Profile) จุดสูงสุด/ต่ำสุด (High/Low Points) ตรงตาม Shop Drawing",
    ref: "Shop Drawing PT Rev. ล่าสุด",
  },
  {
    group: "สมอยึดและลวด PC",
    item: "ตรวจสอบชนิด จำนวนเส้นลวด และตำแหน่ง Live-End / Dead-End Anchorages และการยึดแน่น",
    ref: "PT-AP1 & ใบรับรอง Mill Cert",
  },
  {
    group: "เหล็กเสริมและปลอกกันแตก",
    item: "ตรวจสอบเหล็กเสริมปากสมอ (Bursting Steel), Chair รองลวด และความมั่นคงของโครงเหล็ก",
    ref: "แบบขยายสมอ PT / SPEC",
  },
  {
    group: "ท่ออัดน้ำปูนและช่องระบาย",
    item: "ตรวจสอบจุดต่อ Grout Vent / Drain Tube บริเวณหัวสมอและปลายท่อร้อยลวด ไม่มีรอยรั่ว/อุดตัน",
    ref: "มาตรฐานระบบ PT PCC",
  },
  {
    group: "เหล็กเสริมปกติและช่องเปิด",
    item: "ตรวจสอบ Rebar บน-ล่าง, Edge Form, Blockout/Sleeve MEP และระยะหุ้มคอนกรีต (Covering)",
    ref: "แบบโครงสร้าง + แบบ MEP",
  },
  {
    group: "แบบหล่อและระบบค้ำยัน",
    item: "ตรวจสอบความแข็งแรงค้ำยันท้องพื้น ความได้ระดับ และความสะอาดปราศจากเศษวัสดุก่อนเท",
    ref: "มาตรฐานงานค้ำยันปลอดภัย",
  },
  {
    group: "ความพร้อมงานเทและเก็บตัวอย่าง",
    item: "เตรียมลูกปูนทดสอบกำลังอัด (Concrete Cylinders/Cubes) อายุ 3, 7, 28 วัน พร้อม Slump Test",
    ref: "เงื่อนไขปลดล็อก AP3",
  },
  {
    group: "NCR / ข้อบกพร่องค้าง",
    item: "ไม่มีข้อบกพร่องวิกฤตค้างแก้ไขในโซนที่จะเทคอนกรีต",
    ref: "ทะเบียน NCR โครงการ",
  },
] as const;

export function PtPrePourDoc({ data }: PtPrePourDocProps) {
  const def = GROUP5_DOCUMENTS["pt-pre-pour"];
  const ap1 = findGateByCode(data.gates, "AP1");
  const ap2 = findGateByCode(data.gates, "AP2");
  const latestDrawing = data.drawings[0] ?? null;
  const primaryWp = data.workPackages[0] ?? null;

  const pourZone = ap2?.pourZone || ap1?.pourZone || primaryWp?.zone || "โซนเทหลัก";
  const docNumber = `FM-PT-AP2-${data.project.code}`;

  const siteSigner = resolveGroup5TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup5TeamName(data, "QC_INSPECTOR");
  const engineerSigner = resolveGroup5TeamName(data, "ENGINEER");
  const pmSigner = resolveGroup5TeamName(data, "PM");

  const isAp2Passed =
    ap2 && ["PASSED", "APPROVED"].includes(ap2.status);
  const openNcrCount = data.ncrs.filter((n) => n.status !== "CLOSED").length;

  return (
    <PccDocumentLayout
      docCodeLabel={`แบบฟอร์มมาตรฐาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={ap2?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="รายการตรวจสอบความพร้อมทางวิศวกรรมก่อนอนุญาตเทคอนกรีตพื้นโพสเทนชั่น (Hold Point PT-AP2)"
      projectContext={{
        code: data.project.code,
        name: data.project.name,
        workType: data.project.workType,
        workTypeLabel: data.project.workTypeLabel,
        clientName: data.project.clientName,
        contractNo: data.project.contractNo,
        siteAddress: data.project.siteAddress,
      }}
      signatures={[
        {
          roleLabel: "วิศวกรหน้างาน / ผู้ขอเท",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงสร้าง PT / ที่ปรึกษา",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM)",
          name: pmSigner,
          dateText: ap2?.updatedShortText,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะจุดอนุมัติ PT-AP2",
            value: ap2 ? ap2.statusLabel : "รอยืนยัน PT-AP2",
            sub: ap2?.unlockedAction || "ยืนยันส่งคอนกรีต / เท",
            tone: isAp2Passed ? "green" : "amber",
          },
          {
            label: "โซนเท / ชุดงานที่ตรวจ",
            value: pourZone,
            sub: primaryWp ? `${primaryWp.code} · ${primaryWp.name}` : undefined,
            tone: "blue",
          },
          {
            label: "แบบ Shop Drawing ล่าสุด",
            value: latestDrawing
              ? `${latestDrawing.code} (Rev.${latestDrawing.revision})`
              : "รอแนบ Shop Drawing",
            sub: latestDrawing
              ? `รายการ BOM ${formatDocNumber(latestDrawing.bomCount, 0)} รายการ`
              : undefined,
          },
          {
            label: "ด่านก่อนหน้า (AP1) / NCR ค้าง",
            value: `${ap1 ? ap1.statusLabel : "—"} · NCR ${openNcrCount}`,
            sub: openNcrCount > 0 ? "ตรวจเขตพื้นที่ก่อนเท" : "ไม่มี NCR ค้าง",
            tone: openNcrCount > 0 ? "amber" : "green",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลโซนเทคอนกรีตและเงื่อนไขก่อนเท" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดพื้นที่และปริมาณเป้าหมาย</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>โซนเทคอนกรีต (Pour Zone)</dt>
                <dd>{pourZone}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ชุดงานที่เกี่ยวข้อง</dt>
                <dd>
                  {primaryWp
                    ? `${primaryWp.code} · ${formatDocNumber(primaryWp.targetQty, 0)} ${primaryWp.unit}`
                    : "—"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลตรวจ AP1 (Layout / Site)</dt>
                <dd>
                  {ap1 ? (
                    <span className={`pcc-pill ${gateStatusToneClass(ap1.status)}`}>
                      {ap1.statusLabel}
                    </span>
                  ) : (
                    "รอยืนยัน"
                  )}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลตรวจ AP2 (Pre-Pour)</dt>
                <dd>
                  {ap2 ? (
                    <span className={`pcc-pill ${gateStatusToneClass(ap2.status)}`}>
                      {ap2.statusLabel}
                    </span>
                  ) : (
                    "รอพิจารณา"
                  )}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เอกสารแบบก่อสร้างและหมายเหตุวิศวกรรม</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>แบบก่อสร้างอ้างอิง</dt>
                <dd>
                  {latestDrawing
                    ? `${latestDrawing.code} · ${latestDrawing.title} (Rev.${latestDrawing.revision})`
                    : "ตามแบบโครงสร้างหลัก"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้อนุมัติแบบ</dt>
                <dd>{latestDrawing?.approvedBy || engineerSigner || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>กิจกรรมที่ปลดล็อกเมื่อผ่าน</dt>
                <dd>{ap2?.unlockedAction || "ยืนยันส่งคอนกรีต / เท"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>บันทึกเพิ่มเติม</dt>
                <dd>{ap2?.notes || "ตรวจสอบแนวลวด ค้ำยัน และแบบหล่อครบถ้วนก่อนเท"}</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. รายการตรวจสอบความพร้อมก่อนเทคอนกรีต (Pre-Pour Checklist)"
        meta={`${PT_PREPOUR_CHECKLIST.length} หัวข้อบังคับ`}
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "17%" }}>หมวดตรวจ</th>
                <th style={{ width: "44%" }}>
                  รายการตรวจสอบก่อนเทคอนกรีต (PT-AP2)
                </th>
                <th style={{ width: "20%" }}>เกณฑ์ / แบบอ้างอิง</th>
                <th style={{ width: "14%" }} className="is-center">
                  ผลตรวจ
                </th>
              </tr>
            </thead>
            <tbody>
              {PT_PREPOUR_CHECKLIST.map((row, idx) => (
                <tr key={row.group}>
                  <td className="is-center">{idx + 1}</td>
                  <td className="pcc-cell-title">{row.group}</td>
                  <td>{row.item}</td>
                  <td>{row.ref}</td>
                  <td className="is-center">
                    <span
                      className={`pcc-pill ${
                        isAp2Passed ? "pcc-pill-green" : "pcc-pill-neutral"
                      }`}
                    >
                      {isAp2Passed ? "✓ ผ่าน" : "[ ] ผ่าน"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="คำสั่งควบคุมจุดหยุดตรวจ (Hold Point — PT-AP2):"
        items={[
          "ห้ามเทคอนกรีตโดยเด็ดขาด หากแบบฟอร์ม FM-PTC-PRD-07 ยังไม่ผ่านการตรวจสอบแนวลวด สมอยึด และค้ำยันครบทั้ง 8 หัวข้อ",
          "หากเป็นโครงการประเภทอื่นที่ไม่ใช่ PT ให้บันทึกขอบเขตตรวจความพร้อมตามสภาพโครงสร้างจริงก่อนเทคอนกรีต",
        ]}
      />
    </PccDocumentLayout>
  );
}
