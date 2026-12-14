"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  HeartPulse,
  Megaphone,
  RotateCcw,
  Save,
  Upload,
} from "lucide-react";
import {
  importSettingsConfigAction,
  saveMaintenancePolicyAction,
} from "@/app/actions/settings-phase34";
import type {
  MaintenancePolicy,
  SystemHealthStats,
} from "@/lib/settings-phase34-defaults";
import { cn } from "@/lib/utils";

interface SystemHealthPanelProps {
  health: SystemHealthStats;
  initialMaintenance: MaintenancePolicy;
  canEdit: boolean;
  requireReason: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SystemHealthPanel({
  health,
  initialMaintenance,
  canEdit,
  requireReason,
}: SystemHealthPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [savedMaint, setSavedMaint] = useState(initialMaintenance);
  const [maintForm, setMaintForm] = useState(initialMaintenance);
  const [reason, setReason] = useState("");

  const [importJson, setImportJson] = useState("");
  const [importReason, setImportReason] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isMaintDirty =
    JSON.stringify(maintForm) !== JSON.stringify(savedMaint);

  const handleSaveMaint = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขประกาศระบบ");
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveMaintenancePolicyAction(maintForm, reason);
        setSavedMaint(res.data);
        setMaintForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกประกาศระบบและโหมดบำรุงรักษาเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกการตั้งค่าได้"
        );
      }
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportJson(text);
  };

  const handleRunImport = () => {
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        const res = await importSettingsConfigAction(importJson, importReason);
        setImportJson("");
        setImportReason("");
        setSuccessMsg(
          `นำเข้าการตั้งค่าสำเร็จ (Settings ${res.settingsCount}, Menus ${res.menusCount}, Master Data ${res.masterCount})`
        );
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถนำเข้าไฟล์ Backup ได้"
        );
      }
    });
  };

  return (
    <div className="space-y-5 text-xs">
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

      {/* 1. System Health Dashboard */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold text-[#0D255B] flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#075DD8]" />
            สถานะฐานข้อมูลและทรัพยากรระบบ (System Health)
          </h3>
          <span
            className={cn(
              "px-2.5 py-0.5 rounded-full border font-semibold text-[11px]",
              health.dbStatus === "OK"
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-rose-50 text-rose-700 border-rose-200"
            )}
          >
            PostgreSQL: {health.dbStatus} ({health.dbLatencyMs} ms)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "ผู้ใช้ทั้งหมด / เปิดใช้", val: `${health.counts.users} / ${health.counts.activeUsers}` },
            { label: "โครงการในระบบ", val: health.counts.projects.toLocaleString("th-TH") },
            { label: "ชุดงาน / งาน WBS", val: `${health.counts.workPackages} / ${health.counts.tasks}` },
            { label: "บันทึก Activity Logs", val: health.counts.auditLogs.toLocaleString("th-TH") },
            { label: "ไฟล์หลักฐานใน DB", val: health.counts.evidenceFiles.toLocaleString("th-TH") },
            { label: "System Settings Keys", val: health.counts.systemSettings.toLocaleString("th-TH") },
            { label: `ไฟล์ใน ${health.storage.directory}`, val: `${health.storage.fileCount} ไฟล์` },
            { label: "พื้นที่จัดเก็บไฟล์ใช้ไป", val: formatBytes(health.storage.totalBytes) },
          ].map((stat, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5"
            >
              <div className="text-[11px] text-gray-500">{stat.label}</div>
              <div className="text-lg font-extrabold text-[#0D255B] mt-1">
                {stat.val}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. System Announcement & Maintenance Mode */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#075DD8]" />
          <h3 className="text-sm font-bold text-[#0D255B]">
            แถบประกาศแจ้งเตือนทั่วระบบ และโหมดปิดปรับปรุง (Maintenance Mode)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8 space-y-3">
            <label className="flex items-center gap-2 font-semibold text-[#0D255B] cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={maintForm.bannerEnabled}
                onChange={(e) =>
                  setMaintForm({
                    ...maintForm,
                    bannerEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#075DD8]"
              />
              แสดงแถบประกาศด้านบนทุกหน้าจอในระบบ
            </label>
            <input
              type="text"
              disabled={!canEdit}
              placeholder="เช่น ระบบจะปิดปรับปรุงชั่วคราววันอาทิตย์ 22:00 - 23:00 น."
              value={maintForm.bannerMessage}
              onChange={(e) =>
                setMaintForm({ ...maintForm, bannerMessage: e.target.value })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block font-semibold text-gray-700 mb-1.5">
              สีระดับข้อความประกาศ
            </label>
            <select
              disabled={!canEdit}
              value={maintForm.bannerTone}
              onChange={(e) =>
                setMaintForm({
                  ...maintForm,
                  bannerTone: e.target.value as MaintenancePolicy["bannerTone"],
                })
              }
              className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
            >
              <option value="info">ข้อมูลทั่วไป (ฟ้า)</option>
              <option value="warning">แจ้งเตือน (เหลือง)</option>
              <option value="danger">เร่งด่วน (แดง)</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 space-y-3">
          <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={maintForm.maintenanceMode}
              onChange={(e) =>
                setMaintForm({
                  ...maintForm,
                  maintenanceMode: e.target.checked,
                })
              }
              className="mt-0.5 h-4 w-4 accent-amber-600"
            />
            <div>
              <div className="font-bold text-amber-900">
                เปิดโหมดปิดปรับปรุงระบบ (Maintenance Mode)
              </div>
              <div className="text-[11px] text-amber-800">
                ผู้ใช้งานทั่วไปจะเห็นหน้าแจ้งปรับปรุงระบบชั่วคราว มีเพียง SYSTEM_ADMIN เท่านั้นที่ยังเข้าใช้งานได้
              </div>
            </div>
          </label>
          <input
            type="text"
            disabled={!canEdit}
            value={maintForm.maintenanceMessage}
            onChange={(e) =>
              setMaintForm({
                ...maintForm,
                maintenanceMessage: e.target.value,
              })
            }
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
      </section>

      {/* 3. Export / Import Backup */}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-sm font-bold text-[#0D255B] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#075DD8]" />
              สำรองและนำเข้าการตั้งค่าระบบ (Config Backup &amp; Restore)
            </h3>
            <p className="text-[11px] text-gray-500 mt-0.5">
              ส่งออกหรือกู้คืน SystemSetting, MenuConfig และ MasterDataItem เป็นไฟล์ JSON (API Keys จะถูกปกปิดอัตโนมัติ)
            </p>
          </div>
          {canEdit && (
            <a
              href="/api/settings/config-backup"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0]"
            >
              <Download className="w-3.5 h-3.5" />
              ดาวน์โหลด Backup JSON
            </a>
          )}
        </div>

        {canEdit && (
          <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3">
            <div className="font-bold text-[#0D255B] flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-[#075DD8]" />
              นำเข้าการตั้งค่าจากไฟล์ Backup JSON
            </div>
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="block text-xs text-gray-600"
            />
            <textarea
              rows={4}
              placeholder="หรือวางเนื้อหา JSON จากไฟล์ Backup ที่นี่..."
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-[11px] bg-white"
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="ระบุเหตุผลการ Restore การตั้งค่า *"
                value={importReason}
                onChange={(e) => setImportReason(e.target.value)}
                className="flex-1 rounded-lg border border-gray-300 px-3 py-2 bg-white"
              />
              <button
                type="button"
                disabled={isPending || !importJson.trim()}
                onClick={handleRunImport}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-50"
              >
                {isPending ? "กำลังนำเข้า..." : "ยืนยัน Restore การตั้งค่า"}
              </button>
            </div>
          </div>
        )}
      </section>

      {canEdit && isMaintDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            placeholder="ระบุเหตุผลการแก้ไขประกาศระบบ..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMaintForm(savedMaint)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSaveMaint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              <Save className="w-3.5 h-3.5" />
              {isPending ? "กำลังบันทึก..." : "บันทึกประกาศระบบ"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
