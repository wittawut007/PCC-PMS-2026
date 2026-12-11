import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { getSiteMobileData } from "@/lib/mobile/site-data";
import { SiteMobileShell } from "@/components/mobile/SiteMobileShell";
import { SiteDailyLogForm } from "@/components/mobile/SiteDailyLogForm";

interface SiteDailyLogPageProps {
  searchParams: Promise<{ projectId?: string; packageId?: string; taskId?: string }>;
}

export default async function SiteDailyLogPage({ searchParams }: SiteDailyLogPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId, packageId, taskId } = await searchParams;
  const data = await getSiteMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;
  const qs = current ? `?projectId=${encodeURIComponent(current.id)}` : "";

  return (
    <SiteMobileShell
      activeTab="work"
      title="บันทึกผลงานประจำวัน"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
    >
      {!current || data.packages.length === 0 ? (
        <aside className="m-info orange">
          <h2>ไม่พบชุดงานสำหรับบันทึกผลงาน</h2>
          <p>กรุณาเลือกโครงการที่มีชุดงานเรียบร้อยแล้ว</p>
        </aside>
      ) : (
        <SiteDailyLogForm
          projectId={current.id}
          projectCode={current.code}
          projectName={current.name}
          packages={data.packages}
          initialPackageId={packageId}
          initialTaskId={taskId}
        />
      )}

      <Link href={`/m/site${qs}`} className="m-button secondary">
        <ArrowLeft className="w-4 h-4" />
        <span>กลับหน้างานวันนี้</span>
      </Link>
    </SiteMobileShell>
  );
}
