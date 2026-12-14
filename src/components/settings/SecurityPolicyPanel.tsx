"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
} from "lucide-react";
import { saveSecurityPolicyAction } from "@/app/actions/settings-phase34";
import type { SecurityPolicy } from "@/lib/settings-phase34-defaults";

interface SecurityPolicyPanelProps {
  initialValue: SecurityPolicy;
  canEdit: boolean;
  requireReason: boolean;
}

export function SecurityPolicyPanel({
  initialValue,
  canEdit,
  requireReason,
}: SecurityPolicyPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(initialValue);
  const [form, setForm] = useState(initialValue);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);

  const handleSave = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขนโยบายความปลอดภัย");
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveSecurityPolicyAction(form, reason);
        setSaved(res.data);
        setForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกนโยบายความปลอดภัยระบบเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกนโยบายได้"
        );
      }
    });
  };

  return (
    <div className="space-y-4 text-xs">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#075DD8]" />
          <h3 className="text-sm font-bold text-[#0D255B]">
            นโยบายรหัสผ่านและเซสชัน (Password &amp; Session Policy)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ความยาวรหัสผ่านขั้นต่ำ (ตัวอักษร)
            </label>
            <input
              type="number"
              min={6}
              max={32}
              disabled={!canEdit}
              value={form.minPasswordLength}
              onChange={(e) =>
                setForm({
                  ...form,
                  minPasswordLength: Math.min(
                    32,
                    Math.max(6, Number(e.target.value) || 8)
                  ),
                })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              อายุ Session (ชั่วโมง)
            </label>
            <input
              type="number"
              min={1}
              max={720}
              disabled={!canEdit}
              value={form.sessionTimeoutHours}
              onChange={(e) =>
                setForm({
                  ...form,
                  sessionTimeoutHours: Math.max(
                    1,
                    Number(e.target.value) || 24
                  ),
                })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ล็อกอินผิดสูงสุดก่อนล็อก (ครั้ง)
            </label>
            <input
              type="number"
              min={3}
              max={20}
              disabled={!canEdit}
              value={form.maxFailedLoginAttempts}
              onChange={(e) =>
                setForm({
                  ...form,
                  maxFailedLoginAttempts: Math.max(
                    3,
                    Number(e.target.value) || 5
                  ),
                })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ระยะเวลาล็อกชั่วคราว (นาที)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              disabled={!canEdit}
              value={form.lockoutMinutes}
              onChange={(e) =>
                setForm({
                  ...form,
                  lockoutMinutes: Math.max(1, Number(e.target.value) || 15),
                })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-gray-100">
          <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0D255B]">
                บังคับใช้ตัวอักษรพิมพ์ใหญ่และตัวเลขในรหัสผ่านใหม่
              </div>
              <div className="text-[11px] text-gray-500">
                เพิ่มความแข็งแรงของบัญชีผู้ใช้ทุกระดับ
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.requireUppercaseAndNumber}
              onChange={(e) =>
                setForm({
                  ...form,
                  requireUppercaseAndNumber: e.target.checked,
                })
              }
              className="mt-0.5 h-4 w-4 accent-[#075DD8]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0D255B] flex items-center gap-1.5">
                <span>อนุญาต Shorthand Login (พิมพ์ชื่อย่อเช่น admin, pm แทนอีเมลเต็ม)</span>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-[11px] text-gray-500">
                แนะนำให้ปิดตัวเลือกนี้เมื่อขึ้นระบบ Production จริงเพื่อบังคับใช้อีเมลเต็มในการเข้าสู่ระบบ
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.allowShorthandLogin}
              onChange={(e) =>
                setForm({ ...form, allowShorthandLogin: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-[#075DD8]"
            />
          </label>

          <label className="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
            <div>
              <div className="font-bold text-[#0D255B]">
                บังคับระบุเหตุผลเมื่อเปลี่ยนแปลงการตั้งค่าความปลอดภัยและสิทธิ์
              </div>
              <div className="text-[11px] text-gray-500">
                บันทึกเหตุผลลง Activity Log เพื่อใช้ตรวจสอบย้อนหลัง
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={form.requireReasonForSensitiveChanges}
              onChange={(e) =>
                setForm({
                  ...form,
                  requireReasonForSensitiveChanges: e.target.checked,
                })
              }
              className="mt-0.5 h-4 w-4 accent-[#075DD8]"
            />
          </label>
        </div>
      </div>

      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            placeholder="ระบุเหตุผลการแก้ไขนโยบายความปลอดภัย..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForm(saved)}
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
              {isPending ? "กำลังบันทึก..." : "บันทึกนโยบายความปลอดภัย"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
