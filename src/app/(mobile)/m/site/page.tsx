import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  ClipboardEdit,
  Layers,
  PackageCheck,
  ShieldCheck,
  Truck,
  AlertTriangle,
} from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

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
        <>
          <section className="m-card space-y-3">
            <MobileProjectPicker projects={data.projects} selectedProjectId={current.id} />

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#EDF5FF] border border-[#D3E5FC]">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#17599F]">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>ประเภทงาน</span>
                </div>
                <div className="mt-1 text-xs font-bold text-[#0D2B62] leading-snug">
                  {current.workTypeLabel}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[#EDF9F4] border border-[#CCEADD]">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#12694F]">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>ช่วงสัญญา</span>
                </div>
                <div className="mt-1 text-[11.5px] font-bold text-[#0D2B62] leading-snug">
                  {current.startDateLabel} – {current.targetDateLabel}
                </div>
              </div>
            </div>
          </section>

          {/* Day Summary Card */}
          <section className="p-4 rounded-2xl bg-[#EAF4FF] border border-[#D7E8FF]">
            <div className="text-[11px] font-semibold text-[#315E8C]">ภาพรวมแผนงานหน้างาน</div>
            <h2 className="text-[17px] font-extrabold text-[#0D2B62] mt-0.5">
              ความคืบหน้าขั้นตอนโครงการ
            </h2>
            <div className="m-kpi-3 mt-3 pt-3 border-t border-[#CDDFF5]">
              <div className="text-center">
                <div className="text-[22px] font-extrabold text-[#087E68] leading-tight">
                  {data.summary.completedSteps}
                </div>
                <div className="text-[11px] text-[#526D91]">ทำแล้ว</div>
              </div>
              <div className="text-center border-l border-[#CDDFF5]">
                <div className="text-[22px] font-extrabold text-[#0D2B62] leading-tight">
                  {data.summary.pendingSteps}
                </div>
                <div className="text-[11px] text-[#526D91]">คงเหลือ</div>
              </div>
              <div className="text-center border-l border-[#CDDFF5]">
                <div className="text-[22px] font-extrabold text-[#0964DE] leading-tight">
                  {data.summary.totalSteps}
                </div>
                <div className="text-[11px] text-[#526D91]">ทั้งหมด</div>
              </div>
            </div>
          </section>

          {/* Alert cards for QC/NCR or arriving transport */}
          {(data.summary.pendingQcCount > 0 || data.summary.openNcrCount > 0) && (
            <Link
              href={`/m/site/qc${qs}`}
              className="m-info orange flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <div>
                  <h2>งานตรวจคุณภาพและข้อแก้ไข</h2>
                  <p>
                    รอตรวจ QC {data.summary.pendingQcCount} รายการ · NCR เปิดอยู่{" "}
                    {data.summary.openNcrCount} รายการ
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#B45309] shrink-0" />
            </Link>
          )}

          {data.summary.arrivingTripsCount > 0 && (
            <aside className="m-info flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <Truck className="w-4 h-4 text-[#0964DE] shrink-0 mt-0.5" />
                <div>
                  <h2>เที่ยวรถขนส่งวัสดุเข้าหน้างาน</h2>
                  <p>มีเที่ยวรถกำลังเดินทางหรือถึงไซต์ {data.summary.arrivingTripsCount} เที่ยว</p>
                </div>
              </div>
            </aside>
          )}

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link href={`/m/site/daily-log${qs}`} className="m-button !min-h-[46px] !text-xs">
              <ClipboardEdit className="w-4 h-4 shrink-0" />
              <span>บันทึกผลงานวันนี้</span>
            </Link>
            <Link
              href={`/m/site/receiving${qs}`}
              className="m-button secondary !min-h-[46px] !text-xs"
            >
              <PackageCheck className="w-4 h-4 shrink-0" />
              <span>ตรวจรับวัสดุ</span>
            </Link>
          </div>

          <Link href={`/m/site/qc/new${qs}`} className="m-button secondary !min-h-[42px] !text-xs">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>ส่งคำขอตรวจคุณภาพ (QC)</span>
          </Link>

          {/* Priority Next Tasks */}
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-bold text-[#0D2B62]">ขั้นตอนที่ต้องดำเนินการต่อ</h2>
            <Link href={`/m/site/work${qs}`} className="text-xs font-semibold text-[#0964DE]">
              ดูชุดงานทั้งหมด
            </Link>
          </div>

          {data.priorityTasks.length === 0 ? (
            <aside className="m-info green">
              <h2>ขั้นตอนตามแผนงานครบถ้วนแล้ว</h2>
              <p>สามารถตรวจสอบสถานะ QC หรือเอกสารโครงการได้จากเมนูด้านล่าง</p>
            </aside>
          ) : (
            <div className="space-y-3">
              {data.priorityTasks.map((task) => (
                <article
                  key={task.id}
                  className={`m-card ${task.readyToAct ? "accent-green" : "accent-orange"}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-semibold text-[#64799B] truncate">
                      {task.packageCode} · {task.zone}
                    </span>
                    <span className={`m-pill ${task.readyToAct ? "green" : "orange"}`}>
                      {task.readyToAct ? "พร้อมดำเนินการ" : "รอขั้นตอนก่อนหน้า"}
                    </span>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#EDF4FF] text-[#1562B7] font-bold text-xs grid place-items-center shrink-0">
                      {task.stepIndex}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[14px] font-bold text-[#0D2B62] leading-snug">
                        {task.code} · {task.name}
                      </h3>
                      <p className="text-[11px] text-[#64799B] mt-1">
                        ตามแผน {task.plannedRange}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 p-2.5 rounded-lg bg-[#F5F8FC] text-[11.5px] text-[#425C80]">
                    {task.readyToAct
                      ? task.isGate
                        ? "เตรียมเอกสารและหลักฐานเพื่อขออนุมัติ Gate นี้"
                        : "ปฏิบัติงานตามแบบ → บันทึกผลงานและภาพ → ส่งตรวจ QC"
                      : `ต้องผ่าน ${task.blockerTitle || "ขั้นตอนก่อนหน้า"} ก่อน`}
                  </div>

                  {task.readyToAct && (
                    <div className="mt-2.5">
                      <Link
                        href={`/m/site/daily-log?projectId=${encodeURIComponent(
                          current.id
                        )}&packageId=${encodeURIComponent(task.packageId)}&taskId=${encodeURIComponent(
                          task.id
                        )}`}
                        className="m-button secondary !min-h-[38px] !text-xs"
                      >
                        <ClipboardEdit className="w-3.5 h-3.5" />
                        <span>บันทึกผลงานขั้นตอนนี้</span>
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </SiteMobileShell>
  );
}
