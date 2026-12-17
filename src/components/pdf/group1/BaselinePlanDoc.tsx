import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccKpiGrid,
  PccNoteBox,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP1_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group1DocumentData } from "@/lib/pdf/group1-data";

export function BaselinePlanDoc({ data }: { data: Group1DocumentData }) {
  const def = GROUP1_DOCUMENTS["baseline-plan"];
  const { project, workPackages, tasks, gates, teamMatrix } = data;

  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");
  const engMember = teamMatrix.find((m) => m.roleCode === "ENGINEER");
  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");

  const totalWeight = workPackages.reduce((sum, w) => sum + w.weight, 0);
  const gateTasksCount = tasks.filter((t) => t.isGate).length;
  const doneCount = tasks.filter(
    (t) => t.status === "DONE" || t.status === "QC_PASSED"
  ).length;
  const qcCount = tasks.filter((t) => t.status === "QC_PASSED").length;
  const donePct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;
  const qcPct = tasks.length > 0 ? Math.round((qcCount / tasks.length) * 100) : 0;

  // Group tasks by package
  const tasksByPkg = new Map<
    string,
    { packageCode: string; packageName: string; rows: typeof tasks }
  >();
  for (const t of tasks) {
    const entry = tasksByPkg.get(t.packageId) ?? {
      packageCode: t.packageCode,
      packageName: t.packageName,
      rows: [],
    };
    entry.rows.push(t);
    tasksByPkg.set(t.packageId, entry);
  }

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่เอกสารแผนงาน (${def.code})`}
      docNumber={`PLN-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle={`กำหนดเวลาดำเนินงาน ${project.startDateText} – ${project.targetDateText} · แยกเกณฑ์ทำแล้ว vs ผ่าน QC และจุด Hold Point`}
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
          roleLabel: "ผู้วางแผน / วิศวกรโครงการ",
          name: engMember?.name !== "ยังไม่แต่งตั้ง" ? engMember?.name : undefined,
        },
        {
          roleLabel: "ฝ่ายผลิต · คลัง · หน้างาน (รับทราบ)",
          name: whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM ผู้อนุมัติแผน)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccKpiGrid
        items={[
          {
            label: "ชุดงานหลัก (Work Packages)",
            value: String(workPackages.length),
            unit: "ชุดงาน",
            sub: `น้ำหนักรวม ${formatDocNumber(totalWeight, 0)}%`,
            tone: "blue",
          },
          {
            label: "กิจกรรมแผนงาน WBS",
            value: String(tasks.length),
            unit: "ขั้นตอน",
            sub: `จุด Hold Point / Gate: ${gateTasksCount} จุด`,
            tone: "slate",
          },
          {
            label: "ความก้าวหน้าทำแล้ว",
            value: `${donePct}%`,
            sub: `แล้วเสร็จ ${doneCount}/${tasks.length} ขั้นตอน`,
            tone: "amber",
          },
          {
            label: "ผลงานผ่านตรวจ QC",
            value: `${qcPct}%`,
            sub: `รับรอง QC แล้ว ${qcCount}/${tasks.length} ขั้นตอน`,
            tone: "green",
          },
        ]}
      />

      <PccDocSection
        title="1. ตารางน้ำหนักความก้าวหน้าตามชุดงาน (Weight Baseline)"
        meta="เกณฑ์คำนวณ % รวมโครงการ"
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
                  <th style={{ width: "28%" }}>ชื่อชุดงานและพื้นที่เป้าหมาย</th>
                  <th style={{ width: "13%" }} className="is-right">
                    เป้าหมาย
                  </th>
                  <th style={{ width: "9%" }} className="is-right">
                    น้ำหนัก
                  </th>
                  <th style={{ width: "14%" }} className="is-center">
                    ทำแล้ว / ผ่าน QC
                  </th>
                  <th style={{ width: "17%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {workPackages.map((wp, idx) => {
                  const wpDonePct =
                    wp.taskCount > 0
                      ? Math.round((wp.doneTaskCount / wp.taskCount) * 100)
                      : 0;
                  const wpQcPct =
                    wp.taskCount > 0
                      ? Math.round((wp.qcTaskCount / wp.taskCount) * 100)
                      : 0;
                  return (
                    <tr key={wp.id}>
                      <td className="is-center">{idx + 1}</td>
                      <td>
                        <span className="pcc-pill pcc-pill-neutral">{wp.code}</span>
                      </td>
                      <td>
                        <div className="pcc-cell-title">{wp.name}</div>
                        <div className="pcc-cell-sub">
                          โซน: {wp.zone} · {wp.taskCount} กิจกรรม
                        </div>
                      </td>
                      <td className="is-right">
                        {formatDocNumber(wp.target, wp.target % 1 === 0 ? 0 : 2)}{" "}
                        {wp.unit}
                      </td>
                      <td className="is-right">
                        <strong>{formatDocNumber(wp.weight, 0)}%</strong>
                      </td>
                      <td className="is-center">
                        {wpDonePct}% /{" "}
                        <strong style={{ color: "#16a34a" }}>{wpQcPct}%</strong>
                      </td>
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
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="is-right">
                    น้ำหนักความก้าวหน้ารวมทั้งโครงการ
                  </td>
                  <td className="is-right" style={{ color: "#2563eb" }}>
                    {formatDocNumber(totalWeight, 0)}%
                  </td>
                  <td className="is-center">
                    {donePct}% / {qcPct}%
                  </td>
                  <td className="is-center">100% Scope</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีข้อมูลชุดงานในโครงการนี้</div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. ลำดับขั้นตอน WBS และจุดอนุมัติ (Master Schedule & Hold Points)"
        meta={`แสดงทั้งหมด ${tasks.length} กิจกรรมตามแผน`}
        keepTogether={tasks.length <= 6}
      >
        {tasks.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "9%" }}>รหัสงาน</th>
                  <th style={{ width: "34%" }}>รายการกิจกรรมติดตั้ง / ขั้นตอนตรวจอนุมัติ</th>
                  <th style={{ width: "14%" }} className="is-center">
                    ประเภทขั้น
                  </th>
                  <th style={{ width: "12%" }}>กำหนดเริ่ม</th>
                  <th style={{ width: "12%" }}>กำหนดเสร็จ</th>
                  <th style={{ width: "5%" }} className="is-center">
                    วัน
                  </th>
                  <th style={{ width: "14%" }} className="is-center">
                    สถานะ
                  </th>
                </tr>
              </thead>
              <tbody>
                {Array.from(tasksByPkg.entries()).map(([pkgId, group]) => (
                  <React.Fragment key={pkgId}>
                    <tr className="pcc-group-row pcc-group-neutral">
                      <td colSpan={7}>
                        ชุดงาน: {group.packageCode} — {group.packageName} (
                        {group.rows.length} ขั้นตอน)
                      </td>
                    </tr>
                    {group.rows.map((t) => {
                      const subParts: string[] = [];
                      if (t.responsible) subParts.push(`ผู้รับผิดชอบ: ${t.responsible}`);
                      if (t.cleanNotes) subParts.push(t.cleanNotes);
                      return (
                        <tr key={t.id}>
                          <td>
                            <span className="pcc-pill pcc-pill-neutral">{t.code}</span>
                          </td>
                          <td>
                            <div className="pcc-cell-title">{t.name}</div>
                            {subParts.length > 0 && (
                              <div className="pcc-cell-sub">{subParts.join(" · ")}</div>
                            )}
                          </td>
                          <td className="is-center">
                            {t.isGate ? (
                              <span className="pcc-pill pcc-pill-amber">
                                HOLD POINT
                              </span>
                            ) : (
                              <span className="pcc-pill pcc-pill-blue">ปฏิบัติงาน</span>
                            )}
                          </td>
                          <td style={{ fontSize: "10px", whiteSpace: "nowrap" }}>
                            {t.plannedStartText}
                          </td>
                          <td style={{ fontSize: "10px", whiteSpace: "nowrap" }}>
                            {t.plannedEndText}
                          </td>
                          <td className="is-center">
                            {t.durationDays ? `${t.durationDays}` : "—"}
                          </td>
                          <td className="is-center">
                            <span
                              className={`pcc-pill ${
                                t.status === "QC_PASSED"
                                  ? "pcc-pill-green"
                                  : t.status === "DONE" || t.status === "IN_PROGRESS"
                                    ? "pcc-pill-blue"
                                    : t.status === "BLOCKED"
                                      ? "pcc-pill-red"
                                      : "pcc-pill-neutral"
                              }`}
                            >
                              {t.statusLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">ยังไม่มีตารางกิจกรรม WBS ในโครงการนี้</div>
        )}
      </PccDocSection>

      {gates.length > 0 && (
        <PccDocSection
          title="3. ทะเบียนจุดอนุมัติวิศวกรรม (Approval Gates — AP)"
          meta="เงื่อนไขปลดล็อกขั้นตอนถัดไป"
          keepTogether={gates.length <= 8}
        >
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "13%" }}>รหัส Gate</th>
                  <th style={{ width: "29%" }}>จุดอนุมัติ</th>
                  <th style={{ width: "39%" }}>งานที่จะปลดล็อกเมื่อผ่านอนุมัติ</th>
                  <th style={{ width: "19%" }} className="is-center">
                    สถานะปัจจุบัน
                  </th>
                </tr>
              </thead>
              <tbody>
                {gates.map((g) => (
                  <tr key={g.gateCode}>
                    <td>
                      <span className="pcc-pill pcc-pill-amber">{g.gateCode}</span>
                    </td>
                    <td>
                      <div className="pcc-cell-title">{g.title}</div>
                      {g.standardRef && (
                        <div className="pcc-cell-sub">มาตรฐาน: {g.standardRef}</div>
                      )}
                    </td>
                    <td>{g.unlockedAction}</td>
                    <td className="is-center">
                      <span
                        className={`pcc-pill ${
                          g.status === "PASSED" || g.status === "APPROVED"
                            ? "pcc-pill-green"
                            : g.status === "REJECTED"
                              ? "pcc-pill-red"
                              : "pcc-pill-amber"
                        }`}
                      >
                        {g.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PccDocSection>
      )}

      <PccNoteBox
        title="หลักเกณฑ์การติดตามแผนงานและจุดควบคุมคุณภาพ:"
        items={[
          "ระบบแยกค่า '% ทำแล้ว' (บันทึกปริมาณงานหน้างาน) ออกจาก '% ผ่าน QC' (ผ่านการตรวจรับและอนุมัติ) อย่างชัดเจน รายงานลูกค้าจะอ้างอิงเฉพาะผลงานที่ผ่าน QC แล้ว",
          "กิจกรรมที่ติดป้าย HOLD POINT ต้องผ่านการตรวจและลงนามอนุมัติจาก QC/วิศวกรผู้มีอำนาจก่อน จึงจะดำเนินการขั้นถัดไปได้",
          "การปรับแผนงานที่กระทบวันส่งมอบตามสัญญาหรือ Critical Path ต้องจัดทำเป็น Baseline Revision เพื่อขออนุมัติจากผู้บริหาร",
        ]}
      />
    </PccDocumentLayout>
  );
}
