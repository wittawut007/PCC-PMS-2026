import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";
import { SiteReceivingForm } from "@/components/mobile/SiteReceivingForm";

interface QcReceivingTripPageProps {
  params: Promise<{ tripId: string }>;
}

export default async function QcReceivingTripPage({ params }: QcReceivingTripPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { tripId } = await params;
  const trip = await prisma.transportTrip.findUnique({
    where: { id: tripId },
    include: {
      project: { select: { id: true, code: true, name: true } },
      receiving: true,
    },
  });

  if (!trip || !trip.projectId) {
    return (
      <QcMobileShell
        activeTab="queue"
        title="ไม่พบเที่ยวรถขนส่ง"
        subtitle="ตรวจรับวัสดุร่วม (QC)"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <aside className="m-info orange">
          <h2>ไม่พบข้อมูลเที่ยวขนส่งที่ระบุ</h2>
          <p>กรุณากลับไปเลือกเที่ยวรถจากรายการ</p>
        </aside>
        <Link href="/m/qc/receiving" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับหน้ารายการตรวจรับวัสดุ</span>
        </Link>
      </QcMobileShell>
    );
  }

  return (
    <QcMobileShell
      activeTab="queue"
      title={`ตรวจรับ ${trip.tripNo}`}
      subtitle={`${trip.project?.code || ""} · ${trip.project?.name || ""}`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={trip.projectId}
    >
      <SiteReceivingForm
        tripId={trip.id}
        tripNo={trip.tripNo}
        projectId={trip.projectId}
        cargoDescription={trip.cargoDescription || "ชิ้นส่วนคอนกรีตสำเร็จรูป"}
        expectedQty={Number(trip.cargoQty) || 0}
        unit={trip.unit || "ชิ้น"}
        initialGoodQty={trip.receiving ? Number(trip.receiving.goodQty) : undefined}
        initialBadQty={trip.receiving ? Number(trip.receiving.badQty) : undefined}
        initialMissingQty={trip.receiving ? Number(trip.receiving.missingQty) : undefined}
        initialDamageNotes={trip.receiving?.damageNotes || undefined}
        backHref={`/m/qc/receiving?projectId=${encodeURIComponent(trip.projectId)}`}
      />

      <Link
        href={`/m/qc/receiving?projectId=${encodeURIComponent(trip.projectId)}`}
        className="m-button secondary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้ารายการตรวจรับวัสดุ</span>
      </Link>
    </QcMobileShell>
  );
}
