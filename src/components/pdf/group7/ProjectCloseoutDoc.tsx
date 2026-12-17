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

interface ProjectCloseoutDocProps {
  data: Group7DocumentData;
}

export function ProjectCloseoutDoc({ data }: ProjectCloseoutDocProps) {
  const def = GROUP7_DOCUMENTS["project-closeout"];
  const { project, finance, materialOverview } = data;

  const siteSigner = resolveGroup7TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");
  const costSigner = resolveGroup7TeamName(data, "COST_CONTROLLER");
  const pmSigner = resolveGroup7TeamName(data, "PM");

  const baselineBudget =
    finance.summary.budget > 0 ? finance.summary.budget : project.fallbackBudget;
  const actualPlusCommitted = finance.summary.actual + finance.summary.committed;
  const estimatedMargin = project.contractValue - finance.summary.forecast;
  const totalBom = materialOverview.rows.reduce((s, r) => s + (r.required ?? 0), 0);
  const totalGood = materialOverview.rows.reduce((s, r) => s + r.received, 0);
  const totalDamageShort = materialOverview.rows.reduce(
    (s, r) => s + r.damaged + r.missing,
    0
  );

  const docNumber = `CLS-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่รายงานปิดโครงการ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="กระทบยอดวัสดุ BOM vs รับดี/ชำรุด/คงเหลือ (DOC-CLS-01) และสรุปปิดบัญชีต้นทุนโครงการ (DOC-CLS-02)"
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
          roleLabel: "วิศวกรหน้างาน / สรุปวัสดุคงเหลือ",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC ยืนยันปิดเทคนิค",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้ควบคุมต้นทุน (Cost Control)",
          name: costSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ / ผู้อนุมัติปิดงาน",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "มูลค่าสัญญารวม",
            value: project.contractValue.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: project.contractNo || "สัญญาโครงการ",
            tone: "blue",
          },
          {
            label: "งบประมาณฐาน (Baseline)",
            value: baselineBudget.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: `${finance.budgets.length} หมวดต้นทุน`,
            tone: "slate",
          },
          {
            label: "ต้นทุนจริง + ภาระผูกพัน",
            value: actualPlusCommitted.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: `จ่ายแล้ว ${formatDocCurrency(finance.summary.paidCost)}`,
            tone:
              baselineBudget > 0 && actualPlusCommitted > baselineBudget
                ? "red"
                : "amber",
          },
          {
            label: "ส่วนต่างประมาณการเมื่อจบงาน",
            value: estimatedMargin.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: `วัสดุ BOM ${formatDocNumber(totalBom, 0)} · รับดี ${formatDocNumber(totalGood, 0)}`,
            tone: estimatedMargin >= 0 ? "green" : "red",
          },
        ]}
      />

      <PccDocSection
        title="1. กระทบยอดวัสดุและชิ้นส่วนเมื่อปิดโครงการ (DOC-CLS-01 Material Reconciliation)"
        meta={`${materialOverview.rows.length} รายการวัสดุ`}
        keepTogether={materialOverview.rows.length <= 8}
      >
        {materialOverview.rows.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "27%" }}>รหัส / รายการวัสดุ</th>
                  <th style={{ width: "11%" }} className="is-right">
                    ตาม BOM
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    จัดสรรคลัง
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    ส่งออก
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    รับดีหน้างาน
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    เสีย / ขาด
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    ส่วนต่าง BOM
                  </th>
                </tr>
              </thead>
              <tbody>
                {materialOverview.rows.map((r, idx) => {
                  const diff = (r.required ?? 0) - r.received;
                  return (
                    <tr key={r.id}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <div className="pcc-cell-title">{r.name}</div>
                        <div className="pcc-cell-sub">
                          {r.code} · {r.unit}
                        </div>
                      </td>
                      <td className="is-right">
                        {r.required !== null ? formatDocNumber(r.required, 0) : "—"}
                      </td>
                      <td className="is-right">{formatDocNumber(r.allocated, 0)}</td>
                      <td className="is-right">{formatDocNumber(r.delivered, 0)}</td>
                      <td
                        className="is-right"
                        style={{ color: "#16a34a", fontWeight: 700 }}
                      >
                        {formatDocNumber(r.received, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{
                          color: r.damaged + r.missing > 0 ? "#dc2626" : "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        {formatDocNumber(r.damaged + r.missing, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{
                          color: diff > 0 ? "#d97706" : "#0f172a",
                          fontWeight: 700,
                        }}
                      >
                        {formatDocNumber(diff, 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="is-right">
                    รวมทั้งหมด ({materialOverview.rows.length} รายการ)
                  </td>
                  <td className="is-right">{formatDocNumber(totalBom, 0)}</td>
                  <td className="is-right">—</td>
                  <td className="is-right">—</td>
                  <td className="is-right" style={{ color: "#16a34a" }}>
                    {formatDocNumber(totalGood, 0)}
                  </td>
                  <td
                    className="is-right"
                    style={{ color: totalDamageShort > 0 ? "#dc2626" : "#334155" }}
                  >
                    {formatDocNumber(totalDamageShort, 0)}
                  </td>
                  <td className="is-right">
                    {formatDocNumber(totalBom - totalGood, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีข้อมูลวัสดุสำหรับกระทบยอด</div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. สรุปปิดบัญชีต้นทุนและภาระผูกพันโครงการ (DOC-CLS-02 Financial Closeout)"
        meta="หน่วย: บาท (THB)"
        keepTogether={finance.budgets.length <= 6}
      >
        {finance.budgets.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "32%" }}>หมวดต้นทุนโครงการ</th>
                  <th style={{ width: "17%" }} className="is-right">
                    งบประมาณฐาน
                  </th>
                  <th style={{ width: "17%" }} className="is-right">
                    เกิดจริง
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
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {formatDocNumber(b.forecast, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="is-right">รวมปิดยอดต้นทุนโครงการ</td>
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
          <div className="pcc-empty-box">ยังไม่มีข้อมูลต้นทุนรายหมวดในโครงการ</div>
        )}
      </PccDocSection>

      <PccDocSection
        title="3. สถานะรายการตรวจปิดโครงการ (Closeout Gate Checklist)"
        meta={`${data.handoverItems.length} รายการ`}
        keepTogether
      >
        {data.handoverItems.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "34%" }}>รายการปิดโครงการ</th>
                  <th style={{ width: "20%" }}>ผู้รับผิดชอบ</th>
                  <th style={{ width: "24%" }}>หมายเหตุปิดยอด</th>
                  <th style={{ width: "16%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.handoverItems.map((h, idx) => (
                  <tr key={h.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td className="pcc-cell-title">{h.title}</td>
                    <td>{h.ownerRole}</td>
                    <td>{h.notes || "—"}</td>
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
          <div className="pcc-empty-box">ยังไม่มีรายการปิดโครงการ</div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดการปิดโครงการ (Project Closure Control):"
        items={[
          "เอกสารนี้เป็นเอกสารลับเฉพาะภายในองค์กร (CONFIDENTIAL) ใช้สรุปกระทบยอดวัสดุ คืนค้ำยัน/เครื่องมือ (DOC-MAT-04) และปิดบัญชีต้นทุน",
          "การปิดสถานะโครงการในระบบต้องได้รับการลงนามส่งมอบจากผู้ว่าจ้าง (DOC-HND-03) และเคลียร์ภาระผูกพันทางบัญชีครบถ้วน",
        ]}
      />
    </PccDocumentLayout>
  );
}
