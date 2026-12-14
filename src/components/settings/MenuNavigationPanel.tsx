"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Compass,
  LayoutList,
  RotateCcw,
  Save,
  Smartphone,
  Columns3,
} from "lucide-react";
import {
  resetMenuConfigsAction,
  saveMenuConfigsAction,
  saveRoleRoutingSettingsAction,
} from "@/app/actions/settings-phase2";
import {
  ALL_USER_ROLES,
  LANDING_ROUTE_OPTIONS,
  SIDEBAR_ICON_OPTIONS,
  type MenuConfigItem,
  type MenuScope,
  type RoleRoutingSettings,
} from "@/lib/settings-phase2-defaults";
import { cn, getRoleAbbr, userRoleLabel } from "@/lib/utils";
import type { UserRole } from "@prisma/client";

interface MenuNavigationPanelProps {
  initialConfigs: {
    sidebar: MenuConfigItem[];
    projectTabs: MenuConfigItem[];
    mobileModules: MenuConfigItem[];
  };
  initialRouting: RoleRoutingSettings;
  canEdit: boolean;
  requireReason: boolean;
}

type NavSubTab = "sidebar" | "project-tabs" | "mobile" | "routing";

export function MenuNavigationPanel({
  initialConfigs,
  initialRouting,
  canEdit,
  requireReason,
}: MenuNavigationPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<NavSubTab>("sidebar");

  const [savedConfigs, setSavedConfigs] = useState(initialConfigs);
  const [sidebarForm, setSidebarForm] = useState<MenuConfigItem[]>(
    initialConfigs.sidebar
  );
  const [tabsForm, setTabsForm] = useState<MenuConfigItem[]>(
    initialConfigs.projectTabs
  );
  const [mobileForm, setMobileForm] = useState<MenuConfigItem[]>(
    initialConfigs.mobileModules
  );

  const [savedRouting, setSavedRouting] =
    useState<RoleRoutingSettings>(initialRouting);
  const [routingForm, setRoutingForm] =
    useState<RoleRoutingSettings>(initialRouting);

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeScope: MenuScope | null =
    subTab === "sidebar"
      ? "DESKTOP_SIDEBAR"
      : subTab === "project-tabs"
        ? "PROJECT_TAB"
        : subTab === "mobile"
          ? "MOBILE_MODULE"
          : null;

  const activeItems =
    subTab === "sidebar"
      ? sidebarForm
      : subTab === "project-tabs"
        ? tabsForm
        : mobileForm;

  const savedItemsForTab =
    subTab === "sidebar"
      ? savedConfigs.sidebar
      : subTab === "project-tabs"
        ? savedConfigs.projectTabs
        : savedConfigs.mobileModules;

  const setActiveItems = (updater: (prev: MenuConfigItem[]) => MenuConfigItem[]) => {
    if (subTab === "sidebar") setSidebarForm(updater);
    else if (subTab === "project-tabs") setTabsForm(updater);
    else if (subTab === "mobile") setMobileForm(updater);
  };

  const isDirty =
    subTab === "routing"
      ? JSON.stringify(routingForm) !== JSON.stringify(savedRouting)
      : JSON.stringify(activeItems) !== JSON.stringify(savedItemsForTab);

  const moveItem = (index: number, delta: -1 | 1) => {
    if (!canEdit) return;
    setActiveItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((it, idx) => ({ ...it, sortOrder: idx + 1 }));
    });
  };

  const toggleRoleOnItem = (code: string, role: UserRole) => {
    if (!canEdit) return;
    setActiveItems((prev) =>
      prev.map((it) => {
        if (it.code !== code) return it;
        const exists = it.allowedRoles.includes(role);
        const nextRoles = exists
          ? it.allowedRoles.filter((r) => r !== role)
          : [...it.allowedRoles, role];
        return { ...it, allowedRoles: nextRoles };
      })
    );
  };

  const handleSave = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขตามนโยบายการเก็บประวัติของระบบ");
      return;
    }

    startTransition(async () => {
      try {
        if (subTab === "routing") {
          const res = await saveRoleRoutingSettingsAction(routingForm, reason);
          setSavedRouting(res.data);
          setRoutingForm(res.data);
          setSuccessMsg("บันทึกหน้าแรกและโหมดมือถือรายบทบาทเรียบร้อยแล้ว");
        } else if (activeScope) {
          const res = await saveMenuConfigsAction(
            activeScope,
            activeItems,
            reason
          );
          if (subTab === "sidebar") {
            setSavedConfigs((prev) => ({ ...prev, sidebar: res.items }));
            setSidebarForm(res.items);
          } else if (subTab === "project-tabs") {
            setSavedConfigs((prev) => ({ ...prev, projectTabs: res.items }));
            setTabsForm(res.items);
          } else {
            setSavedConfigs((prev) => ({ ...prev, mobileModules: res.items }));
            setMobileForm(res.items);
          }
          setSuccessMsg("บันทึกโครงสร้างเมนูและการแสดงผลเรียบร้อยแล้ว");
        }
        setReason("");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกการตั้งค่าได้");
      }
    });
  };

  const handleResetDefaults = () => {
    if (!activeScope || !canEdit) return;
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลในช่องด้านล่างก่อนคืนค่ามาตรฐาน");
      return;
    }

    startTransition(async () => {
      try {
        const res = await resetMenuConfigsAction(activeScope, reason);
        if (subTab === "sidebar") {
          setSavedConfigs((prev) => ({ ...prev, sidebar: res.items }));
          setSidebarForm(res.items);
        } else if (subTab === "project-tabs") {
          setSavedConfigs((prev) => ({ ...prev, projectTabs: res.items }));
          setTabsForm(res.items);
        } else {
          setSavedConfigs((prev) => ({ ...prev, mobileModules: res.items }));
          setMobileForm(res.items);
        }
        setReason("");
        setSuccessMsg("คืนค่าเมนูกลับเป็นค่ามาตรฐานเริ่มต้นเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถคืนค่ามาตรฐานได้");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1 flex-wrap text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab("sidebar")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
              subTab === "sidebar"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <LayoutList className="w-3.5 h-3.5" />
            เมนู Sidebar หลัก ({sidebarForm.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("project-tabs")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
              subTab === "project-tabs"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <Columns3 className="w-3.5 h-3.5" />
            แท็บโครงการ ({tabsForm.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("mobile")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
              subTab === "mobile"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <Smartphone className="w-3.5 h-3.5" />
            โมดูลมือถือ ({mobileForm.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("routing")}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
              subTab === "routing"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <Compass className="w-3.5 h-3.5" />
            หน้าแรกและโหมดมือถือ
          </button>
        </div>

        {canEdit && activeScope && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleResetDefaults}
            className="mb-2 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-600 hover:bg-gray-50"
          >
            <RotateCcw className="w-3 h-3" />
            คืนค่ามาตรฐาน
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Menu Table (Sidebar / Project Tabs / Mobile Modules) */}
      {subTab !== "routing" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="py-3 px-3 w-20">ลำดับ</th>
                  <th className="py-3 px-3 w-20">แสดงผล</th>
                  <th className="py-3 px-3 min-w-[200px]">ชื่อเมนู / เส้นทาง</th>
                  {subTab === "sidebar" && <th className="py-3 px-3 w-36">ไอคอน</th>}
                  <th className="py-3 px-3">บทบาทที่มองเห็นได้ (Allowed Roles)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {activeItems.map((item, idx) => (
                  <tr
                    key={item.code}
                    className={cn(
                      "hover:bg-blue-50/20 transition",
                      !item.isVisible && "bg-gray-50/70 opacity-65"
                    )}
                  >
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span className="w-5 text-center font-mono text-gray-500">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          disabled={!canEdit || idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          className="p-1 rounded border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40"
                          title="เลื่อนขึ้น"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={!canEdit || idx === activeItems.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          className="p-1 rounded border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40"
                          title="เลื่อนลง"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={item.isVisible}
                          onChange={(e) =>
                            setActiveItems((prev) =>
                              prev.map((it) =>
                                it.code === item.code
                                  ? { ...it, isVisible: e.target.checked }
                                  : it
                              )
                            )
                          }
                          className="h-4 w-4 accent-[#075DD8]"
                        />
                        <span className="text-[11px] font-semibold">
                          {item.isVisible ? "เปิด" : "ซ่อน"}
                        </span>
                      </label>
                    </td>
                    <td className="py-3 px-3 space-y-1">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={item.label}
                        onChange={(e) =>
                          setActiveItems((prev) =>
                            prev.map((it) =>
                              it.code === item.code
                                ? { ...it, label: e.target.value }
                                : it
                            )
                          )
                        }
                        className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-[#0D255B] focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
                      />
                      <div className="text-[10px] font-mono text-gray-400">
                        {item.code}
                        {item.href ? ` · ${item.href}` : ""}
                      </div>
                    </td>
                    {subTab === "sidebar" && (
                      <td className="py-3 px-3">
                        <select
                          disabled={!canEdit}
                          value={item.icon || "Folder"}
                          onChange={(e) =>
                            setActiveItems((prev) =>
                              prev.map((it) =>
                                it.code === item.code
                                  ? { ...it, icon: e.target.value }
                                  : it
                              )
                            )
                          }
                          className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs bg-white disabled:bg-gray-50"
                        >
                          {SIDEBAR_ICON_OPTIONS.map((ic) => (
                            <option key={ic.code} value={ic.code}>
                              {ic.label}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1">
                        {ALL_USER_ROLES.map((role) => {
                          const selected = item.allowedRoles.includes(role);
                          return (
                            <button
                              key={role}
                              type="button"
                              disabled={!canEdit}
                              onClick={() => toggleRoleOnItem(item.code, role)}
                              title={`${userRoleLabel[role] || role} (${role})`}
                              className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-bold border transition",
                                selected
                                  ? "bg-[#EDF4FF] border-[#075DD8] text-[#075DD8]"
                                  : "bg-white border-gray-200 text-gray-400 hover:text-gray-700"
                              )}
                            >
                              {getRoleAbbr(role)}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Routing & Mobile-Only Modes */}
      {subTab === "routing" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0D255B]">
              หน้าแรกหลังเข้าสู่ระบบ (Default Landing Route รายบทบาท)
            </h3>
            <p className="text-[11px] text-gray-500">
              กำหนดเส้นทางเริ่มต้นเมื่อแต่ละบทบาทเข้าสู่ระบบหรือกดที่โลโก้
            </p>
            <div className="space-y-2.5">
              {ALL_USER_ROLES.map((role) => (
                <div
                  key={role}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-gray-200 px-3.5 py-2.5"
                >
                  <div>
                    <span className="font-bold text-[#0D255B]">
                      {userRoleLabel[role] || role}
                    </span>
                    <span className="ml-2 font-mono text-[10px] text-gray-400">
                      {role}
                    </span>
                  </div>
                  <select
                    disabled={!canEdit}
                    value={routingForm.landingRoutes[role] || "/dashboard"}
                    onChange={(e) =>
                      setRoutingForm((prev) => ({
                        ...prev,
                        landingRoutes: {
                          ...prev.landingRoutes,
                          [role]: e.target.value,
                        },
                      }))
                    }
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs bg-white disabled:bg-gray-50"
                  >
                    {LANDING_ROUTE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0D255B]">
                บทบาทที่บังคับใช้โหมดมือถือเท่านั้น (Mobile-Only Roles)
              </h3>
              <p className="text-[11px] text-gray-500">
                บทบาทที่เลือกจะถูก Redirect เข้าหน้ามือถือเมื่อพยายามเข้าหน้า Desktop (ยกเว้น SYSTEM_ADMIN)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ALL_USER_ROLES.filter((r) => r !== "SYSTEM_ADMIN").map((role) => {
                  const checked = routingForm.mobileOnlyRoles.includes(role);
                  return (
                    <label
                      key={role}
                      className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={checked}
                        onChange={(e) =>
                          setRoutingForm((prev) => ({
                            ...prev,
                            mobileOnlyRoles: e.target.checked
                              ? [...prev.mobileOnlyRoles, role]
                              : prev.mobileOnlyRoles.filter((r) => r !== role),
                          }))
                        }
                        className="h-4 w-4 accent-[#075DD8]"
                      />
                      <span className="font-medium text-[#0D255B]">
                        {userRoleLabel[role] || role}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#0D255B]">
                แสดงกล่องลัด "มุมมองมือถือ" บน Sidebar
              </h3>
              <p className="text-[11px] text-gray-500">
                กำหนดบทบาทระดับหัวหน้างานที่สามารถสลับดูหน้าจอมือถือทุกโมดูลได้จาก Sidebar
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ALL_USER_ROLES.map((role) => {
                  const checked = routingForm.mobilePreviewRoles.includes(role);
                  return (
                    <label
                      key={role}
                      className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 cursor-pointer hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={checked}
                        onChange={(e) =>
                          setRoutingForm((prev) => ({
                            ...prev,
                            mobilePreviewRoles: e.target.checked
                              ? [...prev.mobilePreviewRoles, role]
                              : prev.mobilePreviewRoles.filter((r) => r !== role),
                          }))
                        }
                        className="h-4 w-4 accent-[#075DD8]"
                      />
                      <span className="font-medium text-[#0D255B]">
                        {userRoleLabel[role] || role}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Save Bar */}
      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
              มีการแก้ไขเมนูที่ยังไม่บันทึก
            </span>
            <input
              type="text"
              placeholder={
                requireReason
                  ? "ระบุเหตุผลการแก้ไข (บังคับตามนโยบายระบบ)..."
                  : "เหตุผลการแก้ไข (ไม่บังคับ)..."
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-[#075DD8] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setSidebarForm(savedConfigs.sidebar);
                setTabsForm(savedConfigs.projectTabs);
                setMobileForm(savedConfigs.mobileModules);
                setRoutingForm(savedRouting);
                setReason("");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {isPending ? "กำลังบันทึก..." : "บันทึกการตั้งค่าเมนู"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
