import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP7_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group7DocumentData } from "@/lib/pdf/group7-data";
import { resolveGroup7TeamName } from "./group7-helpers";

interface HandoverDossierDocProps {
  data: Group7DocumentData;
}

export function HandoverDossierDoc({ data }: HandoverDossierDocProps) {
  const def = GROUP7_DOCUMENTS["handover-dossier"];
  const { project } = data;

  const engineerSigner = resolveGroup7TeamName(data, "ENGINEER");
  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");
  const pmSigner = resolveGroup7TeamName(data, "PM");

  const closedNcrCount = data.ncrs.filter((n) => n.status === "CLOSED").length;
  const openNcrCount = data.ncrs.length - closedNcrCount;
  const approvedIrCount = data.inspections.filter((i) =>
    ["APPROVED", "PASSED"].includes(i.status)
  ).length;
  const passedGateCount = data.gates.filter((g) =>
    ["PASSED", "APPROVED"].includes(g.status)
  ).length;

  const dossierSections = [
    {
      code: "หมวด 1",
      title: "แบบก่อสร้างและแบบสร้างจริง (Shop & As-Built Drawings)",
      detail:
        data.drawings.length > 0
          ? data.drawings.map((d) => `${d.code} (Rev.${d.revision})`).join(", ")
          : "แบบก่อสร้างอนุมัติใช้งานตามสัญญา",
      count: `${formatDocNumber(data.drawings.length, 0)} ฉบับ`,
      ready: data.drawings.length > 0,
    },
    {
      code: "หมวด 2",
      title: "ใบรับรองวัสดุต้นทางและผลทดสอบโรงงาน (Mill Cert & Factory QC)",
      detail: "ทะเบียนตรวจปล่อยชิ้นส่วนสำเร็จรูปและใบรับรองคุณภาพเหล็ก/คอนกรีต (DOC-PRD-02)",
      count: "1 ทะเบียน",
      ready: true,
    },
    {
      code: "หมวด 3",
      title: "รายงานตรวจสอบคุณภาพงานติดตั้ง (IR / Checklists)",
      detail:
        data.inspections.length > 0
          ? `ผ่าน QC ${approvedIrCount} จากทั้งหมด ${data.inspections.length} ฉบับ`
          : "รอลงบันทึกใบตรวจคุณภาพ IR",
      count: `${formatDocNumber(data.inspections.length, 0)} ฉบับ`,
      ready: data.inspections.length > 0 && approvedIrCount === data.inspections.length,
    },
    {
      code: "หมวด 4",
      title: "ใบรับรองจุดอนุมัติทางวิศวกรรม (Approval Gates AP1–AP7)",
      detail:
        data.gates.length > 0
          ? `ผ่านอนุมัติ ${passedGateCount} / ${data.gates.length} จุด (รวมผล Lab & Stressing)`
          : "ควบคุมด้วยระบบใบตรวจ IR",
      count: data.gates.length > 0 ? `${data.gates.length} จุด` : "ตามแผน",
      ready: data.gates.length === 0 || passedGateCount === data.gates.length,
    },
    {
      code: "หมวด 5",
      title: "ทะเบียนปิดข้อบกพร่องและการแก้ไข (Closed NCR Register)",
      detail:
        data.ncrs.length > 0
          ? `ปิดแล้ว ${closedNcrCount} / ค้าง ${openNcrCount} รายการ`
          : "ไม่มีข้อบกพร่อง NCR ในโครงการ",
      count: `${formatDocNumber(data.ncrs.length, 0)} รายการ`,
      ready: openNcrCount === 0,
    },
    {
      code: "หมวด 6",
      title: "ใบตรวจรับสุดท้าย คู่มือบำรุงรักษา และใบส่งมอบงาน",
      detail: "Punch List (DOC-HND-01), ใบส่งมอบงาน (DOC-HND-03) และคู่มือการรับประกัน",
      count: `${formatDocNumber(data.handoverItems.length, 0)} หัวข้อ`,
      ready: false,
    },
  ];

  const docNumber = `DOS-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่สารบัญ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="หน้าปกและสารบัญแฟ้มเอกสารรับรองคุณภาพงานก่อสร้าง (QA/QC Handover Dossier) สำหรับส่งมอบผู้ว่าจ้าง"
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
          roleLabel: "วิศวกรผู้จัดทำ As-Built / Document Control",
          name: engineerSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC ผู้ตรวจความครบถ้วน",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ / ผู้ส่งมอบแฟ้ม",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "ชุดแบบก่อสร้าง / As-Built",
            value: `${formatDocNumber(data.drawings.length, 0)} ฉบับ`,
            sub: data.drawings[0] ? `ล่าสุด ${data.drawings[0].code} Rev.${data.drawings[0].revision}` : undefined,
            tone: "blue",
          },
          {
            label: "ใบตรวจคุณภาพ IR",
            value: `${approvedIrCount} / ${data.inspections.length} ฉบับ`,
            sub: "ผ่านเกณฑ์ตรวจคุณภาพ",
            tone: approvedIrCount === data.inspections.length && data.inspections.length > 0 ? "green" : "amber",
          },
          {
            label: "สถานะ NCR ทั้งหมด",
            value: `${closedNcrCount} ปิด / ${openNcrCount} ค้าง`,
            sub: openNcrCount > 0 ? "รอปิด NCR เพื่อรวมเข้าเล่ม" : "ไม่มี NCR ค้าง",
            tone: openNcrCount > 0 ? "red" : "green",
          },
          {
            label: "ความก้าวหน้าผ่าน QC",
            value: `${data.overallQcPct}%`,
            sub: `${data.workPackages.length} ชุดงานในขอบเขต`,
            tone: "green",
          },
        ]}
      />

      <PccDocSection
        title="1. สารบัญโครงสร้างแฟ้มเอกสารส่งมอบงานคุณภาพ (Dossier Table of Contents)"
        meta="6 หมวดมาตรฐาน"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "8%" }} className="is-center">
                  หมวด
                </th>
                <th style={{ width: "32%" }}>หัวข้อแฟ้มเอกสารคุณภาพ</th>
                <th style={{ width: "36%" }}>รายละเอียดเอกสารประกอบในแฟ้ม</th>
                <th style={{ width: "10%" }} className="is-center">
                  จำนวน
                </th>
                <th style={{ width: "14%" }} className="is-center">
                  สถานะแฟ้ม
                </th>
              </tr>
            </thead>
            <tbody>
              {dossierSections.map((sec) => (
                <tr key={sec.code}>
                  <td className="is-center">
                    <span className="pcc-pill pcc-pill-blue">{sec.code}</span>
                  </td>
                  <td className="pcc-cell-title">{sec.title}</td>
                  <td>{sec.detail}</td>
                  <td className="is-center">{sec.count}</td>
                  <td className="is-center">
                    <span
                      className={`pcc-pill ${
                        sec.ready ? "pcc-pill-green" : "pcc-pill-amber"
                      }`}
                    >
                      {sec.ready ? "✓ พร้อมส่งมอบ" : "กำลังรวบรวม"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ทะเบียนอ้างอิงแบบก่อสร้าง ใบตรวจ IR และ NCR ประจำแฟ้ม"
        meta={`รวม ${data.drawings.length + data.inspections.length + data.ncrs.length} เอกสาร`}
        keepTogether={data.drawings.length + data.inspections.length + data.ncrs.length <= 8}
      >
        {data.drawings.length > 0 || data.inspections.length > 0 || data.ncrs.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "14%" }}>รหัสเอกสาร</th>
                  <th style={{ width: "34%" }}>ชื่อเอกสาร / ขอบเขต</th>
                  <th style={{ width: "12%" }} className="is-center">
                    Revision
                  </th>
                  <th style={{ width: "18%" }}>ผู้อนุมัติ / ผู้ตรวจ</th>
                  <th style={{ width: "16%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.drawings.map((d, idx) => (
                  <tr key={d.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{d.code}</span>
                    </td>
                    <td className="pcc-cell-title">{d.title}</td>
                    <td className="is-center">Rev.{d.revision}</td>
                    <td>{d.approvedBy || "วิศวกรโครงการ"}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-green">อนุมัติแล้ว</span>
                    </td>
                  </tr>
                ))}
                {data.inspections.map((ir, idx) => (
                  <tr key={ir.id}>
                    <td className="is-center">{data.drawings.length + idx + 1}</td>
                    <td>{ir.inspectionNo}</td>
                    <td>{ir.scope}</td>
                    <td className="is-center">—</td>
                    <td>{ir.inspector}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          ["APPROVED", "PASSED"].includes(ir.status)
                            ? "pcc-pill-green"
                            : "pcc-pill-amber"
                        }`}
                      >
                        {ir.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
                {data.ncrs.map((n, idx) => (
                  <tr key={n.id}>
                    <td className="is-center">
                      {data.drawings.length + data.inspections.length + idx + 1}
                    </td>
                    <td>{n.code}</td>
                    <td>{n.description}</td>
                    <td className="is-center">—</td>
                    <td>{n.assignedTo}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          n.status === "CLOSED" ? "pcc-pill-green" : "pcc-pill-red"
                        }`}
                      >
                        {n.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีเอกสารอ้างอิงในแฟ้ม</div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="คำแนะนำการจัดทำแฟ้มส่งมอบงานคุณภาพ (QA/QC Dossier):"
        items={[
          "แฟ้มส่งมอบฉบับสมบูรณ์ต้องประกอบด้วยแบบ As-Built ที่ลงนามรับรองแล้ว ใบรับรอง Mill Cert ผลทดสอบกำลังคอนกรีต/Stressing และรายการ NCR ที่ปิดครบทั้งหมด",
          "สารบัญฉบับนี้ใช้เป็นหน้าปกรวมเมื่อส่งมอบเอกสารชุดจริงหรือ PDF ให้แก่ผู้ว่าจ้างและที่ปรึกษาโครงการ",
        ]}
      />
    </PccDocumentLayout>
  );
}
