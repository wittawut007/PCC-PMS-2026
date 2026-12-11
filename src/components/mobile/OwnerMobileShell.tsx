import React from "react";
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

export function OwnerMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  projectId,
  hasNotificationDot = false,
  children,
}: OwnerMobileShellProps) {
  const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : "";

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
      greeting={`สวัสดี ${userName || "เจ้าของโครงการ"}`}
      title={title}
      subtitle={subtitle}
      userRole={userRole}
      navItems={navItems}
      notificationHref={`/m/owner/updates${qs}`}
      hasNotificationDot={hasNotificationDot}
    >
      {children}
    </MobileAppShell>
  );
}
