import React from "react";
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

export function SiteMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  hasNotificationDot = false,
  children,
}: SiteMobileShellProps) {
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";

  const navItems: MobileNavItem[] = [
    { label: "วันนี้", href: `/m/site${qs}`, icon: "home", active: activeTab === "today" },
    { label: "งาน", href: `/m/site/work${qs}`, icon: "briefcase", active: activeTab === "work" },
    { label: "ตรวจงาน", href: `/m/site/qc${qs}`, icon: "shield", active: activeTab === "qc" },
    {
      label: "เอกสาร",
      href: `/m/site/documents${qs}`,
      icon: "file",
      active: activeTab === "documents",
    },
  ];

  const roleSubtitle = userRole === "QC_INSPECTOR" ? "เจ้าหน้าที่ QC" : "วิศวกรหน้างาน";

  return (
    <MobileAppShell
      module="site"
      brandTag="PCC SITE OPERATIONS"
      greeting={`สวัสดี ${userName || roleSubtitle}`}
      title={title}
      subtitle={subtitle}
      userRole={userRole}
      navItems={navItems}
      notificationHref={`/m/site/qc${qs}`}
      hasNotificationDot={hasNotificationDot}
    >
      {children}
    </MobileAppShell>
  );
}
