"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import {
  createUserAction,
  resetUserPasswordAction,
  toggleUserActiveAction,
  updateUserAction,
  type SettingsProjectSummary,
  type SettingsUserRow,
} from "@/app/actions/settings";
import { cn, getRoleAbbr, userRoleLabel } from "@/lib/utils";
import type { ProjectMemberRole, UserRole } from "@prisma/client";

interface UserManagementPanelProps {
  users: SettingsUserRow[];
  projects: SettingsProjectSummary[];
  currentUserId: string;
  canEdit: boolean;
}

const ALL_USER_ROLES: UserRole[] = [
  "SYSTEM_ADMIN",
  "EXECUTIVE",
  "PM",
  "ENGINEER",
  "SITE_ENGINEER",
  "QC_INSPECTOR",
  "WAREHOUSE",
  "TRANSPORT",
  "OWNER",
  "STAFF",
];

const PROJECT_MEMBER_ROLE_LABELS: Record<ProjectMemberRole, string> = {
  PM: "ผู้จัดการโครงการ (PM)",
  ENGINEER: "วิศวกรโครงการ",
  SITE_ENGINEER: "วิศวกรหน้างาน",
  QC_INSPECTOR: "เจ้าหน้าที่ QC",
  WAREHOUSE: "คลังและวัสดุ",
  TRANSPORT: "ขนส่ง",
  COST_CONTROLLER: "ควบคุมต้นทุน",
  OBSERVER: "ผู้สังเกตการณ์",
};

const ALL_PROJECT_MEMBER_ROLES: ProjectMemberRole[] = [
  "PM",
  "ENGINEER",
  "SITE_ENGINEER",
  "QC_INSPECTOR",
  "WAREHOUSE",
  "TRANSPORT",
  "COST_CONTROLLER",
  "OBSERVER",
];

