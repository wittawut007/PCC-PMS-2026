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
  findGroup4Gate,
  opsStatusToneClass,
  resolveGroup4TeamName,
} from "./group4-helpers";

interface SurveyFoundationLogDocProps {
  data: Group4DocumentData;
}

const DEFAULT_SURVEY_POINTS: Array<{
  zone: string;
  designLevel: string;
  note: string;
}> = [
  {
    zone: "จุดอ้างอิงหลัก BM-01 / แนวเริ่มต้น",
    designLevel: "EL. ±0.000 ม. / แนวอ้างอิง",
    note: "ตรวจสอบหมุดหลักและกล้องวัดระดับก่อนวางผัง",
  },
  {
    zone: "แนววางผังหลัก ช่วงที่ 1",
    designLevel: "ตามแบบก่อสร้าง (Rev. ล่าสุด)",
    note: "ตรวจระยะห่างและแนวฉากระหว่างจุด",
  },
  {
    zone: "แนววางผังหลัก ช่วงที่ 2",
    designLevel: "ตามแบบก่อสร้าง (Rev. ล่าสุด)",
    note: "ตรวจระดับฐานราก / ความลึกเจาะ / เบ้าเสา",
  },
  {
    zone: "จุดตรวจรับระดับและระยะดิ่งสุดท้าย",
    designLevel: "ความคลาดเคลื่อนไม่เกิน ±10 มม.",
    note: "บันทึกก่อนเทคอนกรีต / ติดตั้งชิ้นส่วน",
  },
];

