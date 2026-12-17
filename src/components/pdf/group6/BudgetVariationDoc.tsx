import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP6_DOCUMENTS,
  formatDocCurrency,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group6DocumentData } from "@/lib/pdf/group6-data";
import { finStatusToneClass, resolveGroup6TeamName } from "./group6-helpers";

interface BudgetVariationDocProps {
  data: Group6DocumentData;
}

export function BudgetVariationDoc({ data }: BudgetVariationDocProps) {
  const def = GROUP6_DOCUMENTS["budget-variation"];
  const { summary, budgets, contracts } = data.finance;
  const varianceDiff = summary.budget - summary.forecast;
  const contractVariation = contracts.reduce((sum, c) => sum + c.variation, 0);

  const activeApproval =
    (data.selectedApprovalId
      ? data.budgetApprovals.find((a) => a.id === data.selectedApprovalId)
      : null) ??
    data.budgetApprovals[0] ??
    null;

  const pmSigner = resolveGroup6TeamName(data, "PM");
  const engSigner = resolveGroup6TeamName(data, "ENGINEER");
  const costSigner = resolveGroup6TeamName(data, "COST_CONTROLLER");

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารการเงินภายใน (${def.code})`}
      docNumber={
        activeApproval
          ? `FIN-VO-${activeApproval.requestCode}`
          : `FIN-VO-${data.project.code}`
      }
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ใบขออนุมัติปรับปรุงงบประมาณโครงการและวิเคราะห์ผลกระทบงานเพิ่ม-ลด (แยกจากใบเสนอ VO ฝั่งผู้ว่าจ้าง)"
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
          roleLabel: "ผู้ขอปรับงบ / จัดทำ (PM)",
          name: pmSigner,
        },
        {
          roleLabel: "วิศวกรตรวจปริมาณงาน (BOQ)",
          name: engSigner,
        },
        {
          roleLabel: "ผู้ตรวจงบประมาณ (Cost Control)",
          name: costSigner,
        },
        {
          roleLabel: "ผู้บริหารผู้อนุมัติ (ห้ามผู้ขออนุมัติเอง)",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "งบประมาณฐานเดิม",
            value: formatDocNumber(summary.budget, 0),
            unit: "บาท",
            sub: `${budgets.length} หมวดงบประมาณ`,
            tone: "blue",
          },
          {
            label: "ประมาณการต้นทุนเมื่อจบงาน",
            value: formatDocNumber(summary.forecast, 0),
            unit: "บาท",
            sub: `ใช้จริง+ผูกพัน ${formatDocNumber(summary.actual + summary.committed, 0)} บาท`,
            tone: "amber",
          },
          {
            label: "ส่วนต่างงบ (Baseline − Forecast)",
            value: formatDocNumber(varianceDiff, 0),
            unit: "บาท",
            sub: varianceDiff < 0 ? "ประมาณการเกินงบเดิม" : "อยู่ในกรอบงบเดิม",
            tone: varianceDiff < 0 ? "red" : "green",
          },
          {
            label: "คำขอปรับงบ / VO สัญญา",
            value: activeApproval ? activeApproval.requestCode : "0 รายการ",
            sub: `VO สัญญา: ${formatDocCurrency(contractVariation)}`,
            tone: "slate",
          },
        ]}
      />

      <PccDocSection title="1. รายละเอียดคำขอเปลี่ยนแปลงงบประมาณและงานเพิ่ม-ลด (VO)" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ข้อมูลคำขออนุมัติปรับงบประมาณ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เลขที่คำขอ / อ้างอิง</dt>
                <dd>{activeApproval?.requestCode || "ยังไม่มีคำขอปรับงบในคิว"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้ส่งคำขอ / ชุดงาน</dt>
                <dd>
                  {activeApproval
                    ? `${activeApproval.requestedBy} · ${activeApproval.packageCode || "โครงการ"}`
                    : pmSigner || "PM โครงการ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>รายละเอียดคำขอ</dt>
                <dd>
                  {activeApproval?.summary ||
                    "เปรียบเทียบผลต่างงบประมาณฐานกับประมาณการต้นทุนเมื่อจบงาน"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานะการพิจารณา</dt>
                <dd>
                  <span
                    className={`pcc-pill ${finStatusToneClass(activeApproval?.status || "PENDING")}`}
                  >
                    {activeApproval?.statusLabel || "รอพิจารณาตามอำนาจ"}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>ผลกระทบต่อมูลค่าสัญญาและกรอบงบ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>มูลค่าสัญญารวมปัจจุบัน</dt>
                <dd>{formatDocCurrency(summary.contract)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>งานเพิ่ม-ลดตามสัญญา (VO)</dt>
                <dd>{formatDocCurrency(contractVariation)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>กำหนดพิจารณา / งวดอ้างอิง</dt>
                <dd>
                  {activeApproval
                    ? `${activeApproval.dueDateText} (${activeApproval.bomRef || "—"})`
                    : "ตามแผนงานโครงการ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ข้อสังเกตทางงบประมาณ</dt>
                <dd>
                  {activeApproval?.warning ||
                    "ติดตามรายการที่ Forecast สูงกว่า Baseline"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ตารางเปรียบเทียบงบประมาณเดิม vs ประมาณการต้นทุนใหม่รายหมวด"
        meta="หน่วย: บาท (THB)"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "28%" }}>หมวดงบประมาณโครงการ</th>
                <th style={{ width: "16%" }} className="is-right">
                  งบเดิม (Baseline)
                </th>
                <th style={{ width: "17%" }} className="is-right">
                  เกิดจริง + ผูกพัน
                </th>
                <th style={{ width: "17%" }} className="is-right">
                  ประมาณการจบงาน
                </th>
                <th style={{ width: "16%" }} className="is-right">
                  ส่วนต่าง (งบ − จบ)
                </th>
              </tr>
            </thead>
            <tbody>
              {budgets.map((b, idx) => (
                <tr key={b.id}>
                  <td className="is-center pcc-td-muted">{idx + 1}</td>
                  <td>
                    <div className="pcc-cell-title">{b.title}</div>
                    {b.notes && <div className="pcc-cell-sub">{b.notes}</div>}
                  </td>
                  <td className="is-right">{formatDocNumber(b.budget, 2)}</td>
                  <td className="is-right">
                    {formatDocNumber(b.actual + b.committed, 2)}
                  </td>
                  <td className="is-right">{formatDocNumber(b.forecast, 2)}</td>
                  <td className="is-right">
                    <span
                      className={`pcc-pill ${
                        b.forecastVariance < 0
                          ? "pcc-pill-red"
                          : "pcc-pill-green"
                      }`}
                    >
                      {formatDocNumber(b.forecastVariance, 2)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="is-right">
                  รวมงบประมาณโครงการทั้งหมด
                </td>
                <td className="is-right">{formatDocNumber(summary.budget, 2)}</td>
                <td className="is-right">
                  {formatDocNumber(summary.actual + summary.committed, 2)}
                </td>
                <td className="is-right">{formatDocNumber(summary.forecast, 2)}</td>
                <td className="is-right">{formatDocNumber(varianceDiff, 2)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="หลักเกณฑ์การอนุมัติเปลี่ยนแปลงงบประมาณ (Segregation of Duties):"
        items={[
          "ผู้ขอปรับปรุงงบประมาณ (PM / ผู้จัดทำ) ห้ามลงนามอนุมัติคำขอของตนเอง ต้องส่งผู้มีอำนาจระดับผู้บริหารพิจารณาอนุมัติ",
          "เอกสารฉบับนี้ใช้เฉพาะภายในองค์กรเท่านั้น สำหรับเอกสารงานเพิ่ม-ลด (VO) ที่ส่งให้ผู้ว่าจ้างต้องจัดทำแยกโดยไม่แสดงต้นทุนภายใน",
        ]}
      />
    </PccDocumentLayout>
  );
}
