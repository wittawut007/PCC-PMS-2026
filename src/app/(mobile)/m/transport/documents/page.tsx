import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, Lock } from "lucide-react";
import { auth } from "@/auth";
import { getTransportMobileData } from "@/lib/mobile/transport-data";
import { TransportMobileShell } from "@/components/mobile/TransportMobileShell";

interface TransportDocumentsPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function TransportDocumentsPage({
  searchParams,
}: TransportDocumentsPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getTransportMobileData(session.user.id, session.user.role, projectId);
  const firstActiveTripId = data.activeTrips[0]?.id ?? data.allTrips[0]?.id ?? null;

  return (
    <TransportMobileShell
      activeTab="documents"
      title="เอกสารเที่ยวขนส่ง"
      subtitle="ใบกำกับสินค้าและเอกสารประกอบการจัดส่ง"
      userName={session.user.name}
      userRole={session.user.role}
      projectId={projectId}
      activeTripId={firstActiveTripId}
    >
      <aside className="m-info flex items-start gap-2.5">
        <Lock className="w-4 h-4 text-[#0964DE] shrink-0 mt-0.5" />
        <div>
          <h2>เอกสารอ่านอย่างเดียว (ไม่มีข้อมูลราคาและต้นทุน)</h2>
          <p>พนักงานขนส่งสามารถดูใบส่งสินค้า เส้นทาง และรายการวัสดุเพื่อตรวจรับ-ส่งมอบหน้างาน</p>
        </div>
      </aside>

      {data.allTrips.length === 0 ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีเอกสารเที่ยวขนส่ง</h2>
          <p>เอกสารจะปรากฏเมื่อได้รับมอบหมายเที่ยวขนส่ง</p>
        </aside>
      ) : (
        <div className="space-y-3">
          {data.allTrips.map((trip) => (
            <Link
              key={trip.id}
              href={`/m/transport/${encodeURIComponent(trip.id)}`}
              className="m-card accent-blue flex items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#EDF4FF] text-[#0964DE] grid place-items-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#0D2B62]">
                    ใบส่งของ {trip.deliveryNoteNo} ({trip.tripNo})
                  </div>
                  <div className="text-xs text-[#64799B] mt-0.5">
                    {trip.cargoDescription} · {trip.cargoQty.toLocaleString("th-TH")} {trip.unit}
                  </div>
                  <div className="text-[11px] text-[#64799B] mt-0.5 truncate">
                    ปลายทาง: {trip.destination}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#0964DE] shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </TransportMobileShell>
  );
}
