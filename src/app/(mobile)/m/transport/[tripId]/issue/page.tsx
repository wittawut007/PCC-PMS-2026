import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { getTransportMobileTripDetail } from "@/lib/mobile/transport-data";
import { TransportMobileShell } from "@/components/mobile/TransportMobileShell";
import { TransportIssueForm } from "@/components/mobile/TransportIssueForm";

interface TransportIssuePageProps {
  params: Promise<{ tripId: string }>;
}

export default async function TransportIssuePage({ params }: TransportIssuePageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { tripId } = await params;
  const trip = await getTransportMobileTripDetail(tripId);

  if (!trip) {
    return (
      <TransportMobileShell
        activeTab="update"
        title="แจ้งปัญหาการขนส่ง"
        subtitle="ไม่พบข้อมูลเที่ยวงาน"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <Link href="/m/transport" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับเที่ยวงาน</span>
        </Link>
      </TransportMobileShell>
    );
  }

  return (
    <TransportMobileShell
      activeTab="update"
      title="แจ้งปัญหาการขนส่ง"
      subtitle={`${trip.tripNo} · ${trip.projectName}`}
      userName={session.user.name}
      userRole={session.user.role}
      activeTripId={trip.id}
    >
      <aside className="m-info orange">
        <h2>ใช้เมื่อเกิดเหตุล่าช้าหรือความเสี่ยงสินค้า</h2>
        <p>แจ้งเหตุจราจร รถขัดข้อง อุบัติเหตุ หรืออุปสรรคหน้างานเพื่อให้ทีมวางแผนรับทราบ</p>
      </aside>

      <TransportIssueForm
        tripId={trip.id}
        tripNo={trip.tripNo}
        projectId={trip.projectId}
        projectName={trip.projectName}
      />

      <Link
        href={`/m/transport/${encodeURIComponent(trip.id)}`}
        className="m-button secondary"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้ารายละเอียดเที่ยว</span>
      </Link>
    </TransportMobileShell>
  );
}
