import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP2_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group2DocumentData } from "@/lib/pdf/group2-data";

export function WarehouseConfirmDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["warehouse-confirm"];
  const { project, materialRequests, selectedRequestId, teamMatrix } = data;

  const req =
    materialRequests.find((r) => r.id === selectedRequestId) ??
    materialRequests[0] ??
    null;

  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");
  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");

  const items = req?.items ?? [];
  const totalRequested = items.reduce((s, i) => s + i.quantity, 0);
  const totalAllocated = items.reduce((s, i) => s + i.allocated, 0);
  const totalConfirmed = items.reduce(
    (s, i) => s + (i.confirmed ?? i.allocated),
    0
  );
  const totalShortage = items.reduce((s, i) => s + (i.shortage ?? 0), 0);
  const totalLinkedProd =
    req?.linkedOrders.reduce((s, o) => s + o.quantity, 0) ?? 0;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขอ้างอิงคลัง (${def.code})`}
      docNumber={req?.externalRef || `WH-${project.code}`}
      revision={req?.drawingRev?.replace(/^Rev\./i, "") || "01"}
      createdAtText={req?.confirmedAtText !== "—" && req ? req.confirmedAtText : req?.createdAtText || project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกรับผลจัดสรรและยอดคงเหลือจากคลังสินค้าภายนอก เพื่อปลดล็อกการจัดเที่ยวขนส่งและสั่งผลิตส่วนขาด"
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
          roleLabel: "เจ้าหน้าที่คลังต้นทางผู้ยืนยัน",
          name: req?.confirmedBy || undefined,
        },
        {
          roleLabel: "ผู้ประสานวัสดุผู้บันทึกเข้า PMS",
          name:
            whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการรับทราบ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${req?.externalRef || req?.requestNo || project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ยอดขอเบิกรวม (ตาม MR)",
            value: formatDocNumber(totalRequested, 0),
            unit: "หน่วย",
            sub: req ? `อ้างอิงคำขอ ${req.requestNo}` : "ยังไม่มีใบขอเบิก",
            tone: "blue",
          },
          {
            label: "คลังยืนยันพร้อมจัดสรร",
            value: formatDocNumber(totalConfirmed, 0),
            unit: "หน่วย",
            sub: `จัดสรรเข้าชุดงาน ${formatDocNumber(totalAllocated, 0)} หน่วย`,
            tone: "green",
          },
          {
            label: "ส่วนขาดที่ต้องผลิตเพิ่ม",
            value: formatDocNumber(totalShortage, 0),
            unit: "หน่วย",
            sub: totalShortage > 0 ? "ต้องออกใบสั่งผลิตชดเชย" : "สต็อกมีครบตามขอ",
            tone: totalShortage > 0 ? "amber" : "slate",
          },
          {
            label: "เปิดใบสั่งผลิตแล้ว",
            value: formatDocNumber(totalLinkedProd, 0),
            unit: "หน่วย",
            sub: `เชื่อมโยง ${req?.linkedOrders.length ?? 0} คำสั่งผลิต`,
            tone: "slate",
          },
        ]}
      />

      <PccDocSection
        title="1. ข้อมูลการตอบกลับและตำแหน่งจัดเก็บในคลังภายนอก"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดการยืนยันจากคลังต้นทาง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เลขยืนยันคลังภายนอก</dt>
                <dd>{req?.externalRef || "รอยืนยัน"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ชื่อคลังสินค้า</dt>
                <dd>{req?.warehouseName || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>โซน / ตำแหน่งจัดเก็บ</dt>
                <dd>{req?.storageLocation || "—"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้ยืนยัน / วันเวลา</dt>
                <dd>
                  {req?.confirmedBy
                    ? `${req.confirmedBy} · ${req.confirmedAtText}`
                    : "รอตอบกลับ"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เอกสารอ้างอิงและคำแนะนำคลัง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>คำขอเบิกวัสดุ (MR)</dt>
                <dd>
                  {req
                    ? `${req.requestNo} (${req.packageCode})`
                    : "—"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ไฟล์แนบจากคลัง</dt>
                <dd>{req?.responseFileUrl || "ไม่มีไฟล์แนบเพิ่มเติม"}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>หมายเหตุจากคลัง</dt>
                <dd>{req?.warehouseNotes || "—"}</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. เปรียบเทียบยอดขอเบิก ยอดจัดสรร และส่วนขาดรายรายการ"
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
                  <th style={{ width: "28%" }}>รหัส / รายการวัสดุ</th>
                  <th style={{ width: "11%" }} className="is-right">
                    ยอดขอเบิก
                  </th>
                  <th style={{ width: "11%" }} className="is-right">
                    คลังยืนยัน
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    จัดสรรใช้งาน
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    ส่วนขาด
                  </th>
                  <th style={{ width: "20%" }}>สถานะผลยืนยัน</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const confirmedQty = item.confirmed ?? item.allocated;
                  const shortageQty = item.shortage ?? 0;
                  return (
                    <tr key={item.id}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <div className="pcc-cell-title">{item.description}</div>
                        <div className="pcc-cell-sub">
                          รหัส: {item.itemCode} · หน่วย: {item.unit}
                        </div>
                      </td>
                      <td className="is-right">
                        {formatDocNumber(item.quantity, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{ fontWeight: 700, color: "#16a34a" }}
                      >
                        {formatDocNumber(confirmedQty, 0)}
                      </td>
                      <td className="is-right">
                        {formatDocNumber(item.allocated, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{
                          fontWeight: 700,
                          color: shortageQty > 0 ? "#d97706" : "#64748b",
                        }}
                      >
                        {formatDocNumber(shortageQty, 0)}
                      </td>
                      <td>
                        {shortageQty > 0 ? (
                          <span className="pcc-pill pcc-pill-amber">
                            ยืนยันบางส่วน · ขาด {formatDocNumber(shortageQty, 0)}{" "}
                            {item.unit}
                          </span>
                        ) : (
                          <span className="pcc-pill pcc-pill-green">
                            ยืนยันครบจำนวน
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="is-right">
                    รวมทั้งหมด ({items.length} รายการ)
                  </td>
                  <td className="is-right">{formatDocNumber(totalRequested, 0)}</td>
                  <td className="is-right" style={{ color: "#16a34a" }}>
                    {formatDocNumber(totalConfirmed, 0)}
                  </td>
                  <td className="is-right">{formatDocNumber(totalAllocated, 0)}</td>
                  <td
                    className="is-right"
                    style={{
                      color: totalShortage > 0 ? "#d97706" : "#64748b",
                    }}
                  >
                    {formatDocNumber(totalShortage, 0)}
                  </td>
                  <td>
                    {totalShortage > 0 ? "ต้องติดตามผลิตส่วนขาด" : "ครบตามขอ"}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีรายการยืนยันจัดสรรจากคลังภายนอกสำหรับโครงการนี้
          </div>
        )}
      </PccDocSection>

      {req && req.linkedOrders.length > 0 && (
        <PccDocSection
          title="3. ใบสั่งผลิตส่วนขาดที่เชื่อมโยงกับคำขอนี้ (Linked Production Orders)"
          meta={`จำนวน ${req.linkedOrders.length} คำสั่งผลิต`}
          keepTogether={req.linkedOrders.length <= 6}
        >
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "16%" }}>เลขที่ใบสั่งผลิต</th>
                  <th style={{ width: "28%" }}>รายการชิ้นส่วน</th>
                  <th style={{ width: "15%" }} className="is-right">
                    จำนวนสั่งผลิต
                  </th>
                  <th style={{ width: "17%" }}>กำหนดพร้อมส่ง</th>
                  <th style={{ width: "18%" }} className="is-center">
                    สถานะผลิต
                  </th>
                </tr>
              </thead>
              <tbody>
                {req.linkedOrders.map((o, idx) => (
                  <tr key={o.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{o.orderNo}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{o.itemName}</div>
                      <div className="pcc-cell-sub">{o.factory}</div>
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {formatDocNumber(o.quantity, 0)} {o.unit}
                    </td>
                    <td>{o.readyDateText}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          o.status === "READY"
                            ? "pcc-pill-green"
                            : o.status === "PRODUCING"
                              ? "pcc-pill-blue"
                              : "pcc-pill-amber"
                        }`}
                      >
                        {o.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PccDocSection>
      )}

      <PccNoteBox
        title="หมายเหตุการเชื่อมโยงคลังภายนอก:"
        items={[
          "คลังสินค้าหลักบริหารสต็อกภายนอกระบบ PMS — เอกสารนี้บันทึกยอดจัดสรรและยอดขาดยืนยันเพื่อใช้ติดตามงานผลิตและขนส่งเท่านั้น",
          "เมื่อสินค้าจากคลังภายนอกพร้อมส่ง ให้ส่งต่อข้อมูลเข้าโมดูลขนส่ง (DOC-TRN-01 / DOC-TRN-02) เพื่อนัดปล่อยรถเข้าหน้างาน",
        ]}
      />
    </PccDocumentLayout>
  );
}
