import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP7_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group7DocumentData } from "@/lib/pdf/group7-data";
import {
  handoverStatusToneClass,
  isHandoverItemReady,
  resolveGroup7TeamName,
} from "./group7-helpers";

interface FinalPunchListDocProps {
  data: Group7DocumentData;
}

export function FinalPunchListDoc({ data }: FinalPunchListDocProps) {
  const def = GROUP7_DOCUMENTS["final-punch-list"];
  const { project } = data;

  const totalItems = data.handoverItems.length;
  const readyItems = data.handoverItems.filter((h) =>
    isHandoverItemReady(h.status)
  ).length;
  const pendingItems = totalItems - readyItems;
  const openNcrs = data.ncrs.filter((n) => n.status !== "CLOSED");
  const pendingIrs = data.inspections.filter(
    (i) => !["APPROVED", "PASSED"].includes(i.status)
  );
  const readinessPct =
    totalItems > 0 ? Math.round((readyItems / totalItems) * 100) : 0;

  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");
  const siteSigner = resolveGroup7TeamName(data, "SITE_ENGINEER");
  const engineerSigner = resolveGroup7TeamName(data, "ENGINEER");
  const pmSigner = resolveGroup7TeamName(data, "PM");

  const docNumber = `HND-PUNCH-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบตรวจ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ตรวจสอบความพร้อมทุกด้านก่อนส่งมอบงานติดตั้ง และติดตามรายการเก็บงาน (Punch List & NCR)"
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
          roleLabel: "วิศวกร QA/QC ผู้ตรวจงานสุดท้าย",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรหน้างานผู้เก็บงานแก้ไข",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรโครงการ / ผู้ตรวจแบบ",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ / ที่ปรึกษา",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "หัวข้อตรวจพร้อมส่งมอบ",
            value: formatDocNumber(totalItems, 0),
            unit: "รายการ",
            sub: `ความพร้อมส่งมอบ ${readinessPct}%`,
            tone: "blue",
          },
          {
            label: "หัวข้อที่ผ่าน / พร้อมส่งมอบ",
            value: formatDocNumber(readyItems, 0),
            unit: "รายการ",
            sub: readyItems === totalItems && totalItems > 0 ? "พร้อมออกใบส่งมอบ" : "ต้องดำเนินการให้ครบ 100%",
            tone: readyItems === totalItems && totalItems > 0 ? "green" : "slate",
          },
          {
            label: "หัวข้อรอตรวจ / ค้างดำเนินการ",
            value: formatDocNumber(pendingItems, 0),
            unit: "รายการ",
            sub: "ต้องปิดงานค้างก่อนส่งมอบ",
            tone: pendingItems > 0 ? "amber" : "green",
          },
          {
            label: "Punch List / NCR ค้างปิด",
            value: formatDocNumber(openNcrs.length + pendingIrs.length, 0),
            unit: "รายการ",
            sub: `NCR ${openNcrs.length} · IR รอตรวจ ${pendingIrs.length}`,
            tone: openNcrs.length + pendingIrs.length > 0 ? "red" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. รายการตรวจความพร้อมก่อนส่งมอบงาน (Final Inspection Checklist)"
        meta={`${data.handoverItems.length} หัวข้อหลัก`}
        keepTogether={data.handoverItems.length <= 8}
      >
        {data.handoverItems.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "28%" }}>หัวข้อตรวจรับความพร้อม</th>
                  <th style={{ width: "17%" }}>ผู้รับผิดชอบ</th>
                  <th style={{ width: "34%" }}>รายละเอียด / เอกสารประกอบ</th>
                  <th style={{ width: "16%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.handoverItems.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td className="pcc-cell-title">{row.title}</td>
                    <td>{row.ownerRole}</td>
                    <td>{row.notes || "—"}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${handoverStatusToneClass(
                          row.statusTone,
                          row.status
                        )}`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีรายการตรวจความพร้อมส่งมอบในโครงการนี้
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. รายการเก็บงาน (Punch List) และ NCR / IR ที่ต้องปิดก่อนส่งมอบ"
        meta={`พบ ${openNcrs.length + pendingIrs.length} รายการ`}
        keepTogether
      >
        {openNcrs.length > 0 || pendingIrs.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "14%" }}>เลขที่เอกสาร</th>
                  <th style={{ width: "33%" }}>รายการเก็บงาน / ข้อบกพร่อง</th>
                  <th style={{ width: "20%" }}>พื้นที่ / ผู้รับผิดชอบ</th>
                  <th style={{ width: "14%" }} className="is-center">
                    กำหนดเสร็จ
                  </th>
                  <th style={{ width: "14%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {openNcrs.map((n, idx) => (
                  <tr key={n.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-red">{n.code}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{n.description}</div>
                      <div className="pcc-cell-sub">ระดับ: {n.severity}</div>
                    </td>
                    <td>
                      {n.location} · {n.assignedTo}
                    </td>
                    <td className="is-center">{n.dueDateText}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-red">
                        {n.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
                {pendingIrs.map((ir, idx) => (
                  <tr key={ir.id}>
                    <td className="is-center">{openNcrs.length + idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-amber">
                        {ir.inspectionNo}
                      </span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">ตรวจซ้ำงาน QC · {ir.scope}</div>
                      {ir.ncrCode && (
                        <div className="pcc-cell-sub">เชื่อมโยง {ir.ncrCode}</div>
                      )}
                    </td>
                    <td>{ir.inspector}</td>
                    <td className="is-center">{ir.updatedAtText}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-amber">
                        {ir.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ไม่พบรายการเก็บงาน (Punch List) หรือ NCR ค้างแก้ไข — พร้อมเข้าสู่ขั้นตอนส่งมอบ
          </div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="หลักเกณฑ์การอนุมัติส่งมอบงานสุดท้าย:"
        items={[
          "ต้องปิดรายการข้อบกพร่อง NCR (status = CLOSED) และผ่านใบตรวจ IR ครบทุกขอบเขตก่อนออกใบส่งมอบงาน (DOC-HND-03)",
          "รายการด้านบัญชี การคืนวัสดุ/ค้ำยัน และการสรุปปิดโครงการแยกติดตามต่อในกลุ่มเอกสารปิดบัญชีภายใน (DOC-CLS-01)",
        ]}
      />
    </PccDocumentLayout>
  );
}
