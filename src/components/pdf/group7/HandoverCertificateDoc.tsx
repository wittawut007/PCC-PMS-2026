import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP7_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group7DocumentData } from "@/lib/pdf/group7-data";
import { resolveGroup7TeamName } from "./group7-helpers";

interface HandoverCertificateDocProps {
  data: Group7DocumentData;
}

export function HandoverCertificateDoc({ data }: HandoverCertificateDocProps) {
  const def = GROUP7_DOCUMENTS["handover-certificate"];
  const { project } = data;

  const pmSigner = resolveGroup7TeamName(data, "PM");
  const qcSigner = resolveGroup7TeamName(data, "QC_INSPECTOR");
  const engineerSigner = resolveGroup7TeamName(data, "ENGINEER");

  const openNcrCount = data.ncrs.filter((n) => n.status !== "CLOSED").length;
  const readyForFinalHandover =
    data.overallQcPct >= 100 && openNcrCount === 0 && data.workPackages.length > 0;

  const docNumber = `HND-CERT-${project.code}`;

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบส่งมอบ (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="หนังสือรับรองการส่งมอบและตรวจรับงานติดตั้งครบขอบเขตสัญญา (แยกจากหนังสือถอดค้ำยันและการปิดบัญชีภายใน)"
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
          roleLabel: "ผู้ส่งมอบงาน / ผู้จัดการโครงการ (PCC)",
          name: pmSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC PCC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรที่ปรึกษา / ผู้ควบคุมงาน",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้รับมอบงาน / ผู้แทนผู้ว่าจ้าง",
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะความพร้อมส่งมอบงาน",
            value: readyForFinalHandover
              ? "✓ พร้อมส่งมอบงานสมบูรณ์"
              : "อยู่ระหว่างเก็บงาน / รอปิดเงื่อนไข",
            sub: `ผ่าน QC รวม ${data.overallQcPct}% · NCR ค้าง ${openNcrCount}`,
            tone: readyForFinalHandover ? "green" : "amber",
          },
          {
            label: "ขอบเขตชุดงานส่งมอบ",
            value: `${formatDocNumber(data.workPackages.length, 0)} ชุดงาน`,
            sub: `${data.totalQcTasks} / ${data.totalInstallTasks} ขั้นตอนผ่าน QC`,
            tone: "blue",
          },
          {
            label: "เลขที่สัญญา / ใบสั่งซื้ออ้างอิง",
            value: project.contractNo || "ตามสัญญาหลัก",
            sub: project.clientName,
          },
          {
            label: "เป้าหมายวันส่งมอบโครงการ",
            value: project.targetEndDateText,
            sub: "รับประกันผลงานตามเงื่อนไขสัญญา",
          },
        ]}
      />

      <PccDocSection
        title="1. ข้อมูลคำรับรองการส่งมอบงานและขอบเขตการรับประกัน"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดผู้ส่งมอบและผู้รับมอบงาน</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>ผู้รับจ้างส่งมอบงาน</dt>
                <dd>บริษัท พีซีซี โพสเทนชั่น จำกัด</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผู้ว่าจ้างรับมอบงาน</dt>
                <dd>{project.clientName}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>สถานที่โครงการ</dt>
                <dd>{project.siteAddress}</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>เอกสารคุณภาพประกอบส่งมอบ</dt>
                <dd>แฟ้ม QA/QC Dossier (DOC-HND-02)</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>เงื่อนไขการตรวจรับและขอบเขตเอกสาร</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>การรับรองผลตรวจคุณภาพ</dt>
                <dd>
                  ผ่าน QC {data.overallQcPct}% · ข้อบกพร่องค้าง {openNcrCount} รายการ
                </dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การแยกส่วนจากงานชั่วคราว</dt>
                <dd>ไม่รวมการอนุญาตถอดค้ำยัน (DOC-QC-03) ที่ออกแยกต่างหาก</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การรับประกันความชำรุดบกพร่อง</dt>
                <dd>นับจากวันที่ผู้แทนผู้ว่าจ้างลงนามรับมอบครบถ้วน</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>การปิดบัญชีภายใน</dt>
                <dd>ดำเนินการแยกใน DOC-CLS-01 หลังลงนามส่งมอบ</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. รายการขอบเขตงานติดตั้งที่ส่งมอบและตรวจรับ"
        meta={`รวม ${data.workPackages.length} ชุดงาน`}
        keepTogether={data.workPackages.length <= 6}
      >
        {data.workPackages.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "13%" }}>รหัส</th>
                  <th style={{ width: "35%" }}>รายการชุดงานที่ส่งมอบ</th>
                  <th style={{ width: "16%" }} className="is-right">
                    ปริมาณตามสัญญา
                  </th>
                  <th style={{ width: "14%" }} className="is-right">
                    ผ่าน QC
                  </th>
                  <th style={{ width: "16%" }} className="is-center">
                    ผลส่งมอบ
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.workPackages.map((wp, idx) => (
                  <tr key={wp.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{wp.code}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{wp.name}</div>
                      <div className="pcc-cell-sub">โซน {wp.zone}</div>
                    </td>
                    <td className="is-right">
                      {formatDocNumber(wp.target, 0)} {wp.unit}
                    </td>
                    <td
                      className="is-right"
                      style={{ color: "#16a34a", fontWeight: 700 }}
                    >
                      {wp.qcPct}%
                    </td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          wp.qcPct >= 100 && openNcrCount === 0
                            ? "pcc-pill-green"
                            : "pcc-pill-amber"
                        }`}
                      >
                        {wp.qcPct >= 100 && openNcrCount === 0
                          ? "พร้อมตรวจรับมอบ"
                          : "รอครบเงื่อนไข"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีข้อมูลชุดงานส่งมอบ</div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="คำรับรองการส่งมอบงานและตรวจรับมอบ (Handover Terms):"
        items={[
          "ข้าพเจ้าผู้ส่งมอบและผู้รับมอบได้ร่วมตรวจสอบผลงานติดตั้งในพื้นที่โครงการตามรายการข้างต้นและเอกสารคุณภาพ DOC-HND-02 เรียบร้อยแล้ว",
          "การลงนามในใบส่งมอบงานนี้มีผลเพื่อการตรวจรับมอบงานตามสัญญา และแยกออกจากการเคลียร์บัญชี/สต็อกภายใน (DOC-CLS-01)",
        ]}
      />
    </PccDocumentLayout>
  );
}
