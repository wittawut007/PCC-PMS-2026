import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, PackageCheck, Truck } from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface SiteReceivingListPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function SiteReceivingListPage({ searchParams }: SiteReceivingListPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getSiteMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  return (
    <SiteMobileShell
      activeTab="today"
      title="ตรวจรับวัสดุหน้างาน"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
    >
      {current && (
        <section className="m-card">
          <MobileProjectPicker projects={data.projects} selectedProjectId={current.id} />
        </section>
      )}

      <aside className="m-info">
        <h2>ตรวจรับวัสดุแยกตามเที่ยวรถขนส่ง</h2>
        <p>เลือกเที่ยวรถที่มาถึงหน้างานเพื่อตรวจนับยอดดี เสียหาย และขาดส่งพร้อมแนบภาพหลักฐาน</p>
      </aside>

      {data.trips.length === 0 ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีเที่ยวขนส่งเข้าโครงการนี้</h2>
          <p>เมื่อฝ่ายคลังและขนส่งจัดเที่ยวรถเข้ามา รายการจะปรากฏที่นี่</p>
        </aside>
      ) : (
        <div className="space-y-3">
          {data.trips.map((trip) => {
            const received = Boolean(trip.receivingStatus);
            return (
              <Link
                key={trip.id}
                href={`/m/site/receiving/${encodeURIComponent(trip.id)}`}
                className={`m-card block space-y-2 ${received ? "accent-green tint-green" : "accent-blue"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-extrabold text-[#0D2B62]">
                    <Truck className="w-4 h-4 text-[#0964DE]" />
                    <span>{trip.tripNo}</span>
                  </div>
                  <span className={`m-pill ${received ? "green" : "orange"}`}>
                    {received ? `ตรวจรับแล้ว (${trip.receivingStatus})` : "รอตรวจรับ"}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#173B68]">
                  {trip.cargoDescription} · {trip.cargoQty.toLocaleString("th-TH")} {trip.unit}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#64799B]">
                  <span>กำหนดส่ง: {trip.scheduledLabel}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0964DE]">
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>{received ? "ดู/แก้ไขผลตรวจรับ" : "บันทึกตรวจรับ"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Link href={`/m/site${qs}`} className="m-button secondary">
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้างานวันนี้</span>
      </Link>
    </SiteMobileShell>
  );
}
