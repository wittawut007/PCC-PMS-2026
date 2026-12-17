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
  tripStatusToneClass,
} from "./group3-helpers";

interface TripDispatchDocProps {
  data: Group3DocumentData;
}

export function TripDispatchDoc({ data }: TripDispatchDocProps) {
  const def = GROUP3_DOCUMENTS["trip-dispatch"];
  const trip = resolveSelectedTrip(data);

  const docNumber = trip?.tripNo || `DSP-${data.project.code}`;
  const warehouseSigner = resolveGroup3TeamName(data, "WAREHOUSE");
  const transportMemberSigner = resolveGroup3TeamName(data, "TRANSPORT");
  const siteSigner = resolveGroup3TeamName(data, "SITE_ENGINEER");
  const driverSigner = cleanSignerName(trip?.driverName) || transportMemberSigner;

  const totalCargoQty = trip
    ? trip.cargoItems.reduce((sum, item) => sum + item.quantity, 0)
    : 0;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบสั่งงาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={trip?.scheduledAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="แผนจัดส่ง ปล่อยรถบรรทุก ประสานจุดลงสินค้าหน้างาน และติดตามเวลาถึงปลายทาง"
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
          roleLabel: "ผู้จัดเที่ยวขนส่ง / คลังต้นทาง",
          name: warehouseSigner,
        },
        {
          roleLabel: "พนักงานขับรถ / ผู้ส่งมอบ",
          name: driverSigner,
        },
        {
          roleLabel: "ผู้ประสานหน้างาน / รับแจ้งเข้าไซต์",
          name: siteSigner,
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะเที่ยวขนส่ง",
            value: trip ? trip.statusLabel : "ยังไม่มีเที่ยวขนส่ง",
            sub: trip ? `อ้างอิง DN ${trip.deliveryNoteNo}` : undefined,
            tone:
              trip?.status === "COMPLETED"
                ? "green"
                : trip?.status === "CANCELLED"
                  ? "red"
                  : trip
                    ? "blue"
                    : "muted",
          },
          {
            label: "ทะเบียนรถ / พนักงานขับรถ",
            value: trip?.plateNo || "รอยืนยันทะเบียนรถ",
            sub: trip
              ? `${trip.driverName}${trip.driverPhone ? ` · ${trip.driverPhone}` : ""}`
              : undefined,
          },
          {
            label: "เส้นทาง (ต้นทาง → ปลายทาง)",
            value: trip ? `${trip.origin} → ${trip.destination}` : "—",
            sub: trip ? `${trip.packageCode} · ${trip.packageName}` : undefined,
            tone: "blue",
          },
          {
            label: "กำหนดนัดส่ง / ถึงหน้างาน",
            value: trip?.scheduledShortText || "—",
            sub:
              trip && trip.arrivedAtText !== "—"
                ? `ถึงหน้างาน: ${trip.arrivedAtText}`
                : "รออัปเดตเวลาถึงหน้างาน",
          },
        ]}
      />

      {trip ? (
        <>
          <PccDocSection
            title="1. ข้อมูลการปล่อยรถและอ้างอิงเอกสาร"
            keepTogether
          >
            <div className="pcc-kv-grid">
              <section className="pcc-doc-card">
                <h4>ข้อมูลเที่ยวรถและผู้รับผิดชอบ</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>เลขที่เที่ยวรถ</dt>
                    <dd>{trip.tripNo}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ทะเบียนรถขนส่ง</dt>
                    <dd>{trip.plateNo}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>พนักงานขับรถ</dt>
                    <dd>
                      {trip.driverName}
                      {trip.driverPhone ? ` (${trip.driverPhone})` : ""}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>สถานะปัจจุบัน</dt>
                    <dd>
                      <span className={`pcc-pill ${tripStatusToneClass(trip.status)}`}>
                        {trip.statusLabel}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="pcc-doc-card">
                <h4>จุดรับสินค้าและเอกสารอ้างอิง</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>คลัง / โรงงานต้นทาง</dt>
                    <dd>{trip.warehouseName || trip.origin}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>คำขอเบิก (MR) / เลขคลัง</dt>
                    <dd>
                      {[trip.requestNo, trip.warehouseRef].filter(Boolean).join(" · ") ||
                        "จัดส่งรอบผลิต/ทดแทน"}
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เลขใบส่งของ (DN)</dt>
                    <dd>{trip.deliveryNoteNo}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เวลาออกจากต้นทาง</dt>
                    <dd>{trip.departedAtText}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </PccDocSection>

          <PccDocSection
            title="2. รายการวัสดุที่บรรทุกและจัดส่ง"
            meta={`รวม ${trip.cargoItems.length} รายการ`}
            keepTogether
          >
            <div className="pcc-doc-table-wrap">
              <table className="pcc-doc-table">
                <thead>
                  <tr>
                    <th style={{ width: "6%" }} className="is-center">
                      NO.
                    </th>
                    <th style={{ width: "38%" }}>รหัส / รายการสินค้า</th>
                    <th style={{ width: "18%" }}>ชุดงาน / โซน</th>
                    <th style={{ width: "14%" }} className="is-right">
                      จำนวนจัดส่ง
                    </th>
                    <th style={{ width: "10%" }} className="is-center">
                      หน่วย
                    </th>
                    <th style={{ width: "14%" }} className="is-center">
                      เลขใบส่งของ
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
                          รหัส: {item.itemCode}
                          {item.spec ? ` · ${item.spec}` : ""}
                        </div>
                      </td>
                      <td>{item.packageRef}</td>
                      <td className="is-right" style={{ fontWeight: 700 }}>
                        {formatDocNumber(item.quantity, 0)}
                      </td>
                      <td className="is-center">{item.unit}</td>
                      <td className="is-center">
                        <span className="pcc-pill pcc-pill-blue">
                          {item.deliveryNoteNo}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="is-right">
                      รวมยอดบรรทุกเที่ยวนี้ ({trip.cargoItems.length} รายการ)
                    </td>
                    <td className="is-right" style={{ color: "#2563eb" }}>
                      {formatDocNumber(totalCargoQty, 0)}
                    </td>
                    <td className="is-center">{trip.unit}</td>
                    <td className="is-center">{trip.tripNo}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </PccDocSection>

          <PccDocSection
            title="3. ประวัติเหตุการณ์และกำหนดเวลาเที่ยวขนส่ง"
            meta={`${trip.timeline.length} ขั้นตอน`}
            keepTogether={trip.timeline.length <= 6}
          >
            {trip.timeline.length > 0 ? (
              <div className="pcc-doc-table-wrap">
                <table className="pcc-doc-table">
                  <thead>
                    <tr>
                      <th style={{ width: "7%" }} className="is-center">
                        ลำดับ
                      </th>
                      <th style={{ width: "30%" }}>ขั้นตอน / เหตุการณ์</th>
                      <th style={{ width: "23%" }}>วัน-เวลา / เงื่อนไข</th>
                      <th style={{ width: "22%" }}>ผู้บันทึก / หน่วยงาน</th>
                      <th style={{ width: "18%" }} className="is-center">
                        สถานะ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {trip.timeline.map((ev, idx) => (
                      <tr key={`${ev.title}-${idx}`}>
                        <td className="is-center">{idx + 1}</td>
                        <td className="pcc-cell-title">{ev.title}</td>
                        <td>{ev.at}</td>
                        <td>{ev.by}</td>
                        <td className="is-center">
                          <span
                            className={`pcc-pill ${
                              ev.done ? "pcc-pill-green" : "pcc-pill-amber"
                            }`}
                          >
                            {ev.done ? "✓ ดำเนินการแล้ว" : "รอดำเนินการ"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="pcc-empty-box">
                ยังไม่มีประวัติเหตุการณ์ขนส่งที่บันทึกในระบบ
              </div>
            )}
          </PccDocSection>

          <PccDocSection
            title="4. เช็กลิสต์ความพร้อมก่อนปล่อยรถและพื้นที่ลงของหน้างาน"
            keepTogether
          >
            <div className="pcc-doc-table-wrap">
              <table className="pcc-doc-table">
                <thead>
                  <tr>
                    <th style={{ width: "6%" }} className="is-center">
                      NO.
                    </th>
                    <th style={{ width: "42%" }}>รายการตรวจสอบความพร้อม</th>
                    <th style={{ width: "18%" }}>ผู้รับผิดชอบ</th>
                    <th style={{ width: "22%" }}>เกณฑ์ / เอกสารประกอบ</th>
                    <th style={{ width: "12%" }} className="is-center">
                      ผลตรวจ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="is-center">1</td>
                    <td>ตรวจนับจำนวน รหัสชิ้นส่วน และสภาพไม่บิ่นร้าวก่อนขึ้นรถ</td>
                    <td>คลัง / โรงผลิต</td>
                    <td>เทียบใบยืนยันคลัง / Mill Cert</td>
                    <td className="is-center">[ ] ผ่าน</td>
                  </tr>
                  <tr>
                    <td className="is-center">2</td>
                    <td>การวางไม้หมอนรอง รัดสายสเตย์ และน้ำหนักบรรทุกปลอดภัย</td>
                    <td>พนักงานขับรถ</td>
                    <td>มาตรฐานขนส่งพรีคาสท์ PCC</td>
                    <td className="is-center">[ ] ผ่าน</td>
                  </tr>
                  <tr>
                    <td className="is-center">3</td>
                    <td>พื้นที่เข้าออกรถบรรทุก จุดตั้งเครน และพื้นที่กองเก็บหน้างานพร้อม</td>
                    <td>วิศวกรหน้างาน</td>
                    <td>โซน {trip.destination}</td>
                    <td className="is-center">[ ] พร้อม</td>
                  </tr>
                  <tr>
                    <td className="is-center">4</td>
                    <td>แนบใบส่งของ (DN) ฉบับจริงประจำรถเพื่อลงนามตรวจรับปลายทาง</td>
                    <td>ผู้ปล่อยรถ</td>
                    <td>{trip.deliveryNoteNo}</td>
                    <td className="is-center">[ ] แนบครบ</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </PccDocSection>
        </>
      ) : (
        <div className="pcc-empty-box">
          ยังไม่มีข้อมูลเที่ยวขนส่งในโครงการนี้
        </div>
      )}

      <PccNoteBox
        title="ข้อกำหนดการปล่อยรถและตรวจรับหน้างาน:"
        items={[
          "แยกสถานะ 'รถถึงหน้างาน' ออกจากสถานะ 'ตรวจรับวัสดุผ่านแล้ว' — ต้องตรวจนับจำนวนดี/เสีย/ขาด และบันทึกใบตรวจรับ (DOC-TRN-03) ทุกเที่ยว",
          ...(trip?.notes ? [`หมายเหตุเที่ยวรถ: ${trip.notes}`] : []),
        ]}
      />
    </PccDocumentLayout>
  );
}
