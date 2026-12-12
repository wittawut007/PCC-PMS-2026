import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";
import { SiteGateActionForm } from "@/components/mobile/SiteGateActionForm";

interface QcGateDetailPageProps {
  params: Promise<{ gateId: string }>;
}

export default async function QcGateDetailPage({ params }: QcGateDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { gateId } = await params;
  const gate = await prisma.approvalGate.findUnique({
    where: { id: gateId },
    include: {
      project: { select: { id: true, code: true, name: true } },
      workPackage: { select: { code: true, name: true, zone: true } },
    },
  });

  if (!gate) {
    return (
      <QcMobileShell
        activeTab="ncr"
        title="ไม่พบ Approval Gate"
        subtitle="ประตูอนุมัติงาน"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูลประตูอนุมัติที่ระบุ</h2>
          <p>กรุณากลับไปเลือก Gate จากรายการ</p>
        </aside>
        <Link href="/m/qc/ncr" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้า NCR & Gate</span>
        </Link>
      </QcMobileShell>
    );
  }

  const canRequest = ["PM", "SYSTEM_ADMIN", "ENGINEER"].includes(session.user.role);
  const canDecide = ["QC_INSPECTOR", "ENGINEER", "PM", "SYSTEM_ADMIN"].includes(session.user.role);

  return (
    <QcMobileShell
      activeTab="ncr"
      title={gate.gateCode}
      subtitle={`${gate.project.code} · ${gate.project.name}`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={gate.projectId}
    >
      <section className="m-card accent-green space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold text-[#087E68]">
              {gate.gateCode} · {gate.pourZone || gate.workPackage?.zone || "พื้นที่หลัก"}
            </span>
            <h2 className="text-[15px] font-extrabold text-[#0D2B62] mt-0.5">{gate.title}</h2>
          </div>
          <span className={`m-pill ${gate.status === "APPROVED" ? "green" : "orange"}`}>
            {gate.status}
          </span>
        </div>

        <div className="text-xs text-[#64799B] space-y-0.5">
          <div>งานที่ปลดล็อก: {gate.unlockedAction}</div>
          <div>ผู้อนุมัติ: {gate.approver || "รอผู้มีอำนาจอนุมัติ"}</div>
        </div>
      </section>

      <SiteGateActionForm
        gateId={gate.id}
        projectId={gate.projectId}
        gateCode={gate.gateCode}
        title={gate.title}
        status={gate.status}
        initialTestResult={gate.testResult || ""}
        initialStandardRef={gate.standardRef || ""}
        initialNotes={gate.notes || ""}
        canRequest={canRequest}
        canDecide={canDecide}
        backHref={`/m/qc/ncr?projectId=${encodeURIComponent(gate.projectId)}`}
      />

      <Link
        href={`/m/qc/ncr?projectId=${encodeURIComponent(gate.projectId)}`}
        className="m-button secondary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้า NCR & Gate</span>
      </Link>
    </QcMobileShell>
  );
}
