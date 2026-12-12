import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FileText, MapPin, Truck } from "lucide-react";
import { auth } from "@/auth";
import { getTransportMobileTripDetail } from "@/lib/mobile/transport-data";
import { TransportMobileShell } from "@/components/mobile/TransportMobileShell";
import { TransportTripWorkflow } from "@/components/mobile/TransportTripWorkflow";
import { CompactRouteMap } from "@/components/maps/CompactRouteMap";

interface TransportTripDetailPageProps {
  params: Promise<{ tripId: string }>;
}

export default async function TransportTripDetailPage({
  params,
}: TransportTripDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { tripId } = await params;
  const trip = await getTransportMobileTripDetail(tripId);

  if (!trip) {
    return (
      <TransportMobileShell
        activeTab="update"
        title="ไม่พบข้อมูลเที่ยวงาน"
        subtitle="พนักงานขนส่ง"
        userName={session.user.name}
        userRole={session.user.role}
      >
        <aside className="m-info orange">
          <h2>ไม่พบเที่ยวงานที่ระบุ</h2>
          <p>เที่ยวงานอาจถูกยกเลิกหรือคุณไม่มีสิทธิ์เข้าถึงรายการนี้</p>
        </aside>
        <Link href="/m/transport" className="m-button secondary">
          <ArrowLeft className="w-4 h-4" />
          <span>กลับเที่ยวงานที่ได้รับมอบหมาย</span>
        </Link>
      </TransportMobileShell>
    );
  }

  const pct = Math.round((trip.completedStepCount / 5) * 100);
  const canAct = ["TRANSPORT", "PM", "SYSTEM_ADMIN", "WAREHOUSE"].includes(session.user.role);

  return (
    <TransportMobileShell
      activeTab="update"
      title={`เที่ยวงาน ${trip.tripNo}`}
      subtitle={`${trip.projectCode} · ${trip.projectName}`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={trip.projectId ?? undefined}
      activeTripId={trip.id}
    >
      <section className="m-card accent-blue space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#0964DE]" />
            <h2 className="text-[16px] font-extrabold text-[#0D2B62]">{trip.tripNo}</h2>
          </div>
          <span className={`m-pill ${trip.statusTone}`}>{trip.statusLabel}</span>
        </div>

        <dl className="space-y-1.5 text-xs">
          <div className="flex justify-between gap-2">
            <dt className="text-[#64799B]">ชุดงาน</dt>
            <dd className="font-semibold text-[#0D2B62] text-right">{trip.packageName}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64799B]">ทะเบียนรถ / พนักงาน</dt>
            <dd className="font-semibold text-[#0D2B62] text-right">
              {trip.plateNo} · {trip.driverName}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64799B]">ต้นทาง → ปลายทาง</dt>
            <dd className="font-semibold text-[#0D2B62] text-right">
              {trip.origin} → {trip.destination}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#64799B]">สินค้า</dt>
            <dd className="font-bold text-[#0964DE] text-right">
              {trip.cargoDescription} ({trip.cargoQty.toLocaleString("th-TH")} {trip.unit})
            </dd>
          </div>
        </dl>

        <div className="pt-2 border-t border-[#EDF2F8]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <strong className="text-[#0D2B62]">ความคืบหน้าขั้นตอนขนส่ง</strong>
            <span className="font-bold text-[#0964DE]">
              เสร็จ {trip.completedStepCount}/5 ขั้นตอน
            </span>
          </div>
          <div className="m-progress-track">
            <span style={{ width: `${pct}%`, background: "#0964DE" }} />
          </div>
        </div>
      </section>

      <section className="m-card flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#EDF4FF] text-[#0964DE] grid place-items-center shrink-0">
            <FileText className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#0D2B62]">เอกสารอ้างอิงเที่ยวขนส่ง</div>
            <div className="text-xs text-[#64799B] truncate">{trip.deliveryNoteNo}</div>
          </div>
        </div>
        <span className="m-pill gray">อ่านอย่างเดียว</span>
      </section>

      <section className="m-card space-y-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#0964DE]" />
          <h2 className="text-xs font-extrabold text-[#0D2B62]">
            แผนที่เส้นทางขนส่ง
          </h2>
        </div>
        <CompactRouteMap
          tripNo={trip.tripNo}
          originLabel={trip.origin}
          destinationLabel={trip.destination}
          gpsRoute={trip.gpsRoute}
          height={180}
          showDirectionsButton
          showStatusCaption
        />
      </section>

      <TransportTripWorkflow trip={trip} canAct={canAct} />

      {trip.receivingSummary && (
        <aside className="m-info green">
          <h2>ผลตรวจรับวัสดุหน้างาน ({trip.receivingSummary.status})</h2>
          <p>
            ดี {trip.receivingSummary.goodQty} · เสียหาย {trip.receivingSummary.badQty} · ขาด{" "}
            {trip.receivingSummary.missingQty} {trip.unit} · ตรวจรับเมื่อ{" "}
            {trip.receivingSummary.receivedLabel}
          </p>
        </aside>
      )}

      <Link href="/m/transport" className="m-button secondary">
        <ArrowLeft className="w-4 h-4" />
        <span>กลับเที่ยวงานที่ได้รับมอบหมาย</span>
      </Link>
    </TransportMobileShell>
  );
}
