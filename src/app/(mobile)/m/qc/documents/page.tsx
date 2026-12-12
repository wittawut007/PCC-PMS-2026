import { redirect } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { auth } from "@/auth";
import { getQcMobileData } from "@/lib/mobile/qc-data";
import { QcMobileShell } from "@/components/mobile/QcMobileShell";

interface QcDocumentsPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function QcDocumentsPage({ searchParams }: QcDocumentsPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getQcMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <QcMobileShell
      activeTab="documents"
      title="แบบและเอกสาร QC"
      subtitle={current ? `${current.code} · ${current.name}` : "ยังไม่มีโครงการ"}
      userName={session.user.name}
      userRole={session.user.role}
      projectId={current?.id}
      hasNotificationDot={
        data.qcSummary.pendingInspectionsCount +
          data.qcSummary.reInspectCount +
          data.qcSummary.pendingReviewNcrCount >
        0
      }
    >
      {!current ? (
        <aside className="m-info orange">
          <h2>ไม่พบเอกสารโครงการ</h2>
          <p>ยังไม่มีโครงการที่ได้รับสิทธิ์ในบัญชีนี้</p>
        </aside>
      ) : (
        <>
          <aside className="m-info green">
            <h2>แบบก่อสร้าง เกณฑ์ตรวจ และหลักฐานภาพถ่าย</h2>
            <p>ตรวจสอบเลข Revision ล่าสุดและหลักฐานที่แนบไว้ก่อนรับรองผล QC</p>
          </aside>

          {data.documents.length === 0 ? (
            <aside className="m-info orange">
              <h2>ยังไม่มีเอกสารแนบในโครงการนี้</h2>
              <p>เมื่อทีมวิศวกรหรือหน้างานอัปโหลดแบบก่อสร้างหรือภาพถ่ายแล้ว จะแสดงที่นี่</p>
            </aside>
          ) : (
            <div className="space-y-3">
              {data.documents.map((doc) => (
                <article key={doc.id} className="m-card accent-green space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#EAF8F3] text-[#087E68] grid place-items-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-[#64799B]">
                          {doc.categoryName}
                        </span>
                        <h3 className="text-[13.5px] font-bold text-[#0D2B62] leading-snug">
                          {doc.title}
                        </h3>
                      </div>
                    </div>
                    <span className="m-pill green">Rev.{doc.revision}</span>
                  </div>

                  <div className="text-[11px] text-[#64799B] flex items-center justify-between gap-2">
                    <span>{doc.sourceLabel}</span>
                    <span>{doc.dateLabel}</span>
                  </div>

                  {doc.fileUrl && (
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="m-button secondary !min-h-[40px] !text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>เปิดดูเอกสาร</span>
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </QcMobileShell>
  );
}
