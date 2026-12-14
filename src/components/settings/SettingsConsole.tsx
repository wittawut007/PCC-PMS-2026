"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Bell,
  Building2,
  Database,
  FolderKanban,
  GitBranch,
  Hash,
  HeartPulse,
  LayoutList,
  Lock,
  MapPin,
  Search,
  Settings,
  Shield,
  Users,
} from "lucide-react";
import type { SettingsBootstrapData } from "@/app/actions/settings";
import {
  ALL_SETTINGS_SECTION_IDS,
  SETTINGS_MENU_GROUPS,
  type SettingsSectionId,
} from "@/lib/settings-defaults";
import { cn, userRoleLabel } from "@/lib/utils";
import { GeneralSettingsPanel } from "@/components/settings/GeneralSettingsPanel";
import { MenuNavigationPanel } from "@/components/settings/MenuNavigationPanel";
import { UserManagementPanel } from "@/components/settings/UserManagementPanel";
import { RolesPermissionsPanel } from "@/components/settings/RolesPermissionsPanel";
import { ProjectAdminPanel } from "@/components/settings/ProjectAdminPanel";
import { WorkflowTemplatesPanel } from "@/components/settings/WorkflowTemplatesPanel";
import { MasterDataPanel } from "@/components/settings/MasterDataPanel";
import { NumberingSettingsPanel } from "@/components/settings/NumberingSettingsPanel";
import { PortalAlertsPanel } from "@/components/settings/PortalAlertsPanel";
import { ActivityLogPanel } from "@/components/settings/ActivityLogPanel";
import { IntegrationsPanel } from "@/components/settings/IntegrationsPanel";
import { SecurityPolicyPanel } from "@/components/settings/SecurityPolicyPanel";
import { SystemHealthPanel } from "@/components/settings/SystemHealthPanel";

interface SettingsConsoleProps {
  initialData: SettingsBootstrapData;
  initialSection?: string;
}

const SECTION_ICONS: Record<
  SettingsSectionId,
  React.ComponentType<{ className?: string }>
> = {
  general: Building2,
  menus: LayoutList,
  users: Users,
  roles: Shield,
  projects: FolderKanban,
  workflows: GitBranch,
  "master-data": Database,
  numbering: Hash,
  "portal-alerts": Bell,
  "activity-log": Activity,
  maps: MapPin,
  security: Lock,
  "system-health": HeartPulse,
};

function resolveSection(raw?: string | null): SettingsSectionId {
  if (raw && ALL_SETTINGS_SECTION_IDS.has(raw as SettingsSectionId)) {
    return raw as SettingsSectionId;
  }
  return "general";
}

