import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP4_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group4DocumentData } from "@/lib/pdf/group4-data";
import {
  cleanOpsSignerName,
  findGroup4Gate,
  opsStatusToneClass,
  resolveGroup4TeamName,
} from "./group4-helpers";

interface PtConcretePouringDocProps {
  data: Group4DocumentData;
}

const POUR_TRUCK_SLOTS = [1, 2, 3, 4] as const;

export function PtConcretePouringDoc({ data }: PtConcretePouringDocProps) {
  const def = GROUP4_DOCUMENTS["pt-concrete-pouring"];
  const ap2 = findGroup4Gate(data.gates, "AP2");
  const ap3 = findGroup4Gate(data.gates, "AP3");
  const latestDrawing = data.drawings[0] ?? null;
  const primaryWp = data.workPackages[0] ?? null;
  const pourZone =
    ap3?.pourZone || ap2?.pourZone || primaryWp?.zone || "โซนเทหลัก";

  const siteSigner = resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const engineerSigner =
    cleanOpsSignerName(ap3?.approver) ||
    resolveGroup4TeamName(data, "ENGINEER") ||
    resolveGroup4TeamName(data, "PM");

  const isAp2Passed =
    ap2 && ["PASSED", "APPROVED"].includes(ap2.status);
  const isAp3Passed =
    ap3 && ["PASSED", "APPROVED"].includes(ap3.status);

  const specimenRows = [
    {
      setLabel: "ชุดที่ 1 (Transfer / 3 วัน)",
      ageText: "3 วัน (72 ชม.)",
      dateText: "......../......../........",
      specText:
        ap3?.standardRef
          ? `f'ci ≥ 70–75% f'c (${ap3.standardRef})`
          : "f'ci ≥ 70–75% f'c ตามแบบ",
      resultText: ap3?.testResult ? `อ้างอิง ${ap3.testResult}` : "ผลแล็บ: ............ ksc",
      status: ap3?.status || "UNDER_REVIEW",
      statusLabel: ap3?.statusLabel || "รอผลทดสอบ",
    },
    {
      setLabel: "ชุดที่ 2 (ตรวจสอบ / 7 วัน)",
      ageText: "7 วัน",
      dateText: "......../......../........",
      specText: "≥ 85% f'c (ตรวจสอบแนวโน้มกำลัง)",
      resultText: "ผลแล็บ: ............ ksc",
      status: "PENDING",
      statusLabel: "รอครบอายุ",
    },
    {
      setLabel: "ชุดที่ 3 (ออกแบบ / 28 วัน)",
      ageText: "28 วัน",
      dateText: "......../......../........",
      specText: "≥ 100% f'c (Design Strength)",
      resultText: "ผลแล็บ: ............ ksc",
      status: "PENDING",
      statusLabel: "รอครบอายุ",
    },
  ];

  return (
    <PccDocumentLayout
      docCodeLabel={`แบบฟอร์มมาตรฐาน (${def.code})`}
      docNumber={`FM-PT-AP3-${data.project.code}`}
      revision="01"
      createdAtText={ap3?.updatedAtText || ap2?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกการเทคอนกรีต การตรวจสอบ Slump และการเก็บตัวอย่างลูกปูนเพื่อพิจารณากำลังอัดก่อนดึงลวด (PT-AP3)"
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
          roleLabel: "วิศวกรหน้างาน / ทีม PT เฝ้าระวัง",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมงาน PT",
          name: engineerSigner,
          dateText: ap3?.updatedShortText,
        },
        {
          roleLabel: "ผู้แทนผู้ว่าจ้าง / ที่ปรึกษา",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "จุดอนุมัติก่อนเท (PT-AP2)",
            value: ap2 ? ap2.statusLabel : "รอยืนยัน PT-AP2",
            sub: ap2?.unlockedAction || "ยืนยันส่งคอนกรีต / เท",
            tone: isAp2Passed ? "green" : "amber",
          },
          {
            label: "โซนเท / ชุดงาน PT",
            value: pourZone,
            sub: primaryWp
              ? `${primaryWp.code} · ${formatDocNumber(primaryWp.targetQty, 0)} ${primaryWp.unit}`
              : undefined,
            tone: "blue",
          },
          {
            label: "กำลังอัดก่อนดึงลวด (PT-AP3)",
            value: ap3 ? ap3.statusLabel : "รอผลทดสอบ",
            sub: ap3?.testResult
              ? `${ap3.testResult} · ${ap3.standardRef || "SPEC-PT"}`
              : "f'ci ≥ 70–75% f'c",
            tone: isAp3Passed ? "green" : "amber",
          },
          {
            label: "แบบก่อสร้างอ้างอิง",
            value: latestDrawing
              ? `${latestDrawing.code} (Rev.${latestDrawing.revision})`
              : "ตามแบบโครงสร้าง PT",
            sub: latestDrawing?.title,
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลโซนเทคอนกรีต ส่วนผสม และเกณฑ์ตรวจรับ" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดพื้นที่และคอนกรีตผสมเสร็จ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>โซนเทคอนกรีต (Pour Zone)</dt>
                <dd>{pourZone}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ชุดงาน / แบบก่อสร้าง</dt>
                <dd>
                  {primaryWp ? primaryWp.code : "—"}
                  {latestDrawing ? ` · ${latestDrawing.code}` : ""}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>กำลังอัดคอนกรีต / Mix</dt>
                <dd>{ap3?.standardRef || "ตาม Spec โครงการ"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ค่า Slump เป้าหมาย</dt>
                <dd>10 ± 2.5 ซม. (หรือตาม Mix Design)</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>สถานะ Gate ควบคุมและเงื่อนไขเฝ้าระวัง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ผลอนุมัติก่อนเท (PT-AP2)</dt>
                <dd>
                  <span
                    className={`pcc-pill ${opsStatusToneClass(ap2?.status || "PENDING")}`}
                  >
                    {ap2?.statusLabel || "รอพิจารณา"}
                  </span>
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลกำลังอัด (PT-AP3)</dt>
                <dd>
                  <span
                    className={`pcc-pill ${opsStatusToneClass(ap3?.status || "UNDER_REVIEW")}`}
                  >
                    {ap3?.statusLabel || "รอผลทดสอบ"}
                  </span>
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เลขที่ผลทดสอบ / Lab Ref</dt>
                <dd>{ap3?.testResult || "รอผลทดสอบกำลังอัด 3 วัน"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ข้อควรระวังหน้างาน</dt>
                <dd>ห้ามจี้กระทบแนวท่อ Duct และจุดยึดสมอ</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. บันทึกการจัดส่งและการเทคอนกรีตรายคันรถ (Concrete Delivery & Pour Log)"
        meta="แบบฟอร์มบันทึกหน้างาน"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "7%" }} className="is-center">
                  คันที่
                </th>
                <th style={{ width: "19%" }}>เลขที่ใบส่ง / Batch No.</th>
                <th style={{ width: "18%" }} className="is-center">
                  เวลาผสม / ถึงไซต์
                </th>
                <th style={{ width: "18%" }} className="is-center">
                  เวลาเริ่ม – จบเท
                </th>
                <th style={{ width: "12%" }} className="is-right">
                  ปริมาณ (ลบ.ม.)
                </th>
                <th style={{ width: "10%" }} className="is-center">
                  Slump (ซม.)
                </th>
                <th style={{ width: "16%" }}>เก็บลูกปูน / หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              {POUR_TRUCK_SLOTS.map((slot) => (
                <tr key={slot}>
                  <td className="is-center pcc-td-muted">{slot}</td>
                  <td className="pcc-td-muted">DN-........................</td>
                  <td className="is-center pcc-td-muted">......:...... / ......:......</td>
                  <td className="is-center pcc-td-muted">......:...... – ......:......</td>
                  <td className="is-right pcc-td-muted">............</td>
                  <td className="is-center pcc-td-muted">..........</td>
                  <td className="pcc-td-muted">
                    {slot === 1 ? "เก็บตัวอย่างชุด A" : "........................"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="3. บันทึกการเก็บตัวอย่างลูกปูนและเกณฑ์ปลดล็อก PT-AP3 (Concrete Strength Release)"
        meta={ap3?.testResult || "Cylinder / Cube Test"}
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "17%" }}>ชุดตัวอย่างทดสอบ</th>
                <th style={{ width: "13%" }} className="is-center">
                  อายุบ่ม
                </th>
                <th style={{ width: "16%" }} className="is-center">
                  วันที่ทดสอบ
                </th>
                <th style={{ width: "22%" }}>เกณฑ์ตาม Specification</th>
                <th style={{ width: "18%" }}>ผลทดสอบ / เลขแล็บ</th>
                <th style={{ width: "14%" }} className="is-center">
                  สถานะผล
                </th>
              </tr>
            </thead>
            <tbody>
              {specimenRows.map((row) => (
                <tr key={row.setLabel}>
                  <td className="pcc-cell-title">{row.setLabel}</td>
                  <td className="is-center">{row.ageText}</td>
                  <td className="is-center pcc-td-muted">{row.dateText}</td>
                  <td>{row.specText}</td>
                  <td>{row.resultText}</td>
                  <td className="is-center">
                    <span className={`pcc-pill ${opsStatusToneClass(row.status)}`}>
                      {row.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดควบคุมการเทคอนกรีตพื้น PT (Hold Point PT-AP2 / PT-AP3):"
        items={[
          "ต้องได้รับอนุมัติจุด PT-AP2 (FM-PTC-PRD-07) เรียบร้อยก่อนสั่งคอนกรีตเข้าเท และจัดทีม PT เฝ้าระวังแนวท่อ Duct ตลอดเวลาเท",
          "ห้ามนำแม่แรงเข้าดึงลวดอัดแรงจนกว่าผลทดสอบกำลังอัดลูกปูน (Transfer Strength) จะผ่านเกณฑ์และได้รับอนุมัติ PT-AP3",
        ]}
      />
    </PccDocumentLayout>
  );
}
