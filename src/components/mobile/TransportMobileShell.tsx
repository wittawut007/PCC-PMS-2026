import React from "react";
import { getMobileHeaderContext } from "@/lib/mobile/header-notifications";
import { MobileAppShell, type MobileNavItem } from "./MobileAppShell";

interface TransportMobileShellProps {
  activeTab: "trips" | "update" | "history" | "documents";
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  projectId?: string;
  activeTripId?: string | null;
  children: React.ReactNode;
}

export async function TransportMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  activeTripId,
  children,
}: TransportMobileShellProps) {
  const headerCtx = await getMobileHeaderContext("transport", projectId);
  const qs = headerCtx.selectedProjectId
    ? `?projectId=${encodeURIComponent(headerCtx.selectedProjectId)}`
    : "";

  const updateHref = activeTripId
    ? `/m/transport/${encodeURIComponent(activeTripId)}`
    : `/m/transport${qs}`;

  const navItems: MobileNavItem[] = [
    { label: "เที่ยวงาน", href: `/m/transport${qs}`, icon: "truck", active: activeTab === "trips" },
    { label: "อัปเดต", href: updateHref, icon: "clock", active: activeTab === "update" },
    {
      label: "ประวัติ",
      href: `/m/transport/history${qs}`,
      icon: "history",
      active: activeTab === "history",
    },
    {
      label: "เอกสาร",
      href: `/m/transport/documents${qs}`,
      icon: "file",
      active: activeTab === "documents",
    },
  ];

  return (
    <MobileAppShell
      module="transport"
      brandTag="PCC DELIVERY"
      title={title}
      subtitle={subtitle}
      userName={userName}
      userRole={userRole}
      navItems={navItems}
      projects={headerCtx.projects}
      selectedProjectId={headerCtx.selectedProjectId}
      allowAllProjects={headerCtx.allowAllProjects}
      notifications={headerCtx.notifications}
    >
      {children}
    </MobileAppShell>
  );
}
