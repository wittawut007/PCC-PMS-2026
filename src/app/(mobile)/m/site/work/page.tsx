import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ChevronRight, ClipboardEdit, Clock } from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";
import { TaskStatus } from "@prisma/client";

interface SiteWorkPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

function taskStatusMeta(status: TaskStatus): { label: string; cls: string } {
  switch (status) {
    case TaskStatus.DONE:
    case TaskStatus.QC_PASSED:
      return { label: "เสร็จแล้ว", cls: "green" };
    case TaskStatus.IN_PROGRESS:
      return { label: "กำลังดำเนินการ", cls: "blue" };
    case TaskStatus.BLOCKED:
      return { label: "ติดเงื่อนไข", cls: "rose" };
    default:
      return { label: "รอดำเนินการ", cls: "gray" };
  }
}

export default async function SiteWorkPage({ searchParams }: SiteWorkPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getSiteMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <SiteMobileShell
      activeTab="work"
      title="ชุดงานและขั้นตอน"
      subtitle={current ? `${current.code} · ${current.workTypeLabel}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={data.summary.pendingQcCount + data.summary.openNcrCount > 0}
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบชุดงานในโครงการ</h2>
          <p>กรุณาติดต่อผู้จัดการโครงการเพื่อตรวจสอบสิทธิ์เข้าถึง</p>
        </aside>
      ) : (
        <>
          <section className="m-card">
            <MobileProjectPicker projects={data.projects} selectedProjectId={current.id} />
          </section>

          {data.packages.length === 0 ? (
            <aside className="m-info">
              <h2>ยังไม่มีชุดงานในโครงการนี้</h2>
              <p>ชุดงานและรายการขั้นตอนจะแสดงเมื่อกำหนดโครงสร้างงานแล้ว</p>
            </aside>
          ) : (
            data.packages.map((pkg) => (
              <section key={pkg.id} className="m-card space-y-4">
                <div>
                  <span className="text-[11px] font-bold text-[#0964DE]">
                    {pkg.code} · {pkg.zone}
                  </span>
                  <h2 className="text-[16px] font-extrabold text-[#0D2B62] mt-0.5">
                    {pkg.name}
                  </h2>
                </div>

                {/* 3-box step counts matching website-demo */}
                <div className="m-kpi-3">
                  <div className="m-metric-box green">
                    <div className="text-[11px] font-semibold">ทำแล้ว</div>
                    <div className="text-2xl font-extrabold mt-0.5">{pkg.completedSteps}</div>
                    <div className="text-[10px]">ขั้นตอน</div>
                  </div>
                  <div className="m-metric-box orange">
                    <div className="text-[11px] font-semibold">ยังไม่เสร็จ</div>
                    <div className="text-2xl font-extrabold mt-0.5">{pkg.pendingSteps}</div>
                    <div className="text-[10px]">ขั้นตอน</div>
                  </div>
                  <div className="m-metric-box blue">
                    <div className="text-[11px] font-semibold">ทั้งหมด</div>
                    <div className="text-2xl font-extrabold mt-0.5">{pkg.totalSteps}</div>
                    <div className="text-[10px]">ขั้นตอน</div>
                  </div>
                </div>

                {/* 3 colored progress bars */}
                <div className="space-y-3 pt-2 border-t border-[#EAF0F7]">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#126E50]">
                      <span>ขั้นตอนที่เสร็จ</span>
                      <span className="font-extrabold">{pkg.stepsPct}%</span>
                    </div>
                    <div className="m-progress-track mt-1 !bg-[#E4F4ED]">
                      <span style={{ width: `${pkg.stepsPct}%`, background: "#159C76" }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#1B5DB4]">
                      <span>ผลงานที่บันทึกแล้ว</span>
                      <span className="font-extrabold">{pkg.donePct}%</span>
                    </div>
                    <div className="m-progress-track mt-1 !bg-[#E9F1FF]">
                      <span style={{ width: `${pkg.donePct}%`, background: "#2379E5" }} />
                    </div>
                    <div className="text-[11px] text-[#64799B] mt-1">
                      {pkg.doneQty.toLocaleString("th-TH")} / {pkg.target.toLocaleString("th-TH")}{" "}
                      {pkg.unit}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#7040AE]">
                      <span>ผ่าน QC แล้ว</span>
                      <span className="font-extrabold">{pkg.qcPct}%</span>
                    </div>
                    <div className="m-progress-track mt-1 !bg-[#F0E9FA]">
                      <span style={{ width: `${pkg.qcPct}%`, background: "#925DD2" }} />
                    </div>
                    <div className="text-[11px] text-[#64799B] mt-1">
                      {pkg.qcPassedQty.toLocaleString("th-TH")} /{" "}
                      {pkg.target.toLocaleString("th-TH")} {pkg.unit}
                    </div>
                  </div>
                </div>

                {/* Expandable step list */}
                <details className="pt-2 border-t border-[#EAF0F7]" open>
                  <summary className="flex items-center justify-between text-xs font-bold text-[#0964DE] cursor-pointer py-1 list-none">
                    <span>ลำดับขั้นตอนดำเนินงาน ({pkg.tasks.length} ขั้นตอน)</span>
                    <ChevronRight className="w-4 h-4" />
                  </summary>

                  <div className="mt-2.5 space-y-2">
                    {pkg.tasks.map((task) => {
                      const meta = taskStatusMeta(task.status);
                      const isDone =
                        task.status === TaskStatus.DONE || task.status === TaskStatus.QC_PASSED;

                      return (
                        <div
                          key={task.id}
                          className={`p-3 rounded-xl border text-xs ${
                            isDone
                              ? "bg-[#F0FAF4] border-[#C8E8D9]"
                              : task.status === TaskStatus.IN_PROGRESS
                              ? "bg-[#F0F6FF] border-[#C6DDFB]"
                              : "bg-[#F7F9FC] border-[#E0E6EE]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-[#0D2B62]">
                                {task.code} · {task.name}
                              </div>
                              <div className="text-[11px] text-[#64799B] mt-0.5">
                                {task.plannedRange}
                                {task.isGate ? " · จุดอนุมัติ (Gate)" : ""}
                              </div>
                            </div>
                            <span className={`m-pill ${meta.cls}`}>
                              {isDone ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>{meta.label}</span>
                            </span>
                          </div>
                          {!isDone && task.readyToAct && (
                            <div className="mt-2">
                              <Link
                                href={`/m/site/daily-log?projectId=${encodeURIComponent(
                                  current.id
                                )}&packageId=${encodeURIComponent(pkg.id)}&taskId=${encodeURIComponent(
                                  task.id
                                )}`}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0964DE]"
                              >
                                <ClipboardEdit className="w-3.5 h-3.5" />
                                <span>บันทึกผลงานขั้นตอนนี้</span>
                              </Link>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              </section>
            ))
          )}
        </>
      )}
    </SiteMobileShell>
  );
}
