import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP3_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group3DocumentData } from "@/lib/pdf/group3-data";
import {
  cleanSignerName,
  resolveGroup3TeamName,
  resolveSelectedTrip,
} from "./group3-helpers";

interface DeliveryNoteDocProps {
  data: Group3DocumentData;
}

/**
 * DOC-TRN-02 Delivery Note (Formal External Header, strictly NO prices/costs/budgets).
 */
export function DeliveryNoteDoc({ data }: DeliveryNoteDocProps) {
  const def = GROUP3_DOCUMENTS["delivery-note"];
  const trip = resolveSelectedTrip(data);

  const docNumber = trip?.deliveryNoteNo || `DN-${data.project.code}`;
  const warehouseSigner = resolveGroup3TeamName(data, "WAREHOUSE");
  const transportMemberSigner = resolveGroup3TeamName(data, "TRANSPORT");
  const siteSigner = resolveGroup3TeamName(data, "SITE_ENGINEER");
  const driverSigner = cleanSignerName(trip?.driverName) || transportMemberSigner;
  const receiverSigner =
    cleanSignerName(trip?.receiving?.receivedBy) || siteSigner;

  const totalDeliveredQty = trip
    ? trip.cargoItems.reduce((sum, item) => sum + item.quantity, 0)
    : 0;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบส่งของ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={trip?.departedAtText && trip.departedAtText !== "—" ? trip.departedAtText : trip?.scheduledAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="เอกสารกำกับสินค้าสำหรับส่งมอบผู้รับปลายทางและตรวจรับเข้าหน้างาน (แสดงเฉพาะปริมาณและสเปกสินค้า)"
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
          roleLabel: "ผู้ปล่อยสินค้า / คลังต้นทาง",
          name: warehouseSigner,
        },
        {
          roleLabel: "พนักงานขับรถ / ผู้ส่งมอบ",
          name: driverSigner,
        },
        {
          roleLabel: "ผู้รับสินค้าหน้างาน",
          name: receiverSigner,
          dateText: trip?.receiving?.receivedAtShortText || undefined,
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "เลขที่ใบส่งของ (DN)",
            value: docNumber,
            sub: trip ? `เที่ยวขนส่ง ${trip.tripNo}` : undefined,
            tone: "blue",
          },
          {
            label: "อ้างอิงคำขอ / คลังต้นทาง",
            value: trip?.requestNo || trip?.warehouseRef || "จัดส่งตามแผนงาน",
            sub: trip?.warehouseName || trip?.origin || "คลังภายนอก PCC",
          },
          {
            label: "ปลายทางส่งมอบสินค้า",
            value: trip?.destination || "หน้างานโครงการ",
            sub: trip ? `${trip.packageCode} · ${trip.packageName}` : undefined,
          },
          {
            label: "วันที่จัดส่ง / ส่งมอบ",
            value: trip?.scheduledShortText || "—",
            sub:
              trip && trip.arrivedAtText !== "—"
                ? `ถึงหน้างาน ${trip.arrivedAtText}`
                : "ตามกำหนดนัดส่งหน้างาน",
            tone: trip?.status === "COMPLETED" ? "green" : "default",
          },
        ]}
      />

      {trip ? (
        <>
          <PccDocSection title="1. ข้อมูลผู้รับมอบและยานพาหนะจัดส่ง" keepTogether>
            <div className="pcc-kv-grid">
              <section className="pcc-doc-card">
                <h4>สถานที่ส่งมอบและผู้รับปลายทาง</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>โครงการ / ผู้ว่าจ้าง</dt>
                    <dd>{data.project.clientName}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>สถานที่จัดส่ง</dt>
                    <dd>{data.project.siteAddress}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>พื้นที่ลงสินค้า / ชุดงาน</dt>
                    <dd>
                      {trip.destination} ({trip.packageCode})
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ผู้รับมอบหน้างาน</dt>
                    <dd>{receiverSigner || "วิศวกรหน้างาน / ผู้รับมอบ"}</dd>
                  </div>
                </dl>
              </section>

              <section className="pcc-doc-card">
                <h4>รายละเอียดรถขนส่งและต้นทาง</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>ต้นทางปล่อยสินค้า</dt>
                    <dd>{trip.warehouseName || trip.origin}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>พนักงานขับรถ</dt>
                    <dd>
                      {trip.driverName}
                      {trip.driverPhone ? ` · ${trip.driverPhone}` : ""}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ทะเบียนรถ</dt>
                    <dd>{trip.plateNo}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เอกสารอ้างอิงภายใน</dt>
                    <dd>
                      {[trip.tripNo, trip.requestNo, trip.warehouseRef]
                        .filter(Boolean)
                        .join(" / ")}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </PccDocSection>

          <PccDocSection
            title="2. รายการสินค้าที่จัดส่ง (Delivered Items)"
            meta={`ทั้งหมด ${trip.cargoItems.length} รายการ`}
            keepTogether
          >
            <div className="pcc-doc-table-wrap">
              <table className="pcc-doc-table">
                <thead>
                  <tr>
                    <th style={{ width: "6%" }} className="is-center">
                      NO.
                    </th>
                    <th style={{ width: "16%" }}>รหัสสินค้า</th>
                    <th style={{ width: "38%" }}>รายการสินค้า / รายละเอียด</th>
                    <th style={{ width: "14%" }} className="is-right">
                      จำนวนที่ส่ง
                    </th>
                    <th style={{ width: "10%" }} className="is-center">
                      หน่วย
                    </th>
                    <th style={{ width: "16%" }}>สภาพ / หมายเหตุ</th>
                  </tr>
                </thead>
                <tbody>
                  {trip.cargoItems.map((item, idx) => (
                    <tr key={`${item.itemCode}-${idx}`}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <span className="pcc-pill pcc-pill-blue">
                          {item.itemCode}
                        </span>
                      </td>
                      <td>
                        <div className="pcc-cell-title">{item.description}</div>
                        <div className="pcc-cell-sub">
                          {item.spec || "ตามแบบก่อสร้างมาตรฐาน PCC"} ·{" "}
                          {item.packageRef}
                        </div>
                      </td>
                      <td className="is-right" style={{ fontWeight: 700 }}>
                        {formatDocNumber(item.quantity, 0)}
                      </td>
                      <td className="is-center">{item.unit}</td>
                      <td>
                        {trip.receiving
                          ? `ตรวจรับแล้ว (ดี ${formatDocNumber(trip.receiving.goodQty, 0)}${
                              trip.receiving.badQty > 0
                                ? ` / เสีย ${formatDocNumber(trip.receiving.badQty, 0)}`
                                : ""
                            })`
                          : "รอตรวจนับหน้างาน"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="is-right">
                      รวมจำนวนจัดส่งทั้งสิ้น ({trip.cargoItems.length} รายการ)
                    </td>
                    <td className="is-right" style={{ color: "#2563eb" }}>
                      {formatDocNumber(totalDeliveredQty, 0)}
                    </td>
                    <td className="is-center">{trip.unit}</td>
                    <td>ตรวจนับครบก่อนลงนาม</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </PccDocSection>
        </>
      ) : (
        <div className="pcc-empty-box">
          ยังไม่มีข้อมูลเที่ยวจัดส่งสำหรับออกใบส่งของ
        </div>
      )}

      <PccNoteBox
        title="เงื่อนไขการรับมอบสินค้าหน้างาน:"
        items={[
          "ผู้รับสินค้ากรุณาตรวจนับจำนวนและตรวจสอบสภาพภายนอกของสินค้าต่อหน้าพนักงานขับรถก่อนลงนามรับมอบ",
          "หากพบสินค้าชำรุด บิ่น แตก หรือไม่ครบตามจำนวนที่ระบุ ให้บันทึกหมายเหตุในใบส่งของและออกใบตรวจรับ (MRR) ทันที",
        ]}
      />
    </PccDocumentLayout>
  );
}
