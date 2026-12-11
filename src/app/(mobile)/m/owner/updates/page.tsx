import { redirect } from "next/navigation";
import { OwnerPhotoGallery } from "@/components/mobile/OwnerPhotoGallery";
import { auth } from "@/auth";
import { getOwnerMobileData } from "@/lib/mobile/owner-data";
import { OwnerMobileShell } from "@/components/mobile/OwnerMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface OwnerUpdatesPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function OwnerUpdatesPage({ searchParams }: OwnerUpdatesPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getOwnerMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <OwnerMobileShell
      activeTab="updates"
      title="อัปเดตโครงการ"
      subtitle={current ? `${current.code} · ${current.name}` : "โครงการของคุณ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={data.publications.length > 0}
    >
      {current && (
        <section className="m-card">
          <MobileProjectPicker
            projects={data.projects}
            selectedProjectId={current.id}
            label="โครงการของคุณ"
          />
        </section>
      )}

      {data.publications.length === 0 ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีอัปเดตเผยแพร่</h2>
          <p>เมื่อผู้จัดการโครงการตรวจทานและเผยแพร่รายงานความคืบหน้าแล้ว ข้อมูลจะปรากฏที่นี่</p>
        </aside>
      ) : (
        <div className="space-y-3">
          {data.publications.map((pub) => (
            <article key={pub.id} className="m-card accent-green space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-[13.5px] font-bold text-[#0D2B62]">
                  {pub.publishedLabel} · {pub.title}
                </h2>
                <span className="m-pill green">เผยแพร่แล้ว</span>
              </div>
              <p className="text-xs text-[#64799B] leading-relaxed">{pub.note}</p>
            </article>
          ))}
        </div>
      )}

      {/* Published Progress Photos */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-[#0D2B62]">
          ภาพความคืบหน้าหน้างาน ({data.photos.length})
        </h2>

        {data.photos.length === 0 ? (
          <aside className="m-info">
            <h2>ยังไม่มีภาพความคืบหน้าที่เผยแพร่</h2>
            <p>ภาพถ่ายหน้างานที่ผ่านการคัดกรองแล้วจะแสดงในส่วนนี้</p>
          </aside>
        ) : (
          <OwnerPhotoGallery photos={data.photos} />
        )}
      </section>
    </OwnerMobileShell>
  );
}
