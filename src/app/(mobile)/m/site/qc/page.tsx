import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, CheckCircle2, Plus, ShieldAlert, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface SiteQcPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

function inspectionStatusMeta(status: string): { label: string; tone: "green" | "orange" | "blue" | "rose" } {
  if (status === "PASSED" || status === "APPROVED") return { label: "ผ่าน QC", tone: "green" };
  if (status === "RE_INSPECT") return { label: "รอตรวจซ้ำ", tone: "orange" };
  if (status === "FAILED" || status === "REJECTED") return { label: "ไม่ผ่าน", tone: "rose" };
  return { label: "รอตรวจรับ", tone: "blue" };
}

export default async function SiteQcPage({ searchParams }: SiteQcPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getSiteMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const isQc = session.user.role === "QC_INSPECTOR";
  const canRequestQc = ["SITE_ENGINEER", "PM", "SYSTEM_ADMIN", "ENGINEER"].includes(
    session.user.role
  );
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  const passedCount = data.inspections.filter(
    (i) => i.status === "PASSED" || i.status === "APPROVED"
  ).length;

  return (
    <SiteMobileShell
      activeTab="qc"
      title="ตรวจงานและ QC"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={data.summary.pendingQcCount + data.summary.openNcrCount > 0}
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูลตรวจงาน</h2>
          <p>ยังไม่มีโครงการที่ได้รับสิทธิ์ในบัญชีนี้</p>
        </aside>
      ) : (
        <>
          <section className="m-card">
            <MobileProjectPicker projects={data.projects} selectedProjectId={current.id} />
          </section>

          <aside className={`m-info ${isQc ? "green" : ""}`}>
            <h2>
              {isQc
                ? "บทบาทเจ้าหน้าที่ QC · ตรวจรับและรับรองคุณภาพ"
                : "บทบาทหน้างาน · ติดตามผลตรวจและรายการแก้ไข NCR"}
            </h2>
            <p>
              {isQc
                ? "ตรวจสอบรายการขอตรวจคุณภาพ (IR) และพิจารณาปิดรายการแก้ไข NCR ตามหลักฐาน"
                : "ติดตามสถานะใบตรวจ IR, รายการแก้ไข NCR และประตูอนุมัติ PT ก่อนดำเนินการขั้นถัดไป"}
            </p>
          </aside>

          {/* 3-metric overview */}
          <div className="m-kpi-3">
            <div className="m-metric-box green">
              <div className="text-[11px] font-semibold">ผ่าน QC แล้ว</div>
              <div className="text-2xl font-extrabold mt-0.5">{passedCount}</div>
              <div className="text-[10px]">ใบตรวจ</div>
            </div>
            <div className="m-metric-box blue">
              <div className="text-[11px] font-semibold">รอตรวจ / ตรวจซ้ำ</div>
              <div className="text-2xl font-extrabold mt-0.5">{data.summary.pendingQcCount}</div>
              <div className="text-[10px]">รายการ</div>
            </div>
            <div className="m-metric-box orange">
              <div className="text-[11px] font-semibold">NCR เปิดอยู่</div>
              <div className="text-2xl font-extrabold mt-0.5">{data.summary.openNcrCount}</div>
              <div className="text-[10px]">รายการ</div>
            </div>
          </div>

          {canRequestQc && (
            <Link href={`/m/site/qc/new${qs}`} className="m-button">
              <Plus className="w-4 h-4" />
              <span>สร้างคำขอตรวจคุณภาพ (QC)</span>
            </Link>
          )}

          {/* PT Approval Gates if present */}
          {data.gates.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[#0D2B62]">
                ประตูอนุมัติงาน (Approval Gates · {data.gates.length})
              </h2>
              {data.gates.map((gate) => {
                const approved = gate.status === "APPROVED";
                return (
                  <Link
                    key={gate.id}
                    href={`/m/site/gates/${encodeURIComponent(gate.id)}`}
                    className={`m-card block ${approved ? "accent-green" : "accent-orange"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#0964DE]">
                          {gate.gateCode} · {gate.pourZone}
                        </span>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-0.5">
                          {gate.title}
                        </h3>
                      </div>
                      <span className={`m-pill ${approved ? "green" : "orange"}`}>
                        {approved ? "อนุมัติแล้ว" : "รออนุมัติ"}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#64799B] mt-1.5 flex items-center justify-between gap-2">
                      <span>ปลดล็อกงาน: {gate.unlockedAction}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#0964DE] shrink-0" />
                    </div>
                  </Link>
                );
              })}
            </section>
          )}

          {/* QC Inspections */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0964DE]" />
              <span>รายการตรวจคุณภาพ ({data.inspections.length})</span>
            </h2>
            {data.inspections.length === 0 ? (
              <aside className="m-info">
                <h2>ยังไม่มีใบคำขอตรวจ QC</h2>
                <p>เมื่อหน้างานส่งคำขอตรวจรับคุณภาพ รายการจะแสดงที่นี่</p>
              </aside>
            ) : (
              data.inspections.map((ins) => {
                const meta = inspectionStatusMeta(ins.status);
                return (
                  <Link
                    key={ins.id}
                    href={`/m/site/qc/${encodeURIComponent(ins.id)}`}
                    className={`m-card block accent-${meta.tone}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-[#0964DE]">
                          {ins.inspectionNo} · {ins.packageCode}
                        </div>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-0.5">
                          {ins.scope}
                        </h3>
                      </div>
                      <span className={`m-pill ${meta.tone}`}>{meta.label}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                      <span>
                        ผู้ตรวจ: {ins.inspector} · {ins.inspectedAtLabel}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#0964DE] shrink-0" />
                    </div>
                  </Link>
                );
              })
            )}
          </section>

          {/* NCR Records */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#B72839]" />
              <span>รายการข้อบกพร่อง NCR ({data.ncrs.length})</span>
            </h2>
            {data.ncrs.length === 0 ? (
              <aside className="m-info green flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#087E68] shrink-0" />
                <div>
                  <h2>ไม่พบรายการ NCR คงค้าง</h2>
                  <p>งานติดตั้งในโครงการนี้ไม่มีข้อบกพร่องที่เปิดอยู่</p>
                </div>
              </aside>
            ) : (
              data.ncrs.map((ncr) => {
                const closed = ncr.status === "CLOSED";
                return (
                  <Link
                    key={ncr.id}
                    href={`/m/site/ncr/${encodeURIComponent(ncr.id)}`}
                    className={`m-card block ${closed ? "accent-green" : "accent-rose"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-[#B72839] flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>
                            {ncr.code} · {ncr.severity}
                          </span>
                        </div>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-0.5">
                          {ncr.description}
                        </h3>
                      </div>
                      <span className={`m-pill ${closed ? "green" : "rose"}`}>
                        {closed ? "ปิดแล้ว" : ncr.status}
                      </span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                      <span>
                        ตำแหน่ง: {ncr.location} · กำหนด: {ncr.dueDateLabel}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#B72839] shrink-0" />
                    </div>
                  </Link>
                );
              })
            )}
          </section>
        </>
      )}
    </SiteMobileShell>
  );
}
