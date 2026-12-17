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

interface VendorPaymentVoucherDocProps {
  data: Group6DocumentData;
}

export function VendorPaymentVoucherDoc({
  data,
}: VendorPaymentVoucherDocProps) {
  const def = GROUP6_DOCUMENTS["vendor-payment-voucher"];
  const { summary } = data.finance;

  const siteSigner = resolveGroup6TeamName(data, "SITE_ENGINEER");
  const costSigner = resolveGroup6TeamName(data, "COST_CONTROLLER");
  const pmSigner = resolveGroup6TeamName(data, "PM");

  const matchRows = data.expenseReferences.slice(0, 4);

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารการเงินภายใน (${def.code})`}
      docNumber={`FIN-VPV-${data.project.code}`}
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ตรวจรับสินค้า/บริการและขออนุมัติจ่ายเทียบ PO · ใบตรวจรับ (MRR/IR) · ใบแจ้งหนี้ (3-Way Match)"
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
          roleLabel: "ผู้จัดทำ / จัดซื้อ / หน้างาน",
          name: siteSigner || pmSigner,
        },
        {
          roleLabel: "ผู้ตรวจงบ (Cost Control)",
          name: costSigner,
        },
        {
          roleLabel: "การเงิน / บัญชีตรวจ 3-Way",
          name: null,
        },
        {
          roleLabel: "ผู้มีอำนาจอนุมัติจ่าย",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ต้นทุนเกิดจริงสะสม",
            value: formatDocNumber(summary.actual, 0),
            unit: "บาท",
            sub: "ยอดต้นทุนที่บันทึกเข้าระบบแล้ว",
            tone: "blue",
          },
          {
            label: "จ่ายชำระผู้ขาย/ต้นทุนแล้ว",
            value: formatDocNumber(summary.paidCost, 0),
            unit: "บาท",
            sub: "ยอดจ่ายสะสมตามรายการงบ",
            tone: "green",
          },
          {
            label: "ต้นทุนจริงที่ยังไม่จ่าย",
            value: formatDocNumber(summary.actualUnpaid, 0),
            unit: "บาท",
            sub: "ยอดรอตั้งเบิก/รอชำระ",
            tone: summary.actualUnpaid > 0 ? "amber" : "slate",
          },
          {
            label: "ภาระผูกพันคงเหลือ",
            value: formatDocNumber(summary.committed, 0),
            unit: "บาท",
            sub: `เอกสารตรวจรับอ้างอิง ${matchRows.length} รายการ`,
            tone: "slate",
          },
        ]}
      />

      <PccDocSection title="1. ผลการตรวจสอบ 3-Way Match และเงื่อนไขการจ่ายชำระ" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>เอกสารประกอบการตรวจ 3-Way Match</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>1) ใบสั่งซื้อ / สัญญาจ้าง (PO)</dt>
                <dd>{data.project.contractNo || "แนบ PO / คำขออนุมัติ DOC-FIN-02"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>2) ใบตรวจรับ (MRR / QC)</dt>
                <dd>
                  {matchRows[0]
                    ? `${matchRows[0].docRef} · ${matchRows[0].receivingText}`
                    : "ตรวจรับตรงตามปริมาณ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>3) ใบแจ้งหนี้ / วางบิลผู้ขาย</dt>
                <dd>เลขที่ ...................... (ตรง PO/MRR)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ยอดขออนุมัติจ่ายสุทธิ</dt>
                <dd>...................... บาท (หัก WHT / ประกัน)</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>สถานะต้นทุนหมวดงบและรายการค้างจ่าย</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>งบประมาณฐานโครงการ</dt>
                <dd>{formatDocCurrency(summary.budget)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ต้นทุนจริงที่ยังไม่จ่าย</dt>
                <dd>{formatDocCurrency(summary.actualUnpaid)}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>กำหนดวันชำระ (Due Date)</dt>
                <dd>ตามเครดิตเทอมผู้ขาย / ผู้รับเหมา</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานะการทวนสอบ 3-Way</dt>
                <dd>
                  <span className="pcc-pill pcc-pill-amber">
                    รอตรวจเอกสารต้นฉบับครบชุด
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. รายการสินค้า / บริการที่ตรวจรับประกอบการขอจ่าย (3-Way Match Log)"
        meta={`${matchRows.length > 0 ? matchRows.length : 3} รายการ`}
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "17%" }}>เลขที่เอกสารอ้างอิง</th>
                <th style={{ width: "32%" }}>รายการสินค้า / บริการที่ตรวจรับ</th>
                <th style={{ width: "17%" }}>ผลตรวจรับ (MRR / QC)</th>
                <th style={{ width: "13%" }} className="is-right">
                  ยอดขอจ่าย
                </th>
                <th style={{ width: "16%" }} className="is-center">
                  ผล 3-Way Match
                </th>
              </tr>
            </thead>
            <tbody>
              {matchRows.length > 0 ? (
                matchRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{row.docRef}</div>
                      <div className="pcc-cell-sub">{row.dateText}</div>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{row.sourceLabel}</div>
                      <div className="pcc-cell-sub">{row.description}</div>
                    </td>
                    <td>{row.receivingText}</td>
                    <td className="is-right pcc-td-muted">ตามใบแจ้งหนี้</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-blue">
                        {row.matchStatus}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                [1, 2, 3].map((slot) => (
                  <tr key={slot}>
                    <td className="is-center pcc-td-muted">{slot}</td>
                    <td className="pcc-td-muted">PO / DN-..................</td>
                    <td className="pcc-td-muted">
                      ระบุรายการส่งมอบสินค้าหรือตรวจรับงวดงานผู้รับเหมา
                    </td>
                    <td className="pcc-td-muted">ผ่านตรวจรับ MRR / IR</td>
                    <td className="is-right pcc-td-muted">.................. บาท</td>
                    <td className="is-center pcc-td-muted">[ ] ตรงกัน 3 ทาง</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="หลักเกณฑ์อนุมัติจ่ายผู้ขายและผู้รับเหมา:"
        items={[
          "ห้ามอนุมัติจ่ายเงินหากขาดเอกสาร 3-Way Match (ใบสั่งซื้อ/สัญญา + ใบตรวจรับหน้างาน/QC + ใบแจ้งหนี้/ใบกำกับภาษี)",
          "กรณีตรวจพบสินค้าชำรุดหรือส่งไม่ครบ (อ้างอิง DOC-TRN-04) ให้หักยอดตามส่วนต่างก่อนตั้งเรื่องจ่ายชำระ",
        ]}
      />
    </PccDocumentLayout>
  );
}
