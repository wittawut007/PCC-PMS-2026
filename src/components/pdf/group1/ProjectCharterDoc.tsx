import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP1_DOCUMENTS,
  formatDocCurrency,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group1DocumentData } from "@/lib/pdf/group1-data";

export function ProjectCharterDoc({ data }: { data: Group1DocumentData }) {
  const def = GROUP1_DOCUMENTS.charter;
  const { project, teamMatrix, workPackages } = data;
  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");
  const engMember = teamMatrix.find((m) => m.roleCode === "ENGINEER");
  const totalWeight = workPackages.reduce((sum, w) => sum + w.weight, 0);
  const totalTasks = workPackages.reduce((sum, w) => sum + w.taskCount, 0);

  const isActive = project.status === "ACTIVE" || project.status === "COMPLETED";

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่เอกสาร (${def.code})`}
      docNumber={`PRJ-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="เอกสารหลักกำหนดขอบเขตงาน สัญญา สถานที่ และคณะทำงานผู้รับผิดชอบโครงการ"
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
          roleLabel: "ผู้จัดทำ / ผู้ประสานงานโครงการ",
          name: engMember?.name !== "ยังไม่แต่งตั้ง" ? engMember?.name : pmMember?.name,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
        {
          roleLabel: "ผู้บริหารผู้อนุมัติเปิดโครงการ",
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "สถานะโครงการ",
            value: isActive ? `✓ ${project.statusLabel}` : project.statusLabel,
            tone: isActive ? "green" : "amber",
          },
          {
            label: "ผู้จัดการโครงการ (PM)",
            value: pmMember?.name || "ยังไม่แต่งตั้ง",
          },
          {
            label: "ขอบเขตชุดงาน / กิจกรรม",
            value: `${workPackages.length} ชุดงาน`,
            sub: `รวม ${totalTasks} ขั้นตอน WBS`,
            tone: "blue",
          },
          {
            label: "กำหนดส่งมอบเป้าหมาย",
            value: project.targetDateText,
            sub: `เริ่มงาน ${project.startDateText}`,
          },
        ]}
      />

      <div className="pcc-kv-grid">
        <section className="pcc-doc-card">
          <h4>ข้อมูลสัญญาและลูกค้า (Contract &amp; Client)</h4>
          <dl className="pcc-kv-list">
            <div className="pcc-kv-row">
              <dt>รหัสโครงการ</dt>
              <dd>{project.code}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>ผู้ว่าจ้าง / ลูกค้า</dt>
              <dd>{project.clientName}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>เลขที่สัญญา / PO</dt>
              <dd>{project.contractNo || "—"}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>ประเภทสัญญา</dt>
              <dd>{project.contractType}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>เงื่อนไขการชำระเงิน</dt>
              <dd>{project.paymentTerms}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>มูลค่าตามสัญญา</dt>
              <dd>{formatDocCurrency(project.contractValue)}</dd>
            </div>
          </dl>
        </section>

        <section className="pcc-doc-card">
          <h4>สถานที่และเงื่อนไขหน้างาน (Site Readiness)</h4>
          <dl className="pcc-kv-list">
            <div className="pcc-kv-row">
              <dt>ระยะเวลาดำเนินงาน</dt>
              <dd>
                {project.startDateText} – {project.targetDateText}
              </dd>
            </div>
            <div className="pcc-kv-row">
              <dt>ที่ตั้งหน้างาน</dt>
              <dd>{project.siteAddress}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>จุดลงวัสดุ / Staging Area</dt>
              <dd>{project.stagingArea}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>เส้นทางเข้าออกหน้างาน</dt>
              <dd>{project.accessRoute}</dd>
            </div>
            <div className="pcc-kv-row">
              <dt>ความพร้อมเปิดหน้างาน</dt>
              <dd>{project.readiness}</dd>
            </div>
          </dl>
        </section>
      </div>

      <PccDocSection
        title="1. คณะทำงานและผู้รับผิดชอบหลักประจำโครงการ (Team Matrix)"
        meta={`ทั้งหมด ${teamMatrix.length} บทบาทตามสายบังคับบัญชา`}
        keepTogether={teamMatrix.length <= 6}
      >
        <div className="pcc-doc-table-wrap">
          <table className="pcc-doc-table">
            <thead>
              <tr>
                <th style={{ width: "6%" }} className="is-center">
                  NO.
                </th>
                <th style={{ width: "24%" }}>บทบาทหน้าที่</th>
                <th style={{ width: "20%" }}>ผู้รับผิดชอบ</th>
                <th style={{ width: "20%" }}>เบอร์ติดต่อ</th>
                <th style={{ width: "30%" }}>ขอบเขตความรับผิดชอบหลัก</th>
              </tr>
            </thead>
            <tbody>
              {teamMatrix.map((member, idx) => {
                const assigned = member.name !== "ยังไม่แต่งตั้ง";
                return (
                  <tr key={`${member.roleCode}-${idx}`}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{member.roleTitle}</div>
                      <div className="pcc-cell-sub">{member.department}</div>
                    </td>
                    <td>
                      <span
                        className={`pcc-pill ${
                          assigned ? "pcc-pill-blue" : "pcc-pill-neutral"
                        }`}
                      >
                        {member.name}
                      </span>
                    </td>
                    <td>
                      <div>{member.phone}</div>
                      {member.email !== "—" && (
                        <div className="pcc-cell-sub">{member.email}</div>
                      )}
                    </td>
                    <td>{member.responsibility}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </PccDocSection>

      <PccDocSection
        title="2. สรุปขอบเขตชุดงาน (Work Packages Baseline)"
        meta="เชื่อมโยงรหัสโครงการ → ชุดงาน → กิจกรรม WBS"
        keepTogether={workPackages.length <= 6}
      >
        {workPackages.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "13%" }}>รหัสชุดงาน</th>
                  <th style={{ width: "34%" }}>ชื่อชุดงาน / โซนติดตั้ง</th>
                  <th style={{ width: "17%" }} className="is-right">
                    ปริมาณเป้าหมาย
                  </th>
                  <th style={{ width: "10%" }} className="is-right">
                    น้ำหนัก
                  </th>
                  <th style={{ width: "20%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {workPackages.map((wp, idx) => (
                  <tr key={wp.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <span className="pcc-pill pcc-pill-neutral">{wp.code}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{wp.name}</div>
                      <div className="pcc-cell-sub">
                        โซน: {wp.zone} · ทีม: {wp.crew}
                      </div>
                    </td>
                    <td className="is-right">
                      {formatDocNumber(wp.target, wp.target % 1 === 0 ? 0 : 2)} {wp.unit}
                    </td>
                    <td className="is-right">{formatDocNumber(wp.weight, 0)}%</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          wp.status === "COMPLETED"
                            ? "pcc-pill-green"
                            : wp.status === "IN_PROGRESS" || wp.status === "READY"
                              ? "pcc-pill-blue"
                              : wp.status === "BLOCKED"
                                ? "pcc-pill-red"
                                : "pcc-pill-neutral"
                        }`}
                      >
                        {wp.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="is-right">
                    รวมทั้งหมด ({workPackages.length} ชุดงาน)
                  </td>
                  <td className="is-right">{totalTasks} ขั้นตอน WBS</td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {formatDocNumber(totalWeight, 0)}%
                  </td>
                  <td className="is-center">Baseline</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีข้อมูลชุดงานที่บันทึกในโครงการนี้</div>
        )}
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดการเปิดโครงการและสายอนุมัติ:"
        items={[
          "ทุกเอกสารและรายการเบิกจ่ายในระบบต้องอ้างอิงรหัสโครงการ ชุดงาน และแบบก่อสร้าง Revision ที่อนุมัติใช้งานแล้ว",
          "การอนุมัติรายการต้องปฏิบัติตามหลักการแบ่งแยกหน้าที่ (Segregation of Duties): ผู้จัดทำไม่สามารถอนุมัติรายการของตนเองได้",
          project.notes ? `บันทึกเพิ่มเติมโครงการ: ${project.notes}` : "หากมีการเปลี่ยนแปลงขอบเขตงานหรือกำหนดแล้วเสร็จ ต้องจัดทำเอกสารปรับ Baseline เพื่อขออนุมัติใหม่",
        ]}
      />
    </PccDocumentLayout>
  );
}
