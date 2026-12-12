import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";
import { SiteNcrActionForm } from "@/components/mobile/SiteNcrActionForm";

interface QcNcrDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function QcNcrDetailPage({ params }: QcNcrDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const ncr = await prisma.ncrRecord.findUnique({
    where: { id },
    include: { project: { select: { id: true, code: true, name: true } } },
  });

  if (!ncr || !ncr.projectId) {
    return (
      <QcMobileShell
        activeTab="ncr"
        title="ไม่พบรายการ NCR"
        subtitle="ข้อบกพร่องและการปิด NCR"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูล NCR ที่ระบุ</h2>
          <p>รายการอาจถูกลบหรือไม่มีสิทธิ์เข้าถึง</p>
        </aside>
        <Link href="/m/qc/ncr" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้า NCR & Gate</span>
        </Link>
      </QcMobileShell>
    );
  }

  const canFix =
    session.user.role !== "QC_INSPECTOR" &&
    ["PM", "SYSTEM_ADMIN", "ENGINEER"].includes(session.user.role);
  const canClose = ["QC_INSPECTOR", "PM", "SYSTEM_ADMIN"].includes(session.user.role);

  const history: Array<Record<string, unknown>> = Array.isArray(ncr.history)
    ? ncr.history
        .filter((h) => Boolean(h && typeof h === "object" && !Array.isArray(h)))
        .map((h) => h as Record<string, unknown>)
    : [];

  return (
    <QcMobileShell
      activeTab="ncr"
      title={ncr.code}
      subtitle={`${ncr.project?.code || ""} · ${ncr.project?.name || ""}`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={ncr.projectId}
    >
      <section className="m-card accent-rose space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="text-xs font-bold text-[#B72839] flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {ncr.code} · {ncr.severity}
            </span>
          </div>
          <span className={`m-pill ${ncr.status === "CLOSED" ? "green" : "rose"}`}>
            {ncr.status}
          </span>
        </div>

        <h2 className="text-[15px] font-extrabold text-[#0D2B62]">{ncr.description}</h2>

        <div className="text-xs text-[#64799B] space-y-0.5">
          <div>ตำแหน่ง: {ncr.location || "หน้างาน"}</div>
          <div>อ้างอิง: {ncr.referenceDoc || "—"}</div>
          <div>กำหนดแก้ไข: {ncr.dueDate ? formatThaiDate(ncr.dueDate) : "ยังไม่กำหนด"}</div>
          {ncr.correctiveAction && <div>แนวทางแก้ไข: {ncr.correctiveAction}</div>}
          {ncr.verificationNotes && <div>ผลทวนสอบ: {ncr.verificationNotes}</div>}
        </div>
      </section>

      {history.length > 0 && (
        <section className="m-card space-y-2.5">
          <h3 className="text-xs font-bold text-[#0D2B62]">
            ประวัติการดำเนินการ ({history.length})
          </h3>
          <div className="space-y-2">
            {history.map((item, idx) => {
              const photos = Array.isArray(item.photos)
                ? item.photos.filter((p): p is string => typeof p === "string")
                : [];
              return (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-[#F8FAFD] border border-[#E3ECF7] text-xs space-y-1"
                >
                  <div className="font-bold text-[#0D2B62]">
                    {String(item.title || "อัปเดต")}
                  </div>
                  <div className="text-[11px] text-[#64799B]">
                    {String(item.at || "")}
                    {item.by ? ` · โดย ${String(item.by)}` : ""}
                  </div>
                  {Boolean(item.note) && (
                    <div className="text-[#425C80]">{String(item.note)}</div>
                  )}
                  {photos.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {photos.map((url, pIdx) => (
                        <a key={url + pIdx} href={url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={url}
                            alt="หลักฐาน NCR"
                            className="w-full h-14 object-cover rounded-lg bg-[#EDF4FF]"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <SiteNcrActionForm
        ncrId={ncr.id}
        projectId={ncr.projectId}
        code={ncr.code}
        status={ncr.status}
        canFix={canFix}
        canClose={canClose}
        backHref={`/m/qc/ncr?projectId=${encodeURIComponent(ncr.projectId)}`}
      />

      <Link
        href={`/m/qc/ncr?projectId=${encodeURIComponent(ncr.projectId)}`}
        className="m-button secondary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้า NCR & Gate</span>
      </Link>
    </QcMobileShell>
  );
}
