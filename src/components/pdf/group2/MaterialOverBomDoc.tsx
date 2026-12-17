import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP2_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group2DocumentData } from "@/lib/pdf/group2-data";

export function MaterialOverBomDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["material-over-bom"];
  const { project, overBomRows, bomBaselineCount, teamMatrix } = data;

  const engMember = teamMatrix.find((m) => m.roleCode === "ENGINEER");
  const costMember = teamMatrix.find((m) => m.roleCode === "COST_CONTROLLER");
  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");

  const hasOverItems = overBomRows.length > 0;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่คำขอพิเศษ (${def.code})`}
      docNumber={`OVR-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="เอกสารขออนุมัติเบิกวัสดุเกินปริมาณฐาน BOM หรือขอเปลี่ยนสเปก/ใช้วัสดุทดแทน"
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
          roleLabel: "วิศวกรผู้ขอเบิกเพิ่ม",
          name:
            engMember?.name !== "ยังไม่แต่งตั้ง" ? engMember?.name : undefined,
        },
        {
          roleLabel: "ผู้อนุมัติทางวิศวกรรม",
        },
        {
          roleLabel: "ผู้ตรวจงบ (Cost Control)",
          name:
            costMember?.name !== "ยังไม่แต่งตั้ง"
              ? costMember?.name
              : undefined,
        },
        {
          roleLabel: "ผู้อนุมัติงบประมาณ / PM",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะคำขอเกิน BOM",
            value: hasOverItems
              ? `พบ ${overBomRows.length} รายการรอพิจารณา`
              : "✓ ปริมาณเบิกอยู่ในกรอบ BOM",
            tone: hasOverItems ? "amber" : "green",
          },
          {
            label: "ฐานรายการ BOM ทั้งโครงการ",
            value: `${bomBaselineCount} รายการ`,
            tone: "blue",
          },
          {
            label: "เงื่อนไขสายอนุมัติ",
            value: "วิศวกรรม + งบประมาณ",
            sub: "ต้องลงนามครบทั้ง 2 สายงาน",
          },
          {
            label: "เชื่อมโยงควบคุมต้นทุน",
            value: "DOC-FIN-05",
            sub: "ปรับงบหากเกินกรอบฐาน",
          },
        ]}
      />

      <PccDocSection
        title="1. รายการขอเบิกเกิน BOM / ขอใช้วัสดุทดแทนเทียบฐานแบบก่อสร้าง"
        meta={
          hasOverItems
            ? `พบรายการส่วนต่าง ${overBomRows.length} รายการ`
            : "ตรวจสอบเปรียบเทียบแบบและยอดขอเบิก"
        }
        keepTogether={overBomRows.length <= 6}
      >
        {hasOverItems ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "26%" }}>รหัส / รายการวัสดุ</th>
                  <th style={{ width: "11%" }} className="is-right">
                    ตาม BOM
                  </th>
                  <th style={{ width: "13%" }} className="is-right">
                    ขอเพิ่ม / เกิน
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    รวมสุทธิ
                  </th>
                  <th style={{ width: "9%" }} className="is-center">
                    หน่วย
                  </th>
                  <th style={{ width: "23%" }}>สาเหตุ / สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {overBomRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{row.itemName}</div>
                      <div className="pcc-cell-sub">
                        รหัส: {row.itemCode} · {row.drawingRef}
                        {row.spec ? ` · ${row.spec}` : ""}
                      </div>
                    </td>
                    <td className="is-right">
                      {row.baseQty > 0 ? formatDocNumber(row.baseQty, 0) : "—"}
                    </td>
                    <td
                      className="is-right"
                      style={{ fontWeight: 700, color: "#d97706" }}
                    >
                      {row.additionalQty > 0
                        ? `+${formatDocNumber(row.additionalQty, 0)}`
                        : "ขอพิเศษ"}
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {row.requestedQty > 0
                        ? formatDocNumber(row.requestedQty, 0)
                        : "—"}
                    </td>
                    <td className="is-center">{row.unit}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-amber">
                        {row.statusLabel}
                      </span>
                      <div className="pcc-cell-sub">{row.reason}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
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
                  <th style={{ width: "30%" }}>ผลการตรวจสอบเทียบฐาน BOM</th>
                  <th style={{ width: "16%" }} className="is-center">
                    จำนวนรายการฐาน
                  </th>
                  <th style={{ width: "16%" }} className="is-center">
                    ยอดเกิน BOM
                  </th>
                  <th style={{ width: "32%" }}>แนวทางปฏิบัติเมื่อมีส่วนเกิน / ทดแทน</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="is-center">1</td>
                  <td>
                    <div className="pcc-cell-title">
                      ยังไม่พบรายการเบิกเกิน BOM หรือขอใช้วัสดุทดแทน
                    </div>
                    <div className="pcc-cell-sub">
                      อ้างอิงปริมาณตามแบบก่อสร้างในระบบ ({project.code})
                    </div>
                  </td>
                  <td className="is-center" style={{ fontWeight: 700 }}>
                    {bomBaselineCount} รายการ
                  </td>
                  <td className="is-center">
                    <span className="pcc-pill pcc-pill-green">0 รายการ</span>
                  </td>
                  <td>
                    หากหน้างานมีเหตุต้องเบิกเพิ่มจากความเสียหาย/ปรับแนว
                    หรือเปลี่ยนสเปกวัสดุทดแทน ให้แนบเหตุผลพร้อมผลกระทบต้นทุนในแบบฟอร์มนี้
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. การประเมินผลกระทบทางวิศวกรรมและงบประมาณ (Dual-Gate Evaluation)"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>การพิจารณาด้านวิศวกรรม (Technical Review)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>การรับรองรายการทดแทน</dt>
                <dd>ต้องเทียบค่ากำลัง/มาตรฐานไม่ต่ำกว่าแบบเดิม</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การอัปเดตแบบ (Revision)</dt>
                <dd>ต้องบันทึก Revision ใหม่หากเปลี่ยนระยะ/ตำแหน่ง</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้มีอำนาจลงนาม</dt>
                <dd>หัวหน้าวิศวกร / ผู้อนุมัติแบบ</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>การพิจารณาด้านงบประมาณและต้นทุน (Cost Review)</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>แหล่งรับภาระต้นทุน</dt>
                <dd>งบสำรองโครงการ / ค่าแก้ไข (Rework) / งานเพิ่ม (VO)</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การเทียบงบคงเหลือ</dt>
                <dd>ตรวจเทียบ Budget Item ก่อนอนุมัติสั่งจ่าย</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้มีอำนาจลงนาม</dt>
                <dd>Cost Control และผู้อนุมัติงบตามวงเงิน</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="กติกาการอนุมัติวัสดุเกิน BOM และวัสดุทดแทน:"
        items={[
          "การอนุมัติงบประมาณหรือธุรกิจไม่สามารถใช้แทนการอนุมัติทางวิศวกรรมได้ — ต้องผ่านการรับรองครบทั้งสายวิศวกรรมและสายควบคุมงบประมาณ",
          "ห้ามผู้จัดทำคำขอลงนามอนุมัติรายการของตนเอง (Segregation of Duties)",
          "กรณีวัสดุทดแทนเป็นรายการผลิตเองหรือวัสดุ PT ที่มีผลต่อกำลังโครงสร้าง ต้องแนบผลการคำนวณหรือ Mill Certificate ประกอบการอนุมัติ",
        ]}
      />
    </PccDocumentLayout>
  );
}
