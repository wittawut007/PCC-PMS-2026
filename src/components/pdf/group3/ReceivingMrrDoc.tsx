import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
  PccPhotoGrid,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP3_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group3DocumentData } from "@/lib/pdf/group3-data";
import {
  cleanSignerName,
  receivingToneClass,
  resolveGroup3TeamName,
  resolveSelectedTrip,
} from "./group3-helpers";

interface ReceivingMrrDocProps {
  data: Group3DocumentData;
}

export function ReceivingMrrDoc({ data }: ReceivingMrrDocProps) {
  const def = GROUP3_DOCUMENTS["receiving-mrr"];
  const trip = resolveSelectedTrip(data);
  const rec = trip?.receiving ?? null;

  const docNumber = rec
    ? `MRR-${trip?.tripNo || rec.id}`
    : trip
      ? `MRR-${trip.tripNo}`
      : `MRR-${data.project.code}`;

  const deliveredQty = rec?.deliveredQty ?? trip?.cargoQty ?? 0;
  const actualQty = rec?.actualQty ?? 0;
  const goodQty = rec?.goodQty ?? 0;
  const badQty = rec?.badQty ?? 0;
  const missingQty = rec?.missingQty ?? 0;

  const siteSigner =
    cleanSignerName(rec?.receivedBy) || resolveGroup3TeamName(data, "SITE_ENGINEER");
  const driverSigner =
    cleanSignerName(trip?.driverName) || resolveGroup3TeamName(data, "TRANSPORT");
  const qcOrPmSigner =
    resolveGroup3TeamName(data, "QC_INSPECTOR") ||
    resolveGroup3TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบตรวจรับ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={rec?.receivedAtText || trip?.scheduledAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกการตรวจนับจำนวนและสภาพวัสดุจริงที่หน้างาน แยกยอดรับดี ชำรุด และขาดส่ง"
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
          roleLabel: "ผู้ตรวจรับวัสดุหน้างาน",
          name: siteSigner,
          dateText: rec?.receivedAtShortText || undefined,
        },
        {
          roleLabel: "พนักงานขับรถรับทราบผลนับ",
          name: driverSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC / ผู้จัดการโครงการ",
          name: qcOrPmSigner,
        },
      ]}
      footerRef={`${def.code}-${trip?.tripNo || docNumber}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ยอดส่งมอบตาม DN",
            value: formatDocNumber(deliveredQty, 0),
            unit: trip?.unit || "หน่วย",
            sub: trip ? `อ้างอิง ${trip.deliveryNoteNo}` : "รอข้อมูลเที่ยวรถ",
            tone: "blue",
          },
          {
            label: "ยอดรับดีพร้อมใช้งาน",
            value: formatDocNumber(goodQty, 0),
            unit: trip?.unit || "หน่วย",
            sub: rec ? `นับจริงหน้างาน ${formatDocNumber(actualQty, 0)}` : "ยังไม่ได้ตรวจรับ",
            tone: "green",
          },
          {
            label: "ยอดชำรุด / เสียหาย",
            value: formatDocNumber(badQty, 0),
            unit: trip?.unit || "หน่วย",
            sub: badQty > 0 ? "แยกไว้พื้นที่กักกัน (Quarantine)" : "ไม่พบรายการชำรุด",
            tone: badQty > 0 ? "red" : "slate",
          },
          {
            label: "ยอดขาดจำนวนระหว่างขนส่ง",
            value: formatDocNumber(missingQty, 0),
            unit: trip?.unit || "หน่วย",
            sub: missingQty > 0 ? "ต้องติดตามส่งชดเชย" : "จำนวนครบถ้วน",
            tone: missingQty > 0 ? "amber" : "slate",
          },
        ]}
      />

      {trip ? (
        <>
          <PccDocSection
            title="1. ข้อมูลการตรวจรับและอ้างอิงเที่ยวขนส่ง"
            keepTogether
          >
            <div className="pcc-kv-grid">
              <section className="pcc-doc-card">
                <h4>รายละเอียดเที่ยวรถและใบส่งของ</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>เที่ยวขนส่ง / ใบส่งของ</dt>
                    <dd>
                      {trip.tripNo} · {trip.deliveryNoteNo}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>คลังต้นทาง → ปลายทาง</dt>
                    <dd>
                      {trip.warehouseName || trip.origin} → {trip.destination}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>พนักงานขับรถ / ทะเบียน</dt>
                    <dd>
                      {trip.driverName} · {trip.plateNo}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เวลาถึงหน้างาน</dt>
                    <dd>{trip.arrivedAtText}</dd>
                  </div>
                </dl>
              </section>

              <section className="pcc-doc-card">
                <h4>ผลการตรวจรับปลายทาง</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>สถานะการตรวจรับ</dt>
                    <dd>
                      <span className={`pcc-pill ${receivingToneClass(rec)}`}>
                        {rec?.statusLabel || "รอตรวจรับปลายทาง"}
                      </span>
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ผู้ตรวจรับ / วันเวลา</dt>
                    <dd>
                      {rec
                        ? `${rec.receivedBy} (${rec.receivedAtText})`
                        : "รอลงบันทึกผลตรวจรับ"}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>รายละเอียดสภาพ / กักกัน</dt>
                    <dd>{rec?.damageNotes || "สภาพสมบูรณ์ตามแบบ"}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>สรุปบันทึกหน้างาน</dt>
                    <dd>{rec?.notes || "—"}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </PccDocSection>

          <PccDocSection
            title="2. ตารางเปรียบเทียบยอดส่งมอบและผลตรวจรับจริง"
            meta={rec ? `รหัสตรวจรับ ${rec.id}` : "รอผลตรวจรับ"}
            keepTogether
          >
            <div className="pcc-doc-table-wrap">
              <table className="pcc-doc-table">
                <thead>
                  <tr>
                    <th style={{ width: "5%" }} className="is-center">
                      NO.
                    </th>
                    <th style={{ width: "31%" }}>รหัส / รายการวัสดุ</th>
                    <th style={{ width: "10%" }} className="is-right">
                      ตาม DN
                    </th>
                    <th style={{ width: "10%" }} className="is-right">
                      นับจริง
                    </th>
                    <th style={{ width: "10%" }} className="is-right">
                      รับดี
                    </th>
                    <th style={{ width: "10%" }} className="is-right">
                      ชำรุด
                    </th>
                    <th style={{ width: "8%" }} className="is-right">
                      ขาด
                    </th>
                    <th style={{ width: "16%" }} className="is-center">
                      ผลตรวจรับ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {trip.cargoItems.map((item, idx) => (
                    <tr key={`${item.itemCode}-${idx}`}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <div className="pcc-cell-title">{item.description}</div>
                        <div className="pcc-cell-sub">
                          {item.itemCode} · หน่วย {item.unit}
                        </div>
                      </td>
                      <td className="is-right">{formatDocNumber(deliveredQty, 0)}</td>
                      <td className="is-right" style={{ fontWeight: 700 }}>
                        {rec ? formatDocNumber(actualQty, 0) : "—"}
                      </td>
                      <td
                        className="is-right"
                        style={{ color: "#16a34a", fontWeight: 700 }}
                      >
                        {rec ? formatDocNumber(goodQty, 0) : "—"}
                      </td>
                      <td
                        className="is-right"
                        style={{
                          color: badQty > 0 ? "#dc2626" : "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        {rec ? formatDocNumber(badQty, 0) : "—"}
                      </td>
                      <td
                        className="is-right"
                        style={{
                          color: missingQty > 0 ? "#d97706" : "#64748b",
                          fontWeight: 700,
                        }}
                      >
                        {rec ? formatDocNumber(missingQty, 0) : "—"}
                      </td>
                      <td className="is-center">
                        <span className={`pcc-pill ${receivingToneClass(rec)}`}>
                          {rec
                            ? badQty > 0 || missingQty > 0
                              ? "รับบางส่วน / กักกัน"
                              : "รับครบผ่านเกณฑ์"
                            : "รอตรวจรับ"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2} className="is-right">
                      รวมผลตรวจรับทั้งหมด
                    </td>
                    <td className="is-right">{formatDocNumber(deliveredQty, 0)}</td>
                    <td className="is-right">{rec ? formatDocNumber(actualQty, 0) : "—"}</td>
                    <td className="is-right" style={{ color: "#16a34a" }}>
                      {rec ? formatDocNumber(goodQty, 0) : "—"}
                    </td>
                    <td
                      className="is-right"
                      style={{ color: badQty > 0 ? "#dc2626" : "#334155" }}
                    >
                      {rec ? formatDocNumber(badQty, 0) : "—"}
                    </td>
                    <td
                      className="is-right"
                      style={{ color: missingQty > 0 ? "#d97706" : "#334155" }}
                    >
                      {rec ? formatDocNumber(missingQty, 0) : "—"}
                    </td>
                    <td className="is-center">{trip.unit}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </PccDocSection>

          <PccDocSection
            title="3. หลักฐานภาพถ่ายและไฟล์แนบตรวจรับ"
            meta={`แนบทั้งหมด ${trip.attachments.length} รายการ`}
            keepTogether={trip.attachments.length <= 6}
          >
            <PccPhotoGrid
              items={trip.attachments}
              emptyText="ยังไม่มีภาพถ่ายหรือไฟล์เอกสารตรวจรับที่แนบในระบบสำหรับเที่ยวนี้"
            />
          </PccDocSection>
        </>
      ) : (
        <div className="pcc-empty-box">
          ยังไม่มีข้อมูลเที่ยวขนส่งและใบตรวจรับในโครงการนี้
        </div>
      )}

      <PccNoteBox
        title="แนวทางการบันทึกผลตรวจรับวัสดุหน้างาน:"
        items={[
          "ยอดรับดีพร้อมใช้งาน (Good) เท่านั้นที่จะนำไปนับเข้าสต็อกพร้อมติดตั้งหน้างาน และใช้ประกอบเบิกผลงาน",
          "กรณีมีรายการชำรุดหรือขาดจำนวน ระบบเชื่อมต่อไปยังรายงานสินค้าเสียหาย/ขาดส่ง (DOC-TRN-04) เพื่อเปิดผลิตหรือจัดเที่ยวรถทดแทน",
        ]}
      />
    </PccDocumentLayout>
  );
}
