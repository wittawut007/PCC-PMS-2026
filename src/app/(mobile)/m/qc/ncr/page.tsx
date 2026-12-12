import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { getQcMobileData } from "@/lib/mobile/qc-data";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";

interface QcNcrPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function QcNcrAndGatesPage({ searchParams }: QcNcrPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getQcMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <QcMobileShell
      activeTab="ncr"
      title="NCR & จุดอนุมัติ Gate"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={
        data.qcSummary.pendingReviewNcrCount + data.qcSummary.pendingGatesCount > 0
      }
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูล NCR และ Gate</h2>
          <p>ยังไม่มีโครงการที่ได้รับสิทธิ์ในบัญชีนี้</p>
        </aside>
      ) : (
        <>
          <aside className="m-info green">
            <h2>ทวนสอบการแก้ไข NCR และอนุมัติ Gate</h2>
            <p>
              ตรวจสอบหลักฐานหลังแก้ไขที่หน้างานส่งมาเพื่อปิด NCR และพิจารณาอนุมัติ Hold Point / Gate
            </p>
          </aside>

          {/* NCR List */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#B72839]" />
              <span>รายการข้อบกพร่อง NCR ({data.ncrs.length})</span>
            </h2>
            {data.ncrs.length === 0 ? (
              <aside className="m-info green flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#087E68] shrink-0" />
                <div>
                  <h2>ไม่มีรายการ NCR ในโครงการนี้</h2>
                  <p>หากการตรวจ QC พบข้อบกพร่อง ระบบจะสร้าง NCR ให้อัตโนมัติ</p>
                </div>
              </aside>
            ) : (
              data.ncrs.map((ncr) => {
                const closed = ncr.status === "CLOSED";
                const pendingReview = ncr.status === "PENDING_REVIEW";
                const accent = closed ? "green" : pendingReview ? "orange" : "rose";
                const label = closed
                  ? "ปิดแล้ว"
                  : pendingReview
                  ? "รอ QC ปิด"
                  : "รอหน้างานแก้ไข";
                return (
                  <Link
                    key={ncr.id}
                    href={`/m/qc/ncr/${encodeURIComponent(ncr.id)}`}
                    className={`m-card block accent-${accent}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-bold text-[#B72839]">
                          {ncr.code} · {ncr.severity}
                        </div>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] mt-0.5">
                          {ncr.description}
                        </h3>
                      </div>
                      <span className={`m-pill ${accent}`}>{label}</span>
                    </div>
                    <div className="mt-2 text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                      <span>
                        {ncr.location} · กำหนด {ncr.dueDateLabel}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#087E68] shrink-0" />
                    </div>
                  </Link>
                );
              })
            )}
          </section>

          {/* Approval Gates */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#0D2B62] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#087E68]" />
              <span>ประตูอนุมัติงาน (Approval Gates · {data.gates.length})</span>
            </h2>
            {data.gates.length === 0 ? (
              <aside className="m-info">
                <h2>ยังไม่มี Gate ในโครงการนี้</h2>
                <p>โครงการที่มี Hold Point / Gate จะแสดงให้พิจารณาอนุมัติที่นี่</p>
              </aside>
            ) : (
              data.gates.map((gate) => {
                const approved = gate.status === "APPROVED";
                return (
                  <Link
                    key={gate.id}
                    href={`/m/qc/gates/${encodeURIComponent(gate.id)}`}
                    className={`m-card block ${approved ? "accent-green" : "accent-orange"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#087E68]">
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
                      <ArrowRight className="w-3.5 h-3.5 text-[#087E68] shrink-0" />
                    </div>
                  </Link>
                );
              })
            )}
          </section>
        </>
      )}
    </QcMobileShell>
  );
}
