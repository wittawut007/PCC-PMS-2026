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

export function MaterialRequestDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["material-request"];
  const { project, materialRequests, selectedRequestId, teamMatrix, ptAp1Gate } =
    data;

  const req =
    materialRequests.find((r) => r.id === selectedRequestId) ??
    materialRequests[0] ??
    null;

  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");
  const siteMember = teamMatrix.find((m) => m.roleCode === "SITE_ENGINEER");
  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");

  const items = req?.items ?? [];
  const grouped = new Map<string, typeof items>();
  for (const item of items) {
    const list = grouped.get(item.category) ?? [];
    list.push(item);
    grouped.set(item.category, list);
  }

  const totalRequested = items.reduce((s, i) => s + i.quantity, 0);
  const totalAllocated = items.reduce((s, i) => s + i.allocated, 0);
  const totalShortage = items.reduce((s, i) => s + (i.shortage ?? 0), 0);

  const isApproved = req?.status === "APPROVED" || req?.status === "CLOSED";
  const isRejected = req?.status === "REJECTED";

  const notes = [
    "เอกสารนี้ใช้ขอเบิกและจัดชุดวัสดุส่งต่อไปยังคลังสินค้าภายนอก คลังหลักจะตรวจยอดพร้อมส่งและยืนยันกลับก่อนปล่อยรถขนส่ง",
    "การเบิกจ่ายวัสดุแยกออกจากคำขอเบิกเงินสด และต้องอ้างอิงชุดงานกับแบบก่อสร้าง Revision ที่อนุมัติแล้ว",
  ];
  if (project.workType === "PT") {
    notes.push(
      `งานพื้นโพสเทนชั่น (PT): การเบิกลวดอัดแรงและสมอยึดต้องผ่านจุดอนุมัติ ${
        ptAp1Gate ? `${ptAp1Gate.gateCode} (${ptAp1Gate.statusLabel})` : "PT-AP1"
      } ก่อนปล่อยวัสดุเข้าหน้างาน`
    );
  }

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบขอเบิก (${def.code})`}
      docNumber={req ? req.requestNo : `MR-${project.code}`}
      revision={req?.drawingRev?.replace(/^Rev\./i, "") || "01"}
      createdAtText={req ? req.createdAtText : project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ใบขอเบิกวัสดุตามรายการ BOM ประจำชุดงาน เพื่อตรวจสอบยอดจัดสรรจากคลังภายนอก"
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
          roleLabel: "ผู้ขอเบิกวัสดุ (Site Engineer)",
          name:
            siteMember?.name !== "ยังไม่แต่งตั้ง"
              ? siteMember?.name
              : undefined,
        },
        {
          roleLabel: "ผู้ประสานวัสดุ / ตรวจ BOM",
          name:
            whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการผู้อนุมัติ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${req ? req.requestNo : project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะคำขอเบิก",
            value: req
              ? isApproved
                ? `✓ ${req.statusLabel}`
                : req.statusLabel
              : "ยังไม่มีคำขอเบิก",
            tone: !req
              ? "muted"
              : isApproved
                ? "green"
                : isRejected
                  ? "red"
                  : "amber",
          },
          {
            label: "ชุดงาน / พื้นที่ติดตั้ง",
            value: req ? `${req.packageCode} · ${req.packageName}` : "ทุกชุดงาน",
            sub: req ? `โซน: ${req.packageZone}` : undefined,
          },
          {
            label: "แบบก่อสร้างอ้างอิง",
            value: req?.drawingCode || "ตามแบบโครงการ",
            sub: req?.drawingRev || undefined,
            tone: "blue",
          },
          {
            label: "กำหนดต้องการใช้หน้างาน",
            value: req?.neededByText || "ตามแผนงานติดตั้ง",
            sub:
              project.workType === "PT" && ptAp1Gate
                ? `${ptAp1Gate.gateCode}: ${ptAp1Gate.statusLabel}`
                : undefined,
          },
        ]}
      />

      <PccDocSection
        title="1. รายการขอเบิกวัสดุและสถานะจัดสรร (Requested Materials)"
        meta={`ทั้งหมด ${items.length} รายการ`}
        keepTogether={items.length <= 6}
      >
        {items.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "30%" }}>รหัส / รายการวัสดุ</th>
                  <th style={{ width: "11%" }} className="is-right">
                    ฐาน BOM
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    จำนวนขอเบิก
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    คลังจัดสรร
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    ส่วนขาด
                  </th>
                  <th style={{ width: "18%" }}>หมายเหตุ / สถานะ</th>
                </tr>
              </thead>
              <tbody>
                {Array.from(grouped.entries()).map(([cat, list]) => (
                  <React.Fragment key={cat}>
                    <tr className="pcc-group-row pcc-group-blue">
                      <td colSpan={7}>
                        หมวดหมู่: {cat} ({list.length} รายการ)
                      </td>
                    </tr>
                    {list.map((item, idx) => {
                      const shortageVal = item.shortage ?? 0;
                      return (
                        <tr key={item.id}>
                          <td className="is-center">{idx + 1}</td>
                          <td>
                            <div className="pcc-cell-title">
                              {item.description}
                            </div>
                            <div className="pcc-cell-sub">
                              รหัส: {item.itemCode} · หน่วย: {item.unit}
                              {item.spec ? ` · ${item.spec}` : ""}
                            </div>
                          </td>
                          <td className="is-right">
                            {item.bomBaseQty !== null
                              ? `${formatDocNumber(
                                  item.bomBaseQty + (item.bomAdditionalQty ?? 0),
                                  0
                                )}`
                              : "—"}
                          </td>
                          <td
                            className="is-right"
                            style={{ fontWeight: 700, color: "#0f172a" }}
                          >
                            {formatDocNumber(
                              item.quantity,
                              item.quantity % 1 === 0 ? 0 : 2
                            )}{" "}
                            {item.unit}
                          </td>
                          <td
                            className="is-right"
                            style={{ fontWeight: 700, color: "#16a34a" }}
                          >
                            {formatDocNumber(
                              item.allocated,
                              item.allocated % 1 === 0 ? 0 : 2
                            )}
                          </td>
                          <td
                            className="is-right"
                            style={{
                              fontWeight: 700,
                              color: shortageVal > 0 ? "#d97706" : "#64748b",
                            }}
                          >
                            {shortageVal > 0
                              ? formatDocNumber(
                                  shortageVal,
                                  shortageVal % 1 === 0 ? 0 : 2
                                )
                              : "0"}
                          </td>
                          <td>
                            {shortageVal > 0 ? (
                              <span className="pcc-pill pcc-pill-amber">
                                ขาด {formatDocNumber(shortageVal, 0)}{" "}
                                {item.unit} · รอผลิต
                              </span>
                            ) : (
                              <span className="pcc-pill pcc-pill-green">
                                พร้อมจัดสรรครบ
                              </span>
                            )}
                            {item.notes && (
                              <div className="pcc-cell-sub">{item.notes}</div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="is-right">
                    รวมทั้งหมด ({items.length} รายการ)
                  </td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {formatDocNumber(totalRequested, 0)}
                  </td>
                  <td className="is-right" style={{ color: "#16a34a" }}>
                    {formatDocNumber(totalAllocated, 0)}
                  </td>
                  <td
                    className="is-right"
                    style={{
                      color: totalShortage > 0 ? "#d97706" : "#64748b",
                    }}
                  >
                    {formatDocNumber(totalShortage, 0)}
                  </td>
                  <td>รวมหน่วยตามรายการ</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีรายการใบขอเบิกวัสดุ (Material Request) ในโครงการนี้
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. การประสานคลังภายนอกและคำแนะนำหน้างาน (Warehouse & Site Coordination)"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>ข้อมูลคลังสินค้าภายนอกต้นทาง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>คลังสินค้า</dt>
                <dd>{req?.warehouseName || "คลังภายนอก / รอยืนยัน"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เลขอ้างอิงคลัง</dt>
                <dd>{req?.externalRef || "รอยืนยันจากคลัง"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ตำแหน่งจัดเก็บ</dt>
                <dd>{req?.storageLocation || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้ยืนยัน / วันที่</dt>
                <dd>
                  {req?.confirmedBy
                    ? `${req.confirmedBy} (${req.confirmedAtText})`
                    : "รอยืนยัน"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>บันทึกหน้างานและหมายเหตุคลัง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>สถานที่จัดส่ง</dt>
                <dd>{project.siteAddress}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>หมายเหตุผู้ขอเบิก</dt>
                <dd>{req?.notes || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>หมายเหตุจากคลัง</dt>
                <dd>{req?.warehouseNotes || "—"}</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccNoteBox title="ข้อกำหนดการขอเบิกและการจ่ายวัสดุ:" items={notes} />
    </PccDocumentLayout>
  );
}
