import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { DashboardMainShell } from "@/components/layout/DashboardMainShell";
import { NotificationProvider } from "@/components/common/MobileNotification";
import { getOrganizationSettings } from "@/lib/settings-store";
import {
  getMenuConfigs,
  getRoleRoutingSettings,
} from "@/lib/settings-phase2-store";
import { getMaintenancePolicy } from "@/lib/settings-phase34-store";
import { prisma } from "@/lib/prisma";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [orgSettings, sidebarConfig, mobileModulesConfig, roleRouting, maintenance, dbUser] =
    await Promise.all([
      getOrganizationSettings(),
      getMenuConfigs("DESKTOP_SIDEBAR"),
      getMenuConfigs("MOBILE_MODULE"),
      getRoleRoutingSettings(),
      getMaintenancePolicy(),
      session.user.id
        ? prisma.user
            .findUnique({
              where: { id: session.user.id },
              select: { name: true, role: true },
            })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

  if (maintenance.maintenanceMode && session.user.role !== "SYSTEM_ADMIN") {
    return (
      <div className="min-h-screen bg-[#F6F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-amber-200 shadow-lg p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto font-bold text-lg border border-amber-200">
            !
          </div>
          <h1 className="text-lg font-bold text-[#0D255B]">
            ระบบอยู่ระหว่างการปรับปรุงชั่วคราว
          </h1>
          <p className="text-xs text-gray-600 leading-relaxed">
            {maintenance.maintenanceMessage ||
              "ระบบอยู่ระหว่างการปรับปรุงชั่วคราว กรุณาลองใหม่ภายหลัง"}
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <a
              href="/login"
              className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              กลับหน้าเข้าสู่ระบบ
            </a>
          </div>
        </div>
      </div>
    );
  }

  const bannerCls =
    maintenance.bannerTone === "danger"
      ? "bg-rose-50 border-rose-200 text-rose-800"
      : maintenance.bannerTone === "warning"
        ? "bg-amber-50 border-amber-200 text-amber-800"
        : "bg-blue-50 border-blue-200 text-[#0D255B]";

  return (
    <NotificationProvider>
      <div className="flex h-screen overflow-hidden bg-white">
        <Sidebar
          user={{
            ...session.user,
            name: dbUser?.name || session.user.name,
            role: dbUser?.role || session.user.role,
          }}
          branding={{
            systemName: orgSettings.systemName,
            tagline: orgSettings.tagline,
            logoUrl: orgSettings.logoUrl,
          }}
          navConfig={sidebarConfig}
          mobileModules={mobileModulesConfig}
          roleRouting={roleRouting}
        />
        <div className="flex-1 bg-white flex flex-col min-w-0 min-h-0">
          <DashboardMainShell
            banners={
              <>
                {maintenance.maintenanceMode && session.user.role === "SYSTEM_ADMIN" && (
                  <div className="mb-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 font-semibold">
                    โหมดปิดปรับปรุงระบบ (Maintenance Mode) กำลังเปิดใช้งานอยู่ — เฉพาะ SYSTEM_ADMIN ที่เข้าใช้งานได้
                  </div>
                )}
                {maintenance.bannerEnabled && maintenance.bannerMessage.trim() && (
                  <div className={`mb-2 rounded-xl border px-4 py-2 text-xs font-medium ${bannerCls}`}>
                    {maintenance.bannerMessage}
                  </div>
                )}
              </>
            }
          >
            {children}
          </DashboardMainShell>
        </div>
      </div>
    </NotificationProvider>
  );
}
