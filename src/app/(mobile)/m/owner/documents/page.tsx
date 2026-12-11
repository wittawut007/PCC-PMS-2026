import { redirect } from "next/navigation";
import { OwnerDocumentList } from "@/components/mobile/OwnerDocumentList";
import { auth } from "@/auth";
import { getOwnerMobileData } from "@/lib/mobile/owner-data";
import { OwnerMobileShell } from "@/components/mobile/OwnerMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface OwnerDocumentsPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function OwnerDocumentsPage({
  searchParams,
}: OwnerDocumentsPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getOwnerMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <OwnerMobileShell
      activeTab="documents"
      title="เอกสารของโครงการ"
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

      <aside className="m-info">
        <h2>เอกสารที่เผยแพร่แล้ว</h2>
        <p>แสดงเฉพาะเอกสาร สัญญา แบบก่อสร้าง และรายงานที่เจ้าของโครงการมีสิทธิ์เข้าถึง</p>
      </aside>

      {data.documents.length === 0 ? (
        <aside className="m-info orange">
          <h2>ยังไม่มีเอกสารที่เผยแพร่</h2>
          <p>เฉพาะเอกสารที่ได้รับอนุญาตเผยแพร่จะแสดงที่นี่</p>
        </aside>
      ) : (
        <OwnerDocumentList documents={data.documents} />
      )}
    </OwnerMobileShell>
  );
}
