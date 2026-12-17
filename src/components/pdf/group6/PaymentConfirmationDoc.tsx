import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP6_DOCUMENTS,
  formatDocCurrency,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group6DocumentData } from "@/lib/pdf/group6-data";
import { resolveGroup6TeamName } from "./group6-helpers";

interface PaymentConfirmationDocProps {
  data: Group6DocumentData;
}

export function PaymentConfirmationDoc({ data }: PaymentConfirmationDocProps) {
  const def = GROUP6_DOCUMENTS["payment-confirmation"];
  const { contracts, summary } = data.finance;
  const firstContract = contracts[0] ?? null;
  const currency = firstContract?.currency || "THB";

  const selectedPayment = data.selectedPaymentId
    ? data.payments.find((p) => p.id === data.selectedPaymentId) ?? null
    : null;
  const displayPayments = selectedPayment ? [selectedPayment] : data.payments;
  const totalDisplayedPaid = displayPayments.reduce((s, p) => s + p.amount, 0);

  const pmSigner = resolveGroup6TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`หลักฐานการรับชำระ (${def.code})`}
      docNumber={`PAY-${data.project.code}`}
      revision="01"
      createdAtText={selectedPayment?.paidAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="เอกสารยืนยันรายการรับชำระเงินงวดงานตามสัญญาและยอดคงค้างสำหรับกระทบยอดร่วมกับผู้ว่าจ้าง"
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
          roleLabel: "เจ้าหน้าที่การเงิน / ผู้รับชำระเงิน",
          name: null,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PCC POST-TENSION)",
          name: pmSigner,
        },
        {
          roleLabel: "ผู้แทนผู้ว่าจ้าง (รับทราบยอดชำระ)",
          name: null,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "มูลค่าสัญญารวม",
            value: formatDocCurrency(summary.contract, currency),
            sub: firstContract ? `เลขที่สัญญา ${firstContract.number}` : undefined,
            tone: "blue",
          },
          {
            label: "ยอดรับชำระสะสมแล้ว",
            value: formatDocCurrency(summary.received, currency),
            sub: `รายการชำระ ${data.payments.length} รายการ`,
            tone: summary.received > 0 ? "green" : "default",
          },
          {
            label: "คงค้างจากงวดออกเรียกเก็บ",
            value: formatDocCurrency(summary.receivable, currency),
            sub:
              summary.overdue > 0
                ? `เลยกำหนด ${formatDocCurrency(summary.overdue, currency)}`
                : "ไม่มีงวดเลยกำหนดชำระ",
            tone: summary.overdue > 0 ? "red" : "amber",
          },
          {
            label: "ยอดตามสัญญาคงเหลือทั้งหมด",
            value: formatDocCurrency(
              Math.max(0, summary.contract - summary.received),
              currency
            ),
            sub: "มูลค่าสัญญา − ยอดรับชำระสะสม",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลผู้รับชำระ ผู้ชำระเงิน และรายละเอียดสัญญาอ้างอิง" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ข้อมูลผู้รับเงิน (ผู้รับจ้าง)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ชื่อบริษัทผู้รับเงิน</dt>
                <dd>{data.orgSettings.companyNameTh}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เลขประจำตัวผู้เสียภาษี</dt>
                <dd>{data.orgSettings.taxId || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>โทรศัพท์ติดต่อ</dt>
                <dd>{data.orgSettings.phone || "—"}</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>ข้อมูลผู้ว่าจ้างและสัญญาอ้างอิง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ชื่อผู้ว่าจ้าง / ผู้ชำระเงิน</dt>
                <dd>{data.project.clientName}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เลขที่สัญญา / ใบสั่งซื้อ</dt>
                <dd>{firstContract?.number || data.project.contractNo || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เงื่อนไขแบ่งงวดตามสัญญา</dt>
                <dd>{data.paymentTermsText}</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. ทะเบียนรายการรับชำระเงินงวดงานตามสัญญา (Payment Receipt Ledger)"
        meta={`${displayPayments.length} รายการ`}
        keepTogether
      >
        {displayPayments.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "16%" }} className="is-center">
                    วันที่รับชำระ
                  </th>
                  <th style={{ width: "19%" }}>งวดที่ / เลขที่สัญญา</th>
                  <th style={{ width: "22%" }}>เลขอ้างอิงโอน / เช็ค</th>
                  <th style={{ width: "17%" }} className="is-right">
                    จำนวนเงิน ({currency})
                  </th>
                  <th style={{ width: "20%" }}>หมายเหตุ / สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {displayPayments.map((pay, idx) => (
                  <tr key={pay.id}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td className="is-center">{pay.paidAtShortText}</td>
                    <td>
                      <div className="pcc-cell-title">งวดที่ {pay.periodNo}</div>
                      <div className="pcc-cell-sub">{pay.contractNo}</div>
                    </td>
                    <td>{pay.reference}</td>
                    <td className="is-right pcc-cell-title">
                      {formatDocNumber(pay.amount, 2)}
                    </td>
                    <td>
                      <span className="pcc-pill pcc-pill-green">
                        บันทึกการรับชำระแล้ว
                      </span>
                      {pay.notes && <div className="pcc-cell-sub">{pay.notes}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="is-right">
                    รวมยอดรับชำระเงินที่แสดง
                  </td>
                  <td className="is-right">
                    {formatDocNumber(totalDisplayedPaid, 2)}
                  </td>
                  <td className="is-center">{currency}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "17%" }} className="is-center">
                    วันที่รับชำระ
                  </th>
                  <th style={{ width: "19%" }}>งวดที่ / เลขที่สัญญา</th>
                  <th style={{ width: "22%" }}>เลขอ้างอิงโอน / เช็ค</th>
                  <th style={{ width: "17%" }} className="is-right">
                    จำนวนเงิน ({currency})
                  </th>
                  <th style={{ width: "19%" }}>หมายเหตุ / สถานะ</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="is-center pcc-td-muted">—</td>
                  <td className="is-center pcc-td-muted">—</td>
                  <td className="pcc-td-muted">
                    {firstContract?.number || data.project.contractNo || "—"}
                  </td>
                  <td className="pcc-td-muted">—</td>
                  <td className="is-right pcc-td-muted">0.00</td>
                  <td className="pcc-td-muted">ยังไม่มีประวัติรับชำระในระบบ</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="คำชี้แจงหลักฐานการรับชำระเงินงวดงาน:"
        items={[
          "เอกสารฉบับนี้จัดทำจากบันทึกการรับชำระเงินในระบบ PCC PMS เพื่อยืนยันยอดรับชำระและใช้กระทบยอดกับผู้ว่าจ้าง",
          "ความสมบูรณ์ทางบัญชีภาษีให้ยึดตามใบเสร็จรับเงิน / ใบกำกับภาษีฉบับจริงที่บริษัทออกให้ในแต่ละงวดชำระ",
        ]}
      />
    </PccDocumentLayout>
  );
}
