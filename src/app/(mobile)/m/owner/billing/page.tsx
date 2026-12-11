import { redirect } from "next/navigation";
import { OwnerBillingList } from "@/components/mobile/OwnerBillingList";
import { auth } from "@/auth";
import { getOwnerMobileData } from "@/lib/mobile/owner-data";
import { OwnerMobileShell } from "@/components/mobile/OwnerMobileShell";
import { MobileProjectPicker } from "@/components/mobile/MobileProjectPicker";

interface OwnerBillingPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function OwnerBillingPage({ searchParams }: OwnerBillingPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getOwnerMobileData(session.user.id, session.user.role, projectId);
  const current = data.currentProject;

  return (
    <OwnerMobileShell
      activeTab="billing"
      title="งวดเรียกเก็บ"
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

      {/* 3-column financial summary */}
      <section className="m-card space-y-2.5">
        <h2 className="text-xs font-bold text-[#0D2B62]">สรุปการชำระเงินตามสัญญา</h2>
        <dl className="m-kpi-3">
          <div>
            <dt className="text-[10.5px] text-[#64799B]">ยอดทั้งหมด</dt>
            <dd className="text-[13px] font-extrabold text-[#0964DE] mt-0.5">
              {data.metrics.totalAmount.toLocaleString("th-TH")}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] text-[#64799B]">ชำระแล้ว</dt>
            <dd className="text-[13px] font-extrabold text-[#079B79] mt-0.5">
              {data.metrics.paidAmount.toLocaleString("th-TH")}
            </dd>
          </div>
          <div>
            <dt className="text-[10.5px] text-[#64799B]">คงค้าง</dt>
            <dd className="text-[13px] font-extrabold text-[#C45F00] mt-0.5">
              {data.metrics.balanceAmount.toLocaleString("th-TH")} บาท
            </dd>
          </div>
        </dl>
      </section>

      {data.installments.length === 0 ? (
        <aside className="m-info">
          <h2>ยังไม่มีงวดเรียกเก็บที่เผยแพร่</h2>
          <p>รอข้อมูลรอบงวดการเรียกเก็บเงินจากทีมการเงินโครงการ</p>
        </aside>
      ) : (
        <OwnerBillingList installments={data.installments} />
      )}

      <aside className="m-info">
        <h2>หมายเหตุการรับชำระ</h2>
        <p>ยอดชำระอ้างอิงการยืนยันรับเงินจริงตามใบสำคัญรับเงิน ไม่เปลี่ยนอัตโนมัติตามเปอร์เซ็นต์งาน</p>
      </aside>
    </OwnerMobileShell>
  );
}
