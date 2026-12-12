import React from "react";
import { getMobileHeaderContext } from "@/lib/mobile/header-notifications";
import { MobileAppShell, type MobileNavItem } from "./MobileAppShell";

interface SiteMobileShellProps {
  activeTab: "today" | "work" | "qc" | "documents";
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  projectId?: string;
  hasNotificationDot?: boolean;
  children: React.ReactNode;
}

export async function SiteMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  hasNotificationDot = false,
  children,
}: SiteMobileShellProps) {
  const headerCtx = await getMobileHeaderContext("site", projectId);
  const resolvedProjectId = projectId || headerCtx.selectedProjectId;
  const qs = resolvedProjectId ? `?projectId=${encodeURIComponent(resolvedProjectId)}` : "";

  const navItems: MobileNavItem[] = [
    { label: "วันนี้", href: `/m/site${qs}`, icon: "home", active: activeTab === "today" },
    { label: "งาน", href: `/m/site/work${qs}`, icon: "briefcase", active: activeTab === "work" },
    { label: "ส่งตรวจ", href: `/m/site/qc${qs}`, icon: "shield", active: activeTab === "qc" },
    {
      label: "เอกสาร",
      href: `/m/site/documents${qs}`,
      icon: "file",
      active: activeTab === "documents",
    },
  ];

  return (
    <MobileAppShell
      module="site"
      brandTag="PCC SITE OPERATIONS"
      title={title}
      subtitle={subtitle}
      userName={userName}
      userRole={userRole}
      navItems={navItems}
      hasNotificationDot={hasNotificationDot}
      projects={headerCtx.projects}
      selectedProjectId={headerCtx.selectedProjectId}
      allowAllProjects={headerCtx.allowAllProjects}
      notifications={headerCtx.notifications}
    >
      {children}
    </MobileAppShell>
  );
}
