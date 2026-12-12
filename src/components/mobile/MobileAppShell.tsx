"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  HardHat,
  History,
  Home,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Truck,
  User,
  X,
} from "lucide-react";
import {
  canPreviewAllMobileModules,
  getDesktopHomeForRole,
  isMobileOnlyRole,
  type MobileModule,
} from "@/lib/mobile/role-routing";
import type {
  MobileHeaderNotification,
  MobileHeaderProject,
} from "@/lib/mobile/header-notifications";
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
  greeting?: string;
  title: string;
  subtitle: string;
  userName?: string | null;
  userRole?: string | null;
  navItems: MobileNavItem[];
  notificationHref?: string;
  hasNotificationDot?: boolean;
  projects?: MobileHeaderProject[];
  selectedProjectId?: string;
  allowAllProjects?: boolean;
  notifications?: MobileHeaderNotification[];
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

function renderModuleBadgeIcon(module: MobileModule) {
  const props = { className: "w-3.5 h-3.5 shrink-0", strokeWidth: 2.3 };
  switch (module) {
    case "site":
      return <HardHat {...props} />;
    case "qc":
      return <ShieldCheck {...props} />;
    case "transport":
      return <Truck {...props} />;
    case "owner":
      return <Building2 {...props} />;
  }
}

export function MobileAppShell({
  module,
  brandTag,
  title,
  subtitle,
  userName,
  userRole,
  navItems,
  hasNotificationDot = false,
  projects = [],
  selectedProjectId = "",
  allowAllProjects = false,
  notifications = [],
  children,
}: MobileAppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isRefreshing, startRefresh] = useTransition();
  const [notifOpen, setNotifOpen] = useState(false);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const bellRef = useRef<HTMLButtonElement | null>(null);

  const showPreviewSwitcher = canPreviewAllMobileModules(userRole);
  const showDesktopBack = !isMobileOnlyRole(userRole);
  const desktopHomeHref = getDesktopHomeForRole(userRole);

  const currentProject = projects.find((p) => p.id === selectedProjectId);
  const canSwitchProject =
    projects.length > 1 || (allowAllProjects && projects.length > 0);
  const activeProject =
    projects.length > 0 ? (canSwitchProject ? currentProject : projects[0]) : undefined;

  const notifCount = notifications.length;
  const showRedDot = notifCount > 0 || hasNotificationDot;

  const fallbackUserLabel =
    module === "qc"
      ? "เจ้าหน้าที่ QC"
      : module === "transport"
      ? "พนักงานขนส่ง"
      : module === "owner"
      ? "เจ้าของโครงการ"
      : "วิศวกรหน้างาน";
  const displayUserName = userName?.trim() || fallbackUserLabel;

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        popupRef.current &&
        !popupRef.current.contains(target) &&
        bellRef.current &&
        !bellRef.current.contains(target)
      ) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [notifOpen]);

  const handleRefresh = () => {
    startRefresh(() => {
      router.refresh();
    });
  };

  const handleProjectChange = (nextId: string) => {
    const params = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : ""
    );
    if (nextId) {
      params.set("projectId", nextId);
    } else {
      params.delete("projectId");
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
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
                  href="/m/qc"
                  className={`m-preview-pill ${module === "qc" ? "active" : ""}`}
                >
                  QC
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
              <span className="font-semibold text-[#CFE0FF]">
                {module === "qc" ? "โหมดมือถือ QC" : "โหมดมือถือ"}
              </span>
            )}
            <Link href={desktopHomeHref} className="m-desktop-back">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับหน้า Desktop</span>
            </Link>
          </div>
        )}

        <header className="m-header">
          {/* Row 1: Prominent Role Badge (Left) + User Name, Reload, Logout (Top-Right) */}
          <div className="m-statusbar">
            <span className="m-brand-tag">
              {renderModuleBadgeIcon(module)}
              <span>{brandTag}</span>
            </span>

            <div className="m-header-actions">
              <span className="m-user-chip" title={displayUserName}>
                <User className="w-3 h-3 shrink-0" />
                <span className="truncate">{displayUserName}</span>
              </span>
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

          {/* Row 2: Page Label + Large Project Name/Switcher (Left) + Red-Dot Bell (Right) */}
          <div className="m-header-row">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="m-page-label">{title}</div>

              {projects.length > 0 ? (
                canSwitchProject ? (
                  <div className="m-header-project-picker">
                    <div className="min-w-0 flex-1">
                      <div className="m-header-project-code">
                        {currentProject ? currentProject.code : "ทุกโครงการที่ดูแล"}
                      </div>
                      <div className="m-header-project-name">
                        {currentProject
                          ? currentProject.name
                          : `ทุกโครงการ (${projects.length} โครงการ)`}
                      </div>
                    </div>
                    <span className="m-header-project-chevron" aria-hidden="true">
                      <ChevronDown className="w-4 h-4" />
                    </span>
                    <select
                      aria-label="เลือกโครงการที่กำลังทำงาน"
                      value={selectedProjectId}
                      onChange={(e) => handleProjectChange(e.target.value)}
                    >
                      {allowAllProjects && (
                        <option value="">ทุกโครงการ ({projects.length} โครงการ)</option>
                      )}
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="m-header-project-static">
                    <div className="min-w-0 flex-1">
                      <div className="m-header-project-code">{projects[0].code}</div>
                      <div className="m-header-project-name">{projects[0].name}</div>
                    </div>
                  </div>
                )
              ) : (
                <div>
                  <h1>{title}</h1>
                  <p className="m-header-sub">{subtitle}</p>
                </div>
              )}
            </div>

            <button
              ref={bellRef}
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="m-bell-link"
              aria-label="การแจ้งเตือนและงานที่ต้องติดตาม"
              aria-expanded={notifOpen}
            >
              <Bell className="w-[19px] h-[19px]" />
              {showRedDot && (
                <i className="m-bell-dot" aria-label={`มี ${notifCount} การแจ้งเตือน`} />
              )}
            </button>
          </div>

          {activeProject &&
            (activeProject.workTypeLabel || activeProject.contractRangeLabel) && (
              <div className="m-header-project-meta">
                {activeProject.workTypeLabel && (
                  <span>{activeProject.workTypeLabel}</span>
                )}
                {activeProject.workTypeLabel && activeProject.contractRangeLabel && (
                  <span className="m-header-meta-sep" aria-hidden="true">
                    |
                  </span>
                )}
                {activeProject.contractRangeLabel && (
                  <span>{activeProject.contractRangeLabel}</span>
                )}
              </div>
            )}
        </header>

        {/* Notification Popup */}
        {notifOpen && (
          <div className="m-notif-layer">
            <div className="m-notif-popup" ref={popupRef} role="dialog" aria-label="การแจ้งเตือน">
              <div className="m-notif-head">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#EF4444]" />
                  <span>การแจ้งเตือน</span>
                  <span className="m-notif-badge">{notifCount}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="m-notif-close"
                  aria-label="ปิดหน้าต่างแจ้งเตือน"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {notifications.length === 0 ? (
                <div className="m-notif-empty">
                  <CheckCircle2 className="w-7 h-7 text-[#087E68] mx-auto mb-1.5" />
                  <p className="font-bold text-[#0D2B62]">ไม่มีรายการแจ้งเตือนค้าง</p>
                  <p className="text-[11px] text-[#64799B] mt-0.5">
                    งานทั้งหมดในโครงการนี้ดำเนินการเรียบร้อยแล้ว
                  </p>
                </div>
              ) : (
                <div className="m-notif-list">
                  {notifications.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setNotifOpen(false)}
                      className="m-notif-item"
                    >
                      <span className={`m-notif-dot tone-${item.tone}`} />
                      <div className="min-w-0 flex-1">
                        <div className="m-notif-title">{item.title}</div>
                        <div className="m-notif-msg">{item.message}</div>
                        <div className="m-notif-time">{item.timeLabel}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0 self-center" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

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
