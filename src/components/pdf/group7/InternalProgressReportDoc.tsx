import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP7_DOCUMENTS,
  formatDocCurrency,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group7DocumentData } from "@/lib/pdf/group7-data";
import {
  handoverStatusToneClass,
  resolveGroup7TeamName,
} from "./group7-helpers";

interface InternalProgressReportDocProps {
  data: Group7DocumentData;
}

export function InternalProgressReportDoc({
  data,
}: InternalProgressReportDocProps) {
  const def = GROUP7_DOCUMENTS["internal-progress"];
  const { project, finance } = data;

  const pmSigner = resolveGroup7TeamName(data, "PM");
  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");
  const costSigner = resolveGroup7TeamName(data, "COST_CONTROLLER");

  const baselineBudget =
    finance.summary.budget > 0 ? finance.summary.budget : project.fallbackBudget;
  const actualPlusCommitted = finance.summary.actual + finance.summary.committed;
  const usedPct =
    baselineBudget > 0
      ? Math.round((actualPlusCommitted / baselineBudget) * 100)
      : 0;
  const openNcrs = data.ncrs.filter((n) => n.status !== "CLOSED");

  const docNumber = `RPT-INT-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่รายงาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="รายงานสรุปความก้าวหน้าเชิงบริหาร เปรียบเทียบผลงานทำจริง vs ผ่าน QC และสถานะต้นทุนโครงการ (ลับเฉพาะภายใน)"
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
          roleLabel: "ผู้จัดทำรายงาน / PM",
          name: pmSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC รับรองผลงาน",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้ควบคุมต้นทุน (Cost Control)",
          name: costSigner,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ความก้าวหน้าทำแล้ว (Done)",
            value: `${data.overallDonePct}%`,
            sub: `ติดตั้งแล้ว ${data.totalDoneTasks} / ${data.totalInstallTasks} ขั้นตอน`,
            tone: "blue",
          },
          {
            label: "ผลงานผ่าน QC (Verified)",
            value: `${data.overallQcPct}%`,
            sub: `ผ่าน QC ${data.totalQcTasks} / ${data.totalInstallTasks} ขั้นตอน`,
            tone: "green",
          },
          {
            label: "ต้นทุนจริง + ผูกพัน",
            value: actualPlusCommitted.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: `ใช้ไป ${usedPct}% ของงบฐาน ${formatDocCurrency(baselineBudget)}`,
            tone:
              baselineBudget > 0 && actualPlusCommitted > baselineBudget
                ? "red"
                : "amber",
          },
          {
            label: "ข้อบกพร่อง NCR ค้างเปิด",
            value: formatDocNumber(openNcrs.length, 0),
            unit: "รายการ",
            sub:
              openNcrs.length > 0
                ? openNcrs.map((n) => n.code).join(", ")
                : "ไม่มี NCR ค้างในโครงการ",
            tone: openNcrs.length > 0 ? "red" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. สรุปความก้าวหน้ารายชุดงานเทียบน้ำหนัก (Done vs QC Verified)"
        meta={`รวม ${data.workPackages.length} ชุดงาน`}
        keepTogether={data.workPackages.length <= 6}
      >
        {data.workPackages.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "12%" }}>รหัส</th>
                  <th style={{ width: "29%" }}>ชุดงาน / พื้นที่</th>
                  <th style={{ width: "10%" }} className="is-right">
                    น้ำหนัก
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    ทำแล้ว
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    ผ่าน QC
                  </th>
                  <th style={{ width: "22%" }} className="is-center">
                    สถานะงาน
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
                      <div className="pcc-cell-sub">
                        {wp.zone} · เป้าหมาย {formatDocNumber(wp.target, 0)}{" "}
                        {wp.unit}
                      </div>
                    </td>
                    <td className="is-right">{formatDocNumber(wp.weight, 0)}%</td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {wp.donePct}%
                    </td>
                    <td
                      className="is-right"
                      style={{ color: "#16a34a", fontWeight: 700 }}
                    >
                      {wp.qcPct}%
                    </td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          wp.qcPct >= 100
                            ? "pcc-pill-green"
                            : wp.donePct > 0
                              ? "pcc-pill-blue"
                              : "pcc-pill-neutral"
                        }`}
                      >
                        {wp.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="is-right">
                    ภาพรวมถ่วงน้ำหนักทั้งโครงการ
                  </td>
                  <td className="is-right">100%</td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {data.overallDonePct}%
                  </td>
                  <td className="is-right" style={{ color: "#16a34a" }}>
                    {data.overallQcPct}%
                  </td>
                  <td className="is-center">{project.statusLabel}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีชุดงานที่บันทึกในโครงการนี้</div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. สถานะงบประมาณและต้นทุนโครงการ (ลับเฉพาะภายใน)"
        meta="หน่วย: บาท (THB)"
        keepTogether={finance.budgets.length <= 6}
      >
        {finance.budgets.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "32%" }}>หมวดงบประมาณโครงการ</th>
                  <th style={{ width: "17%" }} className="is-right">
                    งบประมาณฐาน
                  </th>
                  <th style={{ width: "17%" }} className="is-right">
                    ต้นทุนจริง
                  </th>
                  <th style={{ width: "17%" }} className="is-right">
                    ผูกพันคงเหลือ
                  </th>
                  <th style={{ width: "17%" }} className="is-right">
                    คาดการณ์จบ
                  </th>
                </tr>
              </thead>
              <tbody>
                {finance.budgets.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="pcc-cell-title">{b.title}</div>
                      {b.notes && <div className="pcc-cell-sub">{b.notes}</div>}
                    </td>
                    <td className="is-right">{formatDocNumber(b.budget, 2)}</td>
                    <td className="is-right">{formatDocNumber(b.actual, 2)}</td>
                    <td className="is-right">{formatDocNumber(b.committed, 2)}</td>
                    <td
                      className="is-right"
                      style={{
                        fontWeight: 700,
                        color: b.forecast > b.budget ? "#dc2626" : "#0f172a",
                      }}
                    >
                      {formatDocNumber(b.forecast, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="is-right">รวมทั้งหมด ({finance.budgets.length} หมวด)</td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {formatDocNumber(finance.summary.budget, 2)}
                  </td>
                  <td className="is-right">
                    {formatDocNumber(finance.summary.actual, 2)}
                  </td>
                  <td className="is-right">
                    {formatDocNumber(finance.summary.committed, 2)}
                  </td>
                  <td className="is-right">
                    {formatDocNumber(finance.summary.forecast, 2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีหมวดงบประมาณย่อยในระบบ (มูลค่าสัญญา{" "}
            {formatDocCurrency(project.contractValue)})
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="3. ประเด็นติดตาม ข้อบกพร่อง NCR และความพร้อมส่งมอบ"
        meta={`NCR ค้าง ${openNcrs.length} · รายการส่งมอบ ${data.handoverItems.length}`}
        keepTogether
      >
        {openNcrs.length > 0 || data.handoverItems.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "16%" }}>รหัส / หัวข้อ</th>
                  <th style={{ width: "38%" }}>ประเด็นติดตาม / ข้อบกพร่อง</th>
                  <th style={{ width: "22%" }}>ผู้รับผิดชอบ</th>
                  <th style={{ width: "18%" }} className="is-center">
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
                      <div className="pcc-cell-sub">
                        จุด {n.location} · กำหนด {n.dueDateText}
                      </div>
                    </td>
                    <td>{n.assignedTo}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-red">{n.statusLabel}</span>
                    </td>
                  </tr>
                ))}
                {data.handoverItems.slice(0, 4).map((h, idx) => (
                  <tr key={h.id}>
                    <td className="is-center">{openNcrs.length + idx + 1}</td>
                    <td>ส่งมอบ #{h.sortOrder}</td>
                    <td>
                      <div className="pcc-cell-title">{h.title}</div>
                      {h.notes && <div className="pcc-cell-sub">{h.notes}</div>}
                    </td>
                    <td>{h.ownerRole}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${handoverStatusToneClass(
                          h.statusTone,
                          h.status
                        )}`}
                      >
                        {h.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ไม่มีประเด็นหรือข้อบกพร่องค้างติดตาม</div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="หมายเหตุรายงานฉบับภายใน (Internal Governance):"
        items={[
          "เอกสารนี้จัดเป็นข้อมูลลับเฉพาะภายในองค์กร (CONFIDENTIAL) แสดงต้นทุนจริง ภาระผูกพัน และประมาณการเมื่อจบงาน ห้ามส่งต่อภายนอก",
          "สำหรับเผยแพร่ผู้ว่าจ้าง/ลูกค้า ให้เลือกออกเอกสาร DOC-RPT-02 (รายงานความก้าวหน้าเผยแพร่ลูกค้า) เท่านั้น",
        ]}
      />
    </PccDocumentLayout>
  );
}
