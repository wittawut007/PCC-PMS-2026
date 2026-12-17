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

export function FactoryQcCertDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["factory-qc-cert"];
  const { project, productionOrders, evidenceFiles, teamMatrix } = data;

  const qcMember = teamMatrix.find((m) => m.roleCode === "QC_INSPECTOR");
  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");

  const readyOrdersCount = productionOrders.filter(
    (o) => o.status === "READY"
  ).length;
  const allReleased =
    productionOrders.length > 0 && readyOrdersCount === productionOrders.length;

  const requiredCertNotes =
    project.workType === "PT"
      ? [
          "PC Strand 12.7 mm (Grade 270 Low-Relaxation) — Mill Certificate & Breaking Load Test Report (ASTM A416)",
          "Anchorage Set / Wedges / Coupler — ใบรับรองทดสอบกำลังยึดรั้งและขนาดชิ้นส่วน (PTI / FIP)",
          "Flat Duct & Non-Shrink Grout — Technical Data Sheet และผลทดสอบความแข็งแรงอัดของน้ำปูนเกร้าท์",
        ]
      : [
          "ผลทดสอบกำลังอัดคอนกรีต (Concrete Cylinder Test) ของล็อตผลิตชิ้นส่วนพรีคาสท์",
          "Mill Certificate เหล็กเสริม (RB / DB) และบันทึกตรวจมิติความคลาดเคลื่อนชิ้นส่วน (Dimensional Tolerance)",
        ];

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่เอกสารรับรอง (${def.code})`}
      docNumber={`FQC-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ตรวจสอบผล QC ชิ้นส่วนผลิตเอง (Lot / Piece Release) และทะเบียนใบรับรองวัสดุต้นทาง (Mill Cert)"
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
          roleLabel: "QC โรงงาน / ผู้รับรองต้นทาง",
        },
        {
          roleLabel: "ผู้ประสานงานโรงงานและคลัง",
          name:
            whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "วิศวกร QA/QC โครงการผู้รับรอง",
          name:
            qcMember?.name !== "ยังไม่แต่งตั้ง" ? qcMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะการตรวจปล่อยผลผลิต",
            value:
              productionOrders.length === 0
                ? "ไม่มีรายการผลิตเอง"
                : allReleased
                  ? "✓ ผ่าน QC พร้อมส่งครบ"
                  : `พร้อมปล่อย ${readyOrdersCount}/${productionOrders.length} คำสั่ง`,
            tone:
              productionOrders.length === 0
                ? "muted"
                : allReleased
                  ? "green"
                  : "amber",
          },
          {
            label: "คำสั่งผลิตที่ต้องติดตาม",
            value: `${productionOrders.length} คำสั่งผลิต`,
            tone: "blue",
          },
          {
            label: "ไฟล์ใบรับรองในระบบ",
            value: `${evidenceFiles.length} ไฟล์แนบ`,
            sub: "หมวดวัสดุและการควบคุมคุณภาพ",
          },
          {
            label: "เกณฑ์มาตรฐานหลัก",
            value:
              project.workType === "PT"
                ? "ASTM A416 / AIT / SPEC-PT"
                : "มอก. / SPEC-PCC-PRECAST",
          },
        ]}
      />

      <PccDocSection
        title="1. รายการตรวจปล่อยคุณภาพผลผลิตจากโรงงาน (Factory QC Release)"
        meta={`จำนวน ${productionOrders.length} คำสั่งผลิต`}
        keepTogether={productionOrders.length <= 6}
      >
        {productionOrders.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "14%" }}>เลขที่คำสั่ง</th>
                  <th style={{ width: "28%" }}>ชิ้นส่วน / สเปกมาตรฐาน</th>
                  <th style={{ width: "15%" }} className="is-right">
                    ปริมาณ / หน่วย
                  </th>
                  <th style={{ width: "17%" }}>Lot / กำหนดพร้อม</th>
                  <th style={{ width: "20%" }} className="is-center">
                    ผลตรวจปล่อย QC
                  </th>
                </tr>
              </thead>
              <tbody>
                {productionOrders.map((o, idx) => (
                  <tr key={o.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-blue">{o.orderNo}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">
                        {o.itemName} ({o.itemCode})
                      </div>
                      <div className="pcc-cell-sub">
                        {o.spec || o.factory}
                      </div>
                    </td>
                    <td className="is-right" style={{ fontWeight: 700 }}>
                      {formatDocNumber(o.quantity, 0)} {o.unit}
                    </td>
                    <td>
                      <div>{o.readyDateText}</div>
                      <div className="pcc-cell-sub">
                        {o.latestUpdate || "รอยืนยัน Lot ID"}
                      </div>
                    </td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          o.status === "READY"
                            ? "pcc-pill-green"
                            : o.status === "CANCELLED"
                              ? "pcc-pill-red"
                              : "pcc-pill-amber"
                        }`}
                      >
                        {o.status === "READY"
                          ? "ผ่าน QC พร้อมปล่อย"
                          : "รอตรวจปล่อยหลังผลิต"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            โครงการนี้ไม่มีรายการสั่งผลิตชิ้นส่วนเอง (ใช้รายการใบรับรองวัสดุต้นทางในตารางถัดไป)
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. ทะเบียนใบรับรองวัสดุต้นทาง (Mill Certificates & Material Test Reports)"
        meta={
          evidenceFiles.length > 0
            ? `พบไฟล์แนบ ${evidenceFiles.length} รายการ`
            : "รายการใบรับรองที่ต้องรวบรวมก่อนส่งมอบ"
        }
        keepTogether
      >
        {evidenceFiles.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "28%" }}>ชื่อเอกสารรับรอง / ไฟล์</th>
                  <th style={{ width: "22%" }}>เลขอ้างอิง / Lot</th>
                  <th style={{ width: "22%" }}>ผู้บันทึก / วันที่</th>
                  <th style={{ width: "22%" }}>รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                {evidenceFiles.map((f, idx) => (
                  <tr key={f.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{f.title}</div>
                      <div className="pcc-cell-sub">{f.filename}</div>
                    </td>
                    <td>
                      <span className="pcc-pill pcc-pill-neutral">
                        {f.reference || "อ้างอิงโครงการ"}
                      </span>
                      {f.revision && (
                        <div className="pcc-cell-sub">Rev.{f.revision}</div>
                      )}
                    </td>
                    <td>
                      <div>{f.createdByName}</div>
                      <div className="pcc-cell-sub">{f.createdAtText}</div>
                    </td>
                    <td>{f.description || "แนบในคลังเอกสารโครงการ"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "66%" }}>
                    รายการใบรับรองคุณภาพต้นทางที่ต้องจัดเก็บ ({project.workType})
                  </th>
                  <th style={{ width: "28%" }} className="is-center">
                    สถานะการจัดเก็บไฟล์ใน PMS
                  </th>
                </tr>
              </thead>
              <tbody>
                {requiredCertNotes.map((item, idx) => (
                  <tr key={idx}>
                    <td className="is-center">{idx + 1}</td>
                    <td>{item}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-amber">
                        รออัปโหลดไฟล์ Mill Cert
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
        title="เงื่อนไขการตรวจปล่อยและรวบรวมเอกสารส่งมอบ:"
        items={[
          "ชิ้นส่วนและวัสดุสำคัญที่ไม่มีใบรับรองคุณภาพต้นทาง (Mill Cert / Test Report) ไม่สามารถอนุมัติใช้งานหรือส่งมอบเข้าเล่ม QA/QC Dossier ได้",
          "สามารถอัปโหลดไฟล์ PDF/สแกน Mill Certificate เข้าที่แท็บ 'เอกสาร' หมวด 'วัสดุและการผลิต' เพื่อเชื่อมเข้าทะเบียนนี้โดยอัตโนมัติ",
        ]}
      />
    </PccDocumentLayout>
  );
}
