import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ExternalLink, MapPin, Navigation, Package, Truck } from "lucide-react";
import { auth } from "@/auth";
import { getTransportMobileData } from "@/lib/mobile/transport-data";
import { TransportMobileShell } from "@/components/mobile/TransportMobileShell";
import { googleRouteUrl, routeForTrip } from "@/lib/maps/route-utils";

interface TransportMobileHomePageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function TransportMobileHomePage({
  searchParams,
}: TransportMobileHomePageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getTransportMobileData(session.user.id, session.user.role, projectId);
  const firstActiveTripId = data.activeTrips[0]?.id ?? data.allTrips[0]?.id ?? null;

  return (
    <TransportMobileShell
      activeTab="trips"
      title="เที่ยวงานที่ได้รับมอบหมาย"
      subtitle={`${session.user.name || "พนักงานขนส่ง"} · ทุกโครงการที่ได้รับมอบหมาย`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={projectId}
      activeTripId={firstActiveTripId}
    >
      <p className="text-xs text-[#64799B]">
        ตรวจสอบวันเวลานัดรับ จุดรับ และจุดส่ง แล้วกดที่เที่ยวงานเพื่อดูรายละเอียดและลำดับขั้นตอน
      </p>

      {/* 2 Summary Cards matching website-demo */}
      <div className="m-kpi-2">
        <div className="m-card accent-orange">
          <div className="text-xs font-semibold text-[#64799B]">กำลังดำเนินการ</div>
          <div className="text-2xl font-extrabold text-[#C2510A] mt-1">
            {data.activeTrips.length} เที่ยว
          </div>
        </div>
        <div className="m-card accent-green tint-green">
          <div className="text-xs font-semibold text-[#12694F]">ส่งมอบแล้ว</div>
          <div className="text-2xl font-extrabold text-[#087E68] mt-1">
            {data.completedTrips.length} เที่ยว
          </div>
        </div>
      </div>

      {data.allTrips.length === 0 ? (
        <aside className="m-info">
          <h2>ยังไม่มีเที่ยวงานที่ได้รับมอบหมาย</h2>
          <p>เมื่อฝ่ายจัดแผนและคลังมอบหมายเที่ยวและรถแล้ว รายการจะปรากฏที่นี่</p>
        </aside>
      ) : (
        <>
          {data.activeTrips.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[#0D2B62]">
                งานที่ต้องดำเนินการ ({data.activeTrips.length})
              </h2>
              {data.activeTrips.map((trip) => (
                <article
                  key={trip.id}
                  className="m-card accent-orange space-y-2.5 hover:border-[#FDBA74] transition-colors"
                >
                  <Link
                    href={`/m/transport/${encodeURIComponent(trip.id)}`}
                    className="block space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Truck className="w-4 h-4 text-[#EA580C] shrink-0" />
                        <span className="text-[15px] font-extrabold text-[#0D2B62]">
                          {trip.tripNo}
                        </span>
                      </div>
                      <span className={`m-pill ${trip.statusTone}`}>{trip.statusLabel}</span>
                    </div>

                    <div className="text-xs font-bold text-[#173B68]">
                      {trip.projectCode} · {trip.projectName}
                    </div>

                    <dl className="grid grid-cols-1 gap-1.5 text-xs pt-2 border-t border-[#EDF2F8]">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#64799B]">นัดรับสินค้า</dt>
                        <dd className="font-semibold text-[#0D2B62] text-right">
                          {trip.scheduledLabel}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#64799B]">รับที่</dt>
                        <dd className="font-semibold text-[#0D2B62] text-right">
                          {trip.origin}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#64799B]">ส่งที่</dt>
                        <dd className="font-semibold text-[#0D2B62] text-right">
                          {trip.destination}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#64799B]">สินค้า</dt>
                        <dd className="font-bold text-[#C2510A] text-right">
                          {trip.cargoDescription} · {trip.cargoQty.toLocaleString("th-TH")}{" "}
                          {trip.unit}
                        </dd>
                      </div>
                    </dl>
                  </Link>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF2F8] text-xs font-bold">
                    <Link
                      href={`/m/transport/${encodeURIComponent(trip.id)}`}
                      className="inline-flex items-center gap-1 text-[#C2510A]"
                    >
                      <span>เปิดรายละเอียด ({trip.completedStepCount}/5)</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <a
                      href={googleRouteUrl(routeForTrip(trip.gpsRoute))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF3E4] text-[#C2510A] border border-[#FED7AA]"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>นำทาง</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))}
            </section>
          ) : (
            <aside className="m-info green">
              <h2>ส่งมอบครบทุกเที่ยวแล้ว</h2>
              <p>ดูรายละเอียดงานที่ส่งมอบแล้วได้ในรายการด้านล่าง</p>
            </aside>
          )}

          {data.completedTrips.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[#0D2B62]">
                งานที่ส่งมอบแล้ว ({data.completedTrips.length})
              </h2>
              {data.completedTrips.map((trip) => (
                <Link
                  key={trip.id}
                  href={`/m/transport/${encodeURIComponent(trip.id)}`}
                  className="m-card accent-green tint-green block space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-extrabold text-[#0D2B62]">
                      {trip.tripNo}
                    </span>
                    <span className="m-pill green">{trip.statusLabel}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#173B68]">
                    {trip.projectCode} · {trip.projectName}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#526D91]">
                    <span className="inline-flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" />
                      {trip.cargoQty.toLocaleString("th-TH")} {trip.unit}
                    </span>
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {trip.destination}
                    </span>
                  </div>
                </Link>
              ))}
            </section>
          )}
        </>
      )}
    </TransportMobileShell>
  );
}
