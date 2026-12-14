"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Hash,
  RotateCcw,
  Save,
} from "lucide-react";
import { saveNumberingSettingsAction } from "@/app/actions/settings-phase34";
import {
  formatDocumentCodePreview,
  type DocumentNumberingRule,
  type NumberingSettings,
} from "@/lib/settings-phase34-defaults";

interface NumberingSettingsPanelProps {
  initialValue: NumberingSettings;
  canEdit: boolean;
  requireReason: boolean;
}

export function NumberingSettingsPanel({
  initialValue,
  canEdit,
  requireReason,
}: NumberingSettingsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState<NumberingSettings>(initialValue);
  const [form, setForm] = useState<NumberingSettings>(initialValue);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);

  const updateRule = (
    docType: DocumentNumberingRule["docType"],
    patch: Partial<DocumentNumberingRule>
  ) => {
    setForm((prev) => ({
      rules: prev.rules.map((r) =>
        r.docType === docType ? { ...r, ...patch } : r
      ),
    }));
  };

  const handleSave = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขรูปแบบรหัสเอกสาร");
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveNumberingSettingsAction(form, reason);
        setSaved(res.data);
        setForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกรูปแบบรหัสเอกสารอัตโนมัติเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกการตั้งค่าได้"
        );
      }
    });
  };

  return (
    <div className="space-y-4">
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

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2.5">
          <Hash className="w-4 h-4 text-[#075DD8]" />
          <div>
            <h3 className="text-sm font-bold text-[#0D255B]">
              รูปแบบเลขที่เอกสารและรหัสอ้างอิงอัตโนมัติ
            </h3>
            <p className="text-[11px] text-gray-500">
              กำหนด Prefix, รูปแบบปี, จำนวนหลัก และรอบการรีเซ็ตเลขรันของเอกสารทั้ง 7 ชนิด
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
              <tr>
                <th className="py-3 px-4">ประเภทเอกสาร</th>
                <th className="py-3 px-3 w-24">Prefix</th>
                <th className="py-3 px-3 w-20">ตัวคั่น</th>
                <th className="py-3 px-3 w-32">รูปแบบปี</th>
                <th className="py-3 px-3 w-24">จำนวนหลัก</th>
                <th className="py-3 px-3 w-24">เลขถัดไป</th>
                <th className="py-3 px-3 w-28">รอบรีเซ็ต</th>
                <th className="py-3 px-4">ตัวอย่าง Preview</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {form.rules.map((rule) => (
                <tr key={rule.docType} className="hover:bg-blue-50/20">
                  <td className="py-3 px-4 font-bold text-[#0D255B]">
                    {rule.label}
                    <div className="text-[10px] font-mono text-gray-400">
                      {rule.docType}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={rule.prefix}
                      onChange={(e) =>
                        updateRule(rule.docType, {
                          prefix: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono font-bold"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={rule.separator}
                      onChange={(e) =>
                        updateRule(rule.docType, { separator: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-center"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <select
                      disabled={!canEdit}
                      value={rule.yearFormat}
                      onChange={(e) =>
                        updateRule(rule.docType, {
                          yearFormat: e.target
                            .value as DocumentNumberingRule["yearFormat"],
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 bg-white"
                    >
                      <option value="YY_AD">YY ค.ศ. (26)</option>
                      <option value="YYYY_AD">YYYY ค.ศ. (2026)</option>
                      <option value="YY_BE">YY พ.ศ. (69)</option>
                      <option value="NONE">ไม่ใส่ปี</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="number"
                      min={3}
                      max={6}
                      disabled={!canEdit}
                      value={rule.digits}
                      onChange={(e) =>
                        updateRule(rule.docType, {
                          digits: Math.min(6, Math.max(3, Number(e.target.value) || 3)),
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="number"
                      min={1}
                      disabled={!canEdit}
                      value={rule.nextNumber}
                      onChange={(e) =>
                        updateRule(rule.docType, {
                          nextNumber: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <select
                      disabled={!canEdit}
                      value={rule.resetCycle}
                      onChange={(e) =>
                        updateRule(rule.docType, {
                          resetCycle: e.target
                            .value as DocumentNumberingRule["resetCycle"],
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 bg-white"
                    >
                      <option value="YEARLY">ทุกปี</option>
                      <option value="MONTHLY">ทุกเดือน</option>
                      <option value="NEVER">ต่อเนื่อง</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex px-2.5 py-1 rounded-md bg-blue-50 text-[#075DD8] border border-blue-200 font-mono font-bold">
                      {formatDocumentCodePreview(rule)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            placeholder="ระบุเหตุผลการแก้ไขรูปแบบรหัสเอกสาร..."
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
              {isPending ? "กำลังบันทึก..." : "บันทึกรูปแบบรหัส"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
