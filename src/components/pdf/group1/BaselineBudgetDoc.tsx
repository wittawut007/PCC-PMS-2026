import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP1_DOCUMENTS,
  formatDocCurrency,
  formatThaiFullDate,
} from "@/lib/pdf/document-config";
import type { Group1DocumentData } from "@/lib/pdf/group1-data";

const BILLING_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ยื่นขอเบิกแล้ว",
  APPROVED: "อนุมัติแล้ว",
  INVOICED: "ออกใบแจ้งหนี้แล้ว",
  PARTIALLY_PAID: "รับชำระบางส่วน",
  PAID: "รับชำระครบแล้ว",
  DISPUTED: "มีข้อโต้แย้ง",
};

export function BaselineBudgetDoc({ data }: { data: Group1DocumentData }) {
  const def = GROUP1_DOCUMENTS["baseline-budget"];
  const { project, finance, teamMatrix } = data;

  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");
  const costMember = teamMatrix.find((m) => m.roleCode === "COST_CONTROLLER");

  const totalContract = project.contractValue;
  const baselineBudget =
    finance.summary.budget > 0 ? finance.summary.budget : project.fallbackBudget;
  const actualPlusCommitted =
    finance.summary.actual + finance.summary.committed;
  const estimatedMargin = totalContract - baselineBudget;
  const marginPct =
    totalContract > 0
      ? ((estimatedMargin / totalContract) * 100).toFixed(1)
      : "0.0";
  const usedPct =
    baselineBudget > 0
      ? ((actualPlusCommitted / baselineBudget) * 100).toFixed(1)
      : "0.0";

  const firstContract = finance.contracts[0];

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่เอกสารงบประมาณ (${def.code})`}
      docNumber={`BUD-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="เอกสารควบคุมงบประมาณต้นทุนฐาน (Baseline Budget) และกรอบการใช้จ่ายภายในโครงการ"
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
          roleLabel: "ผู้จัดทำงบประมาณ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
        {
          roleLabel: "ผู้ตรวจงบประมาณ (Cost Control)",
          name:
            costMember?.name !== "ยังไม่แต่งตั้ง" ? costMember?.name : undefined,
        },
        {
          roleLabel: "ผู้บริหารผู้อนุมัติตามวงเงิน",
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "มูลค่าสัญญารวม",
            value: totalContract.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: firstContract
              ? `สัญญาหลัก ${formatDocCurrency(firstContract.base)} · VO ${formatDocCurrency(firstContract.variation)}`
              : "อ้างอิงมูลค่าสัญญาโครงการ",
            tone: "blue",
          },
          {
            label: "งบประมาณฐาน (Baseline)",
            value: baselineBudget.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub:
              finance.budgets.length > 0
                ? `${finance.budgets.length} หมวดงบประมาณที่บันทึก`
                : "อ้างอิงงบประมาณตั้งต้นตอนเปิดโครงการ",
            tone: "slate",
          },
          {
            label: "ประมาณการส่วนต่างกำไรขั้นต้น",
            value: estimatedMargin.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub: `สัดส่วนประมาณ ${marginPct}% ของมูลค่าสัญญา`,
            tone: estimatedMargin >= 0 ? "green" : "red",
          },
          {
            label: "ต้นทุนจริง + ภาระผูกพัน",
            value: actualPlusCommitted.toLocaleString("th-TH", {
              maximumFractionDigits: 0,
            }),
            unit: "บาท",
            sub:
              baselineBudget > 0
                ? `ใช้กรอบงบแล้ว ${usedPct}% (จ่ายจริง ${formatDocCurrency(finance.summary.paidCost)})`
                : "ยังไม่มีรายการบันทึกต้นทุน",
            tone:
              baselineBudget > 0 && actualPlusCommitted > baselineBudget
                ? "red"
                : "amber",
          },
        ]}
      />

      <PccDocSection
        title="1. รายละเอียดงบประมาณฐานแยกตามหมวดงาน (Baseline Cost Breakdown)"
        meta="หน่วย: บาท (THB)"
        keepTogether={finance.budgets.length <= 6}
      >
        {finance.budgets.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "24%" }}>หมวด / รายการงบประมาณ</th>
                  <th style={{ width: "14%" }} className="is-right">
                    งบประมาณฐาน
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    เกิดจริง
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    ผูกพันคงเหลือ
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    ประมาณการจบ
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    งบคงเหลือ
                  </th>
                </tr>
              </thead>
              <tbody>
                {finance.budgets.map((b, idx) => (
                  <tr key={b.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{b.title}</div>
                      {b.notes && <div className="pcc-cell-sub">{b.notes}</div>}
                    </td>
                    <td className="is-right" style={{ fontSize: "10px" }}>
                      {b.budget.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="is-right" style={{ fontSize: "10px" }}>
                      {b.actual.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="is-right" style={{ fontSize: "10px" }}>
                      {b.committed.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="is-right" style={{ fontSize: "10px" }}>
                      {b.forecast.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td
                      className="is-right"
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        color: b.remaining < 0 ? "#dc2626" : "#16a34a",
                      }}
                    >
                      {b.remaining.toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="is-right">
                    รวมงบประมาณฐานทั้งหมด ({finance.budgets.length} หมวด)
                  </td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {finance.summary.budget.toLocaleString("th-TH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="is-right">
                    {finance.summary.actual.toLocaleString("th-TH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="is-right">
                    {finance.summary.committed.toLocaleString("th-TH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="is-right">
                    {finance.summary.forecast.toLocaleString("th-TH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td
                    className="is-right"
                    style={{
                      color:
                        finance.summary.remainingBudget < 0 ? "#dc2626" : "#16a34a",
                    }}
                  >
                    {finance.summary.remainingBudget.toLocaleString("th-TH", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : project.isFormBudgetFallback ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "50%" }}>รายการงบประมาณรวมตั้งต้น (Project Baseline)</th>
                  <th style={{ width: "22%" }} className="is-right">
                    งบประมาณที่เสนอขออนุมัติ
                  </th>
                  <th style={{ width: "22%" }} className="is-center">
                    สถานะรายละเอียดหมวดย่อย
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="is-center">1</td>
                  <td>
                    <div className="pcc-cell-title">
                      งบประมาณรวมโครงการ {project.code} ({project.workTypeLabel})
                    </div>
                    <div className="pcc-cell-sub">
                      ดึงจากค่าตั้งต้นเปิดโครงการ (ยังไม่ได้แตกหมวด Cost Code ย่อยในระบบ)
                    </div>
                  </td>
                  <td className="is-right" style={{ fontWeight: 700, color: "#2563eb" }}>
                    {formatDocCurrency(project.fallbackBudget)}
                  </td>
                  <td className="is-center">
                    <span className="pcc-pill pcc-pill-amber">
                      รอแตกหมวดงบรายชุดงาน
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีรายการงบประมาณฐาน (Budget Items) ที่บันทึกสำหรับโครงการนี้
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. ข้อมูลสัญญาและแผนงวดเรียกเก็บลูกค้า (Contracts & Billing Schedule)"
        meta="ใช้เทียบกระแสเงินสดกับกรอบงบจ่าย"
        keepTogether={finance.periods.length <= 6}
      >
        {finance.periods.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "16%" }}>สัญญา</th>
                  <th style={{ width: "10%" }} className="is-center">
                    งวดที่
                  </th>
                  <th style={{ width: "18%" }} className="is-right">
                    ยอดสุทธิงวด
                  </th>
                  <th style={{ width: "18%" }} className="is-right">
                    รับชำระแล้ว
                  </th>
                  <th style={{ width: "18%" }}>กำหนดชำระ</th>
                  <th style={{ width: "20%" }} className="is-center">
                    สถานะงวด
                  </th>
                </tr>
              </thead>
              <tbody>
                {finance.periods.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="pcc-pill pcc-pill-neutral">
                        {p.contractNo}
                      </span>
                    </td>
                    <td className="is-center">งวดที่ {p.periodNo}</td>
                    <td className="is-right">{formatDocCurrency(p.net, p.currency)}</td>
                    <td className="is-right">
                      {formatDocCurrency(p.received, p.currency)}
                    </td>
                    <td>{formatThaiFullDate(p.dueDate)}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          p.status === "PAID"
                            ? "pcc-pill-green"
                            : p.overdue || p.status === "DISPUTED"
                              ? "pcc-pill-red"
                              : "pcc-pill-blue"
                        }`}
                      >
                        {BILLING_STATUS_LABEL[p.status] || p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-kv-grid">
            <section className="pcc-doc-card">
              <h4>สัญญาอ้างอิงหลัก</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>เลขที่สัญญา</dt>
                  <dd>{firstContract?.number || project.contractNo || "—"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>วันที่ลงนาม</dt>
                  <dd>{formatThaiFullDate(firstContract?.signedDate)}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>เงื่อนไขการชำระ</dt>
                  <dd>{project.paymentTerms}</dd>
                </div>
              </dl>
            </section>
            <section className="pcc-doc-card">
              <h4>สถานะงวดเรียกเก็บและรับเงิน</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>งวดเรียกเก็บที่บันทึก</dt>
                  <dd>ยังไม่ได้กำหนดงวดในระบบ</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>มูลค่าสัญญารวม</dt>
                  <dd>{formatDocCurrency(totalContract)}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>ยอดรับชำระสะสม</dt>
                  <dd>{formatDocCurrency(finance.summary.received)}</dd>
                </div>
              </dl>
            </section>
          </div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="ระเบียบการควบคุมงบประมาณและสิทธิ์เข้าถึงข้อมูล:"
        items={[
          "เอกสารนี้เป็นความลับเฉพาะภายในองค์กร (Confidential Internal) ห้ามส่งต่อหรือเผยแพร่ให้เจ้าของโครงการ (Owner) ขนส่ง หรือผู้รับเหมาภายนอก",
          "การเบิกจ่ายวัสดุจากคลังภายนอกแยกออกจากวงเงินสด ส่วนค่าใช้จ่ายหน้างาน ค่าเครน ค่าขนส่ง และเงินทดรองต้องตรวจสอบเทียบงบคงเหลือก่อนอนุมัติ",
          "ผู้จัดทำงบประมาณไม่สามารถอนุมัติงบหรือขอเพิ่มงบประมาณของตนเองได้ และหากต้นทุนคาดการณ์เกินงบฐานต้องจัดทำใบขออนุมัติเปลี่ยนแปลงงบ (VO / Budget Revision)",
        ]}
      />
    </PccDocumentLayout>
  );
}
