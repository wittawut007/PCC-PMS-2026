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
import { resolveGroup6TeamName } from "./group6-helpers";

interface ExpenseApprovalDocProps {
  data: Group6DocumentData;
}

export function ExpenseApprovalDoc({ data }: ExpenseApprovalDocProps) {
  const def = GROUP6_DOCUMENTS["expense-approval"];
  const { summary, budgets } = data.finance;
  const usedPlusCommitted = summary.actual + summary.committed;
  const usedPct =
    summary.budget > 0
      ? ((usedPlusCommitted / summary.budget) * 100).toFixed(0)
      : "0";

  const pmSigner = resolveGroup6TeamName(data, "PM");
  const costSigner = resolveGroup6TeamName(data, "COST_CONTROLLER");
  const siteSigner = resolveGroup6TeamName(data, "SITE_ENGINEER");

  const refRows = data.expenseReferences.slice(0, 4);

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารการเงินภายใน (${def.code})`}
      docNumber={`FIN-EXP-${data.project.code}`}
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ขออนุมัติค่าใช้จ่ายและขอจ้างบริการ (ขนส่ง เครน ผู้รับเหมา ทดสอบ Lab) เทียบกรอบงบประมาณโครงการ"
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
          roleLabel: "ผู้ขออนุมัติค่าใช้จ่าย (PM / Site)",
          name: siteSigner || pmSigner,
        },
        {
          roleLabel: "ผู้ตรวจงบประมาณ (Cost Control)",
          name: costSigner,
        },
        {
          roleLabel: "ผู้มีอำนาจอนุมัติตามวงเงิน",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "งบประมาณฐาน (Baseline)",
            value: formatDocNumber(summary.budget, 0),
            unit: "บาท",
            sub: `${budgets.length} หมวดงบประมาณที่ควบคุม`,
            tone: "blue",
          },
          {
            label: "ใช้จริง + ผูกพันแล้ว",
            value: formatDocNumber(usedPlusCommitted, 0),
            unit: "บาท",
            sub: `คิดเป็น ${usedPct}% ของงบประมาณฐาน`,
            tone: "amber",
          },
          {
            label: "งบคงเหลือหลังต้นทุนจริง",
            value: formatDocNumber(summary.remainingBudget, 0),
            unit: "บาท",
            sub: `ผูกพันคงเหลือ ${formatDocNumber(summary.committed, 0)} บาท`,
            tone: summary.remainingBudget >= 0 ? "green" : "red",
          },
          {
            label: "รายการอ้างอิงบริการ/ขนส่ง",
            value: `${formatDocNumber(data.expenseReferences.length, 0)}`,
            unit: "รายการ",
            sub: "เครื่องจักรหน้างาน / ขนส่ง / สั่งผลิต",
            tone: "slate",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลคำขออนุมัติและสถานะกรอบงบประมาณโครงการ" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดผู้ขอและประเภทค่าใช้จ่าย</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>หน่วยงาน / ผู้ขอใช้จ่าย</dt>
                <dd>{siteSigner || pmSigner || "ทีมบริหารโครงการ"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ประเภทค่าใช้จ่าย / บริการ</dt>
                <dd>ขนส่ง / เครื่องจักรยก / ทดสอบ Lab / จ้างเหมา</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>หมวดงบประมาณหลัก</dt>
                <dd>{budgets[0]?.title || data.project.workTypeLabel}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>อ้างอิงสัญญา / PO</dt>
                <dd>{data.project.contractNo || "—"}</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>การตรวจสอบงบประมาณ (Cost Control Check)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>งบประมาณฐานหมวดงาน</dt>
                <dd>{formatDocCurrency(summary.budget)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ต้นทุนเกิดจริงสะสม</dt>
                <dd>{formatDocCurrency(summary.actual)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ประมาณการต้นทุนเมื่อจบงาน</dt>
                <dd>{formatDocCurrency(summary.forecast)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลการตรวจกรอบงบ</dt>
                <dd>
                  <span
                    className={`pcc-pill ${
                      summary.remainingBudget >= 0
                        ? "pcc-pill-green"
                        : "pcc-pill-red"
                    }`}
                  >
                    {summary.remainingBudget >= 0
                      ? "อยู่ในกรอบงบประมาณคงเหลือ"
                      : "เกินงบประมาณ — ต้องขอปรับงบ (DOC-FIN-05)"}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. รายการค่าใช้จ่าย / ขอจ้างบริการที่อ้างอิงในโครงการ"
        meta={`${refRows.length > 0 ? refRows.length : 3} รายการ`}
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "17%" }}>หมวด / อ้างอิง</th>
                <th style={{ width: "35%" }}>รายละเอียดค่าใช้จ่าย / ขอจ้างบริการ</th>
                <th style={{ width: "12%" }} className="is-center">
                  ปริมาณ / หน่วย
                </th>
                <th style={{ width: "14%" }} className="is-right">
                  วงเงินขออนุมัติ
                </th>
                <th style={{ width: "16%" }} className="is-center">
                  สถานะตรวจสอบ
                </th>
              </tr>
            </thead>
            <tbody>
              {refRows.length > 0 ? (
                refRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{row.docRef}</div>
                      <div className="pcc-cell-sub">{row.costCategory}</div>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{row.sourceLabel}</div>
                      <div className="pcc-cell-sub">{row.description}</div>
                    </td>
                    <td className="is-center">{row.qtyText}</td>
                    <td className="is-right pcc-td-muted">ตามใบเสนอราคา</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-blue">
                        {row.matchStatus}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                [
                  {
                    code: "CC-SVC-01",
                    cat: "ค่าจ้างบริการ / เครื่องจักร",
                    desc: "ค่าเช่าเครื่องจักร / เครน / รถขนส่งหน้างานตามแผนปฏิบัติงาน",
                    qty: "ตามใบงาน",
                  },
                  {
                    code: "CC-LAB-01",
                    cat: "ค่าทดสอบคุณภาพวัสดุ",
                    desc: "ค่าทดสอบกำลังอัดคอนกรีต / ทดสอบวัสดุที่ห้องปฏิบัติการ (Lab)",
                    qty: "ตามชุดทดสอบ",
                  },
                  {
                    code: "CC-SUB-01",
                    cat: "ค่าจ้างผู้รับเหมาช่วง",
                    desc: "ค่าแรงติดตั้งและเก็บงานตามขอบเขตชุดงานโครงการ",
                    qty: "ตามเนื้องาน",
                  },
                ].map((item, idx) => (
                  <tr key={item.code}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{item.code}</div>
                      <div className="pcc-cell-sub">{item.cat}</div>
                    </td>
                    <td>{item.desc}</td>
                    <td className="is-center">{item.qty}</td>
                    <td className="is-right pcc-td-muted">.................... บาท</td>
                    <td className="is-center pcc-td-muted">รอตรวจงบ</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="เงื่อนไขการควบคุมงบประมาณและอำนาจอนุมัติ:"
        items={[
          "เอกสารนี้เป็นความลับเฉพาะภายในองค์กร (CONFIDENTIAL) ต้องผ่านการตรวจงบโดย Cost Control ก่อนสั่งจ้างหรือก่อหนี้ผูกพัน",
          "กรณีวงเงินรวมเกินงบประมาณคงเหลือ ต้องจัดทำใบขอเปลี่ยนแปลงงบประมาณ (DOC-FIN-05) แนบประกอบก่อนอนุมัติ",
        ]}
      />
    </PccDocumentLayout>
  );
}
