"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Globe2,
  Palette,
  RotateCcw,
  Save,
  AlertCircle,
} from "lucide-react";
import { updateOrganizationSettingsAction } from "@/app/actions/settings";
import {
  WORKING_DAY_OPTIONS,
  type OrganizationSettings,
} from "@/lib/settings-defaults";
import { cn } from "@/lib/utils";

interface GeneralSettingsPanelProps {
  initialValue: OrganizationSettings;
  canEdit: boolean;
  requireReason: boolean;
}

export function GeneralSettingsPanel({
  initialValue,
  canEdit,
  requireReason,
}: GeneralSettingsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [savedValue, setSavedValue] = useState<OrganizationSettings>(initialValue);
  const [form, setForm] = useState<OrganizationSettings>(initialValue);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(savedValue);

  const toggleWorkingDay = (
    day: OrganizationSettings["workingDays"][number]
  ) => {
    if (!canEdit) return;
    setForm((prev) => {
      const exists = prev.workingDays.includes(day);
      if (exists && prev.workingDays.length === 1) return prev;
      const next = exists
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day];
      return { ...prev, workingDays: next };
    });
  };

  const handleReset = () => {
    setForm(savedValue);
    setReason("");
    setError(null);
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
        const res = await updateOrganizationSettingsAction(form, reason);
        setSavedValue(res.data);
        setForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกข้อมูลองค์กรและอัตลักษณ์ระบบเรียบร้อยแล้ว");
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

      {/* 1. Company Information */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2.5">
          <Building2 className="w-4 h-4 text-[#075DD8]" />
          <div>
            <h3 className="text-sm font-bold text-[#0D255B]">
              ข้อมูลองค์กร (Organization Profile)
            </h3>
            <p className="text-[11px] text-gray-500">
              ใช้สำหรับหัวเอกสารรายงาน ใบเบิกวัสดุ และข้อมูลติดต่อบนพอร์ทัลเจ้าของ
            </p>
          </div>
        </div>
        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ชื่อบริษัท (ภาษาไทย) *
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.companyNameTh}
              onChange={(e) =>
                setForm({ ...form, companyNameTh: e.target.value })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ชื่อบริษัท (ภาษาอังกฤษ)
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.companyNameEn}
              onChange={(e) =>
                setForm({ ...form, companyNameEn: e.target.value })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              เลขประจำตัวผู้เสียภาษี
            </label>
            <input
              type="text"
              disabled={!canEdit}
              placeholder="เช่น 0105560000000"
              value={form.taxId}
              onChange={(e) => setForm({ ...form, taxId: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              เบอร์โทรศัพท์กลาง
            </label>
            <input
              type="text"
              disabled={!canEdit}
              placeholder="เช่น 02-000-0000"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              อีเมลติดต่อกลาง
            </label>
            <input
              type="email"
              disabled={!canEdit}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
          <div>
            <label className="block font-semibold text-gray-700 mb-1.5">
              ที่อยู่สำนักงานใหญ่
            </label>
            <input
              type="text"
              disabled={!canEdit}
              placeholder="ระบุที่อยู่สำนักงานใหญ่"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
            />
          </div>
        </div>
      </section>

      {/* 2. System Branding + Live Sidebar Preview */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2.5">
          <Palette className="w-4 h-4 text-[#075DD8]" />
          <div>
            <h3 className="text-sm font-bold text-[#0D255B]">
              อัตลักษณ์และชื่อระบบ (Branding)
            </h3>
            <p className="text-[11px] text-gray-500">
              แสดงผลจริงบนแถบเมนูด้านซ้าย (Sidebar) และส่วนหัวของระบบ
            </p>
          </div>
        </div>
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ชื่อย่อบน Sidebar *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.systemName}
                onChange={(e) =>
                  setForm({ ...form, systemName: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ชื่อเต็มระบบ *
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.systemFullName}
                onChange={(e) =>
                  setForm({ ...form, systemFullName: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-gray-700 mb-1.5">
                ข้อความแท็กไลน์ใต้โลโก้ (Tagline)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-gray-700 mb-1.5">
                URL โลโก้แบบกำหนดเอง (เว้นว่างเพื่อใช้โลโก้ PCC มาตรฐาน)
              </label>
              <input
                type="text"
                disabled={!canEdit}
                placeholder="/assets/logo.svg หรือ https://..."
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[#DCE7F7] bg-[#F6F8FC] p-4 h-full flex flex-col justify-between">
              <div className="text-[11px] font-semibold text-[#596780] mb-3">
                ตัวอย่างการแสดงผลบน Sidebar จริง
              </div>
              <div className="rounded-xl bg-white border border-gray-200 p-4 flex items-center gap-3 shadow-xs">
                {form.logoUrl.trim() ? (
                  <img
                    src={form.logoUrl.trim()}
                    alt={form.systemName}
                    className="w-11 h-11 object-contain rounded-lg"
                  />
                ) : (
                  <div className="w-[44px] h-[44px] flex-shrink-0 flex items-center justify-center">
                    <svg
                      viewBox="20 10 50 55"
                      className="w-[42px] h-[42px]"
                      fill="none"
                      stroke="#1673FF"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M29 47V32l22-14" />
                      <path d="M40 55V38l17-11" />
                      <path d="M51 58V46l11-7" />
                    </svg>
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[#0D255B] font-extrabold text-[22px] tracking-tight leading-none truncate">
                    {form.systemName || "PCC"}
                  </div>
                  <div className="text-[#596780] font-bold text-[8.5px] tracking-[0.14em] mt-1.5 leading-none uppercase truncate">
                    {form.tagline || "PROJECT MANAGEMENT"}
                  </div>
                </div>
              </div>
              <div className="mt-3 text-[11px] text-gray-500">
                ชื่อระบบเต็ม:{" "}
                <span className="font-semibold text-[#0D255B]">
                  {form.systemFullName || "PCC PMS 2026"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Locale & Working Calendar */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2.5">
          <Globe2 className="w-4 h-4 text-[#075DD8]" />
          <div>
            <h3 className="text-sm font-bold text-[#0D255B]">
              ภูมิภาค รูปแบบแสดงผล และวันทำงานมาตรฐาน
            </h3>
            <p className="text-[11px] text-gray-500">
              ค่าเริ่มต้นที่ใช้แสดงวันที่ งบประมาณ และคำนวณวันทำงานในแผนงาน
            </p>
          </div>
        </div>
        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                เขตเวลา (Timezone)
              </label>
              <select
                disabled={!canEdit}
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              >
                <option value="Asia/Bangkok">Asia/Bangkok (UTC+7)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                รูปแบบปีปฏิทิน
              </label>
              <select
                disabled={!canEdit}
                value={form.calendarEra}
                onChange={(e) =>
                  setForm({
                    ...form,
                    calendarEra: e.target.value === "AD" ? "AD" : "BE",
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              >
                <option value="BE">พ.ศ. (พุทธศักราช)</option>
                <option value="AD">ค.ศ. (คริสต์ศักราช)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                สกุลเงินหลัก
              </label>
              <select
                disabled={!canEdit}
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              >
                <option value="THB">THB (บาท)</option>
                <option value="USD">USD (ดอลลาร์สหรัฐ)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                หน่วยแสดงงบประมาณ
              </label>
              <select
                disabled={!canEdit}
                value={form.budgetDisplayUnit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    budgetDisplayUnit:
                      e.target.value === "BAHT" ? "BAHT" : "MILLION",
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white focus:border-[#075DD8] focus:outline-none disabled:bg-gray-50"
              >
                <option value="MILLION">ล้านบาท (ลบ.)</option>
                <option value="BAHT">บาทเต็ม (฿)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-gray-700 mb-2">
              วันทำงานมาตรฐานขององค์กร ({form.workingDays.length} วัน/สัปดาห์)
            </label>
            <div className="flex flex-wrap gap-2">
              {WORKING_DAY_OPTIONS.map((day) => {
                const active = form.workingDays.includes(day.code);
                return (
                  <button
                    key={day.code}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleWorkingDay(day.code)}
                    className={cn(
                      "px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition",
                      active
                        ? "bg-[#EDF4FF] border-[#075DD8] text-[#075DD8]"
                        : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50",
                      !canEdit && "opacity-70 cursor-not-allowed"
                    )}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Save Bar */}
      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
              มีการแก้ไขที่ยังไม่บันทึก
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
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              disabled={isPending}
              onClick={handleReset}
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
              {isPending ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
