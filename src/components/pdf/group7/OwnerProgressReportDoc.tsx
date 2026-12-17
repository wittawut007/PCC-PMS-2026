import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
  PccPhotoGrid,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP7_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group7DocumentData } from "@/lib/pdf/group7-data";
import { resolveGroup7TeamName } from "./group7-helpers";

interface OwnerProgressReportDocProps {
  data: Group7DocumentData;
}

/**
 * DOC-RPT-02 Owner Progress Report (Formal External Header).
 * STRICTLY omits all internal budgets, actual costs, commitments, margins, and currency values.
 */
export function OwnerProgressReportDoc({ data }: OwnerProgressReportDocProps) {
  const def = GROUP7_DOCUMENTS["owner-progress"];
  const { project } = data;

  const pmSigner = resolveGroup7TeamName(data, "PM");
  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");

  const passedGates = data.gates.filter((g) =>
    ["PASSED", "APPROVED"].includes(g.status)
  ).length;
  const approvedIrs = data.inspections.filter((i) =>
    ["APPROVED", "PASSED"].includes(i.status)
  ).length;

  const docNumber = `RPT-OWN-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่รายงาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={data.latestPublication?.publishedAtText || project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="รายงานสรุปผลความก้าวหน้าเฉพาะส่วนที่ผ่านการตรวจสอบคุณภาพ (QC Verified) กำหนดส่งมอบ และภาพถ่ายหน้างาน"
      projectContext={{
        code: project.code,
        name: project.name,
        workType: project.workType,
        workTypeLabel: project.workTypeLabel,
        clientName: project.clientName,
        contractNo: project.contractNo,
        siteAddress: project.siteAddress,
      }}
      signatures={[
        {
          roleLabel: "ผู้จัดการโครงการ (PCC POST-TENSION)",
          name: pmSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC ผู้รับรองผลตรวจ",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้แทนผู้ว่าจ้าง / ที่ปรึกษาโครงการ",
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ความก้าวหน้าผ่าน QC รวม",
            value: `${data.overallQcPct}%`,
            sub: "คิดเฉพาะขั้นตอนที่ผ่านการตรวจรับรอง QC",
            tone: "green",
          },
          {
            label: "ชุดงานในขอบเขตสัญญา",
            value: formatDocNumber(data.workPackages.length, 0),
            unit: "ชุดงาน",
            sub: `กำหนดแล้วเสร็จเป้าหมาย ${project.targetEndDateText}`,
            tone: "blue",
          },
          {
            label: "ขั้นตอนที่ผ่านตรวจ QC",
            value: `${data.totalQcTasks} / ${data.totalInstallTasks}`,
            unit: "ขั้นตอน",
            sub: `ใบตรวจ IR ผ่านแล้ว ${approvedIrs} ฉบับ`,
            tone: "green",
          },
          {
            label: "จุดอนุมัติคุณภาพ (Gate)",
            value:
              data.gates.length > 0
                ? `${passedGates} / ${data.gates.length}`
                : `${approvedIrs} IR`,
            unit: data.gates.length > 0 ? "จุด" : "ฉบับ",
            sub:
              data.gates.length > 0
                ? "ความก้าวหน้าตามจุดตรวจ Hold Point"
                : "ตรวจรับรองตามใบตรวจ IR",
            tone: "slate",
          },
        ]}
      />

      <PccDocSection
        title="1. ความก้าวหน้ารายชุดงาน (เฉพาะผลงานที่ผ่านการตรวจ QC)"
        meta={`ทั้งหมด ${data.workPackages.length} ชุดงาน`}
        keepTogether={data.workPackages.length <= 6}
      >
        {data.workPackages.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "13%" }}>รหัส</th>
                  <th style={{ width: "33%" }}>ขอบเขตงาน / พื้นที่ติดตั้ง</th>
                  <th style={{ width: "16%" }} className="is-right">
                    ปริมาณเป้าหมาย
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    ผ่าน QC
                  </th>
                  <th style={{ width: "18%" }} className="is-center">
                    กำหนดส่งมอบ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.workPackages.map((wp, idx) => (
                  <tr key={wp.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{wp.code}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{wp.name}</div>
                      <div className="pcc-cell-sub">โซนติดตั้ง: {wp.zone}</div>
                    </td>
                    <td className="is-right">
                      {formatDocNumber(wp.target, 0)} {wp.unit}
                    </td>
                    <td
                      className="is-right"
                      style={{ color: "#16a34a", fontWeight: 700 }}
                    >
                      {wp.qcPct}%
                    </td>
                    <td className="is-center">{wp.plannedEndText}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="is-right">
                    ความก้าวหน้าผ่าน QC ถ่วงน้ำหนักรวมทั้งโครงการ
                  </td>
                  <td className="is-right" style={{ color: "#16a34a" }}>
                    {data.overallQcPct}%
                  </td>
                  <td className="is-center">{project.targetEndDateText}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีข้อมูลชุดงานในโครงการนี้</div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. สรุปกำหนดการส่งมอบและการรับรองคุณภาพ"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>กำหนดการและสถานะการเผยแพร่</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เป้าหมายส่งมอบงานหลัก</dt>
                <dd>{project.targetEndDateText}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>รอบเผยแพร่ล่าสุด</dt>
                <dd>
                  {data.latestPublication
                    ? `${data.latestPublication.title} (${data.latestPublication.publishedAtText})`
                    : "สรุปข้อมูลปัจจุบันจากระบบคุณภาพ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานที่ปฏิบัติงาน</dt>
                <dd>{project.siteAddress}</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>สถานะเอกสารและตรวจคุณภาพ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>แบบก่อสร้างอ้างอิง</dt>
                <dd>
                  {data.drawings[0]
                    ? `${data.drawings[0].code} (Rev.${data.drawings[0].revision})`
                    : "ตามแบบก่อสร้างสัญญา"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ใบตรวจคุณภาพ (IR)</dt>
                <dd>
                  ผ่าน QC {approvedIrs} จากทั้งหมด {data.inspections.length} ฉบับ
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ข้อแนะนำการเผยแพร่</dt>
                <dd>แสดงเฉพาะผลงานที่ตรวจรับรองคุณภาพแล้ว</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="3. ภาพถ่ายความก้าวหน้างานติดตั้งที่คัดเลือก"
        meta={`จำนวน ${data.progressPhotos.length} รายการ`}
        keepTogether={data.progressPhotos.length <= 6}
      >
        <PccPhotoGrid
          items={data.progressPhotos}
          emptyText="ยังไม่มีภาพถ่ายความก้าวหน้าที่คัดเลือกเผยแพร่สำหรับรายงานฉบับนี้"
        />
      </PccDocSection>

      <PccNoteBox
        title="คำชี้แจงรายงานสำหรับผู้ว่าจ้าง:"
        items={[
          "เปอร์เซ็นต์ความก้าวหน้าในรายงานฉบับนี้คำนวณจากเฉพาะขั้นตอนงานที่ผ่านการตรวจรับรองคุณภาพ (QC Verified) แล้วเท่านั้น",
          "เอกสารฉบับนี้จัดทำเพื่อรายงานความก้าวหน้าทางวิศวกรรมและแผนส่งมอบแก่ผู้ว่าจ้างและที่ปรึกษาโครงการ",
        ]}
      />
    </PccDocumentLayout>
  );
}
