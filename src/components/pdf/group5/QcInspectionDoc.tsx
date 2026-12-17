import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccPhotoGrid,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import { GROUP5_DOCUMENTS } from "@/lib/pdf/document-config";
import type { Group5DocumentData } from "@/lib/pdf/group5-data";
import {
  cleanQcSignerName,
  qcStatusToneClass,
  resolveGroup5TeamName,
  resolveSelectedInspection,
} from "./group5-helpers";

interface QcInspectionDocProps {
  data: Group5DocumentData;
}

export function QcInspectionDoc({ data }: QcInspectionDocProps) {
  const def = GROUP5_DOCUMENTS["qc-inspection"];
  const ins = resolveSelectedInspection(data);

  const docNumber = ins?.inspectionNo || `IR-${data.project.code}`;
  const siteSigner = resolveGroup5TeamName(data, "SITE_ENGINEER");
  const qcSigner =
    cleanQcSignerName(ins?.inspector) ||
    resolveGroup5TeamName(data, "QC_INSPECTOR");
  const pmSigner = resolveGroup5TeamName(data, "PM");

  const passedCount = ins
    ? ins.checklist.filter((c) => c.status === "passed").length
    : 0;
  const totalCheck = ins ? ins.checklist.length : 0;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบตรวจ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={ins?.createdAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="คำขอเข้าตรวจสอบคุณภาพงานติดตั้งตามจุดตรวจ (Inspection Request) และรายการ Checklist หน้างาน"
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
          roleLabel: "ผู้ขอเข้าตรวจ / วิศวกรหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
          dateText: ins?.inspectedAtShortText !== "—" ? ins?.inspectedAtShortText : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการ / ผู้อนุมัติ",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะผลตรวจ QC",
            value: ins ? ins.statusLabel : "ยังไม่มีใบตรวจ",
            sub: ins?.ncrCode ? `เชื่อมโยง ${ins.ncrCode}` : undefined,
            tone:
              ins?.status === "APPROVED" || ins?.status === "PASSED"
                ? "green"
                : ins?.status === "REJECTED"
                  ? "red"
                  : ins
                    ? "amber"
                    : "muted",
          },
          {
            label: "ชุดงาน / ขอบเขตที่ขอตรวจ",
            value: ins ? `${ins.packageCode} · ${ins.scope}` : "—",
            sub: ins ? `${ins.packageName} (${ins.packageZone})` : undefined,
            tone: "blue",
          },
          {
            label: "ผลตรวจตาม Checklist",
            value:
              totalCheck > 0
                ? `ผ่าน ${passedCount} / ${totalCheck} หัวข้อ`
                : "ยังไม่มี Checklist",
            sub: ins?.drawingRef || "อ้างอิงแบบก่อสร้างโครงการ",
          },
          {
            label: "ผู้ตรวจและวันที่ตรวจ",
            value: ins?.inspector || "รอจัดสรรผู้ตรวจ QC",
            sub: ins?.inspectedAtText || "—",
          },
        ]}
      />

      {ins ? (
        <>
          <PccDocSection title="1. รายละเอียดคำขอเข้าตรวจและเอกสารอ้างอิง" keepTogether>
            <div className="pcc-kv-grid">
              <section className="pcc-doc-card">
                <h4>ข้อมูลขอบเขตงานที่ส่งตรวจ</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>เลขที่ใบตรวจ (IR)</dt>
                    <dd>{ins.inspectionNo}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ชุดงาน / โซนติดตั้ง</dt>
                    <dd>
                      {ins.packageCode} · {ins.packageName} ({ins.packageZone})
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ขอบเขตงานที่ขอตรวจ</dt>
                    <dd>{ins.scope}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>แบบก่อสร้าง / กิจกรรม WBS</dt>
                    <dd>
                      {[ins.drawingRef, ins.taskCode].filter(Boolean).join(" · ") ||
                        "ตามแบบก่อสร้าง Revision ปัจจุบัน"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="pcc-doc-card">
                <h4>ผลการพิจารณาและหมายเหตุ QC</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>สถานะการตรวจ</dt>
                    <dd>
                      <span className={`pcc-pill ${qcStatusToneClass(ins.status)}`}>
                        {ins.statusLabel}
                      </span>
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เจ้าหน้าที่ตรวจ QC</dt>
                    <dd>{ins.inspector}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เอกสาร NCR ที่เชื่อมโยง</dt>
                    <dd>{ins.ncrCode || "ไม่มี NCR ค้าง"}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>บันทึกเพิ่มเติมจาก QC</dt>
                    <dd>{ins.notes || "—"}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </PccDocSection>

          <PccDocSection
            title="2. รายการตรวจสอบคุณภาพ (QC Inspection Checklist)"
            meta={`${ins.checklist.length} หัวข้อ`}
            keepTogether={ins.checklist.length <= 8}
          >
            {ins.checklist.length > 0 ? (
              <div className="pcc-doc-table-wrap">
                <table className="pcc-doc-table">
                  <thead>
                    <tr>
                      <th style={{ width: "6%" }} className="is-center">
                        NO.
                      </th>
                      <th style={{ width: "42%" }}>หัวข้อตรวจสอบคุณภาพ</th>
                      <th style={{ width: "30%" }}>เกณฑ์ / เอกสารอ้างอิง</th>
                      <th style={{ width: "22%" }} className="is-center">
                        ผลการตรวจ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ins.checklist.map((item, idx) => (
                      <tr key={`${item.item}-${idx}`}>
                        <td className="is-center">{idx + 1}</td>
                        <td className="pcc-cell-title">{item.item}</td>
                        <td>{item.ref}</td>
                        <td className="is-center">
                          <span
                            className={`pcc-pill ${
                              item.status === "passed"
                                ? "pcc-pill-green"
                                : item.status === "failed"
                                  ? "pcc-pill-red"
                                  : "pcc-pill-amber"
                            }`}
                          >
                            {item.status === "passed"
                              ? `✓ ${item.statusLabel}`
                              : item.status === "failed"
                                ? `✗ ${item.statusLabel}`
                                : item.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="pcc-empty-box">
                ยังไม่มีรายการ Checklist ย่อยสำหรับคำขอตรวจนี้ (รอตรวจรับภาคสนาม)
              </div>
            )}
          </PccDocSection>

          <PccDocSection
            title="3. หลักฐานภาพถ่ายและเอกสารประกอบการตรวจ"
            meta={`แนบทั้งหมด ${ins.photos.length} รายการ`}
            keepTogether={ins.photos.length <= 6}
          >
            <PccPhotoGrid
              items={ins.photos}
              emptyText="ยังไม่มีภาพถ่ายประกอบการตรวจคุณภาพในระบบ"
            />
          </PccDocSection>
        </>
      ) : (
        <div className="pcc-empty-box">
          ยังไม่มีใบคำขอเข้าตรวจคุณภาพ (IR) ในโครงการนี้
        </div>
      )}

      <PccNoteBox
        title="เงื่อนไขการตรวจคุณภาพและส่งมอบงานถัดไป:"
        items={[
          "งานที่ติดสถานะ 'รอตรวจซ้ำ' หรือมีหัวข้อไม่ผ่านเกณฑ์ ห้ามปิดงานหรือนับเป็น % ผ่าน QC จนกว่าจะแก้ไขและตรวจซ้ำผ่านเรียบร้อย",
          ...(ins?.ncrCode
            ? [
                `คำขอตรวจนี้เชื่อมโยงกับรายงานข้อบกพร่อง ${ins.ncrCode} — ต้องแนบหลักฐานแก้ไขเพื่อปิด NCR ก่อนปลดล็อกจุดตรวจถัดไป`,
              ]
            : []),
        ]}
      />
    </PccDocumentLayout>
  );
}
