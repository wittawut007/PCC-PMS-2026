import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP1_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group1DocumentData } from "@/lib/pdf/group1-data";

export function DrawingBomDoc({ data }: { data: Group1DocumentData }) {
  const def = GROUP1_DOCUMENTS["drawing-bom"];
  const { project, drawings, selectedDrawingId, teamMatrix } = data;

  const activeDrawings = selectedDrawingId
    ? drawings.filter((d) => d.id === selectedDrawingId)
    : drawings;

  const primaryDrawing = activeDrawings[0] ?? null;
  const engMember = teamMatrix.find((m) => m.roleCode === "ENGINEER");

  const allBomItems = activeDrawings.flatMap((d) =>
    d.bomItems.map((item) => ({
      ...item,
      drawingCode: d.code,
      drawingRev: d.revision,
      packageCode: d.packageCode,
    }))
  );

  // Group BOM items by category
  const groupedBom = new Map<string, typeof allBomItems>();
  for (const item of allBomItems) {
    const list = groupedBom.get(item.category) ?? [];
    list.push(item);
    groupedBom.set(item.category, list);
  }

  const totalBaseQty = allBomItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalAdditionalQty = allBomItems.reduce(
    (sum, i) => sum + i.additionalQty,
    0
  );
  const totalNetQty = allBomItems.reduce((sum, i) => sum + i.totalQty, 0);

  const allApproved =
    activeDrawings.length > 0 &&
    activeDrawings.every((d) => d.status === "APPROVED");

  const docNumber = primaryDrawing
    ? selectedDrawingId
      ? `BOM-${project.code}-${primaryDrawing.code.replace(/\s+/g, "")}`
      : `BOM-${project.code}`
    : `BOM-${project.code}`;

  const notes = [
    "การเบิกจ่ายวัสดุและสั่งผลิตส่วนขาดต้องอ้างอิงรายการ BOM จากแบบก่อสร้างฉบับที่ได้รับอนุมัติ (Approved Revision) เท่านั้น",
    "กรณีหน้างานขอใช้วัสดุทดแทนหรือขอเบิกเกินปริมาณตาม BOM ต้องได้รับอนุมัติทั้งฝ่ายวิศวกรรมและควบคุมงบประมาณก่อนจ่ายของ",
  ];
  if (project.workType === "PT") {
    notes.push(
      "งานพื้นโพสเทนชั่น (PT): การเบิกลวดอัดแรง PC Strand 12.7 มม., สมอยึด (Anchorage) และท่อร้อยลวด ต้องผ่านจุดอนุมัติ PT-AP1 (อนุมัติ Shop Drawing & Tendon Profile) ก่อนดำเนินการ"
    );
  }

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบนำส่งแบบและ BOM (${def.code})`}
      docNumber={docNumber}
      revision={primaryDrawing?.revision || "01"}
      createdAtText={primaryDrawing?.updatedAtText || project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ทะเบียนควบคุมแบบก่อสร้างฉบับใช้งานจริงและรายการถอดปริมาณวัสดุ (Bill of Materials)"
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
          roleLabel: "วิศวกรผู้ถอดปริมาณ / จัดทำ BOM",
          name: engMember?.name !== "ยังไม่แต่งตั้ง" ? engMember?.name : undefined,
        },
        {
          roleLabel: "ผู้ตรวจด้านวิศวกรรม (QC/Eng)",
        },
        {
          roleLabel: "หัวหน้าวิศวกร / ผู้อนุมัติแบบ",
          name: primaryDrawing?.approvedBy || undefined,
          dateText:
            primaryDrawing && primaryDrawing.approvedAtText !== "—"
              ? primaryDrawing.approvedAtText
              : undefined,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะแบบก่อสร้าง",
            value:
              activeDrawings.length === 0
                ? "ยังไม่มีแบบในระบบ"
                : allApproved
                  ? "✓ อนุมัติใช้งานแล้ว"
                  : primaryDrawing?.statusLabel || "รอพิจารณา",
            tone:
              activeDrawings.length === 0
                ? "muted"
                : allApproved
                  ? "green"
                  : "amber",
          },
          {
            label: "ผู้อนุมัติแบบล่าสุด",
            value: primaryDrawing?.approvedBy || "รอลงนามอนุมัติ",
            sub:
              primaryDrawing && primaryDrawing.approvedAtText !== "—"
                ? `เมื่อ ${primaryDrawing.approvedAtText}`
                : undefined,
          },
          {
            label: "จำนวนแบบ / รายการ BOM",
            value: `${activeDrawings.length} แบบ · ${allBomItems.length} รายการ`,
            tone: "blue",
          },
          {
            label: "Revision ควบคุม",
            value: primaryDrawing ? `Rev. ${primaryDrawing.revision}` : "—",
            sub: primaryDrawing?.packageCode || "ทุกชุดงาน",
          },
        ]}
      />

      <PccDocSection
        title="1. ทะเบียนแบบก่อสร้างที่นำส่ง (Drawing Register)"
        meta={
          selectedDrawingId
            ? "แสดงเฉพาะแบบที่เลือก"
            : `ทั้งหมด ${activeDrawings.length} ฉบับ`
        }
        keepTogether={activeDrawings.length <= 6}
      >
        {activeDrawings.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "17%" }}>รหัสแบบ</th>
                  <th style={{ width: "29%" }}>ชื่อแบบก่อสร้าง / ชุดงาน</th>
                  <th style={{ width: "9%" }} className="is-center">
                    Rev.
                  </th>
                  <th style={{ width: "18%" }} className="is-center">
                    สถานะ
                  </th>
                  <th style={{ width: "21%" }}>ผู้อนุมัติ / วันที่อนุมัติ</th>
                </tr>
              </thead>
              <tbody>
                {activeDrawings.map((d, idx) => (
                  <tr key={d.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{d.code}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{d.title}</div>
                      <div className="pcc-cell-sub">
                        ชุดงาน: {d.packageCode} · {d.packageName}
                        {d.notes ? ` · ${d.notes}` : ""}
                      </div>
                    </td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-neutral">
                        Rev.{d.revision}
                      </span>
                    </td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          d.status === "APPROVED"
                            ? "pcc-pill-green"
                            : d.status === "REJECTED"
                              ? "pcc-pill-red"
                              : "pcc-pill-amber"
                        }`}
                      >
                        {d.statusLabel}
                      </span>
                    </td>
                    <td>
                      <div>{d.approvedBy || "รอพิจารณาอนุมัติ"}</div>
                      <div className="pcc-cell-sub">{d.approvedAtText}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีข้อมูลแบบก่อสร้างและรายการ BOM ที่บันทึกในโครงการนี้
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. รายการถอดปริมาณวัสดุตามแบบ (Bill of Materials — BOM)"
        meta={
          project.workType === "PT"
            ? "ครอบคลุมรายการลวดอัดแรง อุปกรณ์ยึดรั้ง และวัสดุประกอบ PT"
            : "แยกตามหมวดหมู่วัสดุและชิ้นส่วนติดตั้ง"
        }
        keepTogether={allBomItems.length <= 6}
      >
        {allBomItems.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "24%" }}>รายการวัสดุ / ชิ้นส่วน</th>
                  <th style={{ width: "27%" }}>สเปก / อ้างอิงแบบ</th>
                  <th style={{ width: "11%" }} className="is-right">
                    ตามแบบ
                  </th>
                  <th style={{ width: "10%" }} className="is-right">
                    ปรับเพิ่ม
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    รวมสุทธิ
                  </th>
                  <th style={{ width: "10%" }} className="is-center">
                    หน่วย
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from(groupedBom.entries()).map(([category, items]) => (
                  <React.Fragment key={category}>
                    <tr className="pcc-group-row pcc-group-blue">
                      <td colSpan={7}>
                        หมวดหมู่: {category} ({items.length} รายการ)
                      </td>
                    </tr>
                    {items.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="is-center">{idx + 1}</td>
                        <td>
                          <div className="pcc-cell-title">{item.name}</div>
                          <div className="pcc-cell-sub">
                            รหัส: {item.itemCode}
                          </div>
                        </td>
                        <td>
                          <div>{item.spec || "ตามมาตรฐานแบบก่อสร้าง PCC"}</div>
                          <div className="pcc-cell-sub">
                            แบบ: {item.drawingCode} (Rev.{item.drawingRev})
                            {item.requiredDateText !== "—"
                              ? ` · กำหนดใช้ ${item.requiredDateText}`
                              : ""}
                          </div>
                        </td>
                        <td className="is-right">
                          {formatDocNumber(item.quantity, item.quantity % 1 === 0 ? 0 : 2)}
                        </td>
                        <td className="is-right">
                          {item.additionalQty > 0
                            ? `+${formatDocNumber(
                                item.additionalQty,
                                item.additionalQty % 1 === 0 ? 0 : 2
                              )}`
                            : "—"}
                        </td>
                        <td
                          className="is-right"
                          style={{ fontWeight: 700, color: "#0f172a" }}
                        >
                          {formatDocNumber(item.totalQty, item.totalQty % 1 === 0 ? 0 : 2)}
                        </td>
                        <td className="is-center">{item.unit}</td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="is-right">
                    รวมทั้งหมด ({allBomItems.length} รายการ BOM)
                  </td>
                  <td className="is-right">
                    {formatDocNumber(totalBaseQty, totalBaseQty % 1 === 0 ? 0 : 2)}
                  </td>
                  <td className="is-right">
                    {totalAdditionalQty > 0
                      ? `+${formatDocNumber(
                          totalAdditionalQty,
                          totalAdditionalQty % 1 === 0 ? 0 : 2
                        )}`
                      : "0"}
                  </td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {formatDocNumber(totalNetQty, totalNetQty % 1 === 0 ? 0 : 2)}
                  </td>
                  <td className="is-center">รวมหน่วย</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            แบบก่อสร้างที่เลือกยังไม่มีรายการ BOM (Bill of Materials) ในระบบ
          </div>
        )}
      </PccDocSection>

      <PccNoteBox title="หมายเหตุและเกณฑ์ควบคุมแบบ/BOM:" items={notes} />
    </PccDocumentLayout>
  );
}
