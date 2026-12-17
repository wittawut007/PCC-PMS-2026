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

interface PtGroutingRecordDocProps {
  data: Group4DocumentData;
}

const GROUT_DUCT_SLOTS = [1, 2, 3, 4, 5, 6] as const;

export function PtGroutingRecordDoc({ data }: PtGroutingRecordDocProps) {
  const def = GROUP4_DOCUMENTS["pt-grouting-record"];
  const ap5 = findGroup4Gate(data.gates, "AP5");
  const ap6 = findGroup4Gate(data.gates, "AP6");
  const latestDrawing = data.drawings[0] ?? null;
  const primaryWp = data.workPackages[0] ?? null;
  const pourZone =
    ap6?.pourZone || ap5?.pourZone || primaryWp?.zone || "โซนหลัก";

  const siteSigner = resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const engineerSigner =
    cleanOpsSignerName(ap6?.approver) ||
    resolveGroup4TeamName(data, "ENGINEER") ||
    resolveGroup4TeamName(data, "PM");

  const isAp6Passed =
    ap6 && ["PASSED", "APPROVED"].includes(ap6.status);

  return (
    <PccDocumentLayout
      docCodeLabel={`แบบฟอร์มมาตรฐาน (${def.code})`}
      docNumber={`FM-PT-AP6-${data.project.code}`}
      revision="01"
      createdAtText={ap6?.updatedAtText || ap5?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกสัดส่วนผสมน้ำปูนเกร้าท์ การทดสอบความเหลว (Fluidity) ค่า Bleed และผลการอัดน้ำปูนรายท่อ (PT-AP6)"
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
          roleLabel: "หัวหน้าชุดอัดเกร้าท์ / วิศวกรหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมงาน PT",
          name: engineerSigner,
          dateText: ap6?.updatedShortText,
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
            label: "สถานะจุดอนุมัติเกร้าท์ (PT-AP6)",
            value: ap6 ? ap6.statusLabel : "รอดำเนินการอัดเกร้าท์",
            sub: ap6?.unlockedAction || "ตัดปลาย / อุดหัวสมอตามวิธี",
            tone: isAp6Passed ? "green" : "amber",
          },
          {
            label: "เงื่อนไขก่อนเกร้าท์ (PT-AP5)",
            value: ap5 ? ap5.statusLabel : "ต้องผ่าน AP5 ก่อน",
            sub: ap5?.notes || "รับรองผล Stressing ครบถ้วน",
            tone: ap5?.status === "PASSED" ? "green" : "amber",
          },
          {
            label: "โซนอัดน้ำปูน / ชุดงาน",
            value: pourZone,
            sub: primaryWp
              ? `${primaryWp.code} · ${formatDocNumber(primaryWp.targetQty, 0)} ${primaryWp.unit}`
              : undefined,
            tone: "blue",
          },
          {
            label: "เกณฑ์ Bleeding มาตรฐาน",
            value: "Bleed ≤ 2.0 %",
            sub: latestDrawing
              ? `${latestDrawing.code} Rev.${latestDrawing.revision}`
              : "ตรวจไหลออกช่อง Vent ทุกแนวท่อ",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลส่วนผสมน้ำปูนเกร้าท์และการทดสอบคุณสมบัติ" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>สัดส่วนผสมและวัสดุอัดน้ำปูน (Grout Mix)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ปูนซีเมนต์ปอร์ตแลนด์ Type I</dt>
                <dd>............ กก. / ถุง (ตาม Specification)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>อัตราส่วนน้ำต่อปูน (W/C Ratio)</dt>
                <dd>ไม่เกิน 0.40 – 0.45 (น้ำ ............ ลิตร/ถุง)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สารผสมเพิ่มลดน้ำ/กันหดตัว</dt>
                <dd>Non-shrink Grout Admixture (ตามสูตรอนุมัติ)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>แบบก่อสร้างอ้างอิง</dt>
                <dd>
                  {latestDrawing
                    ? `${latestDrawing.code} · Rev.${latestDrawing.revision}`
                    : "ตาม Shop Drawing PT"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>ผลทดสอบคุณสมบัติและจุดอนุมัติ Gate</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>Fluidity (Flow Cone Test)</dt>
                <dd>.......... วินาที (เกณฑ์ 11 – 30 วินาที)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>Bleeding Test (ที่ 3 ชม.)</dt>
                <dd>.......... % (เกณฑ์มาตรฐาน ≤ 2.0%)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานะจุดอนุมัติ PT-AP5</dt>
                <dd>
                  <span
                    className={`pcc-pill ${opsStatusToneClass(ap5?.status || "NOT_STARTED")}`}
                  >
                    {ap5?.statusLabel || "รอผล AP5"}
                  </span>
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานะจุดอนุมัติ PT-AP6</dt>
                <dd>
                  <span
                    className={`pcc-pill ${opsStatusToneClass(ap6?.status || "NOT_STARTED")}`}
                  >
                    {ap6?.statusLabel || "รอผล AP6"}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. บันทึกการอัดน้ำปูนเกร้าท์รายแนวท่อและผลตรวจช่อง Vent (Grouting Log)"
        meta="ตรวจสอบทุกแนวท่อ Duct"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "15%" }}>Tendon / Duct ID</th>
                <th style={{ width: "16%" }} className="is-center">
                  เวลาเริ่ม – จบ
                </th>
                <th style={{ width: "14%" }} className="is-right">
                  แรงดัน (Bar)
                </th>
                <th style={{ width: "14%" }} className="is-right">
                  ปริมาณ (ลิตร)
                </th>
                <th style={{ width: "21%" }}>การไหลออกช่อง Vent</th>
                <th style={{ width: "14%" }} className="is-center">
                  ผลตรวจ
                </th>
              </tr>
            </thead>
            <tbody>
              {GROUT_DUCT_SLOTS.map((slot) => (
                <tr key={slot}>
                  <td className="is-center pcc-td-muted">{slot}</td>
                  <td className="pcc-cell-title">
                    TD-{String(slot).padStart(2, "0")}
                  </td>
                  <td className="is-center pcc-td-muted">
                    ......:...... – ......:......
                  </td>
                  <td className="is-right pcc-td-muted">............ Bar</td>
                  <td className="is-right pcc-td-muted">............ ลิตร</td>
                  <td className="pcc-td-muted">[ ] ข้นสม่ำเสมอ &nbsp; [ ] ปิดวาล์ว</td>
                  <td className="is-center pcc-td-muted">[ ] ผ่าน</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดการอัดน้ำปูนเกร้าท์และการปลดล็อกงานปลายลวด (Hold Point PT-AP6):"
        items={[
          "ต้องทดสอบน้ำปูนไหลออกสม่ำเสมอปราศจากฟองอากาศที่ปลายช่อง Vent ทุกแนวท่อก่อนปิดวาล์วรักษาแรงดัน",
          "ห้ามตัดปลายลวดและห้ามอุดโพรงหัวสมอด้วย Non-shrink Grout จนกว่าจะผ่านการรับรองทั้ง PT-AP5 และ PT-AP6 ครบถ้วน",
        ]}
      />
    </PccDocumentLayout>
  );
}
