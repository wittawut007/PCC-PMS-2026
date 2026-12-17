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
  ncrStatusToneClass,
  resolveGroup5TeamName,
  resolveSelectedNcr,
} from "./group5-helpers";

interface NcrReportDocProps {
  data: Group5DocumentData;
}

export function NcrReportDoc({ data }: NcrReportDocProps) {
  const def = GROUP5_DOCUMENTS["ncr-report"];
  const ncr = resolveSelectedNcr(data);

  const docNumber = ncr?.code || `NCR-${data.project.code}`;
  const qcSigner = resolveGroup5TeamName(data, "QC_INSPECTOR");
  const siteSigner =
    cleanQcSignerName(ncr?.assignedTo) ||
    resolveGroup5TeamName(data, "SITE_ENGINEER");
  const engineerSigner = resolveGroup5TeamName(data, "ENGINEER");
  const pmSigner = resolveGroup5TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่รายงาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={ncr?.createdAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="บันทึกข้อบกพร่องที่ไม่เป็นไปตามข้อกำหนด (Non-Conformance) แนวทางแก้ไข และการตรวจซ้ำเพื่อปิด NCR"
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
          roleLabel: "ผู้แจ้งข้อบกพร่อง (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้รับผิดชอบแก้ไขหน้างาน",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรผู้อนุมัติวิธีแก้ไข",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้ตรวจปิด NCR / PM",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${docNumber}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะรายการ NCR",
            value: ncr ? ncr.statusLabel : "ไม่พบ NCR ค้างในโครงการ",
            sub: ncr?.referenceDoc ? `อ้างอิง ${ncr.referenceDoc}` : undefined,
            tone:
              ncr?.status === "CLOSED"
                ? "green"
                : ncr?.status === "OPEN"
                  ? "red"
                  : ncr
                    ? "amber"
                    : "green",
          },
          {
            label: "ระดับความรุนแรง",
            value: ncr?.severityLabel || "—",
            sub: ncr ? `ตำแหน่ง / โซน: ${ncr.location}` : undefined,
            tone: ncr?.severity === "CRITICAL" ? "red" : "amber",
          },
          {
            label: "ผู้รับผิดชอบแก้ไข",
            value: ncr?.assignedTo || "—",
            sub: ncr ? `กำหนดแล้วเสร็จ: ${ncr.dueDateText}` : undefined,
          },
          {
            label: "วันที่ปิดข้อบกพร่อง",
            value: ncr?.closedAtText !== "—" && ncr ? ncr.closedAtText : "รอตรวจซ้ำและปิด NCR",
            sub: ncr ? `อัปเดตล่าสุด: ${ncr.updatedAtText}` : undefined,
          },
        ]}
      />

      {ncr ? (
        <>
          <PccDocSection
            title="1. รายละเอียดข้อบกพร่องและแนวทางการแก้ไข"
            keepTogether
          >
            <div className="pcc-kv-grid">
              <section className="pcc-doc-card">
                <h4>ข้อมูลปัญหาและจุดเกิดเหตุ</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>เลขที่ NCR / สถานะ</dt>
                    <dd>
                      {ncr.code} ·{" "}
                      <span className={`pcc-pill ${ncrStatusToneClass(ncr.status)}`}>
                        {ncr.statusLabel}
                      </span>
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>ตำแหน่ง / จุดที่พบ</dt>
                    <dd>{ncr.location}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>เอกสารต้นทางที่อ้างอิง</dt>
                    <dd>{ncr.referenceDoc || "—"}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>รายละเอียดข้อบกพร่อง</dt>
                    <dd>{ncr.description}</dd>
                  </div>
                </dl>
              </section>

              <section className="pcc-doc-card">
                <h4>แนวทางแก้ไขและผลทวนสอบ</h4>
                <dl className="pcc-kv-list">
                  <div className="pcc-kv-row">
                    <dt>ผู้รับผิดชอบ / กำหนดแก้ไข</dt>
                    <dd>
                      {ncr.assignedTo} ({ncr.dueDateText})
                    </dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>แนวทางแก้ไขที่กำหนด</dt>
                    <dd>{ncr.correctiveAction || "รอวิศวกรกำหนดแนวทางแก้ไข"}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>บันทึกผลตรวจหลังแก้ไข</dt>
                    <dd>{ncr.verificationNotes || "รอผลตรวจซ้ำ"}</dd>
                  </div>
                  <div className="pcc-kv-row">
                    <dt>วันที่ปิด NCR</dt>
                    <dd>{ncr.closedAtText}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </PccDocSection>

          <PccDocSection
            title="2. ประวัติการดำเนินการและบันทึกการตรวจซ้ำ (Audit Trail)"
            meta={`${ncr.history.length} ขั้นตอน`}
            keepTogether={ncr.history.length <= 6}
          >
            {ncr.history.length > 0 ? (
              <div className="pcc-doc-table-wrap">
                <table className="pcc-doc-table">
                  <thead>
                    <tr>
                      <th style={{ width: "7%" }} className="is-center">
                        ลำดับ
                      </th>
                      <th style={{ width: "27%" }}>ขั้นตอน / เหตุการณ์</th>
                      <th style={{ width: "28%" }}>วัน-เวลา / ผู้บันทึก</th>
                      <th style={{ width: "22%" }}>บันทึกเพิ่มเติม</th>
                      <th style={{ width: "16%" }} className="is-center">
                        สถานะ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ncr.history.map((h, idx) => (
                      <tr key={`${h.title}-${idx}`}>
                        <td className="is-center">{idx + 1}</td>
                        <td className="pcc-cell-title">{h.title}</td>
                        <td>
                          {h.at}
                          {h.by ? <div className="pcc-cell-sub">{h.by}</div> : null}
                        </td>
                        <td>{h.note || "—"}</td>
                        <td className="is-center">
                          <span
                            className={`pcc-pill ${
                              h.done ? "pcc-pill-green" : "pcc-pill-amber"
                            }`}
                          >
                            {h.done ? "✓ ดำเนินการแล้ว" : "รอดำเนินการ"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="pcc-empty-box">ยังไม่มีประวัติขั้นตอนการแก้ไข</div>
            )}
          </PccDocSection>

          <PccDocSection
            title="3. หลักฐานภาพถ่ายก่อนและหลังการแก้ไข"
            meta={`แนบทั้งหมด ${ncr.photos.length} รายการ`}
            keepTogether={ncr.photos.length <= 6}
          >
            <PccPhotoGrid
              items={ncr.photos}
              emptyText="ยังไม่มีภาพถ่ายหลักฐานแนบสำหรับรายการ NCR นี้"
            />
          </PccDocSection>
        </>
      ) : (
        <div className="pcc-empty-box">
          ไม่พบรายการข้อบกพร่อง (NCR) ในโครงการนี้ — คุณภาพงานอยู่ในเกณฑ์มาตรฐาน
        </div>
      )}

      <PccNoteBox
        title="เงื่อนไขการปิดรายงานข้อบกพร่อง (NCR Closure Policy):"
        items={[
          "การปิด NCR จะทำได้ต่อเมื่อผู้รับผิดชอบแนบภาพถ่ายหลังแก้ไข และวิศวกร QA/QC / ผู้มีอำนาจลงนามตรวจซ้ำผ่านเกณฑ์แล้วเท่านั้น",
          "จุดติดตั้งที่มี NCR ค้างเปิด (OPEN / PENDING_REVIEW) ห้ามส่งมอบงานหรือรับชำระค่างวดในส่วนที่เกี่ยวข้อง",
        ]}
      />
    </PccDocumentLayout>
  );
}
