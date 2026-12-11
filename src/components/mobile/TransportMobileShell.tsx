import React from "react";
import { MobileAppShell, type MobileNavItem } from "./MobileAppShell";

interface TransportMobileShellProps {
  activeTab: "trips" | "update" | "history" | "documents";
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  activeTripId?: string | null;
  children: React.ReactNode;
}

export function TransportMobileShell({
  activeTab,
  title,
  subtitle,
  userName,
  userRole,
  activeTripId,
  children,
}: TransportMobileShellProps) {
  const updateHref = activeTripId
    ? `/m/transport/${encodeURIComponent(activeTripId)}`
    : "/m/transport";

  const navItems: MobileNavItem[] = [
    { label: "เที่ยวงาน", href: "/m/transport", icon: "truck", active: activeTab === "trips" },
    { label: "อัปเดต", href: updateHref, icon: "clock", active: activeTab === "update" },
    {
      label: "ประวัติ",
      href: "/m/transport/history",
      icon: "history",
      active: activeTab === "history",
    },
    {
      label: "เอกสาร",
      href: "/m/transport/documents",
      icon: "file",
      active: activeTab === "documents",
    },
  ];

  return (
    <MobileAppShell
      module="transport"
      brandTag="PCC DELIVERY"
      greeting={`สวัสดี ${userName || "พนักงานขนส่ง"}`}
      title={title}
      subtitle={subtitle}
      userRole={userRole}
      navItems={navItems}
    >
      {children}
    </MobileAppShell>
  );
}
