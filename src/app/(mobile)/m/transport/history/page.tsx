import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, Clock } from "lucide-react";
import { auth } from "@/auth";
import { getTransportMobileData } from "@/lib/mobile/transport-data";
import { TransportMobileShell } from "@/components/mobile/TransportMobileShell";

interface TransportHistoryPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function TransportHistoryPage({
  searchParams,
}: TransportHistoryPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getTransportMobileData(session.user.id, session.user.role, projectId);
  const firstActiveTripId = data.activeTrips[0]?.id ?? data.allTrips[0]?.id ?? null;

  return (
    <TransportMobileShell
      activeTab="history"
      title="ประวัติสถานะขนส่ง"
      subtitle={`${session.user.name || "พนักงานขนส่ง"} · บันทึกเหตุการณ์เรียงตามเวลา`}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={projectId}
      activeTripId={firstActiveTripId}
    >
      <aside className="m-info">
        <h2>ลำดับเหตุการณ์เที่ยวขนส่ง</h2>
        <p>แสดงประวัติการยืนยันเที่ยว ออกเดินทาง ถึงหน้างาน ส่งมอบ และเหตุการณ์ที่แจ้งไว้</p>
      </aside>

      {data.timelineEvents.length === 0 ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีประวัติสถานะ</h2>
          <p>เมื่อเริ่มอัปเดตสถานะเที่ยวขนส่ง ประวัติจะถูกบันทึกไว้ที่นี่</p>
        </aside>
      ) : (
        <div className="space-y-3">
          {data.timelineEvents.map((ev) => {
            const isIssue = ev.type === "ISSUE";
            return (
              <Link
                key={ev.id}
                href={`/m/transport/${encodeURIComponent(ev.tripId)}`}
                className={`m-card block space-y-1.5 ${
                  isIssue ? "accent-orange" : "accent-blue"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-extrabold flex items-center gap-1.5 ${
                      isIssue ? "text-[#C45F00]" : "text-[#0964DE]"
                    }`}
                  >
                    {isIssue ? (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    <span>{ev.tripNo}</span>
                  </span>
                  <span className="text-[11px] text-[#64799B]">{ev.atLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[13.5px] font-bold text-[#0D2B62]">{ev.statusLabel}</div>
                  {isIssue && <span className="m-pill orange">ปัญหาขนส่ง</span>}
                </div>
                <div className="text-xs text-[#64799B]">
                  {ev.projectName}
                  {ev.note ? ` · ${ev.note}` : ""}
                </div>
                {ev.photos.length > 0 && (
                  <div className="text-[11px] font-semibold text-[#087E68]">
                    แนบภาพหลักฐาน {ev.photos.length} ภาพ
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </TransportMobileShell>
  );
}
