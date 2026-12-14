"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Lock,
  RotateCcw,
  Save,
  User,
} from "lucide-react";
import {
  saveNotificationPolicyAction,
  saveOwnerPortalPolicyAction,
} from "@/app/actions/settings-phase34";
import { ALL_USER_ROLES } from "@/lib/settings-phase2-defaults";
import type {
  NotificationPolicy,
  OwnerPortalPolicy,
} from "@/lib/settings-phase34-defaults";
import { cn, userRoleLabel } from "@/lib/utils";

interface PortalAlertsPanelProps {
  initialPortal: OwnerPortalPolicy;
  initialNotifications: NotificationPolicy;
  canEdit: boolean;
  requireReason: boolean;
}

export function PortalAlertsPanel({
  initialPortal,
  initialNotifications,
  canEdit,
  requireReason,
}: PortalAlertsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<"portal" | "alerts">("portal");

  const [savedPortal, setSavedPortal] = useState(initialPortal);
  const [portalForm, setPortalForm] = useState(initialPortal);

  const [savedNotif, setSavedNotif] = useState(initialNotifications);
  const [notifForm, setNotifForm] = useState(initialNotifications);

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isDirty =
    subTab === "portal"
      ? JSON.stringify(portalForm) !== JSON.stringify(savedPortal)
      : JSON.stringify(notifForm) !== JSON.stringify(savedNotif);

  const toggleRoleInList = (
    field: "notifyRolesOnBudgetAlert" | "notifyRolesOnNcrAlert",
    role: string
  ) => {
    if (!canEdit) return;
    setNotifForm((prev) => {
      const exists = prev[field].includes(role);
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((r) => r !== role)
          : [...prev[field], role],
      };
    });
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
        if (subTab === "portal") {
          const res = await saveOwnerPortalPolicyAction(portalForm, reason);
          setSavedPortal(res.data);
          setPortalForm(res.data);
          setSuccessMsg("บันทึกนโยบายพอร์ทัลเจ้าของโครงการเรียบร้อยแล้ว");
        } else {
          const res = await saveNotificationPolicyAction(notifForm, reason);
          setSavedNotif(res.data);
          setNotifForm(res.data);
          setSuccessMsg("บันทึกกฎการแจ้งเตือนอัตโนมัติเรียบร้อยแล้ว");
        }
        setReason("");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกการตั้งค่าได้"
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center gap-2 flex-wrap text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSubTab("portal")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "portal"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <User className="w-3.5 h-3.5" />
          พอร์ทัลเจ้าของโครงการ (Owner Portal)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("alerts")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "alerts"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <Bell className="w-3.5 h-3.5" />
          กฎการแจ้งเตือนอัตโนมัติ (Alerts)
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

      {subTab === "portal" && (
        <div className="space-y-4 text-xs">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0D255B]">
              ส่วนประกอบที่แสดงบนพอร์ทัลเจ้าของโครงการ (/owner)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: "showQcProgress" as const, label: "แสดงความก้าวหน้าผ่าน QC (%)" },
                { key: "showDeliverySchedule" as const, label: "แสดงกำหนดเป้าหมายส่งมอบโครงการ" },
                { key: "showPublishedDocuments" as const, label: "แสดงรายการเอกสารที่เผยแพร่แล้ว" },
                { key: "showPublishedPhotos" as const, label: "แสดงภาพความก้าวหน้าล่าสุด" },
                { key: "showBillingPeriods" as const, label: "แสดงงวดเรียกเก็บและการชำระเงิน" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 p-3.5 cursor-pointer hover:bg-gray-50"
                >
                  <span className="font-semibold text-[#0D255B]">
                    {item.label}
                  </span>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={portalForm[item.key]}
                    onChange={(e) =>
                      setPortalForm({
                        ...portalForm,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#075DD8]"
                  />
                </label>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ข้อความแจ้งสถานะด้านบนของ Owner Portal
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={portalForm.welcomeMessage}
                onChange={(e) =>
                  setPortalForm({
                    ...portalForm,
                    welcomeMessage: e.target.value,
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0D255B] flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              มาตรการป้องกันข้อมูลลับลูกค้า (Information Boundary)
            </h3>
            {[
              { key: "hideInternalCostsAndProfit" as const, label: "ซ่อนต้นทุนภายใน ราคาทุน และกำไรโครงการจาก Owner เสมอ" },
              { key: "hideDraftDocuments" as const, label: "ซ่อนเอกสารฉบับร่าง (Draft) และไฟล์ปฏิบัติงานภายใน" },
              { key: "hideDriverPhoneNumbers" as const, label: "ซ่อนเบอร์ติดต่อคนขับรถและผู้รับเหมาช่วง" },
              { key: "requireApprovalBeforePublish" as const, label: "บังคับอนุมัติการเผยแพร่ (Publish) ก่อนแสดงให้ลูกค้า" },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-2.5 cursor-pointer"
              >
                <span className="font-medium text-gray-800">{item.label}</span>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={portalForm[item.key]}
                  onChange={(e) =>
                    setPortalForm({
                      ...portalForm,
                      [item.key]: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {subTab === "alerts" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0D255B]">
            เกณฑ์การแจ้งเตือนเหตุการณ์อัตโนมัติ (System Alerts)
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                แจ้งเตือนเมื่อเบิกจ่ายงบประมาณถึง (%)
              </label>
              <input
                type="number"
                min={50}
                max={100}
                disabled={!canEdit}
                value={notifForm.budgetWarningThresholdPct}
                onChange={(e) =>
                  setNotifForm({
                    ...notifForm,
                    budgetWarningThresholdPct: Math.min(
                      100,
                      Math.max(50, Number(e.target.value) || 85)
                    ),
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                แจ้งเตือน NCR ใกล้ครบกำหนดล่วงหน้า (วัน)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={!canEdit}
                value={notifForm.ncrDueSoonDays}
                onChange={(e) =>
                  setNotifForm({
                    ...notifForm,
                    ncrDueSoonDays: Math.max(1, Number(e.target.value) || 3),
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
            {[
              { key: "billingOverdueReminder" as const, label: "แจ้งเตือนงวดเรียกเก็บเกินกำหนดชำระ" },
              { key: "notifyOnTransportArrival" as const, label: "แจ้งเตือนเมื่อรถขนส่งถึงหน้างาน (TR Arrived)" },
              { key: "notifyOnApprovalPending" as const, label: "แจ้งเตือนเมื่อมีคำขอรออนุมัติใหม่" },
              { key: "notifyOnQcResult" as const, label: "แจ้งเตือนเมื่อมีการตัดสินผลตรวจ QC / NCR" },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-2.5 cursor-pointer"
              >
                <span className="font-medium text-gray-800">{item.label}</span>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={notifForm[item.key]}
                  onChange={(e) =>
                    setNotifForm({
                      ...notifForm,
                      [item.key]: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#075DD8]"
                />
              </label>
            ))}
          </div>

          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div>
              <div className="font-semibold text-gray-700 mb-1.5">
                ผู้รับแจ้งเตือนเมื่องบประมาณเกินเกณฑ์
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_USER_ROLES.map((role) => {
                  const selected =
                    notifForm.notifyRolesOnBudgetAlert.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        toggleRoleInList("notifyRolesOnBudgetAlert", role)
                      }
                      className={cn(
                        "px-2.5 py-1 rounded-lg border text-[11px] font-semibold",
                        selected
                          ? "bg-[#EDF4FF] border-[#075DD8] text-[#075DD8]"
                          : "bg-white border-gray-200 text-gray-500"
                      )}
                    >
                      {userRoleLabel[role] || role}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="font-semibold text-gray-700 mb-1.5">
                ผู้รับแจ้งเตือน NCR ใกล้ครบกำหนด
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_USER_ROLES.map((role) => {
                  const selected = notifForm.notifyRolesOnNcrAlert.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      disabled={!canEdit}
                      onClick={() =>
                        toggleRoleInList("notifyRolesOnNcrAlert", role)
                      }
                      className={cn(
                        "px-2.5 py-1 rounded-lg border text-[11px] font-semibold",
                        selected
                          ? "bg-[#EDF4FF] border-[#075DD8] text-[#075DD8]"
                          : "bg-white border-gray-200 text-gray-500"
                      )}
                    >
                      {userRoleLabel[role] || role}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            placeholder="ระบุเหตุผลการแก้ไข..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPortalForm(savedPortal);
                setNotifForm(savedNotif);
                setReason("");
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              <Save className="w-3.5 h-3.5" />
              {isPending ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
