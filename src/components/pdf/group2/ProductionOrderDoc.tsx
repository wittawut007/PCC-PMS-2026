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

export function ProductionOrderDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["production-order"];
  const { project, productionOrders, selectedOrderId, teamMatrix } = data;

  const activeOrders = selectedOrderId
    ? productionOrders.filter((o) => o.id === selectedOrderId)
    : productionOrders;

  const primaryOrder = activeOrders[0] ?? null;
  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");
  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");

  // Group items by category
  const grouped = new Map<string, typeof activeOrders>();
  for (const order of activeOrders) {
    const list = grouped.get(order.category) ?? [];
    list.push(order);
    grouped.set(order.category, list);
  }

  const totalQty = activeOrders.reduce((s, o) => s + o.quantity, 0);
  const allReady =
    activeOrders.length > 0 && activeOrders.every((o) => o.status === "READY");
  const hasUrgent = activeOrders.some((o) => o.priority === "urgent");

  const docNumber =
    selectedOrderId && primaryOrder
      ? primaryOrder.orderNo
      : `PRD-${project.code}`;

  const historyRows = activeOrders.flatMap((o) =>
    o.history.map((h, i) => ({
      id: `${o.id}-${i}`,
      orderNo: o.orderNo,
      date: h.date,
      text: h.text,
      statusLabel: o.statusLabel,
    }))
  );

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบสั่งผลิต (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={primaryOrder ? primaryOrder.createdAtText : project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="คำสั่งผลิตชิ้นส่วนคอนกรีตสำเร็จรูปและวัสดุส่วนขาด สำหรับไลน์ผลิตโรงงาน PCC"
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
          roleLabel: "ผู้วางแผนวัสดุ / ผู้ออกคำขอ",
          name:
            whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการผู้อนุมัติ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
        {
          roleLabel: "หัวหน้าฝ่ายผลิต / ผู้ยืนยันคิวผลิต",
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะการผลิต",
            value:
              activeOrders.length === 0
                ? "ยังไม่มีใบสั่งผลิต"
                : allReady
                  ? "✓ ผลิตเสร็จพร้อมส่ง"
                  : primaryOrder?.statusLabel || "กำลังดำเนินการ",
            tone:
              activeOrders.length === 0
                ? "muted"
                : allReady
                  ? "green"
                  : "blue",
          },
          {
            label: "โรงผลิต / ไลน์ผลิต",
            value: primaryOrder?.factory || "โรงงานพรีคาสท์ PCC",
            sub: primaryOrder?.requestNo
              ? `อ้างอิงคำขอ ${primaryOrder.requestNo}`
              : undefined,
          },
          {
            label: "จำนวนคำสั่ง / ชิ้นรวม",
            value: `${activeOrders.length} คำสั่ง · ${formatDocNumber(totalQty, 0)} ชิ้น`,
            tone: "blue",
          },
          {
            label: "กำหนดพร้อมส่งเป้าหมาย",
            value: primaryOrder?.readyDateFullText || "รอยืนยันวันพร้อมส่ง",
            sub: hasUrgent ? "มีรายการเร่งด่วน (Urgent)" : "ความสำคัญระดับปกติ",
            tone: hasUrgent ? "amber" : "default",
          },
        ]}
      />

      <PccDocSection
        title="1. รายการชิ้นส่วนสั่งผลิต (Production Order Schedule)"
        meta={
          selectedOrderId
            ? `แสดงเฉพาะคำสั่ง ${docNumber}`
            : `รวม ${activeOrders.length} ใบสั่งผลิต`
        }
        keepTogether={activeOrders.length <= 6}
      >
        {activeOrders.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "13%" }}>เลขที่คำสั่ง</th>
                  <th style={{ width: "22%" }}>รายการชิ้นส่วน / สเปก</th>
                  <th style={{ width: "20%" }}>โรงผลิต</th>
                  <th style={{ width: "10%" }} className="is-right">
                    จำนวน
                  </th>
                  <th style={{ width: "12%" }} className="is-center">
                    พร้อมส่ง
                  </th>
                  <th style={{ width: "18%" }} className="is-center">
                    สถานะ / ความเร่งด่วน
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from(grouped.entries()).map(([cat, list]) => (
                  <React.Fragment key={cat}>
                    <tr className="pcc-group-row pcc-group-neutral">
                      <td colSpan={7}>
                        หมวดหมู่: {cat} ({list.length} รายการ)
                      </td>
                    </tr>
                    {list.map((o, idx) => (
                      <tr key={o.id}>
                        <td className="is-center">{idx + 1}</td>
                        <td>
                          <span className="pcc-pill pcc-pill-blue">
                            {o.orderNo}
                          </span>
                          {o.requestNo && (
                            <div className="pcc-cell-sub">{o.requestNo}</div>
                          )}
                        </td>
                        <td>
                          <div className="pcc-cell-title">
                            {o.itemName} ({o.itemCode})
                          </div>
                          <div className="pcc-cell-sub">
                            {o.spec || "ตามแบบผลิตมาตรฐาน PCC"}
                            {o.notes ? ` · ${o.notes}` : ""}
                          </div>
                        </td>
                        <td>{o.factory}</td>
                        <td className="is-right" style={{ fontWeight: 700 }}>
                          {formatDocNumber(o.quantity, 0)} {o.unit}
                        </td>
                        <td
                          className="is-center"
                          style={{ fontSize: "10px", whiteSpace: "nowrap" }}
                        >
                          {o.readyDateText}
                        </td>
                        <td className="is-center">
                          <span
                            className={`pcc-pill ${
                              o.status === "READY"
                                ? "pcc-pill-green"
                                : o.status === "PRODUCING"
                                  ? "pcc-pill-blue"
                                  : o.status === "CANCELLED"
                                    ? "pcc-pill-red"
                                    : "pcc-pill-amber"
                            }`}
                          >
                            {o.statusLabel}
                          </span>
                          {o.priority === "urgent" && (
                            <div
                              className="pcc-cell-sub"
                              style={{ color: "#dc2626", fontWeight: 700 }}
                            >
                              {o.priorityLabel}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
              <tfoot>
                {(() => {
                  const uniqueUnits = Array.from(
                    new Set(activeOrders.map((o) => o.unit).filter(Boolean))
                  );
                  const totalUnitLabel =
                    uniqueUnits.length === 1 ? uniqueUnits[0] : "หน่วย";
                  return (
                    <tr>
                      <td colSpan={4} className="is-right">
                        รวมทั้งหมด ({activeOrders.length} รายการสั่งผลิต)
                      </td>
                      <td
                        className="is-right"
                        style={{ color: "#2563eb", whiteSpace: "nowrap" }}
                      >
                        {formatDocNumber(totalQty, 0)} {totalUnitLabel}
                      </td>
                      <td className="is-center" style={{ whiteSpace: "nowrap" }}>
                        ตามกำหนดผลิต
                      </td>
                      <td className="is-center">
                        {allReady ? "พร้อมจัดส่งครบ" : "อยู่ระหว่างผลิต"}
                      </td>
                    </tr>
                  );
                })()}
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีคำสั่งผลิตส่วนขาด (Production Order) ในโครงการนี้
          </div>
        )}
      </PccDocSection>

      {historyRows.length > 0 && (
        <PccDocSection
          title="2. ประวัติการอัปเดตคิวผลิตและการติดตาม (Production Queue Log)"
          meta={`${historyRows.length} บันทึก`}
          keepTogether={historyRows.length <= 6}
        >
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "16%" }}>เลขที่คำสั่ง</th>
                  <th style={{ width: "18%" }}>วันเวลาอัปเดต</th>
                  <th style={{ width: "48%" }}>รายละเอียดความคืบหน้า</th>
                  <th style={{ width: "18%" }} className="is-center">
                    สถานะล่าสุด
                  </th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <span className="pcc-pill pcc-pill-neutral">
                        {h.orderNo}
                      </span>
                    </td>
                    <td>{h.date}</td>
                    <td>{h.text}</td>
                    <td className="is-center">{h.statusLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PccDocSection>
      )}

      <PccNoteBox
        title="ข้อกำหนดการผลิตและตรวจปล่อยสินค้าโรงงาน:"
        items={[
          "โรงงานต้องผลิตชิ้นส่วนตามแบบ Shop Drawing Revision ที่อนุมัติแล้ว และบันทึก Lot/Piece ID เพื่อเชื่อมโยง Traceability ถึงหน้างาน",
          "ชิ้นส่วนที่ผลิตเสร็จต้องผ่านการตรวจคุณภาพโรงงาน (Factory QC Release) ก่อนย้ายเข้าคลังพร้อมส่งหรือจัดเที่ยวรถขนส่ง",
          "ต้นทุนผลิตชิ้นส่วนให้ถือตามระบบโรงงาน/ต้นทุนฐานที่กำหนด ไม่ลงต้นทุนซ้ำซ้อนกับการรับเข้าคลัง",
        ]}
      />
    </PccDocumentLayout>
  );
}
