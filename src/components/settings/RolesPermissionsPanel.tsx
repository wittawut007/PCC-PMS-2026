"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import {
  createDelegationRuleAction,
  saveInternalControlPolicyAction,
  saveRolePermissionsAction,
  toggleDelegationRuleAction,
} from "@/app/actions/settings-phase2";
import type {
  SettingsProjectSummary,
  SettingsUserRow,
} from "@/app/actions/settings";
import {
  ALL_USER_ROLES,
  DELEGATION_SCOPE_OPTIONS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type DelegationRuleItem,
  type InternalControlPolicy,
  type PermissionActionCode,
  type RolePermissionRow,
} from "@/lib/settings-phase2-defaults";
import { cn, userRoleLabel } from "@/lib/utils";
import type { UserRole } from "@prisma/client";

interface RolesPermissionsPanelProps {
  initialPolicies: RolePermissionRow[];
  initialControls: InternalControlPolicy;
  initialDelegations: DelegationRuleItem[];
  users: SettingsUserRow[];
  projects: SettingsProjectSummary[];
  canEdit: boolean;
  requireReason: boolean;
}

type RoleSubTab = "matrix" | "governance" | "delegation";

export function RolesPermissionsPanel({
  initialPolicies,
  initialControls,
  initialDelegations,
  users,
  projects,
  canEdit,
  requireReason,
}: RolesPermissionsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<RoleSubTab>("matrix");

  // Matrix state
  const [selectedRole, setSelectedRole] = useState<UserRole>("PM");
  const [savedPolicies, setSavedPolicies] =
    useState<RolePermissionRow[]>(initialPolicies);
  const [policiesForm, setPoliciesForm] =
    useState<RolePermissionRow[]>(initialPolicies);

  // Governance state
  const [savedControls, setSavedControls] =
    useState<InternalControlPolicy>(initialControls);
  const [controlsForm, setControlsForm] =
    useState<InternalControlPolicy>(initialControls);

  // Delegation modal state
  const [showDelegateModal, setShowDelegateModal] = useState(false);
  const [delegatorId, setDelegatorId] = useState(
    users.find((u) => u.isActive)?.id || ""
  );
  const [delegateeId, setDelegateeId] = useState("");
  const [delProjectId, setDelProjectId] = useState("");
  const [delScope, setDelScope] = useState<string>(
    DELEGATION_SCOPE_OPTIONS[0].code
  );
  const [delMaxAmount, setDelMaxAmount] = useState("");
  const [delValidFrom, setDelValidFrom] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [delValidTo, setDelValidTo] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [delReason, setDelReason] = useState("");

  // Toggle delegation modal
  const [toggleDelTarget, setToggleDelTarget] =
    useState<DelegationRuleItem | null>(null);
  const [toggleDelReason, setToggleDelReason] = useState("");

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeUsers = useMemo(() => users.filter((u) => u.isActive), [users]);

  const currentRoleRows = useMemo(
    () => policiesForm.filter((p) => p.role === selectedRole),
    [policiesForm, selectedRole]
  );

  const savedRoleRows = useMemo(
    () => savedPolicies.filter((p) => p.role === selectedRole),
    [savedPolicies, selectedRole]
  );

  const isMatrixDirty =
    JSON.stringify(currentRoleRows) !== JSON.stringify(savedRoleRows);
  const isControlsDirty =
    JSON.stringify(controlsForm) !== JSON.stringify(savedControls);

  const toggleAction = (moduleCode: string, action: PermissionActionCode) => {
    if (!canEdit) return;
    setPoliciesForm((prev) =>
      prev.map((row) => {
        if (row.role !== selectedRole || row.module !== moduleCode) return row;
        const exists = row.actions.includes(action);
        return {
          ...row,
          actions: exists
            ? row.actions.filter((a) => a !== action)
            : [...row.actions, action],
        };
      })
    );
  };

  const handleSaveMatrix = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขสิทธิ์ตามนโยบายการเก็บประวัติของระบบ");
      return;
    }

    startTransition(async () => {
      try {
        await saveRolePermissionsAction(selectedRole, currentRoleRows, reason);
        setSavedPolicies((prev) =>
          prev.map((row) => {
            if (row.role !== selectedRole) return row;
            return (
              currentRoleRows.find((c) => c.module === row.module) || row
            );
          })
        );
        setReason("");
        setSuccessMsg(
          `บันทึกตารางสิทธิ์ของบทบาท ${userRoleLabel[selectedRole] || selectedRole} เรียบร้อยแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกตารางสิทธิ์ได้"
        );
      }
    });
  };

  const handleSaveControls = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขกฎควบคุมภายใน");
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveInternalControlPolicyAction(controlsForm, reason);
        setSavedControls(res.data);
        setControlsForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกกฎควบคุมภายใน (SoD & วงเงินอนุมัติ) เรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "ไม่สามารถบันทึกกฎควบคุมภายในได้"
        );
      }
    });
  };

  const handleCreateDelegation = () => {
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        await createDelegationRuleAction({
          delegatorId,
          delegateeId,
          projectId: delProjectId || null,
          scope: delScope,
          maxAmount: delMaxAmount ? Number(delMaxAmount) : null,
          validFrom: delValidFrom,
          validTo: delValidTo,
          reason: delReason,
        });
        setShowDelegateModal(false);
        setDelReason("");
        setSuccessMsg("บันทึกการมอบอำนาจชั่วคราวเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถสร้างการมอบอำนาจได้"
        );
      }
    });
  };

  const handleToggleDelegation = () => {
    if (!toggleDelTarget) return;
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        await toggleDelegationRuleAction(
          toggleDelTarget.id,
          !toggleDelTarget.isActive,
          toggleDelReason
        );
        setToggleDelTarget(null);
        setToggleDelReason("");
        setSuccessMsg("อัปเดตสถานะการมอบอำนาจเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "ไม่สามารถอัปเดตสถานะการมอบอำนาจได้"
        );
      }
    });
  };

  const delegationStatus = (d: DelegationRuleItem) => {
    if (!d.isActive) {
      return { label: "ยกเลิกแล้ว", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    }
    const now = Date.now();
    const from = new Date(d.validFrom).getTime();
    const to = new Date(d.validTo).getTime();
    if (now < from) {
      return { label: "รอเริ่มมีผล", cls: "bg-amber-50 text-amber-800 border-amber-200" };
    }
    if (now > to) {
      return { label: "หมดอายุ", cls: "bg-gray-100 text-gray-600 border-gray-200" };
    }
    return { label: "กำลังมีผล", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center gap-2 flex-wrap text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSubTab("matrix")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "matrix"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <Shield className="w-3.5 h-3.5" />
          ตารางสิทธิ์ Role × โมดูล
        </button>
        <button
          type="button"
          onClick={() => setSubTab("governance")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "governance"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          กฎควบคุมภายใน &amp; SoD
        </button>
        <button
          type="button"
          onClick={() => setSubTab("delegation")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "delegation"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <UserCheck className="w-3.5 h-3.5" />
          การมอบอำนาจชั่วคราว ({initialDelegations.length})
        </button>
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

      {/* Sub-Tab 1: Permission Matrix */}
      {subTab === "matrix" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2">
            <div className="text-xs font-bold text-[#0D255B]">
              เลือกบทบาทเพื่อกำหนดสิทธิ์ ({userRoleLabel[selectedRole] || selectedRole})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_USER_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedRole(role)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold border transition",
                    selectedRole === role
                      ? "bg-[#075DD8] text-white border-[#075DD8]"
                      : "bg-white text-[#0D255B] border-gray-200 hover:bg-blue-50"
                  )}
                >
                  {userRoleLabel[role] || role}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4 min-w-[200px]">โมดูลในระบบ</th>
                    {PERMISSION_ACTIONS.map((act) => (
                      <th key={act.code} className="py-3 px-2 text-center">
                        {act.label}
                      </th>
                    ))}
                    <th className="py-3 px-3 text-center">เห็นต้นทุน</th>
                    <th className="py-3 px-3 w-36">วงเงินอนุมัติ (บาท)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {PERMISSION_MODULES.map((mod) => {
                    const row = currentRoleRows.find(
                      (r) => r.module === mod.code
                    ) || {
                      role: selectedRole,
                      module: mod.code,
                      actions: [],
                      canViewCost: false,
                      maxApproveAmount: null,
                      notes: null,
                    };
                    return (
                      <tr key={mod.code} className="hover:bg-blue-50/20">
                        <td className="py-3 px-4 font-semibold text-[#0D255B]">
                          {mod.label}
                          <div className="text-[10px] font-mono text-gray-400">
                            {mod.code}
                          </div>
                        </td>
                        {PERMISSION_ACTIONS.map((act) => (
                          <td key={act.code} className="py-3 px-2 text-center">
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={row.actions.includes(act.code)}
                              onChange={() => toggleAction(mod.code, act.code)}
                              className="h-4 w-4 accent-[#075DD8]"
                            />
                          </td>
                        ))}
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={row.canViewCost}
                            onChange={(e) =>
                              setPoliciesForm((prev) =>
                                prev.map((p) =>
                                  p.role === selectedRole &&
                                  p.module === mod.code
                                    ? { ...p, canViewCost: e.target.checked }
                                    : p
                                )
                              )
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min={0}
                            disabled={!canEdit}
                            placeholder="ไม่จำกัด"
                            value={
                              row.maxApproveAmount !== null
                                ? String(row.maxApproveAmount)
                                : ""
                            }
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === "" ? null : Math.max(0, Number(raw));
                              setPoliciesForm((prev) =>
                                prev.map((p) =>
                                  p.role === selectedRole &&
                                  p.module === mod.code
                                    ? { ...p, maxApproveAmount: val }
                                    : p
                                )
                              );
                            }}
                            className="w-full rounded-lg border border-gray-300 px-2.5 py-1 text-xs disabled:bg-gray-50"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && isMatrixDirty && (
            <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
                  มีการแก้ไขสิทธิ์ที่ยังไม่บันทึก
                </span>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการเปลี่ยนสิทธิ์ (บังคับตามนโยบายระบบ)..."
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
                    setPoliciesForm(savedPolicies);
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
                  onClick={handleSaveMatrix}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "กำลังบันทึก..." : "บันทึกตารางสิทธิ์"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 2: Internal Controls & SoD */}
      {subTab === "governance" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#0D255B]">
              กฎควบคุมภายในและ Segregation of Duties (SoD)
            </h3>
            <div className="space-y-3">
              <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-4 cursor-pointer hover:bg-gray-50/70">
                <div>
                  <div className="font-bold text-[#0D255B]">
                    บังคับใช้กฎห้ามอนุมัติรายการตนเอง (Segregation of Duties)
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    มีผลบังคับจริงในหน้าอนุมัติ (/approvals) และบันทึก Activity Log ทันทีเมื่อถูกบล็อก
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={controlsForm.enforceSod}
                  onChange={(e) =>
                    setControlsForm({
                      ...controlsForm,
                      enforceSod: e.target.checked,
                    })
                  }
                  className="mt-1 h-4 w-4 accent-[#075DD8]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-4 cursor-pointer hover:bg-gray-50/70">
                <div>
                  <div className="font-bold text-[#0D255B]">
                    แยกการอนุมัติทางธุรกิจออกจากการอนุมัติทางวิศวกรรม (Quality Gates)
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    การอนุมัติงบประมาณหรือสัญญาไม่ถือเป็นการปลด Hold Point / Quality Gate โดยอัตโนมัติ
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={controlsForm.separateBusinessAndEngineeringApproval}
                  onChange={(e) =>
                    setControlsForm({
                      ...controlsForm,
                      separateBusinessAndEngineeringApproval: e.target.checked,
                    })
                  }
                  className="mt-1 h-4 w-4 accent-[#075DD8]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-4 cursor-pointer hover:bg-gray-50/70">
                <div>
                  <div className="font-bold text-[#0D255B]">
                    บังคับอนุมัติเผยแพร่ (Publish) ก่อนแสดงในพอร์ทัลเจ้าของโครงการ
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    เอกสารร่าง รายงานภายใน และต้นทุนจะไม่ปรากฏบน Owner Portal จนกว่าจะได้รับอนุมัติเผยแพร่
                  </div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={controlsForm.requirePublishApprovalBeforeOwnerView}
                  onChange={(e) =>
                    setControlsForm({
                      ...controlsForm,
                      requirePublishApprovalBeforeOwnerView: e.target.checked,
                    })
                  }
                  className="mt-1 h-4 w-4 accent-[#075DD8]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  วงเงินอนุมัติมาตรฐานของ PM (บาท · 0 = ไม่จำกัด)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEdit}
                  value={controlsForm.defaultMaxApproveAmountPm}
                  onChange={(e) =>
                    setControlsForm({
                      ...controlsForm,
                      defaultMaxApproveAmountPm: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  วงเงินอนุมัติมาตรฐานของผู้บริหาร (บาท · 0 = ไม่จำกัด)
                </label>
                <input
                  type="number"
                  min={0}
                  disabled={!canEdit}
                  value={controlsForm.defaultMaxApproveAmountExec}
                  onChange={(e) =>
                    setControlsForm({
                      ...controlsForm,
                      defaultMaxApproveAmountExec: Math.max(
                        0,
                        Number(e.target.value) || 0
                      ),
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
          </div>

          {canEdit && isControlsDirty && (
            <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
                  มีการแก้ไขกฎควบคุมภายใน
                </span>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการแก้ไขกฎควบคุมภายใน..."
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
                    setControlsForm(savedControls);
                    setReason("");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSaveControls}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "กำลังบันทึก..." : "บันทึกกฎควบคุมภายใน"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 3: Delegation Rules */}
      {subTab === "delegation" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex items-center justify-between gap-3">
            <div className="text-xs">
              <div className="font-bold text-[#0D255B]">
                รายการมอบอำนาจชั่วคราว (Delegation of Authority)
              </div>
              <div className="text-gray-500 mt-0.5">
                กำหนดผู้รับมอบอำนาจแทนพร้อมโครงการ วงเงิน และช่วงวันที่มีผล (ผู้รับมอบยังคงไม่สามารถอนุมัติรายการตนเองได้)
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowDelegateModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] flex-shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                สร้างการมอบอำนาจ
              </button>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">ผู้มอบอำนาจ → ผู้รับมอบ</th>
                    <th className="py-3 px-4">ขอบเขตและโครงการ</th>
                    <th className="py-3 px-4">วงเงิน</th>
                    <th className="py-3 px-4">ช่วงวันที่มีผล</th>
                    <th className="py-3 px-4">สถานะ</th>
                    {canEdit && <th className="py-3 px-4 text-right">จัดการ</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {initialDelegations.length === 0 ? (
                    <tr>
                      <td
                        colSpan={canEdit ? 6 : 5}
                        className="py-10 text-center text-gray-500"
                      >
                        ยังไม่มีรายการมอบอำนาจชั่วคราวในระบบ
                      </td>
                    </tr>
                  ) : (
                    initialDelegations.map((d) => {
                      const st = delegationStatus(d);
                      const scopeLabel =
                        DELEGATION_SCOPE_OPTIONS.find((s) => s.code === d.scope)
                          ?.label || d.scope;
                      return (
                        <tr key={d.id} className="hover:bg-blue-50/20">
                          <td className="py-3 px-4">
                            <div className="font-bold text-[#0D255B]">
                              {d.delegatorName} → {d.delegateeName}
                            </div>
                            {d.reason && (
                              <div className="text-[11px] text-gray-500 mt-0.5">
                                เหตุผล: {d.reason}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-gray-800">
                              {scopeLabel}
                            </div>
                            <div className="text-[11px] text-gray-500">
                              {d.projectCode
                                ? `${d.projectCode} · ${d.projectName}`
                                : "ทุกโครงการที่เกี่ยวข้อง"}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            {d.maxAmount !== null
                              ? `${d.maxAmount.toLocaleString("th-TH")} บ.`
                              : "ไม่จำกัด"}
                          </td>
                          <td className="py-3 px-4 text-[11px] text-gray-600 whitespace-nowrap">
                            {new Date(d.validFrom).toLocaleDateString("th-TH")}{" "}
                            – {new Date(d.validTo).toLocaleDateString("th-TH")}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full border text-[10px] font-semibold",
                                st.cls
                              )}
                            >
                              {st.label}
                            </span>
                          </td>
                          {canEdit && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setToggleDelTarget(d);
                                  setToggleDelReason("");
                                }}
                                className="px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                              >
                                {d.isActive ? "ยกเลิก" : "เปิดใช้"}
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create Delegation Modal */}
      {showDelegateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                สร้างการมอบอำนาจชั่วคราว
              </h3>
              <button
                type="button"
                onClick={() => setShowDelegateModal(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ผู้มอบอำนาจ *
                  </label>
                  <select
                    value={delegatorId}
                    onChange={(e) => setDelegatorId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({userRoleLabel[u.role] || u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ผู้รับมอบอำนาจ *
                  </label>
                  <select
                    value={delegateeId}
                    onChange={(e) => setDelegateeId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    <option value="">-- เลือกผู้รับมอบ --</option>
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({userRoleLabel[u.role] || u.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ขอบเขตการมอบอำนาจ *
                  </label>
                  <select
                    value={delScope}
                    onChange={(e) => setDelScope(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    {DELEGATION_SCOPE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    เฉพาะโครงการ (เว้นว่าง = ทุกโครงการ)
                  </label>
                  <select
                    value={delProjectId}
                    onChange={(e) => setDelProjectId(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    <option value="">ทุกโครงการ</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    วันเริ่มต้น *
                  </label>
                  <input
                    type="date"
                    value={delValidFrom}
                    onChange={(e) => setDelValidFrom(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    วันสิ้นสุด *
                  </label>
                  <input
                    type="date"
                    value={delValidTo}
                    onChange={(e) => setDelValidTo(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    วงเงินสูงสุด (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="ไม่จำกัด"
                    value={delMaxAmount}
                    onChange={(e) => setDelMaxAmount(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการมอบอำนาจ *
                </label>
                <input
                  type="text"
                  placeholder="เช่น ลาพักร้อน / ปฏิบัติงานต่างจังหวัด"
                  value={delReason}
                  onChange={(e) => setDelReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDelegateModal(false)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleCreateDelegation}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] disabled:opacity-60"
              >
                {isPending ? "กำลังบันทึก..." : "ยืนยันการมอบอำนาจ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toggle Delegation Modal */}
      {toggleDelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                {toggleDelTarget.isActive
                  ? "ยกเลิกการมอบอำนาจชั่วคราว"
                  : "เปิดใช้งานการมอบอำนาจอีกครั้ง"}
              </h3>
              <button
                type="button"
                onClick={() => setToggleDelTarget(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <p className="text-gray-600">
                {toggleDelTarget.delegatorName} → {toggleDelTarget.delegateeName}
              </p>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผล *
                </label>
                <input
                  type="text"
                  placeholder="ระบุเหตุผล..."
                  value={toggleDelReason}
                  onChange={(e) => setToggleDelReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToggleDelTarget(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ปิด
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleToggleDelegation}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
              >
                ยืนยัน
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
