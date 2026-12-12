import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";
import { SiteQcDecisionForm } from "@/components/mobile/SiteQcDecisionForm";

interface QcInspectionDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function QcInspectionDetailPage({ params }: QcInspectionDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const inspection = await prisma.qcInspection.findUnique({
    where: { id },
    include: {
      project: { select: { id: true, code: true, name: true } },
      workPackage: { select: { code: true, name: true, zone: true } },
      task: { select: { id: true, code: true, name: true, status: true, isGate: true } },
    },
  });

  if (!inspection) {
    return (
      <QcMobileShell
        activeTab="inspections"
        title="ไม่พบใบตรวจ QC"
        subtitle="ตรวจสอบและรับรองคุณภาพ"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูลใบคำขอตรวจคุณภาพ</h2>
          <p>รายการอาจถูกลบหรือไม่มีสิทธิ์เข้าถึง</p>
        </aside>
        <Link href="/m/qc/inspections" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้ารายการตรวจ QC</span>
        </Link>
      </QcMobileShell>
    );
  }

  const relatedLogs = inspection.packageId
    ? await prisma.dailyLog.findMany({
        where: { projectId: inspection.projectId, packageId: inspection.packageId },
        include: { createdBy: { select: { name: true } } },
        orderBy: { logDate: "desc" },
        take: 4,
      })
    : [];

  const canDecide = ["QC_INSPECTOR", "PM", "SYSTEM_ADMIN"].includes(session.user.role);
  const rawChecklist = Array.isArray(inspection.checklist) ? inspection.checklist : [];
  const checklist = rawChecklist
    .filter((item) => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    .map((raw) => {
      const item = raw as Record<string, unknown>;
      return {
        label: String(item.label || item.item || item.title || "รายการตรวจ"),
        checked: Boolean(item.checked ?? item.passed ?? item.status === "passed"),
      };
    });

  const existingPhotos = Array.isArray(inspection.photos)
    ? inspection.photos.filter((p): p is string => typeof p === "string")
    : [];

  return (
    <QcMobileShell
      activeTab="inspections"
      title={inspection.inspectionNo}
      subtitle={`${inspection.project.code} · ${inspection.project.name}`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={inspection.projectId}
    >
      <section className="m-card accent-green space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-[#087E68]">
              {inspection.workPackage
                ? `${inspection.workPackage.code} · ${inspection.workPackage.name}`
                : "ใบตรวจคุณภาพ"}
            </div>
            <h2 className="text-[15px] font-extrabold text-[#0D2B62] mt-0.5">
              {inspection.scope || "ตรวจรับคุณภาพงานติดตั้ง"}
            </h2>
          </div>
          <span className="m-pill green">{inspection.status}</span>
        </div>

        <div className="text-xs text-[#64799B] space-y-0.5">
          {inspection.task && (
            <div className="font-bold text-[#087E68]">
              จุดอนุมัติที่เชื่อมโยง: {inspection.task.code} · {inspection.task.name}
            </div>
          )}
          <div>แบบอ้างอิง: {inspection.drawingRef || "—"}</div>
          <div>ผู้ตรวจ: {inspection.inspector || "รอผู้ตรวจ QC"}</div>
          <div>
            วันที่ตรวจ:{" "}
            {inspection.inspectedAt ? formatThaiDate(inspection.inspectedAt) : "รอตรวจ"}
          </div>
          {inspection.ncrCode && (
            <div className="font-bold text-[#B72839]">NCR ที่เกี่ยวข้อง: {inspection.ncrCode}</div>
          )}
        </div>
      </section>

      {relatedLogs.length > 0 && (
        <section className="m-card space-y-2">
          <h3 className="text-xs font-bold text-[#0D2B62] flex items-center gap-1.5">
            <ClipboardList className="w-4 h-4 text-[#0964DE]" />
            <span>บันทึกงานหน้างานประกอบการตรวจ ({relatedLogs.length})</span>
          </h3>
          <div className="space-y-2">
            {relatedLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-[#F8FAFD] border border-[#E3ECF7] text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0D2B62]">{log.activity || "งานติดตั้ง"}</span>
                  <span className="text-[11px] text-[#64799B]">
                    {formatThaiDate(log.logDate)}
                  </span>
                </div>
                <div className="text-[11px] text-[#64799B]">
                  {log.location || "หน้างาน"} ·{" "}
                  {log.quantity !== null ? `${Number(log.quantity)} ${log.unit || ""}` : "—"} · โดย{" "}
                  {log.createdBy?.name || "หน้างาน"}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <SiteQcDecisionForm
        inspectionId={inspection.id}
        projectId={inspection.projectId}
        inspectionNo={inspection.inspectionNo}
        scope={inspection.scope || "ตรวจรับคุณภาพงานติดตั้ง"}
        currentStatus={inspection.status}
        canDecide={canDecide}
        initialChecklist={checklist}
        initialNotes={inspection.notes || ""}
        existingPhotos={existingPhotos}
        backHref={`/m/qc/inspections?projectId=${encodeURIComponent(inspection.projectId)}`}
      />

      <Link
        href={`/m/qc/inspections?projectId=${encodeURIComponent(inspection.projectId)}`}
        className="m-button secondary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้ารายการตรวจ QC</span>
      </Link>
    </QcMobileShell>
  );
}