export function SurveyFoundationLogDoc({ data }: SurveyFoundationLogDocProps) {
  const def = GROUP4_DOCUMENTS["survey-foundation-log"];
  const primaryWp = data.workPackages[0] ?? null;
  const latestDrawing = data.drawings[0] ?? null;
  const ap1 = findGroup4Gate(data.gates, "AP1");
  const ap2 = findGroup4Gate(data.gates, "AP2");

  const doneCount = data.surveyTasks.filter(
    (t) => t.status === "DONE" || t.status === "QC_PASSED"
  ).length;
  const qcCount = data.surveyTasks.filter(
    (t) => t.status === "QC_PASSED"
  ).length;

  const siteSigner = resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const engSigner = resolveGroup4TeamName(data, "ENGINEER");

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารหน้างาน (${def.code})`}
      docNumber={`OPS-SRV-${data.project.code}`}
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกผลการสำรวจวางแนว ระดับ ฐานราก เสาเข็ม หรือเบ้ารับเสาก่อนเริ่มติดตั้งชิ้นส่วนโครงสร้าง"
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
          roleLabel: "วิศวกรสำรวจ / วิศวกรหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงการ / ผู้อนุมัติ",
          name: engSigner,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "ชุดงาน / โซนสำรวจ",
            value: primaryWp ? `${primaryWp.code} · ${primaryWp.zone}` : "พื้นที่หลัก",
            sub: primaryWp?.name,
            tone: "blue",
          },
          {
            label: "แบบก่อสร้างอ้างอิง",
            value: latestDrawing
              ? `${latestDrawing.code} (Rev.${latestDrawing.revision})`
              : "ตามแบบโครงสร้างอนุมัติ",
            sub: latestDrawing?.title,
          },
          {
            label: "ขั้นตอนสำรวจและฐานราก",
            value: `${formatDocNumber(doneCount, 0)} / ${formatDocNumber(data.surveyTasks.length, 0)} ขั้นตอน`,
            sub: `ผ่าน QC แล้ว ${qcCount} ขั้นตอน`,
            tone: doneCount === data.surveyTasks.length && data.surveyTasks.length > 0 ? "green" : "amber",
          },
          {
            label: "จุดอนุมัติวางผัง / ฐานราก",
            value: ap2 ? ap2.statusLabel : ap1 ? ap1.statusLabel : "ควบคุมตามแผน WBS",
            sub: ap2?.title || ap1?.title || "F-AP1 / F-AP2 · RW-AP1 / RW-AP2",
            tone:
              ap2?.status === "PASSED" || ap1?.status === "PASSED"
                ? "green"
                : "blue",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลอ้างอิงการวางผังและเกณฑ์ความคลาดเคลื่อน" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>แบบก่อสร้างและพื้นที่ควบคุม</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>แบบอ้างอิง</dt>
                <dd>
                  {latestDrawing
                    ? `${latestDrawing.code} · Rev.${latestDrawing.revision}`
                    : "ตามแบบก่อสร้างโครงการ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้อนุมัติแบบ</dt>
                <dd>{latestDrawing?.approvedBy || engSigner || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>พื้นที่ปฏิบัติงาน</dt>
                <dd>{primaryWp?.zone || data.project.siteAddress}</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เกณฑ์ตรวจรับงานสำรวจและฐานราก</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เกณฑ์แนวศูนย์กลางและระยะ</dt>
                <dd>ค่าเบี่ยงเบนแนว/ระยะ ≤ ±10 มม. (เทียบแบบ)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เกณฑ์ระดับและขนาดเบ้า/ฐาน</dt>
                <dd>ระดับฐานราก / ความลึกเจาะ / เสาเข็ม ตรงตาม Spec</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เงื่อนไขอนุมัติปิดทับงาน</dt>
                <dd>ต้องตรวจร่วมกับ QC และแนบภาพก่อนปิดทับ/เทปูน</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ลำดับขั้นตอนงานสำรวจ ฐานราก และจุดอนุมัติตามแผนงาน"
        meta={`${data.surveyTasks.length} ขั้นตอน`}
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "11%" }}>รหัส</th>
                <th style={{ width: "36%" }}>ขั้นตอนสำรวจ / ฐานราก / เสาเข็ม</th>
                <th style={{ width: "17%" }}>กำหนดแผน</th>
                <th style={{ width: "16%" }}>บันทึกจริง</th>
                <th style={{ width: "14%" }} className="is-center">
                  สถานะ
                </th>
              </tr>
            </thead>
            <tbody>
              {data.surveyTasks.map((t, idx) => (
                <tr key={t.id}>
                  <td className="is-center pcc-td-muted">{idx + 1}</td>
                  <td className="pcc-cell-title">{t.code}</td>
                  <td>
                    <div className="pcc-cell-title">{t.name}</div>
                    <div className="pcc-cell-sub">
                      {t.packageCode} · {t.packageZone}
                      {t.cleanNotes ? ` · ${t.cleanNotes}` : ""}
                    </div>
                  </td>
                  <td>{t.plannedRangeText}</td>
                  <td>{t.actualRangeText}</td>
                  <td className="is-center">
                    <span className={`pcc-pill ${opsStatusToneClass(t.status)}`}>
                      {t.statusLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="3. ตารางบันทึกค่าสำรวจพิกัด ค่าระดับ และตรวจสอบเบ้าฐานรากหน้างาน"
        meta="แบบฟอร์มตรวจวัดภาคสนาม"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "24%" }}>ตำแหน่ง / แนว / Grid</th>
                <th style={{ width: "18%" }}>ค่าระดับ/แนวตามแบบ</th>
                <th style={{ width: "16%" }}>ค่าที่ตรวจวัดจริง</th>
                <th style={{ width: "14%" }} className="is-center">
                  ค่าเบี่ยงเบน
                </th>
                <th style={{ width: "22%" }}>ผลตรวจ / หมายเหตุ</th>
              </tr>
            </thead>
            <tbody>
              {DEFAULT_SURVEY_POINTS.map((row, idx) => (
                <tr key={row.zone}>
                  <td className="is-center pcc-td-muted">{idx + 1}</td>
                  <td className="pcc-cell-title">{row.zone}</td>
                  <td>{row.designLevel}</td>
                  <td className="pcc-td-muted">............................</td>
                  <td className="is-center pcc-td-muted">± .......... มม.</td>
                  <td className="pcc-cell-sub">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="หมายเหตุงานสำรวจและฐานราก:"
        items={[
          "บันทึกการตรวจสอบแนววางผัง ค่าระดับฐานราก และความลึกหลุม/เสาเข็มต้องเสร็จสมบูรณ์ก่อนเริ่มติดตั้งชิ้นส่วนหรือเทคอนกรีต",
          "กรณีค่าเบี่ยงเบนเกินเกณฑ์ที่กำหนด ให้แจ้งวิศวกรโครงการตรวจสอบแก้ไขก่อนลงนามอนุมัติจุด Hold Point",
        ]}
      />
    </PccDocumentLayout>
  );
}
