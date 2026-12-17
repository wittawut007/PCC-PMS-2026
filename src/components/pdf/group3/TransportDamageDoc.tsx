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
import { cleanSignerName, resolveGroup3TeamName } from "./group3-helpers";

interface TransportDamageDocProps {
  data: Group3DocumentData;
}

export function TransportDamageDoc({ data }: TransportDamageDocProps) {
  const def = GROUP3_DOCUMENTS["transport-damage"];

  const selectedTrip = data.selectedTripId
    ? data.trips.find((t) => t.id === data.selectedTripId) ?? null
    : null;

  const scopedTrips = selectedTrip ? [selectedTrip] : data.trips;
  const incidentTrips = scopedTrips.filter(
    (t) =>
      t.receiving &&
      (t.receiving.badQty > 0 || t.receiving.missingQty > 0)
  );

  const totalDelivered = incidentTrips.reduce(
    (s, t) => s + (t.receiving?.deliveredQty ?? t.cargoQty),
    0
  );
  const totalBad = incidentTrips.reduce(
    (s, t) => s + (t.receiving?.badQty ?? 0),
    0
  );
  const totalMissing = incidentTrips.reduce(
    (s, t) => s + (t.receiving?.missingQty ?? 0),
    0
  );
  const totalAffected = totalBad + totalMissing;

  // Replacement trips (scheduled/planned trips carrying ทดแทน or linked to replacement)
  const replacementTrips = data.trips.filter(
    (t) =>
      !incidentTrips.some((it) => it.id === t.id) &&
      (t.cargoDescription.includes("ทดแทน") ||
        (t.notes || "").includes("ทดแทน") ||
        t.status === "SCHEDULED")
  );

  const damageAttachments = incidentTrips.flatMap((t) => t.attachments);

  const docNumber = selectedTrip
    ? `DMG-${selectedTrip.tripNo}`
    : `DMG-${data.project.code}`;

  const primaryIncident = incidentTrips[0] ?? selectedTrip ?? null;
  const siteSigner =
    cleanSignerName(primaryIncident?.receiving?.receivedBy) ||
    resolveGroup3TeamName(data, "SITE_ENGINEER");
  const driverSigner =
    cleanSignerName(primaryIncident?.driverName) ||
    resolveGroup3TeamName(data, "TRANSPORT");
  const qcSigner = resolveGroup3TeamName(data, "QC_INSPECTOR");
  const pmSigner = resolveGroup3TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่รายงาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={
        primaryIncident?.receiving?.receivedAtText ||
        primaryIncident?.scheduledAtText ||
        data.project.createdAtText
      }
      printedAtText={data.printedAtText}
      classification={def.classification}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกรายการวัสดุเสียหาย/ขาดจำนวนระหว่างขนส่ง มาตรการกักกัน และการสั่งทดแทน"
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
          roleLabel: "ผู้ตรวจพบ / วิศวกรหน้างาน",
          name: siteSigner,
          dateText:
            primaryIncident?.receiving?.receivedAtShortText || undefined,
        },
        {
          roleLabel: "พนักงานขับรถรับทราบ",
          name: driverSigner,
        },
        {
          roleLabel: "วิศวกร QA/QC ผู้ตรวจกักกัน",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM)",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "เที่ยวขนส่งที่พบปัญหา",
            value: formatDocNumber(incidentTrips.length, 0),
            unit: "เที่ยว",
            sub: selectedTrip
              ? `กรองเฉพาะ ${selectedTrip.tripNo}`
              : `จากทั้งหมด ${data.trips.length} เที่ยวในโครงการ`,
            tone: incidentTrips.length > 0 ? "amber" : "green",
          },
          {
            label: "จำนวนชำรุด / เสียหายรวม",
            value: formatDocNumber(totalBad, 0),
            unit: primaryIncident?.unit || "หน่วย",
            sub: totalBad > 0 ? "แยกไว้พื้นที่กักกันหน้างาน" : "ไม่มีชิ้นส่วนชำรุด",
            tone: totalBad > 0 ? "red" : "slate",
          },
          {
            label: "จำนวนขาดส่งรวม",
            value: formatDocNumber(totalMissing, 0),
            unit: primaryIncident?.unit || "หน่วย",
            sub: totalMissing > 0 ? "ต้องตรวจสอบต้นทาง/ขนส่ง" : "ไม่มีรายการขาดส่ง",
            tone: totalMissing > 0 ? "amber" : "slate",
          },
          {
            label: "การสั่งผลิต / เที่ยวทดแทน",
            value: formatDocNumber(
              replacementTrips.length + data.linkedProductionOrders.length,
              0
            ),
            unit: "รายการ",
            sub:
              replacementTrips.length > 0
                ? `เที่ยวเสริม ${replacementTrips.map((r) => r.tripNo).join(", ")}`
                : "เชื่อมโยงฝ่ายผลิตและขนส่ง",
            tone: "blue",
          },
        ]}
      />

      <PccDocSection
        title="1. รายการสินค้าเสียหายและขาดจำนวนระหว่างขนส่ง"
        meta={
          incidentTrips.length > 0
            ? `พบ ${incidentTrips.length} เที่ยว (${formatDocNumber(totalAffected, 0)} ชิ้นส่วน)`
            : "ไม่พบรายการเสียหาย/ขาด"
        }
        keepTogether={incidentTrips.length <= 5}
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "5%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "14%" }}>เที่ยวรถ / DN</th>
                <th style={{ width: "22%" }}>รายการวัสดุ / ชุดงาน</th>
                <th style={{ width: "9%" }} className="is-right">
                  ส่งมอบ
                </th>
                <th style={{ width: "9%" }} className="is-right">
                  ชำรุด
                </th>
                <th style={{ width: "8%" }} className="is-right">
                  ขาด
                </th>
                <th style={{ width: "21%" }}>สาเหตุเสียหาย / กักกัน</th>
                <th style={{ width: "12%" }} className="is-center">
                  สถานะเคลม
                </th>
              </tr>
            </thead>
            <tbody>
              {incidentTrips.length > 0 ? (
                incidentTrips.map((t, idx) => {
                  const rec = t.receiving!;
                  return (
                    <tr key={t.id}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <span className="pcc-pill pcc-pill-blue">
                          {t.tripNo}
                        </span>
                        <div className="pcc-cell-sub">{t.deliveryNoteNo}</div>
                      </td>
                      <td>
                        <div className="pcc-cell-title">{t.cargoDescription}</div>
                        <div className="pcc-cell-sub">
                          {t.packageCode} · {t.plateNo}
                        </div>
                      </td>
                      <td className="is-right">
                        {formatDocNumber(rec.deliveredQty, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{ color: "#dc2626", fontWeight: 700 }}
                      >
                        {formatDocNumber(rec.badQty, 0)}
                      </td>
                      <td
                        className="is-right"
                        style={{ color: "#d97706", fontWeight: 700 }}
                      >
                        {formatDocNumber(rec.missingQty, 0)}
                      </td>
                      <td>
                        {rec.damageNotes || "พบความเสียหายระหว่างตรวจรับ"}
                        {rec.notes ? (
                          <div className="pcc-cell-sub">{rec.notes}</div>
                        ) : null}
                      </td>
                      <td className="is-center">
                        <span className="pcc-pill pcc-pill-amber">
                          กักกัน / รอทดแทน
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td className="is-center">1</td>
                  <td>
                    <span className="pcc-pill pcc-pill-green">
                      {selectedTrip?.tripNo || data.project.code}
                    </span>
                  </td>
                  <td colSpan={4}>
                    ไม่พบรายการสินค้าเสียหายหรือขาดจำนวนในขอบเขตที่เลือก —
                    ตรวจรับครบถ้วนตามใบส่งของ
                  </td>
                  <td>ไม่ต้องเปิดเคลมหรือกักกันวัสดุ</td>
                  <td className="is-center">
                    <span className="pcc-pill pcc-pill-green">ปกติ</span>
                  </td>
                </tr>
              )}
            </tbody>
            {incidentTrips.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan={3} className="is-right">
                    รวมผลกระทบทั้งหมด ({incidentTrips.length} เที่ยวขนส่ง)
                  </td>
                  <td className="is-right">{formatDocNumber(totalDelivered, 0)}</td>
                  <td className="is-right" style={{ color: "#dc2626" }}>
                    {formatDocNumber(totalBad, 0)}
                  </td>
                  <td className="is-right" style={{ color: "#d97706" }}>
                    {formatDocNumber(totalMissing, 0)}
                  </td>
                  <td colSpan={2}>
                    รวมต้องกักกัน/ทดแทน {formatDocNumber(totalAffected, 0)}{" "}
                    {primaryIncident?.unit || "หน่วย"}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. การกักกัน การจัดส่งทดแทน และการติดตามเคลม"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>การกักกันและการจัดการชิ้นส่วนชำรุด</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>พื้นที่กักกันหน้างาน</dt>
                <dd>
                  {totalAffected > 0
                    ? `แยกเก็บพื้นที่กักกันโซน ${primaryIncident?.destination || "หน้างาน"} (ห้ามติดตั้ง)`
                    : "ไม่มีรายการกักกัน"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>แนวทางแก้ไข / เคลม</dt>
                <dd>
                  {totalAffected > 0
                    ? "ประสานโรงผลิต/คลังเพื่อจัดส่งชุดทดแทนและบันทึก NCR กรณีซ่อม"
                    : "ผ่านการตรวจรับครบถ้วน"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เอกสาร NCR ที่เชื่อมโยง</dt>
                <dd>
                  {data.linkedNcrs.length > 0
                    ? data.linkedNcrs.map((n) => n.code).join(", ")
                    : "ยังไม่มี NCR ที่เปิดเชื่อมกับเที่ยวรถ"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เที่ยวรถทดแทนและคำสั่งผลิตที่เกี่ยวข้อง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>เที่ยวรถจัดส่งทดแทน</dt>
                <dd>
                  {replacementTrips.length > 0
                    ? replacementTrips
                        .map(
                          (r) =>
                            `${r.tripNo} (${r.cargoDescription} · ${r.scheduledShortText})`
                        )
                        .join(" | ")
                    : "รอวางแผนเที่ยวจัดส่งทดแทน"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ใบสั่งผลิตส่วนขาด/ทดแทน</dt>
                <dd>
                  {data.linkedProductionOrders.length > 0
                    ? data.linkedProductionOrders
                        .slice(0, 3)
                        .map(
                          (o) =>
                            `${o.orderNo} (${formatDocNumber(o.quantity, 0)} ${o.unit} · ${o.statusLabel})`
                        )
                        .join(" | ")
                    : "ยังไม่มีคำสั่งผลิตในโครงการ"}
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานะปิดผลกระทบ</dt>
                <dd>
                  {totalAffected > 0
                    ? "ติดตามรับมอบเที่ยวทดแทน (DOC-TRN-03)"
                    : "ปิดรายการเรียบร้อย"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="3. หลักฐานภาพถ่ายความเสียหายและเอกสารประกอบ"
        meta={`แนบทั้งหมด ${damageAttachments.length} รายการ`}
        keepTogether={damageAttachments.length <= 6}
      >
        <PccPhotoGrid
          items={damageAttachments}
          emptyText="ยังไม่มีภาพถ่ายหรือเอกสารประกอบความเสียหายสำหรับขอบเขตที่เลือก"
        />
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดการกักกันและการเบิกทดแทน (Damage & Shortage Control):"
        items={[
          "ห้ามนำชิ้นส่วนที่บิ่น แตกร้าว หรือไม่ผ่านเกณฑ์เข้าติดตั้งในโครงสร้างโดยเด็ดขาด จนกว่าวิศวกร QA/QC จะตรวจสอบและอนุมัติเป็นลายลักษณ์อักษร",
          "การส่งชิ้นส่วนทดแทนต้องอ้างอิงรายงานฉบับนี้ (DOC-TRN-04) และห้ามนำไปคำนวณเป็นยอดเกิน BOM โดยพลการ",
        ]}
      />
    </PccDocumentLayout>
  );
}
