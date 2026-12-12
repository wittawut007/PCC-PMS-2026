import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { getQcMobileData } from "@/lib/mobile/qc-data";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";

interface QcInspectionsPageProps {
  searchParams: Promise<{ projectId?: string; status?: string }>;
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

export default async function QcInspectionsListPage({ searchParams }: QcInspectionsPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId, status = "all" } = await searchParams;
  const data = await getQcMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const baseQs = current ? `projectId=${encodeURIComponent(current.id)}` : "";

  const filtered = data.inspections.filter((ins) => {
    if (status === "pending") return ins.status === "PENDING" || ins.status === "RE_INSPECT";
    if (status === "approved") return ins.status === "APPROVED" || ins.status === "PASSED";
    if (status === "rejected") return ins.status === "REJECTED" || ins.status === "FAILED";
    return true;
  });

  const filters = [
    { key: "all", label: `ทั้งหมด (${data.inspections.length})` },
    {
      key: "pending",
      label: `รอตรวจ (${data.qcSummary.pendingInspectionsCount + data.qcSummary.reInspectCount})`,
    },
    { key: "approved", label: `ผ่านแล้ว (${data.qcSummary.approvedInspectionsCount})` },
    {
      key: "rejected",
      label: `ไม่ผ่าน (${data.inspections.filter((i) => i.status === "REJECTED" || i.status === "FAILED").length})`,
    },
  ];

  return (
    <QcMobileShell
      activeTab="inspections"
      title="ใบคำขอตรวจ QC"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={
        data.qcSummary.pendingInspectionsCount + data.qcSummary.reInspectCount > 0
      }
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูลใบตรวจ QC</h2>
          <p>ยังไม่มีโครงการที่ได้รับสิทธิ์ในบัญชีนี้</p>
        </aside>
      ) : (
        <>
          <section className="m-card">
            <div className="flex flex-wrap gap-1.5">
              {filters.map((f) => {
                const href = `/m/qc/inspections?${baseQs ? `${baseQs}&` : ""}status=${f.key}`;
                const active = status === f.key;
                return (
                  <Link
                    key={f.key}
                    href={href}
                    className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                      active
                        ? "bg-[#087E68] text-white border-[#087E68]"
                        : "bg-white text-[#425C80] border-[#D5E1F0]"
                    }`}
                  >
                    {f.label}
                  </Link>
                );
              })}
            </div>
          </section>

          {filtered.length === 0 ? (
            <aside className="m-info">
              <h2>ไม่มีรายการใบตรวจในหมวดนี้</h2>
              <p>เมื่อหน้างานส่งคำขอตรวจคุณภาพเข้ามา รายการจะปรากฏที่นี่</p>
            </aside>
          ) : (
            <div className="space-y-3">
              {filtered.map((ins) => {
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
                      <span>
                        ผู้ตรวจ: {ins.inspector} · {ins.inspectedAtLabel}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#087E68] shrink-0" />
                    </div>
                    {ins.ncrCode && (
                      <div className="mt-1.5 text-[11px] font-bold text-[#B72839] flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>เชื่อม NCR: {ins.ncrCode}</span>
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </QcMobileShell>
  );
}
