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

interface PtStressingReportDocProps {
  data: Group4DocumentData;
}

const TENDON_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export function PtStressingReportDoc({ data }: PtStressingReportDocProps) {
  const def = GROUP4_DOCUMENTS["pt-stressing-report"];
  const ap3 = findGroup4Gate(data.gates, "AP3");
  const ap4 = findGroup4Gate(data.gates, "AP4");
  const ap5 = findGroup4Gate(data.gates, "AP5");
  const latestDrawing = data.drawings[0] ?? null;
  const primaryWp = data.workPackages[0] ?? null;
  const strandBom =
    latestDrawing?.bomItems.find((b) =>
      /pt-strand|\bpc\s*strand\b|ลวดอัดแรง/i.test(`${b.itemCode} ${b.name}`)
    ) ?? null;

  const pourZone =
    ap5?.pourZone || ap4?.pourZone || ap3?.pourZone || primaryWp?.zone || "โซนหลัก";

  const siteSigner = resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const engineerSigner =
    cleanOpsSignerName(ap5?.approver) ||
    resolveGroup4TeamName(data, "ENGINEER") ||
    resolveGroup4TeamName(data, "PM");

  const isAp5Passed =
    ap5 && ["PASSED", "APPROVED"].includes(ap5.status);

  return (
    <PccDocumentLayout
      docCodeLabel={`แบบฟอร์มมาตรฐาน (${def.code})`}
      docNumber={`FM-PT-AP5-${data.project.code}`}
      revision="01"
      createdAtText={ap5?.updatedAtText || ap4?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกรายละเอียดชุดแม่แรงสอบเทียบ แรงดึงจริง ระยะยืดลวด Elongation (±7%) และ Slip เพื่อรับรอง PT-AP5"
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
          roleLabel: "หัวหน้าชุดดึงลวด / วิศวกรหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงสร้างผู้รับรอง (กว.)",
          name: engineerSigner,
          dateText: ap5?.updatedShortText,
        },
        {
          roleLabel: "วิศวกรที่ปรึกษา / ผู้แทนผู้ว่าจ้าง",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "จุดอนุมัติผลดึงลวด (PT-AP5)",
            value: ap5 ? ap5.statusLabel : "รอดึงลวดและรับรอง",
            sub: ap5?.unlockedAction || "Grouting · ยังไม่ตัดปลาย",
            tone: isAp5Passed ? "green" : "amber",
          },
          {
            label: "กำลังอัด (AP3) & อุปกรณ์ (AP4)",
            value: `${ap3?.statusLabel || "—"}`,
            sub: `AP4: ${ap4?.statusLabel || "—"} · ${ap3?.testResult || "SPEC-PT"}`,
            tone:
              ap3?.status === "PASSED" && ap4?.status === "PASSED"
                ? "green"
                : "amber",
          },
          {
            label: "สเปกลวดอัดแรงตาม BOM",
            value: strandBom ? strandBom.itemCode : "PC Strand 12.7mm",
            sub: strandBom
              ? `${formatDocNumber(strandBom.totalQty, 0)} ${strandBom.unit} · ASTM A416`
              : "Unbonded / Bonded 7-wire ASTM A416",
            tone: "blue",
          },
          {
            label: "เกณฑ์ยอมรับ Elongation",
            value: "± 7.0 %",
            sub: `โซน ${pourZone} · เทียบทฤษฎี`,
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลอุปกรณ์ดึงลวด ใบสอบเทียบ AIT และสเปกอ้างอิง" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ชุดอุปกรณ์แม่แรงและใบสอบเทียบ (PT-AP4)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>สถานะอนุมัติอุปกรณ์ (AP4)</dt>
                <dd>
                  <span
                    className={`pcc-pill ${opsStatusToneClass(ap4?.status || "WAITING_PREV")}`}
                  >
                    {ap4?.statusLabel || "รอพิจารณา"}
                  </span>
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>Jack / Pump / Gauge</dt>
                <dd>ระบุ Serial จากทะเบียนสอบเทียบก่อนดึง</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ใบสอบเทียบ (AIT)</dt>
                <dd>แนบสมการ Gauge → Actual Load (kN)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>วันหมดอายุสอบเทียบ</dt>
                <dd>ตรวจสอบยังไม่หมดอายุ ณ วันปฏิบัติงาน</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เงื่อนไขกำลังคอนกรีตและแบบก่อสร้าง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>โซนเท / ชุดงานที่ดึงลวด</dt>
                <dd>
                  {pourZone}
                  {primaryWp ? ` (${primaryWp.code})` : ""}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>แบบอ้างอิง / Spec</dt>
                <dd>
                  {latestDrawing
                    ? `${latestDrawing.code} Rev.${latestDrawing.revision}`
                    : "ตาม Shop Drawing"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลกำลังอัดก่อนดึง (AP3)</dt>
                <dd>
                  {ap3?.testResult
                    ? `${ap3.testResult} (${ap3.statusLabel})`
                    : ap3?.statusLabel || "รอผล AP3"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>วัสดุลวด / สมอ</dt>
                <dd>
                  {strandBom
                    ? `${strandBom.name}`
                    : "PC Strand 0.5 นิ้ว + Anchor / Wedges"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ตารางบันทึกผลการดึงลวดอัดแรงรายแนวลวด (Tendon Stressing Record)"
        meta="เกณฑ์ Elongation ไม่เกิน ±7%"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "11%" }}>Tendon ID</th>
                <th style={{ width: "13%" }} className="is-center">
                  ปลายดึง / เส้น
                </th>
                <th style={{ width: "17%" }} className="is-right">
                  แรงออกแบบ / เกจเป้า
                </th>
                <th style={{ width: "17%" }} className="is-right">
                  เกจจริง / แรงจริง (kN)
                </th>
                <th style={{ width: "18%" }} className="is-right">
                  ยืดทฤษฎี / จริง (มม.)
                </th>
                <th style={{ width: "11%" }} className="is-center">
                  % ต่าง (±7%)
                </th>
                <th style={{ width: "13%" }} className="is-center">
                  Slip / ผลตรวจ
                </th>
              </tr>
            </thead>
            <tbody>
              {TENDON_SLOTS.map((slot) => (
                <tr key={slot}>
                  <td className="pcc-cell-title">TD-{String(slot).padStart(2, "0")}</td>
                  <td className="is-center pcc-td-muted">........ / .... เส้น</td>
                  <td className="is-right pcc-td-muted">........ / ........</td>
                  <td className="is-right pcc-td-muted">........ / ........</td>
                  <td className="is-right pcc-td-muted">........ / ........</td>
                  <td className="is-center pcc-td-muted">........ %</td>
                  <td className="is-center pcc-td-muted">...... มม. / [ ]</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="เงื่อนไขจุดอนุมัติวิศวกรรม (Strict Hold Point PT-AP5):"
        items={[
          "ต้องตรวจสอบค่า Calibration ของ Jack/Pump/Gauge (PT-AP4) และผลกำลังอัดคอนกรีต (PT-AP3) ว่าผ่านเกณฑ์ครบก่อนเริ่มดึงลวด",
          "ห้ามตัดปลายลวดและห้ามเริ่มอัดน้ำปูนเกร้าท์จนกว่าวิศวกรผู้มีใบอนุญาต กว. จะรับรองผลแรงดึง ระยะยืด (±7%) และ Slip ในเอกสารฉบับนี้",
        ]}
      />
    </PccDocumentLayout>
  );
}
