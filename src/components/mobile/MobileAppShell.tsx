"use client";

import React, { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  History,
  Home,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  canPreviewAllMobileModules,
  isMobileOnlyRole,
  type MobileModule,
} from "@/lib/mobile/role-routing";
import "./mobile-shell.css";

export type MobileNavIconName =
  | "home"
  | "briefcase"
  | "shield"
  | "file"
  | "truck"
  | "clock"
  | "history"
  | "bell"
  | "creditCard"
  | "calendar"
  | "check"
  | "clipboard";

export interface MobileNavItem {
  label: string;
  href: string;
  icon: MobileNavIconName;
  active: boolean;
}

interface MobileAppShellProps {
  module: MobileModule;
  brandTag: string;
  greeting: string;
  title: string;
  subtitle: string;
  userRole?: string | null;
  navItems: MobileNavItem[];
  notificationHref?: string;
  hasNotificationDot?: boolean;
  children: React.ReactNode;
}

function renderNavIcon(name: MobileNavIconName) {
  const props = { className: "w-[18px] h-[18px]", strokeWidth: 2 };
  switch (name) {
    case "home":
      return <Home {...props} />;
    case "briefcase":
      return <Briefcase {...props} />;
    case "shield":
      return <ShieldCheck {...props} />;
    case "file":
      return <FileText {...props} />;
    case "truck":
      return <Truck {...props} />;
    case "clock":
      return <Clock {...props} />;
    case "history":
      return <History {...props} />;
    case "bell":
      return <Bell {...props} />;
    case "creditCard":
      return <CreditCard {...props} />;
    case "calendar":
      return <Calendar {...props} />;
    case "check":
      return <CheckCircle2 {...props} />;
    case "clipboard":
      return <ClipboardCheck {...props} />;
  }
}

export function MobileAppShell({
  module,
  brandTag,
  greeting,
  title,
  subtitle,
  userRole,
  navItems,
  notificationHref,
  hasNotificationDot = false,
  children,
}: MobileAppShellProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  const showPreviewSwitcher = canPreviewAllMobileModules(userRole);
  const showDesktopBack = !isMobileOnlyRole(userRole);

  const handleRefresh = () => {
    startRefresh(() => {
      router.refresh();
    });
  };

  return (
    <div className="m-viewport">
      <div className="m-frame" data-mobile-module={module}>
        {showDesktopBack && (
          <div className="m-preview-bar">
            {showPreviewSwitcher ? (
              <div className="m-preview-pills" aria-label="สลับมุมมองมือถือ">
                <Link
                  href="/m/site"
                  className={`m-preview-pill ${module === "site" ? "active" : ""}`}
                >
                  หน้างาน
                </Link>
                <Link
                  href="/m/transport"
                  className={`m-preview-pill ${module === "transport" ? "active" : ""}`}
                >
                  ขนส่ง
                </Link>
                <Link
                  href="/m/owner"
                  className={`m-preview-pill ${module === "owner" ? "active" : ""}`}
                >
                  เจ้าของ
                </Link>
              </div>
            ) : (
              <span className="font-semibold text-[#CFE0FF]">โหมดมือถือ</span>
            )}
            <Link href="/dashboard" className="m-desktop-back">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้า Desktop</span>
            </Link>
          </div>
        )}

        <header className="m-header">
          <div className="m-statusbar">
            <span className="m-brand-tag">{brandTag}</span>
            <div className="m-header-actions">
              <button
                type="button"
                onClick={handleRefresh}
                className="m-icon-btn"
                title="โหลดข้อมูลล่าสุด"
                aria-label="โหลดข้อมูลล่าสุด"
                disabled={isRefreshing}
              >
                <RefreshCw
                  className={`w-4 h-4 ${isRefreshing ? "animate-spin text-[#0964DE]" : ""}`}
                />
              </button>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="m-icon-btn"
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <span className="m-greeting">{greeting}</span>

          <div className="m-header-row">
            <div className="min-w-0 flex-1">
              <h1>{title}</h1>
              <p className="m-header-sub">{subtitle}</p>
            </div>

            {notificationHref && (
              <Link
                href={notificationHref}
                className="m-bell-link"
                aria-label="การแจ้งเตือนและงานที่ต้องติดตาม"
              >
                <Bell className="w-[18px] h-[18px]" />
                {hasNotificationDot && <i className="m-bell-dot" />}
              </Link>
            )}
          </div>
        </header>

        <main className="m-content">{children}</main>

        <nav className="m-nav" aria-label={`เมนูหลัก ${brandTag}`}>
          {navItems.map((item) => (
            <Link
              key={item.href + item.label}
              href={item.href}
              className={`m-nav-link ${item.active ? "active" : ""}`}
              aria-current={item.active ? "page" : undefined}
            >
              <span className="m-nav-icon">{renderNavIcon(item.icon)}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
