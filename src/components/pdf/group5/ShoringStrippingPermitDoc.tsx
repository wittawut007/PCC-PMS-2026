import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import { GROUP5_DOCUMENTS } from "@/lib/pdf/document-config";
import type { Group5DocumentData } from "@/lib/pdf/group5-data";
import {
  findGateByCode,
  gateStatusToneClass,
  resolveGroup5TeamName,
} from "./group5-helpers";

interface ShoringStrippingPermitDocProps {
  data: Group5DocumentData;
}

const REQUIRED_PREREQUISITES = [
  {
    code: "AP3",
    defaultTitle: "กำลังอัดคอนกรีตก่อนดึงลวด (Cube/Cylinder Strength)",
    criteria: "ผล Lab ผ่านค่ากำลังอัดขั้นต่ำตามแบบวิศวกรรม",
  },
  {
    code: "AP4",
    defaultTitle: "การสอบเทียบแม่แรงและปั๊มดึงลวด (Calibration Certificate)",
    criteria: "ใบ Calibration ยังไม่หมดอายุและตรงชุดอุปกรณ์",
  },
  {
    code: "AP5",
    defaultTitle: "ผลดึงลวดอัดแรงครบทุกเส้นและค่า Elongation ผ่านเกณฑ์",
    criteria: "Stressing Record ผ่าน 100% ตามแรงดึงออกแบบ",
  },
  {
    code: "AP6",
    defaultTitle: "ผลการอัดน้ำปูน (Grouting) และปิดหัวสมอเรียบร้อย",
    criteria: "Grouting Log ครบทุกท่อร้อยลวด",
  },
  {
    code: "AP7",
    defaultTitle: "อนุมัติจุดถอดค้ำยันและตรวจรับสภาพท้องพื้น (PT-AP7)",
    criteria: "วิศวกรโครงสร้างและผู้มีอำนาจลงนามปล่อย",
  },
] as const;

