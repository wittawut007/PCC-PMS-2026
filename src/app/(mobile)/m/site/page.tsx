import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  ClipboardEdit,
  PackageCheck,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";

interface SiteTodayPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function SiteTodayPage({ searchParams }: SiteTodayPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getSiteMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  const stepsPct =
    data.summary.totalSteps > 0
      ? Math.round((data.summary.completedSteps / data.summary.totalSteps) * 100)
      : 0;
  const readyTasksCount = data.packages
    .flatMap((p) => p.tasks)
    .filter((t) => t.readyToAct).length;
  const nextTask = data.priorityTasks[0] ?? null;
  const hasQcOrNcrAlert =
    data.summary.pendingQcCount > 0 || data.summary.openNcrCount > 0;
  const hasTripsAlert = data.summary.arrivingTripsCount > 0;

  const qcAlertParts: string[] = [];
  if (data.summary.pendingQcCount > 0) {
    qcAlertParts.push(`รอตรวจ QC ${data.summary.pendingQcCount} รายการ`);
  }
  if (data.summary.openNcrCount > 0) {
    qcAlertParts.push(`NCR เปิดอยู่ ${data.summary.openNcrCount} รายการ`);
  }
  const qcAlertText = qcAlertParts.join(" · ");

  const qcTilePill =
    data.summary.openNcrCount > 0
      ? { cls: "rose", label: `NCR ${data.summary.openNcrCount}` }
      : data.summary.pendingQcCount > 0
      ? { cls: "blue", label: `รอผล ${data.summary.pendingQcCount}` }
      : { cls: "green", label: "ปกติ" };

  const nextIsGate = Boolean(nextTask?.isGate);
  const nextIsWaitingQc =
    nextIsGate && nextTask?.activeInspection?.status === "PENDING";
  const nextTaskHref =
    current && nextTask
      ? nextIsGate
        ? nextIsWaitingQc && nextTask.activeInspection
          ? `/m/site/qc/${encodeURIComponent(nextTask.activeInspection.id)}`
          : nextTask.readyToAct
          ? `/m/site/qc/new?projectId=${encodeURIComponent(
              current.id
            )}&packageId=${encodeURIComponent(nextTask.packageId)}&taskId=${encodeURIComponent(
              nextTask.id
            )}`
          : `/m/site/work${qs}`
        : nextTask.readyToAct
        ? `/m/site/daily-log?projectId=${encodeURIComponent(
            current.id
          )}&packageId=${encodeURIComponent(nextTask.packageId)}&taskId=${encodeURIComponent(
            nextTask.id
          )}`
        : `/m/site/work${qs}`
      : `/m/site/work${qs}`;

  return (
    <SiteMobileShell
      activeTab="today"
      title="งานวันนี้"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการที่ได้รับมอบหมาย"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={data.summary.pendingQcCount + data.summary.openNcrCount > 0}
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีงานวันนี้ในโครงการที่ได้รับสิทธิ์</h2>
          <p>เมื่อผู้จัดการโครงการมอบหมายคุณเข้าโครงการ รายการงานและขั้นตอนจะแสดงที่นี่</p>
        </aside>
      ) : (
        <div className="space-y-2.5">
          {/* 1. Project Step Progress (aligned with /m/site/work) */}
          <section className="m-card !p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-extrabold text-[#0D2B62]">
                ความคืบหน้าขั้นตอนโครงการ
              </h2>
              <span className="m-pill green">{stepsPct}% เสร็จแล้ว</span>
            </div>

            <div className="m-kpi-3 mt-2.5">
              <div className="m-metric-box green !py-2">
                <div className="text-[11px] font-semibold">ทำแล้ว</div>
                <div className="text-2xl font-extrabold leading-tight mt-0.5">
                  {data.summary.completedSteps}
                </div>
                <div className="text-[10px]">ขั้นตอน</div>
              </div>
              <div className="m-metric-box orange !py-2">
                <div className="text-[11px] font-semibold">คงเหลือ</div>
                <div className="text-2xl font-extrabold leading-tight mt-0.5">
                  {data.summary.pendingSteps}
                </div>
                <div className="text-[10px]">ขั้นตอน</div>
              </div>
              <div className="m-metric-box blue !py-2">
                <div className="text-[11px] font-semibold">ทั้งหมด</div>
                <div className="text-2xl font-extrabold leading-tight mt-0.5">
                  {data.summary.totalSteps}
                </div>
                <div className="text-[10px]">ขั้นตอน</div>
              </div>
            </div>

            <div className="m-progress-track mt-2.5 !bg-[#E4F4ED]">
              <span style={{ width: `${stepsPct}%`, background: "#159C76" }} />
            </div>
          </section>

          {/* 2. Important Alerts (compact clickable strips) */}
          {(hasQcOrNcrAlert || hasTripsAlert) && (
            <div className="space-y-1.5">
              {hasQcOrNcrAlert && (
                <Link
                  href={`/m/site/qc${qs}`}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold ${
                    data.summary.openNcrCount > 0
                      ? "bg-[#FFF0F1] border-[#FAD3D8] text-[#9F1239]"
                      : "bg-[#FFF4E6] border-[#F4DCB9] text-[#92400E]"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{qcAlertText}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
              )}

              {hasTripsAlert && (
                <Link
                  href={`/m/site/receiving${qs}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EDF4FF] border border-[#D7E7FC] text-[#1554A1] text-xs font-bold"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Truck className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      รถขนส่งเข้าหน้างาน {data.summary.arrivingTripsCount} เที่ยว · แตะตรวจรับ
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
              )}
            </div>
          )}

          {/* 3. Focused Action Menu (2x2 grid) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[13px] font-extrabold text-[#0D2B62]">เมนูงานที่ต้องทำ</h2>
              <span className="text-[11px] font-semibold text-[#64799B]">
                {data.packages.length} ชุดงาน
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href={`/m/site/work${qs}`}
                className="rounded-2xl p-3 bg-white border border-[#DCE7F6] shadow-[0_4px_14px_rgba(54,90,130,0.06)] flex flex-col justify-between gap-2 transition hover:border-[#9CC3F7]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="w-8 h-8 rounded-xl bg-[#EAF3FF] text-[#0964DE] grid place-items-center shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </span>
                  <span
                    className={`m-pill !min-h-[20px] !px-2 !py-0.5 !text-[10px] ${
                      data.summary.pendingSteps > 0 ? "orange" : "green"
                    }`}
                  >
                    {data.summary.pendingSteps > 0
                      ? `คงเหลือ ${data.summary.pendingSteps}`
                      : "ครบแล้ว"}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-extrabold text-[#0D2B62] leading-snug">
                    งานที่ต้องทำวันนี้
                  </div>
                  <div className="text-[11px] text-[#64799B] mt-0.5 truncate">
                    {readyTasksCount > 0
                      ? `พร้อมทำ ${readyTasksCount} ขั้นตอน`
                      : "ดูแผนและขั้นตอนทั้งหมด"}
                  </div>
                </div>
              </Link>

              <Link
                href={`/m/site/qc${qs}`}
                className="rounded-2xl p-3 bg-white border border-[#DCE7F6] shadow-[0_4px_14px_rgba(54,90,130,0.06)] flex flex-col justify-between gap-2 transition hover:border-[#9CC3F7]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="w-8 h-8 rounded-xl bg-[#EAF8F4] text-[#079B79] grid place-items-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                  <span
                    className={`m-pill !min-h-[20px] !px-2 !py-0.5 !text-[10px] ${qcTilePill.cls}`}
                  >
                    {qcTilePill.label}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-extrabold text-[#0D2B62] leading-snug">
                    งานที่ส่งตรวจ
                  </div>
                  <div className="text-[11px] text-[#64799B] mt-0.5 truncate">
                    ส่งตรวจ · ติดตาม QC
                  </div>
                </div>
              </Link>

              <Link
                href={`/m/site/daily-log${qs}`}
                className="rounded-2xl p-3 bg-gradient-to-br from-[#F4F9FF] to-[#EEFBF6] border border-[#BDD8FA] shadow-[0_4px_14px_rgba(54,90,130,0.06)] flex flex-col justify-between gap-2 transition hover:border-[#9CC3F7]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0870EA] to-[#08A984] text-white grid place-items-center shrink-0">
                    <ClipboardEdit className="w-4 h-4" />
                  </span>
                  <span
                    className={`m-pill !min-h-[20px] !px-2 !py-0.5 !text-[10px] ${
                      nextIsGate && nextTask?.readyToAct ? "orange" : "blue"
                    }`}
                  >
                    {nextIsGate && nextTask?.readyToAct
                      ? "ติดจุดอนุมัติ QC"
                      : "รายงานผล"}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-extrabold text-[#0D2B62] leading-snug">
                    บันทึกผลงานวันนี้
                  </div>
                  <div className="text-[11px] text-[#64799B] mt-0.5 truncate">
                    ลงยอดงานและภาพหน้างาน
                  </div>
                </div>
              </Link>

              <Link
                href={`/m/site/receiving${qs}`}
                className="rounded-2xl p-3 bg-white border border-[#DCE7F6] shadow-[0_4px_14px_rgba(54,90,130,0.06)] flex flex-col justify-between gap-2 transition hover:border-[#9CC3F7]"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="w-8 h-8 rounded-xl bg-[#FFF4E6] text-[#C45F00] grid place-items-center shrink-0">
                    <PackageCheck className="w-4 h-4" />
                  </span>
                  <span
                    className={`m-pill !min-h-[20px] !px-2 !py-0.5 !text-[10px] ${
                      data.summary.arrivingTripsCount > 0 ? "orange" : "gray"
                    }`}
                  >
                    {data.summary.arrivingTripsCount > 0
                      ? `${data.summary.arrivingTripsCount} เที่ยว`
                      : "รายการส่ง"}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-extrabold text-[#0D2B62] leading-snug">
                    ตรวจรับวัสดุ
                  </div>
                  <div className="text-[11px] text-[#64799B] mt-0.5 truncate">
                    ยืนยันของเข้าหน้างาน
                  </div>
                </div>
              </Link>
            </div>
          </section>

          {/* 4. Next Action Spotlight (single compact row card) */}
          {nextTask ? (
            <Link
              href={nextTaskHref}
              className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-2xl bg-white border border-[#DCE7F6] border-l-4 shadow-[0_4px_14px_rgba(54,90,130,0.05)] transition hover:border-[#9CC3F7] ${
                nextTask.readyToAct ? "border-l-[#079B79]" : "border-l-[#E98A20]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-7 h-7 rounded-lg bg-[#EDF4FF] text-[#1562B7] font-bold text-xs grid place-items-center shrink-0">
                  {nextTask.stepIndex}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold text-[#64799B]">
                      {nextIsWaitingQc && nextTask.activeInspection
                        ? `รอ QC อนุมัติ · ${nextTask.activeInspection.inspectionNo}`
                        : nextIsGate
                        ? `จุดอนุมัติ QC · ${nextTask.packageCode}`
                        : `ขั้นตอนถัดไป · ${nextTask.packageCode}`}
                    </span>
                    <span
                      className={`m-pill !min-h-[18px] !px-1.5 !py-0 !text-[10px] ${
                        nextIsWaitingQc
                          ? "blue"
                          : nextIsGate && nextTask.readyToAct
                          ? "orange"
                          : nextTask.readyToAct
                          ? "green"
                          : "orange"
                      }`}
                    >
                      {nextIsWaitingQc
                        ? "รอผล QC"
                        : nextIsGate && nextTask.readyToAct
                        ? "ส่งตรวจ QC"
                        : nextTask.readyToAct
                        ? "พร้อมทำ"
                        : "รอขั้นตอนก่อน"}
                    </span>
                  </div>
                  <div className="text-[13px] font-bold text-[#0D2B62] truncate mt-0.5">
                    {nextTask.code} · {nextTask.name}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#64799B] shrink-0" />
            </Link>
          ) : (
            <Link
              href={`/m/site/work${qs}`}
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#EAF9F3] border border-[#C8EBDE] text-[#087E68] text-xs font-bold"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="truncate">ขั้นตอนตามแผนงานครบถ้วนแล้ว</span>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </Link>
          )}
        </div>
      )}
    </SiteMobileShell>
  );
}
