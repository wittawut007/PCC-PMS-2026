"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  GitBranch,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  saveNcrPolicyAction,
  saveWorkflowTemplateAction,
} from "@/app/actions/settings-phase34";
import type {
  HandoverTemplateItem,
  NcrPolicy,
  QcChecklistStepItem,
  WbsStepItem,
  WorkflowTemplateRecord,
} from "@/lib/settings-phase34-defaults";
import { cn, workTypeLabel } from "@/lib/utils";

interface WorkflowTemplatesPanelProps {
  templates: WorkflowTemplateRecord[];
  initialNcrPolicy: NcrPolicy;
  canEdit: boolean;
  requireReason: boolean;
}

const WORK_TYPES = ["F", "RW", "RWF", "PT"] as const;

export function WorkflowTemplatesPanel({
  templates,
  initialNcrPolicy,
  canEdit,
  requireReason,
}: WorkflowTemplatesPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<"wbs" | "qc" | "handover" | "ncr">("wbs");
  const [selectedWorkType, setSelectedWorkType] = useState<(typeof WORK_TYPES)[number]>("F");

  const activeWbsTemplate = useMemo(
    () =>
      templates.find(
        (t) => t.kind === "WBS" && t.workType === selectedWorkType && t.isActive
      ) || templates.find((t) => t.kind === "WBS" && t.workType === selectedWorkType),
    [templates, selectedWorkType]
  );

  const activeQcTemplate = useMemo(
    () =>
      templates.find(
        (t) =>
          t.kind === "QC_CHECKLIST" &&
          t.workType === selectedWorkType &&
          t.isActive
      ),
    [templates, selectedWorkType]
  );

  const activeHandoverTemplate = useMemo(
    () => templates.find((t) => t.kind === "HANDOVER" && t.isActive),
    [templates]
  );

  // WBS draft state keyed on switch
  const [wbsVersion, setWbsVersion] = useState(activeWbsTemplate?.version || "1.0");
  const [wbsSteps, setWbsSteps] = useState<WbsStepItem[]>(
    (activeWbsTemplate?.items as WbsStepItem[]) || []
  );
  const [wbsCreateNewVersion, setWbsCreateNewVersion] = useState(false);

  // QC Checklist state
  const [qcVersion, setQcVersion] = useState(activeQcTemplate?.version || "1.0");
  const [qcItems, setQcItems] = useState<QcChecklistStepItem[]>(
    (activeQcTemplate?.items as QcChecklistStepItem[]) || []
  );

  // Handover state
  const [handoverVersion, setHandoverVersion] = useState(
    activeHandoverTemplate?.version || "1.0"
  );
  const [handoverItems, setHandoverItems] = useState<HandoverTemplateItem[]>(
    (activeHandoverTemplate?.items as HandoverTemplateItem[]) || []
  );

  // NCR Policy state
  const [savedNcr, setSavedNcr] = useState<NcrPolicy>(initialNcrPolicy);
  const [ncrForm, setNcrForm] = useState<NcrPolicy>(initialNcrPolicy);

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSelectWorkType = (wt: (typeof WORK_TYPES)[number]) => {
    setSelectedWorkType(wt);
    const wbs = templates.find((t) => t.kind === "WBS" && t.workType === wt && t.isActive);
    setWbsVersion(wbs?.version || "1.0");
    setWbsSteps((wbs?.items as WbsStepItem[]) || []);
    const qc = templates.find(
      (t) => t.kind === "QC_CHECKLIST" && t.workType === wt && t.isActive
    );
    setQcVersion(qc?.version || "1.0");
    setQcItems((qc?.items as QcChecklistStepItem[]) || []);
    setError(null);
    setSuccessMsg(null);
  };

  const handleSaveWbs = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขแม่แบบ Workflow ตามนโยบายระบบ");
      return;
    }
    startTransition(async () => {
      try {
        await saveWorkflowTemplateAction(
          {
            id: activeWbsTemplate?.id,
            kind: "WBS",
            workType: selectedWorkType,
            code: activeWbsTemplate?.code || `WBS-${selectedWorkType}`,
            name:
              activeWbsTemplate?.name ||
              `แม่แบบ WBS มาตรฐาน (${selectedWorkType})`,
            version: wbsVersion,
            items: wbsSteps,
            createNewVersion: wbsCreateNewVersion,
          },
          reason
        );
        setReason("");
        setWbsCreateNewVersion(false);
        setSuccessMsg(
          `บันทึกแม่แบบ WBS (${selectedWorkType}) เวอร์ชัน ${wbsVersion} เรียบร้อยแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกแม่แบบ WBS ได้");
      }
    });
  };

  const handleSaveQc = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขแม่แบบ QC Checklist");
      return;
    }
    startTransition(async () => {
      try {
        await saveWorkflowTemplateAction(
          {
            id: activeQcTemplate?.id,
            kind: "QC_CHECKLIST",
            workType: selectedWorkType,
            code: activeQcTemplate?.code || `QC-${selectedWorkType}`,
            name:
              activeQcTemplate?.name ||
              `แม่แบบจุดตรวจ QC (${selectedWorkType})`,
            version: qcVersion,
            items: qcItems,
            createNewVersion: false,
          },
          reason
        );
        setReason("");
        setSuccessMsg(
          `บันทึกแม่แบบ QC Checklist (${selectedWorkType}) เรียบร้อยแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึก QC Checklist ได้");
      }
    });
  };

  const handleSaveHandover = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขแม่แบบส่งมอบโครงการ");
      return;
    }
    const normalized = handoverItems.map((it, idx) => ({
      ...it,
      sortOrder: idx + 1,
    }));
    startTransition(async () => {
      try {
        await saveWorkflowTemplateAction(
          {
            id: activeHandoverTemplate?.id,
            kind: "HANDOVER",
            workType: null,
            code: activeHandoverTemplate?.code || "HANDOVER-STD",
            name:
              activeHandoverTemplate?.name ||
              "แม่แบบรายการส่งมอบโครงการมาตรฐาน",
            version: handoverVersion,
            items: normalized,
            createNewVersion: false,
          },
          reason
        );
        setHandoverItems(normalized);
        setReason("");
        setSuccessMsg("บันทึกแม่แบบรายการส่งมอบโครงการเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกแม่แบบส่งมอบได้"
        );
      }
    });
  };

  const handleSaveNcr = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขเกณฑ์ NCR");
      return;
    }
    startTransition(async () => {
      try {
        const res = await saveNcrPolicyAction(ncrForm, reason);
        setSavedNcr(res.data);
        setNcrForm(res.data);
        setReason("");
        setSuccessMsg("บันทึกเกณฑ์ NCR และ SLA เรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกเกณฑ์ NCR ได้");
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center gap-1 flex-wrap text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSubTab("wbs")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "wbs"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <GitBranch className="w-3.5 h-3.5" />
          แม่แบบ WBS ({selectedWorkType})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("qc")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "qc"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          แม่แบบ QC Checklist
        </button>
        <button
          type="button"
          onClick={() => setSubTab("handover")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "handover"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          แม่แบบส่งมอบ ({handoverItems.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ncr")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "ncr"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          เกณฑ์ NCR &amp; SLA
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

      {/* WorkType selector for WBS & QC */}
      {(subTab === "wbs" || subTab === "qc") && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {WORK_TYPES.map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => handleSelectWorkType(wt)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold border transition",
                  selectedWorkType === wt
                    ? "bg-[#075DD8] text-white border-[#075DD8]"
                    : "bg-white text-[#0D255B] border-gray-200 hover:bg-blue-50"
                )}
              >
                {wt} · {workTypeLabel[wt]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-gray-500">เวอร์ชัน:</span>
            <input
              type="text"
              disabled={!canEdit}
              value={subTab === "wbs" ? wbsVersion : qcVersion}
              onChange={(e) =>
                subTab === "wbs"
                  ? setWbsVersion(e.target.value)
                  : setQcVersion(e.target.value)
              }
              className="w-20 rounded-lg border border-gray-300 px-2.5 py-1 font-mono font-bold text-[#0D255B]"
            />
          </div>
        </div>
      )}

      {/* WBS Editor */}
      {subTab === "wbs" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50/70 flex items-center justify-between text-xs">
              <span className="font-bold text-[#0D255B]">
                ขั้นตอน WBS มาตรฐาน ({wbsSteps.length} ขั้นตอน)
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    setWbsSteps((prev) => [
                      ...prev,
                      {
                        code: `${selectedWorkType}-${String(prev.length + 1).padStart(2, "0")}`,
                        title: "ขั้นตอนใหม่",
                        type: "Task",
                        duration: 1,
                        predecessor: prev[prev.length - 1]?.code || "",
                        responsible: "วิศวกรโครงการ",
                        criteria: "",
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075DD8] text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  เพิ่มขั้นตอน
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-3 w-20">ลำดับ</th>
                    <th className="py-2.5 px-3 w-28">รหัส</th>
                    <th className="py-2.5 px-3 min-w-[220px]">ชื่อขั้นตอน</th>
                    <th className="py-2.5 px-3 w-32">ประเภท</th>
                    <th className="py-2.5 px-3 w-20">วัน</th>
                    <th className="py-2.5 px-3 w-28">ก่อนหน้า</th>
                    {canEdit && <th className="py-2.5 px-3 w-12"></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {wbsSteps.map((step, idx) => (
                    <tr key={`${step.code}-${idx}`} className="hover:bg-blue-50/20">
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!canEdit || idx === 0}
                            onClick={() =>
                              setWbsSteps((prev) => {
                                const c = [...prev];
                                const [m] = c.splice(idx, 1);
                                c.splice(idx - 1, 0, m);
                                return c;
                              })
                            }
                            className="p-1 rounded border border-gray-200 bg-white disabled:opacity-40"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={!canEdit || idx === wbsSteps.length - 1}
                            onClick={() =>
                              setWbsSteps((prev) => {
                                const c = [...prev];
                                const [m] = c.splice(idx, 1);
                                c.splice(idx + 1, 0, m);
                                return c;
                              })
                            }
                            className="p-1 rounded border border-gray-200 bg-white disabled:opacity-40"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={step.code}
                          onChange={(e) =>
                            setWbsSteps((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, code: e.target.value } : s
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 font-mono"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={step.title}
                          onChange={(e) =>
                            setWbsSteps((prev) =>
                              prev.map((s, i) =>
                                i === idx ? { ...s, title: e.target.value } : s
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          disabled={!canEdit}
                          value={step.type}
                          onChange={(e) =>
                            setWbsSteps((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? {
                                      ...s,
                                      type: e.target.value as WbsStepItem["type"],
                                    }
                                  : s
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 bg-white"
                        >
                          <option value="Task">Task</option>
                          <option value="Milestone">Milestone</option>
                          <option value="Hold Point">Hold Point</option>
                          <option value="Summary">Summary</option>
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min={0}
                          disabled={!canEdit}
                          value={step.duration}
                          onChange={(e) =>
                            setWbsSteps((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? { ...s, duration: Number(e.target.value) || 0 }
                                  : s
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={step.predecessor}
                          onChange={(e) =>
                            setWbsSteps((prev) =>
                              prev.map((s, i) =>
                                i === idx
                                  ? { ...s, predecessor: e.target.value }
                                  : s
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 px-2 py-1 font-mono"
                        />
                      </td>
                      {canEdit && (
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setWbsSteps((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1 text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canEdit && (
            <div className="bg-white rounded-xl border border-blue-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#0D255B]">
                  <input
                    type="checkbox"
                    checked={wbsCreateNewVersion}
                    onChange={(e) => setWbsCreateNewVersion(e.target.checked)}
                    className="h-4 w-4 accent-[#075DD8]"
                  />
                  สร้างเป็น Version ใหม่ (เก็บประวัติ Version เดิม)
                </label>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการแก้ไขแม่แบบ WBS..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="flex-1 min-w-[200px] rounded-lg border border-gray-300 px-3 py-1.5"
                />
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveWbs}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0]"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? "กำลังบันทึก..." : "บันทึกแม่แบบ WBS"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* QC Checklist Editor */}
      {subTab === "qc" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                จุดตรวจมาตรฐาน QC Checklist ({selectedWorkType})
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    setQcItems((prev) => [
                      ...prev,
                      {
                        code: `QC-${selectedWorkType}-${String(prev.length + 1).padStart(2, "0")}`,
                        item: "รายการตรวจใหม่",
                        standardRef: "",
                        required: true,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075DD8] text-white font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  เพิ่มจุดตรวจ
                </button>
              )}
            </div>
            <div className="space-y-2">
              {qcItems.map((it, idx) => (
                <div
                  key={`${it.code}-${idx}`}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-lg border border-gray-200 p-2.5"
                >
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={it.code}
                    onChange={(e) =>
                      setQcItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, code: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-2 rounded border border-gray-300 px-2 py-1 font-mono"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={it.item}
                    onChange={(e) =>
                      setQcItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, item: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-5 rounded border border-gray-300 px-2 py-1"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="มาตรฐานอ้างอิง"
                    value={it.standardRef}
                    onChange={(e) =>
                      setQcItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, standardRef: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-3 rounded border border-gray-300 px-2 py-1"
                  />
                  <label className="md:col-span-1 flex items-center gap-1 text-[11px]">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={it.required}
                      onChange={(e) =>
                        setQcItems((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, required: e.target.checked }
                              : x
                          )
                        )
                      }
                      className="accent-[#075DD8]"
                    />
                    บังคับ
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setQcItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="md:col-span-1 justify-self-end p-1 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <div className="bg-white rounded-xl border border-blue-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <input
                type="text"
                placeholder="ระบุเหตุผลการแก้ไข QC Checklist..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveQc}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0]"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? "กำลังบันทึก..." : "บันทึก QC Checklist"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Handover Checklist Template */}
      {subTab === "handover" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0D255B]">
                  แม่แบบรายการส่งมอบโครงการ (Default Handover Checklist)
                </h3>
                <p className="text-[11px] text-gray-500">
                  ถูกสร้างอัตโนมัติทุกครั้งเมื่อเปิดโครงการใหม่
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={handoverVersion}
                  onChange={(e) => setHandoverVersion(e.target.value)}
                  className="w-16 rounded border border-gray-300 px-2 py-1 font-mono"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setHandoverItems((prev) => [
                        ...prev,
                        {
                          title: "รายการส่งมอบใหม่",
                          ownerRole: "PM / วิศวกร",
                          sortOrder: prev.length + 1,
                          notes: "",
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075DD8] text-white font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    เพิ่มรายการ
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {handoverItems.map((it, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-lg border border-gray-200 p-2.5"
                >
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={it.title}
                    onChange={(e) =>
                      setHandoverItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, title: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-4 rounded border border-gray-300 px-2.5 py-1.5 font-semibold"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="ผู้รับผิดชอบ"
                    value={it.ownerRole}
                    onChange={(e) =>
                      setHandoverItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, ownerRole: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-3 rounded border border-gray-300 px-2.5 py-1.5"
                  />
                  <input
                    type="text"
                    disabled={!canEdit}
                    placeholder="รายละเอียด / หมายเหตุ"
                    value={it.notes}
                    onChange={(e) =>
                      setHandoverItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, notes: e.target.value } : x
                        )
                      )
                    }
                    className="md:col-span-4 rounded border border-gray-300 px-2.5 py-1.5"
                  />
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setHandoverItems((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      className="md:col-span-1 justify-self-end p-1 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <div className="bg-white rounded-xl border border-blue-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <input
                type="text"
                placeholder="ระบุเหตุผลการแก้ไขแม่แบบส่งมอบ..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveHandover}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0]"
              >
                <Save className="w-3.5 h-3.5" />
                {isPending ? "กำลังบันทึก..." : "บันทึกแม่แบบส่งมอบ"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* NCR SLA & Policy */}
      {subTab === "ncr" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#0D255B]">
              เกณฑ์ระยะเวลาแก้ไขข้อบกพร่อง (NCR SLA) และเงื่อนไขการตรวจซ้ำ
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block font-semibold text-rose-700 mb-1">
                  CRITICAL SLA (วัน)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!canEdit}
                  value={ncrForm.criticalSlaDays}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      criticalSlaDays: Number(e.target.value) || 2,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-amber-700 mb-1">
                  MAJOR SLA (วัน)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!canEdit}
                  value={ncrForm.majorSlaDays}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      majorSlaDays: Number(e.target.value) || 5,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-blue-700 mb-1">
                  MINOR SLA (วัน)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!canEdit}
                  value={ncrForm.minorSlaDays}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      minorSlaDays: Number(e.target.value) || 10,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  OBSERVATION SLA (วัน)
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  disabled={!canEdit}
                  value={ncrForm.observationSlaDays}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      observationSlaDays: Number(e.target.value) || 14,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
              <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={ncrForm.autoCreateNcrOnReInspect}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      autoCreateNcrOnReInspect: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#075DD8]"
                />
                <div>
                  <div className="font-bold text-[#0D255B]">
                    สร้างเอกสาร NCR อัตโนมัติเมื่อผลตรวจ QC เป็น RE_INSPECT
                  </div>
                  <div className="text-[11px] text-gray-500">
                    เชื่อมโยงใบตรวจ (IR) เข้ากับ NCR อัตโนมัติเพื่อติดตามการแก้ไข
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={ncrForm.requirePhotoToCloseNcr}
                  onChange={(e) =>
                    setNcrForm({
                      ...ncrForm,
                      requirePhotoToCloseNcr: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#075DD8]"
                />
                <div>
                  <div className="font-bold text-[#0D255B]">
                    บังคับแนบภาพหลักฐานการแก้ไขก่อนปิด NCR
                  </div>
                  <div className="text-[11px] text-gray-500">
                    ป้องกันการปิดข้อบกพร่องโดยไม่มีภาพยืนยันหน้างาน
                  </div>
                </div>
              </label>
            </div>
          </div>

          {canEdit && JSON.stringify(ncrForm) !== JSON.stringify(savedNcr) && (
            <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                placeholder="ระบุเหตุผลการแก้ไขเกณฑ์ NCR..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNcrForm(savedNcr)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSaveNcr}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "กำลังบันทึก..." : "บันทึกเกณฑ์ NCR"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
