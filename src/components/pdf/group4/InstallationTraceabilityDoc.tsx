import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP4_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group4DocumentData } from "@/lib/pdf/group4-data";
import {
  opsStatusToneClass,
  resolveGroup4TeamName,
} from "./group4-helpers";

interface InstallationTraceabilityDocProps {
  data: Group4DocumentData;
}

export function InstallationTraceabilityDoc({
  data,
}: InstallationTraceabilityDocProps) {
  const def = GROUP4_DOCUMENTS["installation-traceability"];
  const totalBomQty = data.traceabilityRows.reduce(
    (sum, r) => sum + r.bomQty,
    0
  );
  const totalGoodQty = data.traceabilityRows.reduce(
    (sum, r) => sum + r.receivedGoodQty,
    0
  );
  const totalBadQty = data.traceabilityRows.reduce(
    (sum, r) => sum + r.receivedBadQty,
    0
  );
  const latestIr = data.inspections[0] ?? null;

  const siteSigner = resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const engSigner = resolveGroup4TeamName(data, "ENGINEER");

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารหน้างาน (${def.code})`}
      docNumber={`OPS-TRC-${data.project.code}`}
      revision="01"
      createdAtText={data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ทะเบียนสอบย้อนกลับชิ้นส่วนและวัสดุ (BOM → ผลิต/ขนส่ง → ตรวจรับหน้างาน → จุดติดตั้ง → ผล QC)"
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
          roleLabel: "วิศวกรหน้างาน / หัวหน้าชุดติดตั้ง",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงการ / ผู้ตรวจสอบ",
          name: engSigner,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "รายการวัสดุตาม BOM",
            value: `${formatDocNumber(data.traceabilityRows.length, 0)} รายการ`,
            sub: `ปริมาณรวม ${formatDocNumber(totalBomQty, 0)} หน่วย`,
            tone: "blue",
          },
          {
            label: "ตรวจรับดีเข้าหน้างาน",
            value: `${formatDocNumber(totalGoodQty, 0)} หน่วย`,
            sub: totalBadQty > 0 ? `ชำรุด/คัดแยก ${totalBadQty}` : "สภาพสมบูรณ์พร้อมติดตั้ง",
            tone: totalGoodQty > 0 ? "green" : "default",
          },
          {
            label: "บันทึกการติดตั้งหน้างาน",
            value: `${formatDocNumber(data.dailyLogs.length, 0)} ครั้ง`,
            sub: `ชุดงานหลัก ${data.workPackages.length} ชุดงาน`,
          },
          {
            label: "ใบตรวจคุณภาพ IR / NCR",
            value: latestIr ? `${latestIr.inspectionNo}` : "รอตรวจ IR",
            sub:
              data.openNcrCount > 0
                ? `พบ NCR ค้างปิด ${data.openNcrCount} รายการ`
                : "ไม่มีข้อบกพร่อง NCR ค้าง",
            tone: data.openNcrCount > 0 ? "amber" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. ทะเบียนสอบย้อนกลับชิ้นส่วน (Component Traceability Matrix)"
        meta={`${data.traceabilityRows.length} รายการหลัก`}
      >
        {data.traceabilityRows.length === 0 ? (
          <div className="pcc-empty-box">
            ยังไม่มีรายการ BOM จากแบบก่อสร้างเพื่อทำทะเบียน Traceability ของโครงการนี้
          </div>
        ) : (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "24%" }}>รหัส / ชื่อชิ้นส่วน</th>
                  <th style={{ width: "10%" }} className="is-right">
                    BOM
                  </th>
                  <th style={{ width: "22%" }}>ใบสั่งผลิต / เที่ยวส่ง (DN)</th>
                  <th style={{ width: "12%" }} className="is-right">
                    รับดีหน้างาน
                  </th>
                  <th style={{ width: "15%" }}>แนว/โซนติดตั้ง</th>
                  <th style={{ width: "12%" }} className="is-center">
                    QC / NCR
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.traceabilityRows.map((row, idx) => (
                  <tr key={row.itemCode}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{row.itemCode}</div>
                      <div className="pcc-cell-sub">
                        {row.itemName}
                        {row.spec ? ` · ${row.spec}` : ""}
                      </div>
                    </td>
                    <td className="is-right">
                      {formatDocNumber(row.bomQty, 0)} {row.unit}
                    </td>
                    <td>
                      {row.productionRefs.length > 0 && (
                        <div className="pcc-cell-title">
                          ผลิต: {row.productionRefs.join(", ")}
                        </div>
                      )}
                      <div className="pcc-cell-sub">
                        {row.tripRefs.length > 0
                          ? `ส่ง: ${row.tripRefs.join(", ")}`
                          : "รอจัดส่งจากคลัง/โรงผลิต"}
                      </div>
                    </td>
                    <td className="is-right">
                      <div className="pcc-cell-title">
                        {formatDocNumber(row.receivedGoodQty, 0)} {row.unit}
                      </div>
                      {row.receivedBadQty > 0 && (
                        <div className="pcc-cell-sub">
                          ชำรุด {formatDocNumber(row.receivedBadQty, 0)}
                        </div>
                      )}
                    </td>
                    <td>
                      {row.installedLocations.length > 0
                        ? row.installedLocations.join(", ")
                        : data.workPackages[0]?.zone || "รอติดตั้ง"}
                    </td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          row.ncrCode
                            ? "pcc-pill-red"
                            : opsStatusToneClass(row.qcStatus || "PENDING")
                        }`}
                      >
                        {row.ncrCode
                          ? row.ncrCode
                          : row.qcRef || row.qcStatusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. ประวัติการติดตั้งชิ้นส่วนหน้างานและผลตรวจคุณภาพที่เกี่ยวข้อง"
        meta={`${data.dailyLogs.length} บันทึก`}
        keepTogether
      >
        {data.dailyLogs.length === 0 ? (
          <div className="pcc-empty-box">
            ยังไม่มีบันทึกการติดตั้งชิ้นส่วนหน้างานสำหรับโครงการ {data.project.code}
          </div>
        ) : (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "17%" }}>วันที่ / ชุดงาน</th>
                  <th style={{ width: "33%" }}>รายละเอียดการติดตั้ง / จุดติดตั้ง</th>
                  <th style={{ width: "14%" }} className="is-right">
                    ปริมาณติดตั้ง
                  </th>
                  <th style={{ width: "18%" }}>อ้างอิงขั้นตอน / IR</th>
                  <th style={{ width: "13%" }} className="is-center">
                    สถานะ QC
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.dailyLogs.map((log, idx) => (
                  <tr key={log.id}>
                    <td className="is-center pcc-td-muted">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{log.logDateShortText}</div>
                      <div className="pcc-cell-sub">
                        {log.packageCode} · {log.location}
                      </div>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{log.activity}</div>
                      {log.description && (
                        <div className="pcc-cell-sub">{log.description}</div>
                      )}
                    </td>
                    <td className="is-right">
                      {log.quantity !== null
                        ? `${formatDocNumber(log.quantity, 0)} ${log.unit}`
                        : "—"}
                    </td>
                    <td>
                      <div>{log.taskCode || "งานติดตั้งหลัก"}</div>
                      {latestIr && (
                        <div className="pcc-cell-sub">{latestIr.inspectionNo}</div>
                      )}
                    </td>
                    <td className="is-center">
                      <span className={`pcc-pill ${opsStatusToneClass(log.qcStatus)}`}>
                        {log.qcStatusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="หลักการสอบย้อนกลับชิ้นส่วน (Traceability Control):"
        items={[
          "ทุกชิ้นส่วนและวัสดุหลักที่นำเข้าติดตั้งหน้างานต้องตรวจสอบ Lot / ใบสั่งผลิต / ใบส่งของ (DN) และผลตรวจรับ MRR ให้ตรงตามแบบ",
          "ชิ้นส่วนที่มีบันทึกชำรุดหรือติดข้อบกพร่อง NCR ห้ามนำไปติดตั้งจนกว่าจะได้รับการแก้ไขและทวนสอบปิด NCR แล้ว",
        ]}
      />
    </PccDocumentLayout>
  );
}