export function SettingsConsole({
  initialData,
  initialSection,
}: SettingsConsoleProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [menuSearch, setMenuSearch] = useState("");
  const [activeSection, setActiveSection] = useState<SettingsSectionId>(
    resolveSection(searchParams.get("section") || initialSection)
  );

  const selectSection = (section: SettingsSectionId) => {
    setActiveSection(section);
    const url = new URL(window.location.href);
    url.searchParams.set("section", section);
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  };

  const filteredGroups = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return SETTINGS_MENU_GROUPS;
    return SETTINGS_MENU_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.keywords.some((kw) => kw.toLowerCase().includes(q))
      ),
    })).filter((g) => g.items.length > 0);
  }, [menuSearch]);

  const activeItem = useMemo(() => {
    for (const g of SETTINGS_MENU_GROUPS) {
      const found = g.items.find((i) => i.id === activeSection);
      if (found) return found;
    }
    return SETTINGS_MENU_GROUPS[0].items[0];
  }, [activeSection]);

  const canExportLogs = ["SYSTEM_ADMIN", "EXECUTIVE"].includes(
    initialData.currentUser.role
  );

  const requireSettingsReason =
    initialData.activityLogPolicy.mandatoryReasonActions.includes(
      "SETTINGS_CHANGE"
    );

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-8">
      {/* Top Admin Console Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-8 h-8 rounded-lg bg-[#EDF4FF] text-[#075DD8] flex items-center justify-center">
                <Settings className="w-4 h-4" />
              </div>
              <h1 className="text-xl md:text-2xl font-bold text-[#0D255B]">
                ศูนย์ตั้งค่าระบบและควบคุมภาพรวม
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#075DD8] border border-blue-200">
                {initialData.organization.systemFullName}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1.5">
              จัดการองค์กร เมนู บัญชีผู้ใช้ สิทธิ์/SoD โครงการ/Gate แม่แบบ WBS ข้อมูลหลัก รหัสเอกสาร พอร์ทัล แผนที่ AI ความปลอดภัย และ Activity Log
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => selectSection("activity-log")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-blue-50 hover:border-blue-200 text-xs font-semibold text-[#0D255B] transition"
            >
              <Activity className="w-3.5 h-3.5 text-[#075DD8]" />
              <span>Activity Log</span>
              {initialData.activityLogs.kpis.alertCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                  {initialData.activityLogs.kpis.alertCount}
                </span>
              )}
            </button>

            <div className="px-3 py-1.5 rounded-lg bg-[#F6F8FC] border border-[#DCE7F7] text-[11px] text-[#0D255B]">
              สิทธิ์ของคุณ:{" "}
              <span className="font-bold text-[#075DD8]">
                {userRoleLabel[initialData.currentUser.role] ||
                  initialData.currentUser.role}
              </span>
            </div>
          </div>
        </div>

        {!initialData.canEdit && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 flex items-center gap-2">
            <Lock className="w-4 h-4 flex-shrink-0 text-amber-600" />
            <span>
              คุณกำลังดูหน้าตั้งค่าในโหมดอ่านอย่างเดียว — เฉพาะบทบาท{" "}
              <b>ผู้ดูแลระบบ (SYSTEM_ADMIN)</b> เท่านั้นที่สามารถแก้ไขและบันทึกการตั้งค่าได้
            </span>
          </div>
        )}
      </div>

      {/* 2-Column Settings Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Settings Navigation */}
        <aside className="lg:col-span-3 bg-white rounded-xl border border-gray-200 shadow-sm p-3.5 space-y-3 lg:sticky lg:top-4">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="ค้นหาเมนูตั้งค่า..."
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#075DD8] focus:outline-none"
            />
          </div>

          {/* Mobile quick select */}
          <div className="lg:hidden">
            <select
              value={activeSection}
              onChange={(e) =>
                selectSection(e.target.value as SettingsSectionId)
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold bg-white"
            >
              {SETTINGS_MENU_GROUPS.map((g) => (
                <optgroup key={g.groupId} label={g.title}>
                  {g.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <nav className="hidden lg:block space-y-5 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
            {filteredGroups.length === 0 ? (
              <div className="text-xs text-gray-400 text-center py-6">
                ไม่พบเมนูที่ค้นหา
              </div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.groupId} className="space-y-1">
                  <div className="text-[13.5px] font-extrabold text-[#0D255B] px-2 pt-2 pb-1.5 border-b border-gray-100 mb-1 flex items-center gap-2">
                    <span className="w-1 h-4 rounded-full bg-[#075DD8] flex-shrink-0" />
                    <span>{group.title}</span>
                  </div>
                  {group.items.map((item) => {
                    const Icon = SECTION_ICONS[item.id];
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectSection(item.id)}
                        className={cn(
                          "w-full flex items-center gap-2 pl-3 pr-2.5 py-2 rounded-lg text-left text-xs transition",
                          isActive
                            ? "bg-[#EDF4FF] text-[#075DD8] font-bold border border-blue-200"
                            : "text-[#0D255B] hover:bg-gray-50 font-medium border border-transparent"
                        )}
                      >
                        <Icon
                          className={cn(
                            "w-3.5 h-3.5 flex-shrink-0",
                            isActive ? "text-[#075DD8]" : "text-gray-500"
                          )}
                        />
                        <span className="truncate">
                          {item.code} {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </nav>
        </aside>

        {/* Right Content Workspace */}
        <div className="lg:col-span-9 space-y-4 min-w-0">
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-5 py-3.5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0D255B]">
                {activeItem.code} {activeItem.label}
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                {activeItem.description}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200 flex-shrink-0">
              พร้อมใช้งานจริง
            </span>
          </div>

          {activeSection === "general" && (
            <GeneralSettingsPanel
              initialValue={initialData.organization}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "menus" && (
            <MenuNavigationPanel
              initialConfigs={initialData.menuConfigs}
              initialRouting={initialData.roleRouting}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "users" && (
            <UserManagementPanel
              users={initialData.users}
              projects={initialData.projects}
              currentUserId={initialData.currentUser.id}
              canEdit={initialData.canEdit}
            />
          )}

          {activeSection === "roles" && (
            <RolesPermissionsPanel
              initialPolicies={initialData.permissionPolicies}
              initialControls={initialData.internalControls}
              initialDelegations={initialData.delegations}
              users={initialData.users}
              projects={initialData.projects}
              canEdit={initialData.canEdit}
              requireReason={initialData.activityLogPolicy.mandatoryReasonActions.includes(
                "PERMISSION_CHANGE"
              )}
            />
          )}

          {activeSection === "projects" && (
            <ProjectAdminPanel
              projects={initialData.adminProjects}
              users={initialData.users}
              initialWizardDefaults={initialData.wizardDefaults}
              canEdit={initialData.canEdit}
              requireStatusReason={initialData.activityLogPolicy.mandatoryReasonActions.includes(
                "PROJECT_STATUS_CHANGE"
              )}
              requireSettingsReason={requireSettingsReason}
            />
          )}

          {activeSection === "workflows" && (
            <WorkflowTemplatesPanel
              templates={initialData.workflowTemplates}
              initialNcrPolicy={initialData.ncrPolicy}
              canEdit={initialData.canEdit}
              requireReason={initialData.activityLogPolicy.mandatoryReasonActions.includes(
                "WORKFLOW_CHANGE"
              )}
            />
          )}

          {activeSection === "master-data" && (
            <MasterDataPanel
              items={initialData.masterDataItems}
              canEdit={initialData.canEdit}
            />
          )}

          {activeSection === "numbering" && (
            <NumberingSettingsPanel
              initialValue={initialData.numberingSettings}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "portal-alerts" && (
            <PortalAlertsPanel
              initialPortal={initialData.ownerPortalPolicy}
              initialNotifications={initialData.notificationPolicy}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "activity-log" && (
            <ActivityLogPanel
              initialLogs={initialData.activityLogs}
              initialPolicy={initialData.activityLogPolicy}
              users={initialData.users}
              projects={initialData.projects}
              canEdit={initialData.canEdit}
              canViewActivityLog={initialData.canViewActivityLog}
              canExport={canExportLogs}
            />
          )}

          {activeSection === "maps" && (
            <IntegrationsPanel
              initialMaps={initialData.mapsIntegration}
              initialAi={initialData.aiIntegration}
              initialStorage={initialData.storagePolicy}
              envStatus={initialData.envStatus}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "security" && (
            <SecurityPolicyPanel
              initialValue={initialData.securityPolicy}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}

          {activeSection === "system-health" && (
            <SystemHealthPanel
              health={initialData.systemHealth}
              initialMaintenance={initialData.maintenancePolicy}
              canEdit={initialData.canEdit}
              requireReason={requireSettingsReason}
            />
          )}
        </div>
      </div>
    </div>
  );
}
