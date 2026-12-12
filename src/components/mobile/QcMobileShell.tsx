import React from "react";
import { getMobileHeaderContext } from "@/lib/mobile/header-notifications";
import { MobileAppShell, type MobileNavItem } from "./MobileAppShell";

interface QcMobileShellProps {
  activeTab: "queue" | "inspections" | "ncr" | "documents";
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  projectId?: string;
  hasNotificationDot?: boolean;
  children: React.ReactNode;
}

export async function QcMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  hasNotificationDot = false,
  children,
}: QcMobileShellProps) {
  const headerCtx = await getMobileHeaderContext("qc", projectId);
  const resolvedProjectId = projectId || headerCtx.selectedProjectId;
  const qs = resolvedProjectId ? `?projectId=${encodeURIComponent(resolvedProjectId)}` : "";

  const navItems: MobileNavItem[] = [
    { label: "รอตรวจ", href: `/m/qc${qs}`, icon: "clipboard", active: activeTab === "queue" },
    {
      label: "ใบตรวจ",
      href: `/m/qc/inspections${qs}`,
      icon: "shield",
      active: activeTab === "inspections",
    },
    {
      label: "NCR/Gate",
      href: `/m/qc/ncr${qs}`,
      icon: "check",
      active: activeTab === "ncr",
    },
    {
      label: "เอกสาร",
      href: `/m/qc/documents${qs}`,
      icon: "file",
      active: activeTab === "documents",
    },
  ];

  return (
    <MobileAppShell
      module="qc"
      brandTag="PCC QUALITY CONTROL"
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