export function ShoringStrippingPermitDoc({
  data,
}: ShoringStrippingPermitDocProps) {
  const def = GROUP5_DOCUMENTS["shoring-stripping-permit"];

  const prereqRows = REQUIRED_PREREQUISITES.map((req) => {
    const gate = findGateByCode(data.gates, req.code);
    return {
      code: req.code,
      title: gate?.title || req.defaultTitle,
      criteria: req.criteria,
      testResult: gate?.testResult || null,
      standardRef: gate?.standardRef || null,
      unlockedAction: gate?.unlockedAction || "ดำเนินการขั้นถัดไป",
      status: gate?.status || "NOT_STARTED",
      statusLabel: gate?.statusLabel || "ยังไม่เริ่ม / ไม่มีข้อมูล",
      pourZone: gate?.pourZone || null,
      notes: gate?.notes || null,
      updatedAtText: gate?.updatedAtText || null,
      updatedShortText: gate?.updatedShortText || null,
    };
  });

  const ap3 = prereqRows.find((r) => r.code === "AP3");
  const ap5 = prereqRows.find((r) => r.code === "AP5");
  const ap7 = prereqRows.find((r) => r.code === "AP7");

  const openNcrs = data.ncrs.filter((n) => n.status !== "CLOSED");
  const allGatesPassed =
    data.gates.length > 0 &&
    prereqRows.every((r) => ["PASSED", "APPROVED"].includes(r.status));
  const isPermitted = allGatesPassed && openNcrs.length === 0;

  const pourZone =
    ap7?.pourZone ||
    ap3?.pourZone ||
    data.workPackages[0]?.zone ||
    "โซนพื้นโครงสร้างหลัก";
  const docNumber = `STR-AP7-${data.project.code}`;

  const siteSigner = resolveGroup5TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup5TeamName(data, "QC_INSPECTOR");
  const engineerSigner = resolveGroup5TeamName(data, "ENGINEER");
  const pmSigner = resolveGroup5TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบอนุญาต (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={ap7?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="หนังสืออนุญาตถอดค้ำยันท้องพื้นเฉพาะโซนที่ผ่านกำลังคอนกรีตและแรงดึงลวด (แยกขาดจากการส่งมอบปิดโครงการ)"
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
          roleLabel: "ผู้ขอถอดค้ำยัน / วิศวกรหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC ผู้ตรวจเงื่อนไข",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงสร้าง PT ผู้อนุญาต",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ / ที่ปรึกษา",
          name: pmSigner,
          dateText: ap7?.updatedShortText || undefined,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "ผลการพิจารณาอนุญาตถอดค้ำยัน",
            value: isPermitted
              ? "✓ อนุญาตถอดค้ำยันเฉพาะโซนที่ผ่าน"
              : "✗ ยังไม่อนุญาต (HOLD)",
            sub: isPermitted
              ? "ผ่านเงื่อนไข AP3–AP7 ครบถ้วน"
              : "รอผ่านเงื่อนไข AP3–AP7 และปิด NCR",
            tone: isPermitted ? "green" : "red",
          },
          {
            label: "โซนพื้นที่ที่ขออนุญาต",
            value: pourZone,
            sub: data.workPackages[0]
              ? `${data.workPackages[0].code} · ${data.workPackages[0].name}`
              : undefined,
            tone: "blue",
          },
          {
            label: "กำลังอัด (AP3) & ดึงลวด (AP5)",
            value: `${ap3?.statusLabel || "รอผล"} / ${ap5?.statusLabel || "รอผล"}`,
            sub: ap3?.testResult ? `ผลทดสอบ ${ap3.testResult}` : "รอผลทดสอบ Lab/Stress",
            tone: "amber",
          },
          {
            label: "NCR ค้างในโครงการ",
            value: `${openNcrs.length} รายการ`,
            sub:
              openNcrs.length > 0
                ? openNcrs.map((n) => n.code).join(", ")
                : "ไม่มี NCR ค้าง",
            tone: openNcrs.length > 0 ? "red" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. การตรวจสอบเงื่อนไขบังคับก่อนถอดค้ำยัน (AP3 ถึง AP7)"
        meta="ต้องผ่านครบทุกด่าน"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "9%" }} className="is-center">
                  รหัส
                </th>
                <th style={{ width: "31%" }}>เงื่อนไขบังคับทางวิศวกรรม</th>
                <th style={{ width: "23%" }}>ผลทดสอบ / เกณฑ์อ้างอิง</th>
                <th style={{ width: "18%" }}>เงื่อนไขปลดล็อก</th>
                <th style={{ width: "14%" }} className="is-center">
                  สถานะ
                </th>
              </tr>
            </thead>
            <tbody>
              {prereqRows.map((r, idx) => (
                <tr key={r.code}>
                  <td className="is-center">{idx + 1}</td>
                  <td className="is-center">
                    <span className="pcc-pill pcc-pill-blue">{r.code}</span>
                  </td>
                  <td>
                    <div className="pcc-cell-title">{r.title}</div>
                    <div className="pcc-cell-sub">{r.criteria}</div>
                  </td>
                  <td>
                    {r.testResult || "รอแนบผลทดสอบ"}
                    {r.standardRef ? (
                      <div className="pcc-cell-sub">{r.standardRef}</div>
                    ) : null}
                    {r.notes ? (
                      <div className="pcc-cell-sub">{r.notes}</div>
                    ) : null}
                  </td>
                  <td>{r.unlockedAction}</td>
                  <td className="is-center">
                    <span className={`pcc-pill ${gateStatusToneClass(r.status)}`}>
                      {r.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ขอบเขตการปลดค้ำยันและมาตรการความปลอดภัย"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ขอบเขตโซนและขั้นตอนการรื้อค้ำยัน</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>โซนที่อนุญาตถอดค้ำยัน</dt>
                <dd>{pourZone}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ลำดับการปลดค้ำยัน</dt>
                <dd>ถอดจากกึ่งกลางช่วง (Mid-Span) ออกสู่หัวเสา/แนวรองรับ</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การคงเหลือค้ำยันพยุง (Reshoring)</dt>
                <dd>ต้องคงค้ำยันชั้นล่างรองรับน้ำหนักเทชั้นบนตามแผน Cycle</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>ขอบเขตทางกฎหมายและข้อห้าม</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ลักษณะเอกสารฉบับนี้</dt>
                <dd>อนุญาตความปลอดภัยโครงสร้าง (ไม่ใช่ใบส่งมอบงานโครงการ)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เงื่อนไขหากยังติด HOLD</dt>
                <dd>ห้ามรื้อถอนหรือคลายค้ำยันท้องพื้นแม้แต่บางส่วน</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เอกสารส่งมอบโครงการ</dt>
                <dd>ออกแยกในกลุ่มเอกสารปิดงานและส่งมอบ (DOC-HND-01)</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="คำเตือนความปลอดภัยโครงสร้าง (Shoring Stripping Control):"
        items={[
          "หนังสือฉบับนี้ใช้เพื่ออนุมัติการถอดค้ำยันชั่วคราวตามหลักวิศวกรรมเท่านั้น แยกขาดจากใบส่งมอบผลงานโครงการให้ผู้ว่าจ้าง",
          "ห้ามถอดค้ำยันหากสถานะยังแสดง HOLD หรือยังไม่ได้รับลายเซ็นอนุมัติครบทั้งวิศวกร QA/QC, วิศวกรโครงสร้าง PT และผู้จัดการโครงการ",
        ]}
      />
    </PccDocumentLayout>
  );
}
