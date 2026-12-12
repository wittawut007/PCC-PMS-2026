import React from "react";
import { getMobileHeaderContext } from "@/lib/mobile/header-notifications";
import { MobileAppShell, type MobileNavItem } from "./MobileAppShell";

interface OwnerMobileShellProps {
  activeTab: "overview" | "updates" | "documents" | "billing";
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  projectId?: string;
  hasNotificationDot?: boolean;
  children: React.ReactNode;
}

export async function OwnerMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  hasNotificationDot = false,
  children,
}: OwnerMobileShellProps) {
  const headerCtx = await getMobileHeaderContext("owner", projectId);
  const resolvedProjectId = projectId || headerCtx.selectedProjectId;
  const qs = resolvedProjectId ? `?projectId=${encodeURIComponent(resolvedProjectId)}` : "";

  const navItems: MobileNavItem[] = [
    { label: "ภาพรวม", href: `/m/owner${qs}`, icon: "home", active: activeTab === "overview" },
    {
      label: "อัปเดต",
      href: `/m/owner/updates${qs}`,
      icon: "bell",
      active: activeTab === "updates",
    },
    {
      label: "เอกสาร",
      href: `/m/owner/documents${qs}`,
      icon: "file",
      active: activeTab === "documents",
    },
    {
      label: "งวดเงิน",
      href: `/m/owner/billing${qs}`,
      icon: "creditCard",
      active: activeTab === "billing",
    },
  ];

  return (
    <MobileAppShell
      module="owner"
      brandTag="OWNER PORTAL"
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
