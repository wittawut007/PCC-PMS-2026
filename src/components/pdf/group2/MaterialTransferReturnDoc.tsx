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

export function MaterialTransferReturnDoc({ data }: { data: Group2DocumentData }) {
  const def = GROUP2_DOCUMENTS["material-transfer-return"];
  const { project, materialOverview, teamMatrix } = data;

  const rows = materialOverview.rows;
  const siteMember = teamMatrix.find((m) => m.roleCode === "SITE_ENGINEER");
  const whMember = teamMatrix.find((m) => m.roleCode === "WAREHOUSE");
  const pmMember = teamMatrix.find((m) => m.roleCode === "PM");

  const totalRequired = rows.reduce((s, r) => s + (r.required ?? 0), 0);
  const totalReceived = rows.reduce((s, r) => s + r.received, 0);
  const totalDamagedMissing = rows.reduce(
    (s, r) => s + r.damaged + r.missing,
    0
  );

  return (
    <PccDocumentLayout
      docCodeLabel={`เลขที่ใบโอน / ส่งคืน (${def.code})`}
      docNumber={`RET-${project.code}`}
      revision="01"
      createdAtText={project.createdAtText}
      printedAtText={data.printedAtText}
      classification={def.classification}
      orgSettings={data.orgSettings}
      titleTh={def.titleTh}
      titleEn={def.titleEn}
      subtitle="แบบฟอร์มกระทบยอดวัสดุ โอนย้ายข้ามโซน/โครงการ และส่งคืนวัสดุ-อุปกรณ์คงเหลือเมื่อปิดชุดงาน (X03)"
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
          roleLabel: "ผู้ขอโอน / ผู้ส่งคืนหน้างาน",
          name:
            siteMember?.name !== "ยังไม่แต่งตั้ง"
              ? siteMember?.name
              : undefined,
        },
        {
          roleLabel: "เจ้าหน้าที่คลังผู้ตรวจรับคืน",
          name:
            whMember?.name !== "ยังไม่แต่งตั้ง" ? whMember?.name : undefined,
        },
        {
          roleLabel: "ผู้จัดการโครงการผู้อนุมัติ (PM)",
          name: pmMember?.name !== "ยังไม่แต่งตั้ง" ? pmMember?.name : undefined,
        },
      ]}
      footerRef={`${def.code}-${project.code}`}
    >
      <PccSummaryStrip
        items={[
          {
            label: "ประเภทเอกสาร",
            value: "โอนข้ามโซน / ส่งคืนคลัง",
            sub: "ใช้ประกอบขั้นปิดงาน X03",
            tone: "blue",
          },
          {
            label: "รายการวัสดุในโครงการ",
            value: `${rows.length} รายการ`,
            sub: `เป้าหมายตามแบบรวม ${formatDocNumber(totalRequired, 0)}`,
          },
          {
            label: "รับดีสะสมที่หน้างาน",
            value: formatDocNumber(totalReceived, 0),
            sub: "อ้างอิงจากใบตรวจรับ MRR",
            tone: totalReceived > 0 ? "green" : "muted",
          },
          {
            label: "ชำรุด / ขาดสะสม",
            value: formatDocNumber(totalDamagedMissing, 0),
            sub:
              totalDamagedMissing > 0
                ? "ต้องบันทึกเหตุผลและกระทบยอด"
                : "ไม่พบยอดชำรุดหรือขาด",
            tone: totalDamagedMissing > 0 ? "red" : "green",
          },
        ]}
      />

      <PccDocSection
        title="1. ตารางกระทบยอดวัสดุเพื่อโอนย้าย / ส่งคืนคลังคงเหลือ"
        meta={`อ้างอิง ${rows.length} รายการจากระบบ`}
        keepTogether={rows.length <= 6}
      >
        {rows.length > 0 ? (
          <div className="pcc-doc-table-wrap">
            <table className="pcc-doc-table">
              <thead>
                <tr>
                  <th style={{ width: "6%" }} className="is-center">
                    NO.
                  </th>
                  <th style={{ width: "27%" }}>รหัส / รายการวัสดุ</th>
                  <th style={{ width: "15%" }}>ชุดงาน / แบบ</th>
                  <th style={{ width: "12%" }} className="is-right">
                    ตามแบบ / เบิก
                  </th>
                  <th style={{ width: "12%" }} className="is-right">
                    รับดีหน้างาน
                  </th>
                  <th style={{ width: "8%" }} className="is-center">
                    หน่วย
                  </th>
                  <th style={{ width: "20%" }} className="is-center">
                    จำนวนโอน-คืน / สภาพ
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => (
                  <tr key={r.id}>
                    <td className="is-center">{idx + 1}</td>
                    <td>
                      <div className="pcc-cell-title">{r.name}</div>
                      <div className="pcc-cell-sub">
                        รหัส: {r.code}
                        {r.spec ? ` · ${r.spec}` : ""}
                      </div>
                    </td>
                    <td>
                      <div>{r.packageName}</div>
                      <div className="pcc-cell-sub">{r.reference}</div>
                    </td>
                    <td className="is-right">
                      {r.required !== null
                        ? formatDocNumber(r.required, 0)
                        : "—"}{" "}
                      / {formatDocNumber(r.requested, 0)}
                    </td>
                    <td
                      className="is-right"
                      style={{
                        fontWeight: 700,
                        color: r.received > 0 ? "#16a34a" : "#64748b",
                      }}
                    >
                      {formatDocNumber(r.received, 0)}
                      {(r.damaged > 0 || r.missing > 0) && (
                        <div
                          className="pcc-cell-sub"
                          style={{ color: "#dc2626" }}
                        >
                          เสีย {formatDocNumber(r.damaged, 0)} / ขาด{" "}
                          {formatDocNumber(r.missing, 0)}
                        </div>
                      )}
                    </td>
                    <td className="is-center">{r.unit}</td>
                    <td className="is-center">
                      <span className="pcc-pill pcc-pill-neutral">
                        .............. {r.unit} (ปกติ/ซ่อม)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="pcc-empty-box">
            ยังไม่มีรายการวัสดุที่บันทึกในโครงการนี้
          </div>
        )}
      </PccDocSection>

      <PccDocSection
        title="2. รายละเอียดต้นทาง ปลายทาง และเงื่อนไขตรวจรับคืนอุปกรณ์"
        keepTogether
      >
        <div className="pcc-kv-grid">
          <section className="pcc-doc-card">
            <h4>รายละเอียดการโอนย้าย / ส่งคืน</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>โครงการ / โซนต้นทาง</dt>
                <dd>{project.code} · หน้างานปัจจุบัน</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ปลายทางรับคืน / รับโอน</dt>
                <dd>[ ] คลังกลาง [ ] โครงการ/โซน ..................</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ทะเบียนรถขนส่งคืน</dt>
                <dd>............................................</dd>
              </div>
            </dl>
          </section>

          <section className="pcc-doc-card">
            <h4>ประเภทของคืนและอุปกรณ์งานติดตั้ง</h4>
            <dl className="pcc-kv-list">
              <div className="pcc-kv-row">
                <dt>วัสดุ / ชิ้นส่วนคงเหลือ</dt>
                <dd>ระบุจำนวนดีและชำรุดในตารางด้านบน</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>อุปกรณ์ / เครื่องมือ</dt>
                <dd>[ ] แม่แรง [ ] ปั๊มเกร้าท์ [ ] ค้ำยัน/แบบหล่อ</dd>
              </div>
              <div className="pcc-kv-row">
                <dt>ผลตรวจสภาพปลายทาง</dt>
                <dd>[ ] ครบสมบูรณ์ [ ] มีรายการชำรุด/สูญหาย</dd>
              </div>
            </dl>
          </section>
        </div>
      </PccDocSection>

      <PccNoteBox
        title="ข้อกำหนดการโอนวัสดุและการส่งคืนปิดงาน (X03):"
        items={[
          "การโอนวัสดุข้ามโครงการหรือส่งคืนคลังภายนอก ต้องลงนามทั้งฝั่งต้นทาง ฝั่งปลายทาง/คลัง และผู้จัดการโครงการ เพื่อใช้ตัดยอดต้นทุนโครงการให้ถูกต้อง",
          "กรณีมีชิ้นส่วนชำรุดหรือสูญหายหลังส่งเข้าหน้างาน ต้องระบุสาเหตุเพื่อประกอบการสรุปยอดวัสดุคงเหลือตอนปิดโครงการ (DOC-CLS-01)",
        ]}
      />
    </PccDocumentLayout>
  );
}
