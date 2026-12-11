import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Bell,
  CreditCard,
  FileText,
  Lock,
} from "lucide-react";
import { auth } from "@/auth";
import { getOwnerMobileData } from "@/lib/mobile/owner-data";
import { OwnerMobileShell } from "@/components/mobile/OwnerMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface OwnerMobileHomePageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function OwnerMobileHomePage({
  searchParams,
}: OwnerMobileHomePageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getOwnerMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  return (
    <OwnerMobileShell
      activeTab="overview"
      title="ภาพรวมโครงการ"
      subtitle={current ? `${current.code} · ${current.name}` : "โครงการของคุณ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={data.publications.length > 0}
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบสิทธิ์โครงการ</h2>
          <p>ยังไม่มีโครงการที่เปิดสิทธิ์ให้บัญชีนี้ กรุณาติดต่อผู้ดูแลโครงการ</p>
        </aside>
      ) : (
        <>
          <section className="m-card accent-blue space-y-2.5">
            <MobileProjectPicker
              projects={data.projects}
              selectedProjectId={current.id}
              label="โครงการของคุณ"
            />
            <div className="flex items-center justify-between text-xs pt-1 text-[#64799B]">
              <span>เป้าหมายส่งมอบ {data.metrics.targetDateLabel}</span>
              <span>อัปเดต {data.metrics.lastPublishedLabel}</span>
            </div>
          </section>

          <aside className="m-info flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#0964DE] shrink-0 mt-0.5" />
            <div>
              <h2>ข้อมูลที่เผยแพร่ให้เจ้าของโครงการ</h2>
              <p>แสดงเฉพาะผลงานที่ผ่าน QC เอกสาร และงวดชำระตามสัญญา (ไม่มีต้นทุนภายใน)</p>
            </div>
          </aside>

          {/* 2 Key KPI Cards matching O02 */}
          <div className="m-kpi-2">
            <section className="m-card accent-blue space-y-1.5">
              <div className="text-[11.5px] font-semibold text-[#64799B]">
                ความก้าวหน้าผ่าน QC
              </div>
              <div className="text-3xl font-extrabold text-[#0964DE] leading-tight">
                {data.metrics.qcProgress}%
              </div>
              <div className="m-progress-track">
                <span
                  style={{ width: `${data.metrics.qcProgress}%`, background: "#0964DE" }}
                />
              </div>
            </section>

            <section className="m-card accent-orange space-y-1">
              <div className="text-[11.5px] font-semibold text-[#64799B]">
                ยอดคงค้างชำระ
              </div>
              <div className="text-xl font-extrabold text-[#C45F00] leading-tight">
                {data.metrics.balanceAmount.toLocaleString("th-TH")}
                <span className="text-[11px] font-semibold text-[#8B735A] ms-1">บาท</span>
              </div>
              <p className="text-[11px] text-[#C45F00]">{data.metrics.nextDueLabel}</p>
            </section>
          </div>

          {/* 4 Quick Menu Cards matching O02 */}
          <div className="space-y-2.5">
            <a
              href="#package-progress"
              className="m-card accent-blue flex items-center gap-3.5"
            >
              <span className="w-10 h-10 rounded-xl bg-[#ECF4FF] text-[#0964DE] grid place-items-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold text-[#0D2B62]">
                  ความก้าวหน้าแต่ละงาน
                </div>
                <div className="text-[11.5px] text-[#64799B]">
                  {data.packages.length} ชุดงานที่ติดตามผล
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0964DE] shrink-0" />
            </a>

            <Link
              href={`/m/owner/updates${qs}`}
              className="m-card accent-green flex items-center gap-3.5"
            >
              <span className="w-10 h-10 rounded-xl bg-[#EAF8F4] text-[#079B79] grid place-items-center shrink-0">
                <Bell className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold text-[#0D2B62]">อัปเดตล่าสุด</div>
                <div className="text-[11.5px] text-[#64799B] truncate">
                  {data.publications[0]?.title || "ดูอัปเดตและภาพความคืบหน้า"}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#079B79] shrink-0" />
            </Link>

            <Link
              href={`/m/owner/billing${qs}`}
              className="m-card accent-orange flex items-center gap-3.5"
            >
              <span className="w-10 h-10 rounded-xl bg-[#FFF3E6] text-[#C45F00] grid place-items-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold text-[#0D2B62]">งวดเรียกเก็บ</div>
                <div className="text-[11.5px] text-[#64799B]">
                  {data.installments.length} งวด · {data.metrics.nextDueLabel}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#C45F00] shrink-0" />
            </Link>

            <Link
              href={`/m/owner/documents${qs}`}
              className="m-card accent-gray flex items-center gap-3.5"
            >
              <span className="w-10 h-10 rounded-xl bg-[#F1F5F9] text-[#586B83] grid place-items-center shrink-0">
                <FileText className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold text-[#0D2B62]">เอกสารโครงการ</div>
                <div className="text-[11.5px] text-[#64799B]">
                  {data.documents.length} เอกสารที่ได้รับสิทธิ์ดู
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#586B83] shrink-0" />
            </Link>
          </div>

          {/* Per-package QC progress (O03) */}
          <section id="package-progress" className="space-y-2.5 pt-1">
            <h2 className="text-sm font-bold text-[#0D2B62]">
              ความก้าวหน้าแต่ละชุดงาน ({data.packages.length})
            </h2>
            {data.packages.map((pkg) => (
              <article key={pkg.id} className="m-card accent-green space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-[#64799B]">
                      {pkg.code} · {pkg.zone}
                    </div>
                    <h3 className="text-[13.5px] font-bold text-[#0D2B62]">{pkg.name}</h3>
                  </div>
                  <strong className="text-sm font-extrabold text-[#079B79]">
                    {pkg.qcProgress}%
                  </strong>
                </div>
                <div className="m-progress-track">
                  <span style={{ width: `${pkg.qcProgress}%`, background: "#079B79" }} />
                </div>
                <div className="text-[11px] text-[#64799B]">
                  เป้าหมายปริมาณงาน {pkg.target.toLocaleString("th-TH")} {pkg.unit}
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </OwnerMobileShell>
  );
}
