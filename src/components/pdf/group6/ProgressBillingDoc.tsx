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
  formatThaiFullDate,
  formatThaiShortDate,
} from "@/lib/pdf/document-config";
import type { Group6DocumentData } from "@/lib/pdf/group6-data";
import {
  BILLING_STATUS_LABEL,
  finStatusToneClass,
  resolveGroup6TeamName,
} from "./group6-helpers";

interface ProgressBillingDocProps {
  data: Group6DocumentData;
}

export function ProgressBillingDoc({ data }: ProgressBillingDocProps) {
  const def = GROUP6_DOCUMENTS["progress-billing"];
  const { contracts, periods, summary } = data.finance;
  const firstContract = contracts[0] ?? null;
  const currency = firstContract?.currency || "THB";

  const selectedPeriod = data.selectedPeriodId
    ? periods.find((p) => p.id === data.selectedPeriodId) ?? null
    : null;
  const displayPeriods = selectedPeriod ? [selectedPeriod] : periods;

  const pmSigner = resolveGroup6TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารวางบิลและเรียกเก็บ (${def.code})`}
      docNumber={
        selectedPeriod
          ? `BIL-${data.project.code}-P${String(selectedPeriod.periodNo).padStart(2, "0")}`
          : `BIL-${data.project.code}`
      }
      revision={firstContract ? String(firstContract.revision).padStart(2, "0") : "01"}
      createdAtText={
        firstContract?.signedDate
          ? formatThaiFullDate(firstContract.signedDate)
          : data.project.createdAtText
      }
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ใบสรุปผลงานติดตั้งที่ผ่านการรับรองคุณภาพ (QC Verified) และรายละเอียดงวดเรียกเก็บเงินตามสัญญา"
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
          roleLabel: "ฝ่ายการเงิน / ผู้จัดทำใบเรียกเก็บ",
          name: null,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PCC POST-TENSION)",
          name: pmSigner,
        },
        {
          roleLabel: "ผู้ควบคุมงาน / ที่ปรึกษาโครงการ",
          name: null,
        },
        {
          roleLabel: "ผู้แทนผู้ว่าจ้าง (ผู้อนุมัติจ่าย)",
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
            label: "ผลงานที่ผ่านตรวจคุณภาพ (QC)",
            value: `${formatDocNumber(data.project.overallQcPct, 0)}%`,
            sub: "คำนวณเฉพาะขั้นตอนที่ผ่าน QC แล้ว",
            tone: "green",
          },
          {
            label: "ยอดออกเรียกเก็บแล้ว",
            value: formatDocCurrency(summary.billed, currency),
            sub: `รับชำระสะสม ${formatDocCurrency(summary.received, currency)}`,
          },
          {
            label: "ยอดคงค้างตามงวดเรียกเก็บ",
            value: formatDocCurrency(summary.receivable, currency),
            sub:
              periods.length > 0
                ? `บันทึกงวดแล้ว ${periods.length} งวด`
                : "อ้างอิงแบ่งงวดตามสัญญา",
            tone: summary.receivable > 0 ? "amber" : "default",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลสัญญาจ้าง เงื่อนไขการชำระเงิน และขอบเขตผลงาน" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>คู่สัญญาและรายละเอียดโครงการ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ผู้ว่าจ้าง / เจ้าของโครงการ</dt>
                <dd>{data.project.clientName}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เลขที่สัญญา / ใบสั่งซื้อ</dt>
                <dd>{firstContract?.number || data.project.contractNo || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>วันที่ลงนามสัญญา</dt>
                <dd>
                  {firstContract?.signedDate
                    ? formatThaiFullDate(firstContract.signedDate)
                    : "—"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>มูลค่าสัญญาหลัก / งานเพิ่ม-ลด</dt>
                <dd>
                  {firstContract
                    ? `${formatDocCurrency(firstContract.base, currency)} / ${formatDocCurrency(firstContract.variation, currency)}`
                    : formatDocCurrency(summary.contract, currency)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เงื่อนไขการแบ่งงวดและการรับรองผลงาน</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เงื่อนไขการชำระเงิน</dt>
                <dd>{data.paymentTermsText}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลงานผ่าน QC สะสม</dt>
                <dd>{formatDocNumber(data.project.overallQcPct, 0)}% ของขอบเขตงานตามสัญญา</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>กำหนดแล้วเสร็จเป้าหมาย</dt>
                <dd>{data.project.targetDateText}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานที่ปฏิบัติงาน</dt>
                <dd>{data.project.siteAddress}</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title={
          displayPeriods.length > 0
            ? "2. ตารางสรุปงวดเรียกเก็บเงินและยอดสุทธิ (Billing Periods)"
            : "2. ตารางแผนแบ่งงวดเรียกเก็บเงินตามเงื่อนไขสัญญา (Contract Billing Milestones)"
        }
        meta={`หน่วย: ${currency === "THB" ? "บาท (THB)" : currency}`}
        keepTogether
      >
        {displayPeriods.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "8%" }} className="is-center">
                    งวดที่
                  </th>
                  <th style={{ width: "24%" }}>เลขที่สัญญา / กำหนดชำระ</th>
                  <th style={{ width: "14%" }} className="is-right">
                    มูลค่างานงวด
                  </th>
                  <th style={{ width: "13%" }} className="is-right">
                    ปรับเพิ่ม/ลด
                  </th>
                  <th style={{ width: "15%" }} className="is-right">
                    หักประกัน/ล่วงหน้า
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    ยอดสุทธิ
                  </th>
                  <th style={{ width: "12%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayPeriods.map((p) => (
                  <tr key={p.id}>
                    <td className="is-center pcc-cell-title">งวด {p.periodNo}</td>
                    <td>
                      <div className="pcc-cell-title">{p.contractNo}</div>
                      <div className="pcc-cell-sub">
                        ครบกำหนด {formatThaiShortDate(p.dueDate)}
                      </div>
                    </td>
                    <td className="is-right">{formatDocNumber(p.base, 2)}</td>
                    <td className="is-right">{formatDocNumber(p.adjustments, 2)}</td>
                    <td className="is-right">
                      {formatDocNumber(p.retention + p.advance, 2)}
                    </td>
                    <td className="is-right pcc-cell-title">
                      {formatDocNumber(p.net, 2)}
                    </td>
                    <td className="is-center">
                      <span className={`pcc-pill ${finStatusToneClass(p.status)}`}>
                        {BILLING_STATUS_LABEL[p.status] || p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5} className="is-right">
                    รวมยอดสุทธิทุกงวดที่แสดง
                  </td>
                  <td className="is-right">
                    {formatDocNumber(
                      displayPeriods.reduce((acc, p) => acc + p.net, 0),
                      2
                    )}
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
                  <th style={{ width: "9%" }} className="is-center">
                    งวดที่
                  </th>
                  <th style={{ width: "36%" }}>รายการเงื่อนไขงวดงานตามสัญญา</th>
                  <th style={{ width: "13%" }} className="is-right">
                    สัดส่วน (%)
                  </th>
                  <th style={{ width: "20%" }} className="is-right">
                    มูลค่าเรียกเก็บตามสัญญา
                  </th>
                  <th style={{ width: "22%" }} className="is-center">
                    สถานะงวดงาน
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.derivedMilestones.map((m) => (
                  <tr key={m.periodNo}>
                    <td className="is-center pcc-cell-title">งวด {m.periodNo}</td>
                    <td>{m.title}</td>
                    <td className="is-right">{formatDocNumber(m.percent, 0)}%</td>
                    <td className="is-right pcc-cell-title">
                      {formatDocNumber(m.amount, 2)}
                    </td>
                    <td className="is-center pcc-td-muted">{m.statusText}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="is-right">
                    รวมมูลค่าตามเงื่อนไขสัญญา
                  </td>
                  <td className="is-right">
                    {formatDocNumber(
                      data.derivedMilestones.reduce((s, m) => s + m.percent, 0),
                      0
                    )}
                    %
                  </td>
                  <td className="is-right">
                    {formatDocNumber(
                      data.derivedMilestones.reduce((s, m) => s + m.amount, 0),
                      2
                    )}
                  </td>
                  <td className="is-center">{currency}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="คำชี้แจงใบสรุปผลงานและเรียกเก็บเงินงวดงาน:"
        items={[
          "เปอร์เซ็นต์ผลงานที่แสดงอ้างอิงเฉพาะขั้นตอนที่ผ่านการตรวจรับรองคุณภาพ (QC Verified) และเอกสารส่งมอบที่เกี่ยวข้อง",
          "กรณีมีการหักภาษี ณ ที่จ่าย หรือหักเงินประกันผลงาน ให้เป็นไปตามเงื่อนไขที่ระบุในสัญญาจ้าง",
        ]}
      />
    </PccDocumentLayout>
  );
}
