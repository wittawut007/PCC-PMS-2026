import React from "react";
import {
  PccDocSection,
  PccDocumentLayout,
  PccNoteBox,
  PccPhotoGrid,
  PccSummaryStrip,
} from "@/components/pdf/PccDocumentLayout";
import {
  GROUP4_DOCUMENTS,
  formatDocNumber,
} from "@/lib/pdf/document-config";
import type { Group4DocumentData } from "@/lib/pdf/group4-data";
import {
  cleanOpsSignerName,
  opsStatusToneClass,
  resolveGroup4TeamName,
} from "./group4-helpers";

interface DailySiteLogDocProps {
  data: Group4DocumentData;
}

export function DailySiteLogDoc({ data }: DailySiteLogDocProps) {
  const def = GROUP4_DOCUMENTS["daily-site-log"];
  const selectedLog = data.selectedLogId
    ? data.dailyLogs.find((l) => l.id === data.selectedLogId) ?? null
    : null;

  const siteSigner =
    cleanOpsSignerName(selectedLog?.createdByName) ||
    resolveGroup4TeamName(data, "SITE_ENGINEER");
  const qcSigner = resolveGroup4TeamName(data, "QC_INSPECTOR");
  const pmSigner = resolveGroup4TeamName(data, "PM");

  const docNumber = selectedLog
    ? `OPS-DL-${data.project.code}-${selectedLog.logDateIso.slice(0, 10).replace(/-/g, "")}`
    : `OPS-DL-${data.project.code}`;

  if (selectedLog) {
    return (
      <PccDocumentLayout
        docCodeLabel={`เอกสารหน้างาน (${def.code})`}
        docNumber={docNumber}
        revision="01"
        createdAtText={selectedLog.logDateText}
        printedAtText={data.printedAtText}
        classification={def.classification}
        headerMode="compact"
        orgSettings={data.orgSettings}
        titleTh={def.titleTh}
        titleEn={def.titleEn}
        subtitle={`บันทึกความก้าวหน้าการทำงานรายวัน · ${selectedLog.packageCode} (${selectedLog.location})`}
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
            roleLabel: "วิศวกรหน้างาน / ผู้บันทึก",
            name: siteSigner,
            dateText: selectedLog.logDateShortText,
          },
          {
            roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC รับทราบ)",
            name: qcSigner,
          },
          {
            roleLabel: "ผู้จัดการโครงการ (PM รับทราบ)",
            name: pmSigner,
          },
        ]}
        footerRef={`${def.code}-${data.project.code}`}
      >
        <PccSummaryStrip
          items={[
            {
              label: "วันที่ปฏิบัติงาน",
              value: selectedLog.logDateText,
              sub: `สถานะบันทึก: ${selectedLog.statusLabel}`,
              tone: "blue",
            },
            {
              label: "ชุดงาน / พื้นที่ติดตั้ง",
              value: `${selectedLog.packageCode} · ${selectedLog.location}`,
              sub: selectedLog.packageName,
            },
            {
              label: "ปริมาณงานที่บันทึกได้",
              value:
                selectedLog.quantity !== null
                  ? `${formatDocNumber(selectedLog.quantity, 0)} ${selectedLog.unit}`
                  : "ไม่ระบุปริมาณ",
              sub: `กำลังพล ${selectedLog.workers ?? "—"} คน · ${selectedLog.workHours ?? "—"} ชม.`,
              tone: "green",
            },
            {
              label: "สถานะตรวจ QC",
              value: selectedLog.qcStatusLabel,
              sub: selectedLog.taskCode
                ? `ขั้นตอน WBS: ${selectedLog.taskCode}`
                : "งานติดตั้งทั่วไป",
              tone:
                selectedLog.qcStatus === "VERIFIED" ||
                selectedLog.qcStatus === "QC_PASSED"
                  ? "green"
                  : "amber",
            },
          ]}
        />

        <PccDocSection title="1. รายละเอียดการปฏิบัติงาน กำลังพล และเครื่องจักร" keepTogether>
          <div className="pcc-kv-grid">
            <section className="pcc-doc-card">
              <h4>กิจกรรมและขอบเขตงานที่ทำ</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>กิจกรรมหลัก</dt>
                  <dd>{selectedLog.activity}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>ขั้นตอน WBS เชื่อมโยง</dt>
                  <dd>
                    {selectedLog.taskCode
                      ? `${selectedLog.taskCode} · ${selectedLog.taskTitle || ""}`
                      : "ไม่ได้ผูกขั้นตอนเฉพาะ"}
                  </dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>รายละเอียดการดำเนินการ</dt>
                  <dd>{selectedLog.description || "ดำเนินการตามแผนงานหน้างาน"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>สถานะการตรวจคุณภาพ</dt>
                  <dd>
                    <span className={`pcc-pill ${opsStatusToneClass(selectedLog.qcStatus)}`}>
                      {selectedLog.qcStatusLabel}
                    </span>
                  </dd>
                </div>
              </dl>
            </section>

            <section className="pcc-doc-card">
              <h4>ทรัพยากรหน้างานและประเด็นติดตาม</h4>
              <dl className="pcc-kv-list">
                <div className="pcc-kv-row">
                  <dt>กำลังพลปฏิบัติงาน</dt>
                  <dd>
                    {selectedLog.workers !== null
                      ? `${formatDocNumber(selectedLog.workers, 0)} คน`
                      : "—"}
                    {selectedLog.workHours !== null
                      ? ` (${formatDocNumber(selectedLog.workHours, 1)} ชั่วโมง/วัน)`
                      : ""}
                  </dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>เครื่องจักร / อุปกรณ์</dt>
                  <dd>{selectedLog.equipment || "เครื่องมือติดตั้งมาตรฐานหน้างาน"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>ปัญหา / อุปสรรคหน้างาน</dt>
                  <dd>{selectedLog.issues || "ไม่มีอุปสรรคหรือข้อติดขัด"}</dd>
                </div>
                <div className="pcc-kv-row">
                  <dt>ผู้บันทึกข้อมูล</dt>
                  <dd>{selectedLog.createdByName || siteSigner || "—"}</dd>
                </div>
              </dl>
            </section>
          </div>
        </PccDocSection>

        <PccDocSection
          title="2. ภาพถ่ายหลักฐานความก้าวหน้าหน้างาน"
          meta={`${selectedLog.photos.length} ภาพ`}
          keepTogether
        >
          <PccPhotoGrid
            items={selectedLog.photos}
            emptyText="ยังไม่มีภาพถ่ายแนบในบันทึกประจำวันรายการนี้"
          />
        </PccDocSection>

        <PccNoteBox
          title="ข้อกำหนดการบันทึกงานประจำวัน:"
          items={[
            "รายงานผลการปฏิบัติงานประจำวันใช้ติดตามปริมาณงาน กำลังพล เครื่องจักร และปัญหาหน้างาน",
            "การบันทึกงานเสร็จใน Daily Log ไม่ถือเป็นผลการผ่านตรวจคุณภาพ (QC Verified) จนกว่าจะมีใบตรวจ IR และ/หรือจุดอนุมัติ AP รับรอง",
          ]}
        />
      </PccDocumentLayout>
    );
  }

  // Consolidated Daily Log Register
  const totalQty = data.dailyLogs.reduce(
    (sum, l) => sum + (l.quantity ?? 0),
    0
  );
  const totalHours = data.dailyLogs.reduce(
    (sum, l) => sum + (l.workHours ?? 0),
    0
  );
  const issueCount = data.dailyLogs.filter(
    (l) => Boolean(l.issues && l.issues.trim())
  ).length;
  const verifiedCount = data.dailyLogs.filter(
    (l) => l.qcStatus === "VERIFIED" || l.qcStatus === "QC_PASSED"
  ).length;
  const primaryUnit = data.dailyLogs[0]?.unit || data.workPackages[0]?.unit || "หน่วย";

  return (
    <PccDocumentLayout
      docCodeLabel={`เอกสารหน้างาน (${def.code})`}
      docNumber={docNumber}
      revision="01"
      createdAtText={data.dailyLogs[0]?.logDateText || data.project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      headerMode="compact"
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="ทะเบียนสรุปบันทึกการทำงานหน้างานรายวัน ปริมาณงาน กำลังพล และปัญหาที่ต้องติดตาม"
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
          roleLabel: "วิศวกรหน้างาน / ผู้บันทึก",
          name: siteSigner,
        },
        {
          roleLabel: "วิศวกรควบคุมคุณภาพ (QA/QC รับทราบ)",
          name: qcSigner,
        },
        {
          roleLabel: "ผู้จัดการโครงการ (PM รับทราบ)",
          name: pmSigner,
        },
      ]}
      footerRef={`${def.code}-${data.project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "จำนวนบันทึกประจำวัน",
            value: `${formatDocNumber(data.dailyLogs.length, 0)} รายการ`,
            sub: `ผ่านยืนยัน QC แล้ว ${verifiedCount} รายการ`,
            tone: "blue",
          },
          {
            label: "ปริมาณงานสะสมตามบันทึก",
            value:
              data.dailyLogs.length > 0
                ? `${formatDocNumber(totalQty, 0)} ${primaryUnit}`
                : "ยังไม่มีบันทึก",
            sub: "ยอดรวมจากการปฏิบัติงานหน้างาน",
            tone: "green",
          },
          {
            label: "ชั่วโมงทำงานสะสม",
            value: `${formatDocNumber(totalHours, 1)} ชม.`,
            sub: `ค่าเฉลี่ย ${data.dailyLogs[0]?.workers ?? "—"} คน/วัน`,
          },
          {
            label: "ประเด็น / อุปสรรคค้างติดตาม",
            value: `${formatDocNumber(issueCount, 0)} ประเด็น`,
            sub: issueCount > 0 ? "ต้องติดตามแก้ไขต่อเนื่อง" : "ไม่พบอุปสรรคหน้างาน",
            tone: issueCount > 0 ? "amber" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. ทะเบียนบันทึกการทำงานประจำวันหน้างาน"
        meta={`รวม ${data.dailyLogs.length} รายการ`}
      >
        {data.dailyLogs.length === 0 ? (
          <div className="pcc-empty-box">
            ยังไม่มีบันทึกการทำงานประจำวันในระบบของโครงการ {data.project.code}
          </div>
        ) : (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "5%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "17%" }}>วันที่ / พื้นที่</th>
                  <th style={{ width: "33%" }}>กิจกรรม / รายละเอียดงาน</th>
                  <th style={{ width: "16%" }} className="is-right">
                    ปริมาณ / กำลังพล
                  </th>
                  <th style={{ width: "17%" }}>เครื่องจักร / ปัญหา</th>
                  <th style={{ width: "12%" }} className="is-center">
                    ผล QC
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
                      <div className="pcc-cell-title">
                        {log.quantity !== null
                          ? `${formatDocNumber(log.quantity, 0)} ${log.unit}`
                          : "—"}
                      </div>
                      <div className="pcc-cell-sub">
                        {log.workers ?? "—"} คน · {log.workHours ?? "—"} ชม.
                      </div>
                    </td>
                    <td>
                      <div>{log.equipment || "เครื่องมือมาตรฐาน"}</div>
                      {log.issues && (
                        <div className="pcc-cell-sub">
                          ติดตาม: {log.issues}
                        </div>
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

      <PccDocSection
        title="2. ภาพถ่ายความก้าวหน้าล่าสุดจากหน้างาน"
        meta={`${data.projectSitePhotos.length} ภาพ`}
        keepTogether
      >
        <PccPhotoGrid
          items={data.projectSitePhotos}
          emptyText="ยังไม่มีภาพถ่ายหน้างานที่อัปโหลดในระบบสำหรับโครงการนี้"
        />
      </PccDocSection>

      <PccNoteBox
        title="หมายเหตุการควบคุมงานหน้างาน:"
        items={[
          "บันทึกงานประจำวันใช้ตรวจสอบความก้าวหน้าเชิงปริมาณและทรัพยากรหน้างานในแต่ละวัน",
          "ผลการรับรองคุณภาพงานติดตั้งต้องอ้างอิงใบตรวจคุณภาพ IR (DOC-QC-01) และจุดอนุมัติ Hold Point ของโครงการ",
        ]}
      />
    </PccDocumentLayout>
  );
}
