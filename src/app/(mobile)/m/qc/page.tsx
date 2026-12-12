import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { auth } from "@/auth";
import { getQcMobileData } from "@/lib/mobile/qc-data";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";

interface QcHomePageProps {
  searchParams: Promise<{ projectId?: string }>;
}

function inspectionStatusMeta(status: string): {
  label: string;
  tone: "green" | "orange" | "blue" | "rose";
} {
  if (status === "PASSED" || status === "APPROVED") return { label: "ผ่าน QC", tone: "green" };
  if (status === "RE_INSPECT") return { label: "รอตรวจซ้ำ", tone: "orange" };
  if (status === "FAILED" || status === "REJECTED") return { label: "ไม่ผ่าน", tone: "rose" };
  return { label: "รอตรวจรับ", tone: "blue" };
}

export default async function QcQueuePage({ searchParams }: QcHomePageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getQcMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  const pendingInspections = data.inspections
    .filter((i) => i.status === "PENDING" || i.status === "RE_INSPECT")
    .slice(0, 5);
  const reviewNcrs = data.ncrs.filter((n) => n.status === "PENDING_REVIEW").slice(0, 4);
  const unverifiedLogs = data.recentDailyLogs
    .filter((l) => l.qcStatus === "NOT_VERIFIED")
    .slice(0, 4);

  const waitingTotal =
    data.qcSummary.pendingInspectionsCount + data.qcSummary.reInspectCount;

  return (
    <QcMobileShell
      activeTab="queue"
      title="คิวตรวจคุณภาพ"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการที่ได้รับมอบหมาย"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={
        waitingTotal + data.qcSummary.pendingReviewNcrCount + data.qcSummary.pendingGatesCount > 0
      }
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีโครงการในคิวตรวจ QC</h2>
          <p>เมื่อผู้จัดการโครงการมอบหมายคุณเข้าโครงการ รายการรอตรวจคุณภาพจะแสดงที่นี่</p>
        </aside>
      ) : (
        <>
          {/* QC KPI Summary */}
          <div className="m-kpi-3">
            <div className="m-metric-box blue">
              <div className="text-[11px] font-semibold">รอตรวจ / ซ้ำ</div>
              <div className="text-2xl font-extrabold mt-0.5">{waitingTotal}</div>
              <div className="text-[10px]">ใบตรวจ IR</div>
            </div>
            <div className="m-metric-box orange">
              <div className="text-[11px] font-semibold">NCR รอปิด</div>
              <div className="text-2xl font-extrabold mt-0.5">
                {data.qcSummary.pendingReviewNcrCount}
              </div>
              <div className="text-[10px]">เปิดทั้งหมด {data.qcSummary.openNcrCount}</div>
            </div>
            <div className="m-metric-box green">
              <div className="text-[11px] font-semibold">Gate รอผล</div>
              <div className="text-2xl font-extrabold mt-0.5">
                {data.qcSummary.pendingGatesCount}
              </div>
              <div className="text-[10px]">จุดอนุมัติ</div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href={`/m/qc/inspections${qs}`}
              className="m-button !min-h-[46px] !text-xs !bg-[#087E68]"
            >
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span>ใบตรวจ QC ทั้งหมด</span>
            </Link>
            <Link
              href={`/m/qc/receiving${qs}`}
              className="m-button secondary !min-h-[46px] !text-xs"
            >
              <PackageCheck className="w-4 h-4 shrink-0" />
              <span>
                ตรวจรับวัสดุ
                {data.qcSummary.pendingReceivingCount > 0
                  ? ` (${data.qcSummary.pendingReceivingCount})`
                  : ""}
              </span>
            </Link>
          </div>

          {/* NCRs waiting QC verification */}
          {reviewNcrs.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#B72839]" />
                  <span>NCR แก้ไขแล้วรอ QC ปิด ({reviewNcrs.length})</span>
                </h2>
                <Link href={`/m/qc/ncr${qs}`} className="text-xs font-semibold text-[#087E68]">
                  ดูทั้งหมด
                </Link>
              </div>
              {reviewNcrs.map((ncr) => (
                <Link
                  key={ncr.id}
                  href={`/m/qc/ncr/${encodeURIComponent(ncr.id)}`}
                  className="m-card block accent-orange"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#B45309]">{ncr.code}</span>
                    <span className="m-pill orange">รอตรวจการแก้ไข</span>
                  </div>
                  <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-1">
                    {ncr.description}
                  </h3>
                  <div className="mt-1.5 text-[11px] text-[#64799B] flex items-center justify-between">
                    <span>ตำแหน่ง: {ncr.location}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#087E68]" />
                  </div>
                </Link>
              ))}
            </section>
          )}

          {/* Pending QC Inspections */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#087E68]" />
                <span>คำขอตรวจที่รอดำเนินการ ({pendingInspections.length})</span>
              </h2>
              <Link
                href={`/m/qc/inspections${qs}`}
                className="text-xs font-semibold text-[#087E68]"
              >
                ทั้งหมด ({data.inspections.length})
              </Link>
            </div>

            {pendingInspections.length === 0 ? (
              <aside className="m-info green">
                <h2>ไม่มีใบคำขอตรวจ QC ค้างพิจารณา</h2>
                <p>สามารถตรวจสอบประวัติใบตรวจหรือเปิดดูงานประจำวันที่หน้างานส่งเข้ามาได้ด้านล่าง</p>
              </aside>
            ) : (
              pendingInspections.map((ins) => {
                const meta = inspectionStatusMeta(ins.status);
                return (
                  <Link
                    key={ins.id}
                    href={`/m/qc/inspections/${encodeURIComponent(ins.id)}`}
                    className={`m-card block accent-${meta.tone}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-[#087E68]">
                          {ins.inspectionNo} · {ins.packageCode}
                        </div>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-0.5">
                          {ins.scope}
                        </h3>
                      </div>
                      <span className={`m-pill ${meta.tone}`}>{meta.label}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                      <span>สถานะ: {ins.inspector}</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#087E68]">
                        <span>เข้าตรวจรับ</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })
            )}
          </section>

          {/* Unverified Site Daily Logs for cross-reference */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#C45F00]" />
              <span>ผลงานหน้างานล่าสุด (รอรับรอง QC · {unverifiedLogs.length})</span>
            </h2>
            {unverifiedLogs.length === 0 ? (
              <aside className="m-info">
                <h2>ไม่มีบันทึกงานประจำวันที่รอรับรอง</h2>
                <p>บันทึกจากหน้างานที่ส่งเข้ามาใหม่จะแสดงให้ QC เทียบตรวจที่นี่</p>
              </aside>
            ) : (
              unverifiedLogs.map((log) => (
                <article key={log.id} className="m-card accent-blue space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0964DE]">
                      {log.packageCode} · {log.logDateLabel}
                    </span>
                    <span className="m-pill orange">ยังไม่รับรอง QC</span>
                  </div>
                  <h3 className="text-[13px] font-bold text-[#0D2B62]">{log.activity}</h3>
                  <div className="text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                    <span>
                      {log.location} · {log.quantity.toLocaleString("th-TH")} {log.unit}
                    </span>
                    <span>
                      โดย {log.by} · {log.photoCount} ภาพ
                    </span>
                  </div>
                </article>
              ))
            )}
          </section>
        </>
      )}
    </QcMobileShell>
  );
}
