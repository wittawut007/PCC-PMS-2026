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
} from "@/lib/pdf/document-config";
import type { Group6DocumentData } from "@/lib/pdf/group6-data";
import { resolveGroup6TeamName } from "./group6-helpers";

interface PettyCashAdvanceDocProps {
  data: Group6DocumentData;
}

const VOUCHER_SLOTS = [
  { no: 1, cat: "ค่าวัสดุสิ้นเปลืองหน้างาน", hint: "นอต พุก ลวดผูก อุปกรณ์ติดตั้งย่อย" },
  { no: 2, cat: "ค่าขนส่งย่อย / ค่าน้ำมัน", hint: "ค่าน้ำมันเครื่องจักร / ค่าขนย้ายเร่งด่วน" },
  { no: 3, cat: "ค่าแรงรายวัน / โอทีเร่งด่วน", hint: "ค่าแรงเสริมหน้างาน (แนบหลักฐานรับเงิน)" },
  { no: 4, cat: "ค่าอุปกรณ์ความปลอดภัย / ตรวจวัด", hint: "อุปกรณ์ PPE / อุปกรณ์เตรียมจุดตรวจ" },
] as const;

export function PettyCashAdvanceDoc({ data }: PettyCashAdvanceDocProps) {
  const def = GROUP6_DOCUMENTS["petty-cash-advance"];
  const { summary } = data.finance;

  const siteSigner = resolveGroup6TeamName(data, "SITE_ENGINEER");
  const costSigner = resolveGroup6TeamName(data, "COST_CONTROLLER");
  const pmSigner = resolveGroup6TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารการเงินภายใน (${def.code})`}
      docNumber={`FIN-ADV-${data.project.code}`}
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="แบบฟอร์มขอเบิกเงินทดรองจ่ายและสรุปรายการใบเสร็จเคลียร์ค่าใช้จ่ายหน้างาน"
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
          roleLabel: "ผู้ขอเบิก / ผู้เคลียร์เงิน (Site)",
          name: siteSigner,
        },
        {
          roleLabel: "ผู้ตรวจงบประมาณ (Cost Control)",
          name: costSigner,
        },
        {
          roleLabel: "ฝ่ายการเงิน / บัญชีตรวจบิล",
          name: null,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM ผู้อนุมัติ)",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "ประเภทเอกสารคำขอ",
            value: "[ ] ขอเบิก  [ ] เคลียร์บิล",
            sub: "ระบุวัตถุประสงค์การใช้งานหน้างาน",
            tone: "blue",
          },
          {
            label: "งบประมาณฐานโครงการ",
            value: formatDocCurrency(summary.budget),
            sub: `ใช้จริงแล้ว ${formatDocCurrency(summary.actual)}`,
          },
          {
            label: "ต้นทุนจ่ายแล้วสะสม",
            value: formatDocCurrency(summary.paidCost),
            sub: `คงเหลือกรอบงบ ${formatDocCurrency(summary.remainingBudget)}`,
            tone: summary.remainingBudget >= 0 ? "green" : "red",
          },
          {
            label: "กำหนดส่งเคลียร์บิล",
            value: "ภายใน 7 วันทำการ",
            sub: "นับจากวันที่รับเงินทดรอง",
            tone: "amber",
          },
        ]}
      />

      <PccDocSection title="1. ข้อมูลผู้ขอเบิกทดรองและสรุปยอดกระทบเคลียร์เงิน" keepTogether>
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ข้อมูลผู้ขอเบิก / ผู้รับผิดชอบเงินทดรอง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ชื่อผู้ขอเบิก / เคลียร์</dt>
                <dd>{siteSigner || pmSigner || "เจ้าหน้าที่หน้างาน"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>พื้นที่หน้างาน / ชุดงาน</dt>
                <dd>{data.project.siteAddress}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>วันที่ขอเบิก / วันที่เคลียร์</dt>
                <dd>............ / ............ / 2569</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ช่องทางรับ / คืนเงิน</dt>
                <dd>[ ] เงินสดย่อย &nbsp; [ ] โอนบัญชีธนาคาร</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>สรุปยอดเบิกและยอดเคลียร์ใบเสร็จ</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ยอดขอเบิก / รับมาแล้ว</dt>
                <dd>............................ บาท</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ยอดใช้จ่ายจริงตามบิลแนบ</dt>
                <dd>............................ บาท</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ยอดคงเหลือคืน / เบิกเพิ่ม</dt>
                <dd>............................ บาท</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>จำนวนเอกสารแนบประกอบ</dt>
                <dd>............ ฉบับ (ใบเสร็จ/บิลเงินสด)</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. รายละเอียดรายการใช้จ่ายเงินทดรองหน้างาน (Advance / Clearance Schedule)"
        meta="แบบฟอร์มประกอบใบเสร็จ"
        keepTogether
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "13%" }} className="is-center">
                  วันที่บิล
                </th>
                <th style={{ width: "18%" }}>เลขที่บิล / ผู้รับเงิน</th>
                <th style={{ width: "33%" }}>รายละเอียดค่าใช้จ่ายหน้างาน</th>
                <th style={{ width: "15%" }}>หมวดต้นทุน</th>
                <th style={{ width: "15%" }} className="is-right">
                  จำนวนเงิน (บาท)
                </th>
              </tr>
            </thead>
            <tbody>
              {VOUCHER_SLOTS.map((slot) => (
                <tr key={slot.no}>
                  <td className="is-center pcc-td-muted">{slot.no}</td>
                  <td className="is-center pcc-td-muted">....../....../....</td>
                  <td className="pcc-td-muted">........................</td>
                  <td>
                    <div className="pcc-cell-title">{slot.cat}</div>
                    <div className="pcc-cell-sub">{slot.hint}</div>
                  </td>
                  <td className="pcc-td-muted">Site Expense</td>
                  <td className="is-right pcc-td-muted">..................</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5} className="is-right">
                  รวมยอดขอเบิก / ยอดเคลียร์ค่าใช้จ่ายทั้งหมด
                </td>
                <td className="is-right pcc-td-muted">.................. บาท</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="ระเบียบการเบิกและเคลียร์เงินทดรองจ่าย:"
        items={[
          "ต้องแนบใบเสร็จรับเงิน / ใบกำกับภาษี หรือหลักฐานจ่ายเงินที่มีชื่อผู้รับเงินครบถ้วนทุกครั้ง",
          "ห้ามนำเงินทดรองจ่ายส่วนตัวปะปนกับงบโครงการ และต้องส่งเคลียร์ภายใน 7 วันทำการหลังเสร็จสิ้นภารกิจ",
        ]}
      />
    </PccDocumentLayout>
  );
}
