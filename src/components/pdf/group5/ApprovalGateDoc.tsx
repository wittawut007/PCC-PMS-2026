import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP5_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group5DocumentData } from "@/lib/pdf/group5-data";
import {
  cleanQcSignerName,
  gateStatusToneClass,
  resolveGroup5TeamName,
} from "./group5-helpers";

interface ApprovalGateDocProps {
  data: Group5DocumentData;
}

export function ApprovalGateDoc({ data }: ApprovalGateDocProps) {
  const def = GROUP5_DOCUMENTS["approval-gate"];
  const selectedGate = data.selectedGateId
    ? data.gates.find((g) => g.id === data.selectedGateId) ?? null
    : null;
  const visibleGates = selectedGate ? [selectedGate] : data.gates;

  const passedCount = data.gates.filter((g) =>
    ["PASSED", "APPROVED"].includes(g.status)
  ).length;
  const reviewCount = data.gates.filter((g) =>
    ["UNDER_REVIEW", "WAITING", "PENDING"].includes(g.status)
  ).length;
  const pendingCount = data.gates.length - passedCount - reviewCount;

  const focusGate =
    selectedGate ??
    data.gates.find((g) => g.status === "UNDER_REVIEW") ??
    data.gates[0] ??
    null;

  const docNumber = selectedGate
    ? `GATE-${selectedGate.gateCode}-${data.project.code}`
    : `GATE-${data.project.code}`;

  const qcSigner = resolveGroup5TeamName(data, "QC_INSPECTOR");
  const engineerSigner = resolveGroup5TeamName(data, "ENGINEER");
  const pmSigner =
    cleanQcSignerName(focusGate?.approver) || resolveGroup5TeamName(data, "PM");

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบรับรอง (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={focusGate?.updatedAtText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification="EXTERNAL"
      headerMode="formal"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ทะเบียนรับรองจุดอนุมัติทางวิศวกรรม (Hold Point AP1–AP7) เพื่อควบคุมลำดับงานและปลดล็อกขั้นตอนถัดไป"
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
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC)",
          name: qcSigner,
        },
        {
          roleLabel: "วิศวกรโครงการ / โครงสร้าง",
          name: engineerSigner,
        },
        {
          roleLabel: "ผู้มีอำนาจอนุมัติ / PM",
          name: pmSigner,
          dateText: focusGate?.updatedShortText,
        },
      ]}
      footerRef={`${def.code}-${selectedGate ? selectedGate.gateCode : data.project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "จุดอนุมัติทั้งหมด (Gates)",
            value: formatDocNumber(data.gates.length, 0),
            unit: "จุด",
            sub: selectedGate
              ? `กำลังออกใบรับรอง ${selectedGate.gateCode}`
              : "ลำดับควบคุม AP1 ถึง AP7",
            tone: "blue",
          },
          {
            label: "ผ่านการอนุมัติแล้ว",
            value: formatDocNumber(passedCount, 0),
            unit: "จุด",
            sub:
              data.gates.length > 0
                ? `${Math.round((passedCount / data.gates.length) * 100)}% ของขั้นตอน Gate`
                : "ไม่มีข้อมูล Gate",
            tone: "green",
          },
          {
            label: "อยู่ระหว่างรอพิจารณา",
            value: formatDocNumber(reviewCount, 0),
            unit: "จุด",
            sub: reviewCount > 0 ? "รอผล Lab หรือผู้อนุมัติ" : "ไม่มีจุดรอพิจารณา",
            tone: reviewCount > 0 ? "amber" : "slate",
          },
          {
            label: "ยังไม่เริ่ม / รอด่านก่อนหน้า",
            value: formatDocNumber(pendingCount, 0),
            unit: "จุด",
            sub: "ถูก Lock จนกว่า Gate ก่อนหน้าผ่าน",
            tone: "slate",
          },
        ]}
      />

      <PccDocSection
        title="1. ตารางจุดอนุมัติทางวิศวกรรมและกิจกรรมที่ปลดล็อก"
        meta={
          selectedGate
            ? `เฉพาะจุดอนุมัติ ${selectedGate.gateCode}`
            : `ทั้งหมด ${visibleGates.length} จุดอนุมัติ`
        }
        keepTogether={visibleGates.length <= 8}
      >
        {visibleGates.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "9%" }} className="is-center">
                    รหัส
                  </th>
                  <th style={{ width: "25%" }}>จุดอนุมัติ / โซนเท</th>
                  <th style={{ width: "23%" }}>กิจกรรมที่ปลดล็อก</th>
                  <th style={{ width: "22%" }}>ผลทดสอบ / มาตรฐาน</th>
                  <th style={{ width: "16%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleGates.map((g, idx) => (
                  <tr key={g.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-blue">{g.gateCode}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{g.title}</div>
                      <div className="pcc-cell-sub">
                        {g.packageCode} · โซน {g.pourZone}
                      </div>
                    </td>
                    <td>{g.unlockedAction}</td>
                    <td>
                      {g.testResult || "—"}
                      {g.standardRef ? (
                        <div className="pcc-cell-sub">{g.standardRef}</div>
                      ) : null}
                      {g.notes ? (
                        <div className="pcc-cell-sub">{g.notes}</div>
                      ) : null}
                    </td>
                    <td className="is-center">
                      <span className={`pcc-pill ${gateStatusToneClass(g.status)}`}>
                        {g.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            โครงการนี้ไม่ได้กำหนดระบบจุดอนุมัติ AP1–AP7 (ตรวจสอบผ่านใบ IR / Checklist แทน)
          </div>
        )}
      </PccDocSection>

      {focusGate && (
        <PccDocSection
          title={`2. รายละเอียดจุดอนุมัติสำคัญ (${focusGate.gateCode})`}
          keepTogether
        >
          <div className="pcc-kv-grid">
            <section className="pcc-doc-card">
              <h4>ขอบเขตและผลการทดสอบ</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>จุดอนุมัติ / ชุดงาน</dt>
                  <dd>
                    {focusGate.title} ({focusGate.packageCode})
                  </dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>โซนเท / พื้นที่อ้างอิง</dt>
                  <dd>{focusGate.pourZone}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>รหัสผลทดสอบ / Lab</dt>
                  <dd>{focusGate.testResult || "รอผลทดสอบ"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>มาตรฐานอ้างอิง</dt>
                  <dd>{focusGate.standardRef || "SPEC-PT มาตรฐานโครงการ"}</dd>
                </div>
              </dl>
            </section>

            <section className="pcc-doc-card">
              <h4>การปลดล็อกขั้นตอนและการอนุมัติ</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>สถานะปัจจุบัน</dt>
                  <dd>
                    <span className={`pcc-pill ${gateStatusToneClass(focusGate.status)}`}>
                      {focusGate.statusLabel}
                    </span>
                  </dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>กิจกรรมที่ปลดล็อก</dt>
                  <dd>{focusGate.unlockedAction}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>ผู้อนุมัติ / บทบาท</dt>
                  <dd>{focusGate.approver || "รอการลงนามอนุมัติ"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>บันทึกข้อสังเกต</dt>
                  <dd>{focusGate.notes || "—"}</dd>
                </div>
              </dl>
            </section>
          </div>
        </PccDocSection>
      )}

      <PccNoteBox
        title="หลักการควบคุมจุดอนุมัติ (Hold Point Enforcement):"
        items={[
          "ห้ามดำเนินการขั้นตอนถัดไปโดยเด็ดขาด หากจุดอนุมัติ (Gate) ที่บังคับไว้ก่อนหน้ายังไม่ได้รับการอนุมัติผ่าน",
          "ทุกจุดอนุมัติที่มีการทดสอบกำลังอัดคอนกรีตหรือ Stressing ต้องแนบรายงานผล Lab และใบรับรองสอบเทียบอุปกรณ์ (Calibration) ประกอบแฟ้ม QA/QC",
        ]}
      />
    </PccDocumentLayout>
  );
}