function formatDateTime(iso: string | null): string {
  if (!iso) return "ยังไม่เคยเข้าสู่ระบบ";
  return new Date(iso).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function UserManagementPanel({
  users,
  projects,
  currentUserId,
  canEdit,
}: UserManagementPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL"
  );
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Create / Edit modal state
  const [editorMode, setEditorMode] = useState<"create" | "edit" | null>(null);
  const [editingUser, setEditingUser] = useState<SettingsUserRow | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState<UserRole>("STAFF");
  const [formPhone, setFormPhone] = useState("");
  const [formDepartment, setFormDepartment] = useState("");
  const [formJobTitle, setFormJobTitle] = useState("");
  const [formMembers, setFormMembers] = useState<
    Array<{ projectId: string; roleInProject: ProjectMemberRole }>
  >([]);
  const [pickProjectId, setPickProjectId] = useState("");
  const [pickProjectRole, setPickProjectRole] =
    useState<ProjectMemberRole>("ENGINEER");
  const [formReason, setFormReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  // Reset password modal
  const [pwUser, setPwUser] = useState<SettingsUserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwReason, setPwReason] = useState("");

  // Suspend / Reactivate modal
  const [toggleUser, setToggleUser] = useState<SettingsUserRow | null>(null);
  const [toggleReason, setToggleReason] = useState("");
  const [reassignToUserId, setReassignToUserId] = useState("");

  const kpis = useMemo(() => {
    const active = users.filter((u) => u.isActive).length;
    const inactive = users.length - active;
    const adminPm = users.filter(
      (u) => u.isActive && (u.role === "SYSTEM_ADMIN" || u.role === "PM")
    ).length;
    return { total: users.length, active, inactive, adminPm };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (statusFilter === "ACTIVE" && !u.isActive) return false;
      if (statusFilter === "INACTIVE" && u.isActive) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.department || "").toLowerCase().includes(q) ||
        (u.jobTitle || "").toLowerCase().includes(q) ||
        (userRoleLabel[u.role] || "").toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const openCreateModal = () => {
    setEditorMode("create");
    setEditingUser(null);
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRole("ENGINEER");
    setFormPhone("");
    setFormDepartment("");
    setFormJobTitle("");
    setFormMembers([]);
    setPickProjectId(projects[0]?.id || "");
    setPickProjectRole("ENGINEER");
    setFormReason("");
    setModalError(null);
  };

  const openEditModal = (u: SettingsUserRow) => {
    setEditorMode("edit");
    setEditingUser(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormPassword("");
    setFormRole(u.role);
    setFormPhone(u.phone || "");
    setFormDepartment(u.department || "");
    setFormJobTitle(u.jobTitle || "");
    setFormMembers(
      u.projectMembers.map((m) => ({
        projectId: m.projectId,
        roleInProject: m.roleInProject,
      }))
    );
    setPickProjectId(projects[0]?.id || "");
    setPickProjectRole("ENGINEER");
    setFormReason("");
    setModalError(null);
  };

  const addProjectAssignment = () => {
    if (!pickProjectId) return;
    if (formMembers.some((m) => m.projectId === pickProjectId)) return;
    setFormMembers((prev) => [
      ...prev,
      { projectId: pickProjectId, roleInProject: pickProjectRole },
    ]);
  };

  const removeProjectAssignment = (projectId: string) => {
    setFormMembers((prev) => prev.filter((m) => m.projectId !== projectId));
  };

  const handleSaveUser = () => {
    setModalError(null);
    setBannerError(null);
    setBannerSuccess(null);

    startTransition(async () => {
      try {
        if (editorMode === "create") {
          await createUserAction({
            name: formName,
            email: formEmail,
            password: formPassword,
            role: formRole,
            phone: formPhone || null,
            department: formDepartment || null,
            jobTitle: formJobTitle || null,
            isActive: true,
            projectMembers: formMembers,
            reason: formReason || undefined,
          });
          setBannerSuccess(`สร้างบัญชีผู้ใช้ ${formName} เรียบร้อยแล้ว`);
        } else if (editorMode === "edit" && editingUser) {
          await updateUserAction(editingUser.id, {
            name: formName,
            email: formEmail,
            role: formRole,
            phone: formPhone || null,
            department: formDepartment || null,
            jobTitle: formJobTitle || null,
            projectMembers: formMembers,
            reason: formReason || undefined,
          });
          setBannerSuccess(`บันทึกการแก้ไขบัญชี ${formName} เรียบร้อยแล้ว`);
        }
        setEditorMode(null);
        router.refresh();
      } catch (err) {
        setModalError(
          err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกผู้ใช้"
        );
      }
    });
  };

  const handleResetPassword = () => {
    if (!pwUser) return;
    setModalError(null);
    if (newPassword !== confirmPassword) {
      setModalError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    startTransition(async () => {
      try {
        await resetUserPasswordAction(pwUser.id, newPassword, pwReason);
        setBannerSuccess(`รีเซ็ตรหัสผ่านของ ${pwUser.name} เรียบร้อยแล้ว`);
        setPwUser(null);
        setNewPassword("");
        setConfirmPassword("");
        setPwReason("");
        router.refresh();
      } catch (err) {
        setModalError(
          err instanceof Error ? err.message : "ไม่สามารถรีเซ็ตรหัสผ่านได้"
        );
      }
    });
  };

  const handleToggleActive = () => {
    if (!toggleUser) return;
    setModalError(null);
    const nextActive = !toggleUser.isActive;

    startTransition(async () => {
      try {
        const res = await toggleUserActiveAction(
          toggleUser.id,
          nextActive,
          toggleReason,
          !nextActive && reassignToUserId ? reassignToUserId : undefined
        );
        const extra =
          !nextActive && reassignToUserId
            ? ` (โอนงานค้าง ${res.reassignedTasksCount} รายการ / โครงการ ${res.reassignedProjectsCount} แห่ง)`
            : "";
        setBannerSuccess(
          `${nextActive ? "เปิดใช้งาน" : "ระงับการใช้งาน"}บัญชี ${toggleUser.name} เรียบร้อยแล้ว${extra}`
        );
        setToggleUser(null);
        setToggleReason("");
        setReassignToUserId("");
        router.refresh();
      } catch (err) {
        setModalError(
          err instanceof Error ? err.message : "ไม่สามารถเปลี่ยนสถานะบัญชีได้"
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      {bannerError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{bannerError}</span>
        </div>
      )}
      {bannerSuccess && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>บัญชีผู้ใช้ทั้งหมด</span>
            <Users className="w-4 h-4 text-[#075DD8]" />
          </div>
          <div className="text-2xl font-extrabold text-[#0D255B] mt-1">
            {kpis.total}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>เปิดใช้งานปกติ</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {kpis.active}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>ถูกระงับการใช้งาน</span>
            <UserX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">
            {kpis.inactive}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>แอดมิน &amp; PM</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-[#0D255B] mt-1">
            {kpis.adminPm}
          </div>
        </div>
      </div>

      {/* Filter + Action Bar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="ค้นหาชื่อ อีเมล แผนก หรือบทบาท..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-300 focus:border-[#075DD8] focus:outline-none"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none"
          >
            <option value="ALL">ทุกบทบาท (All Roles)</option>
            {ALL_USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {userRoleLabel[r] || r} ({r})
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
            }
            className="rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none"
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="ACTIVE">เปิดใช้งาน</option>
            <option value="INACTIVE">ระงับใช้งาน</option>
          </select>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] shadow-xs transition flex-shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            เพิ่มบัญชีผู้ใช้
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">ผู้ใช้งาน</th>
                <th className="py-3 px-4">บทบาทหลัก</th>
                <th className="py-3 px-4">โครงการที่สังกัด</th>
                <th className="py-3 px-4">เข้าสู่ระบบล่าสุด</th>
                <th className="py-3 px-4">สถานะ</th>
                {canEdit && <th className="py-3 px-4 text-right">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 6 : 5}
                    className="py-10 text-center text-gray-500"
                  >
                    ไม่พบบัญชีผู้ใช้ที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr
                    key={u.id}
                    className={cn(
                      "hover:bg-blue-50/20 transition",
                      !u.isActive && "bg-gray-50/60 opacity-75"
                    )}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[#EAF3FF] text-[#075DD8] font-bold text-[11px] flex items-center justify-center flex-shrink-0">
                          {getRoleAbbr(u.role, u.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#0D255B] flex items-center gap-1.5">
                            <span className="truncate">{u.name}</span>
                            {u.id === currentUserId && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#075DD8] text-[10px] font-semibold">
                                คุณ
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {u.email}
                            {u.department ? ` · ${u.department}` : ""}
                            {u.phone ? ` · ${u.phone}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-[#0D255B] font-semibold text-[11px]">
                        {userRoleLabel[u.role] || u.role}
                      </span>
                      <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                        {u.role}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {u.projectMembers.length === 0 ? (
                        <span className="text-gray-400 text-[11px]">
                          {u.role === "SYSTEM_ADMIN" || u.role === "EXECUTIVE"
                            ? "เข้าถึงภาพรวมระบบ"
                            : "ยังไม่ผูกโครงการ"}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {u.projectMembers.slice(0, 3).map((pm) => (
                            <span
                              key={pm.id}
                              title={`${pm.projectName} (${pm.roleInProject})`}
                              className="px-2 py-0.5 rounded bg-blue-50 text-[#075DD8] border border-blue-100 text-[10px] font-semibold"
                            >
                              {pm.projectCode} · {pm.roleInProject}
                            </span>
                          ))}
                          {u.projectMembers.length > 3 && (
                            <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-semibold">
                              +{u.projectMembers.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-gray-600 whitespace-nowrap">
                      {formatDateTime(u.lastLoginAt)}
                    </td>
                    <td className="py-3 px-4">
                      {u.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          เปิดใช้งาน
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                          ระงับใช้งาน
                        </span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-[#075DD8] hover:bg-blue-50 transition"
                            title="แก้ไขบัญชีและโครงการที่สังกัด"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPwUser(u);
                              setNewPassword("");
                              setConfirmPassword("");
                              setPwReason("");
                              setModalError(null);
                            }}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-amber-700 hover:bg-amber-50 transition"
                            title="รีเซ็ตรหัสผ่าน"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          {u.id !== currentUserId && (
                            <button
                              type="button"
                              onClick={() => {
                                setToggleUser(u);
                                setToggleReason("");
                                setReassignToUserId("");
                                setModalError(null);
                              }}
                              className={cn(
                                "p-1.5 rounded-lg transition",
                                u.isActive
                                  ? "text-gray-600 hover:text-rose-700 hover:bg-rose-50"
                                  : "text-emerald-700 hover:bg-emerald-50"
                              )}
                              title={
                                u.isActive
                                  ? "ระงับการใช้งานบัญชี"
                                  : "เปิดใช้งานบัญชีอีกครั้ง"
                              }
                            >
                              {u.isActive ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {editorMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0D255B]">
                {editorMode === "create"
                  ? "เพิ่มบัญชีผู้ใช้ใหม่"
                  : `แก้ไขบัญชีผู้ใช้: ${editingUser?.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {modalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ชื่อ-นามสกุล *
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    อีเมลเข้าสู่ระบบ *
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                  />
                </div>
                {editorMode === "create" && (
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัวอักษร) *
                    </label>
                    <input
                      type="password"
                      value={formPassword}
                      onChange={(e) => setFormPassword(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    บทบาทหลัก (User Role) *
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white focus:border-[#075DD8] focus:outline-none"
                  >
                    {ALL_USER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {userRoleLabel[r] || r} ({r})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    เบอร์ติดต่อ
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    แผนก / ฝ่าย
                  </label>
                  <input
                    type="text"
                    value={formDepartment}
                    onChange={(e) => setFormDepartment(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-gray-700 mb-1">
                    ตำแหน่งงาน
                  </label>
                  <input
                    type="text"
                    value={formJobTitle}
                    onChange={(e) => setFormJobTitle(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                  />
                </div>
              </div>

              {/* Project Assignment Picker */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3">
                <div className="font-bold text-[#0D255B]">
                  การมอบหมายโครงการ ({formMembers.length} โครงการ)
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={pickProjectId}
                    onChange={(e) => setPickProjectId(e.target.value)}
                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 bg-white text-xs"
                  >
                    <option value="">-- เลือกโครงการ --</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pickProjectRole}
                    onChange={(e) =>
                      setPickProjectRole(e.target.value as ProjectMemberRole)
                    }
                    className="rounded-lg border border-gray-300 px-3 py-2 bg-white text-xs"
                  >
                    {ALL_PROJECT_MEMBER_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {PROJECT_MEMBER_ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addProjectAssignment}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    เพิ่ม
                  </button>
                </div>

                {formMembers.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {formMembers.map((m) => {
                      const proj = projects.find((p) => p.id === m.projectId);
                      return (
                        <div
                          key={m.projectId}
                          className="flex items-center justify-between gap-2 bg-white rounded-lg border border-gray-200 px-3 py-2"
                        >
                          <div className="truncate">
                            <span className="font-bold text-[#0D255B]">
                              {proj?.code || m.projectId}
                            </span>{" "}
                            <span className="text-gray-600">{proj?.name}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <select
                              value={m.roleInProject}
                              onChange={(e) =>
                                setFormMembers((prev) =>
                                  prev.map((item) =>
                                    item.projectId === m.projectId
                                      ? {
                                          ...item,
                                          roleInProject: e.target
                                            .value as ProjectMemberRole,
                                        }
                                      : item
                                  )
                                )
                              }
                              className="rounded border border-gray-300 px-2 py-1 text-[11px] bg-white"
                            >
                              {ALL_PROJECT_MEMBER_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {PROJECT_MEMBER_ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                removeProjectAssignment(m.projectId)
                              }
                              className="text-rose-600 hover:text-rose-800 p-1"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการบันทึก / เปลี่ยนบทบาท{" "}
                  {editorMode === "edit" && editingUser?.role !== formRole
                    ? "(บังคับระบุเมื่อเปลี่ยนบทบาท) *"
                    : "(สำหรับ Activity Log)"}
                </label>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลในการสร้างหรือแก้ไขข้อมูลบัญชี..."
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditorMode(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveUser}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] disabled:opacity-60"
              >
                {isPending ? "กำลังบันทึก..." : "บันทึกข้อมูลผู้ใช้"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {pwUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                รีเซ็ตรหัสผ่าน: {pwUser.name}
              </h3>
              <button
                type="button"
                onClick={() => setPwUser(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              {modalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) *
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ยืนยันรหัสผ่านใหม่ *
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการรีเซ็ตรหัสผ่าน *
                </label>
                <input
                  type="text"
                  placeholder="เช่น ผู้ใช้ลืมรหัสผ่าน / ปรับความปลอดภัยตามรอบ"
                  value={pwReason}
                  onChange={(e) => setPwReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwUser(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleResetPassword}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-60"
              >
                {isPending ? "กำลังดำเนินการ..." : "ยืนยันรีเซ็ตรหัสผ่าน"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate Modal */}
      {toggleUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                {toggleUser.isActive
                  ? `ระงับการใช้งานบัญชี: ${toggleUser.name}`
                  : `เปิดใช้งานบัญชีอีกครั้ง: ${toggleUser.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setToggleUser(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              {modalError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                  {modalError}
                </div>
              )}
              <p className="text-gray-600 leading-relaxed">
                {toggleUser.isActive
                  ? "การระงับบัญชีจะยกเลิกสิทธิ์เข้าใช้งานระบบทันทีโดยยังคงชื่อและประวัติเดิมไว้ในหลักฐาน (ไม่ลบบัญชีถาวร)"
                  : "บัญชีนี้จะสามารถเข้าสู่ระบบได้อีกครั้งด้วยสิทธิ์เดิม"}
              </p>

              {toggleUser.isActive && (
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    โอนงานรออนุมัติที่ค้างและโครงการให้ (ไม่บังคับ)
                  </label>
                  <select
                    value={reassignToUserId}
                    onChange={(e) => setReassignToUserId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- ไม่โอนงานอัตโนมัติ --</option>
                    {users
                      .filter((u) => u.isActive && u.id !== toggleUser.id)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({userRoleLabel[u.role] || u.role})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการเปลี่ยนสถานะ *
                </label>
                <input
                  type="text"
                  placeholder="เช่น ลาออก / สิ้นสุดสัญญาจ้าง / กลับมาปฏิบัติงาน"
                  value={toggleReason}
                  onChange={(e) => setToggleReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToggleUser(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleToggleActive}
                className={cn(
                  "px-4 py-2 rounded-lg text-white text-xs font-semibold disabled:opacity-60",
                  toggleUser.isActive
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                )}
              >
                {isPending
                  ? "กำลังดำเนินการ..."
                  : toggleUser.isActive
                    ? "ยืนยันระงับบัญชี"
                    : "ยืนยันเปิดใช้งาน"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
