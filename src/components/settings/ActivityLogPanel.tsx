"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Filter,
  Lock,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  queryActivityLogsAction,
  updateActivityLogPolicyAction,
  type SettingsProjectSummary,
  type SettingsUserRow,
} from "@/app/actions/settings";
import {
  ACTIVITY_ACTION_KINDS,
  ACTIVITY_CHANNELS,
  ACTIVITY_MODULES,
  ACTIVITY_SEVERITIES,
  ACTIVITY_STATUSES,
  type ActivityLogFilter,
  type ActivityLogItem,
  type ActivityLogQueryResult,
} from "@/lib/activity-log-types";
import {
  MANDATORY_REASON_ACTION_OPTIONS,
  RETENTION_DAY_OPTIONS,
  type ActivityLogPolicy,
} from "@/lib/settings-defaults";
import { cn, userRoleLabel } from "@/lib/utils";

interface ActivityLogPanelProps {
  initialLogs: ActivityLogQueryResult;
  initialPolicy: ActivityLogPolicy;
  users: SettingsUserRow[];
  projects: SettingsProjectSummary[];
  canEdit: boolean;
  canViewActivityLog: boolean;
  canExport: boolean;
}

const EMPTY_FILTERS: ActivityLogFilter = {
  search: "",
  dateFrom: "",
  dateTo: "",
  userId: "ALL",
  actorRole: "ALL",
  projectId: "ALL",
  module: "ALL",
  actionKind: "ALL",
  channel: "ALL",
  status: "ALL",
  severity: "ALL",
  page: 1,
  pageSize: 25,
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatJsonValue(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "เปิด (true)" : "ปิด (false)";
  if (typeof v === "object") {
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  }
  return String(v);
}

function severityBadgeClass(severity: string): string {
  switch (severity) {
    case "CRITICAL":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "SECURITY":
      return "bg-purple-50 text-purple-700 border-purple-200";
    case "WARNING":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "FAILED":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "DENIED":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
}

export function ActivityLogPanel({
  initialLogs,
  initialPolicy,
  users,
  projects,
  canEdit,
  canViewActivityLog,
  canExport,
}: ActivityLogPanelProps) {
  const router = useRouter();
  const [subTab, setSubTab] = useState<"explorer" | "policy">("explorer");
  const [isPending, startTransition] = useTransition();

  // Explorer state
  const [logsResult, setLogsResult] = useState<ActivityLogQueryResult>(initialLogs);
  const [filters, setFilters] = useState<ActivityLogFilter>(EMPTY_FILTERS);
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [explorerError, setExplorerError] = useState<string | null>(null);

  // Policy state
  const [savedPolicy, setSavedPolicy] = useState<ActivityLogPolicy>(initialPolicy);
  const [policyForm, setPolicyForm] = useState<ActivityLogPolicy>(initialPolicy);
  const [policyReason, setPolicyReason] = useState("");
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [policySuccess, setPolicySuccess] = useState<string | null>(null);

  const isPolicyDirty =
    JSON.stringify(policyForm) !== JSON.stringify(savedPolicy);

  const runQuery = (nextFilters: ActivityLogFilter) => {
    setExplorerError(null);
    setFilters(nextFilters);
    startTransition(async () => {
      try {
        const res = await queryActivityLogsAction(nextFilters);
        setLogsResult(res);
      } catch (err) {
        setExplorerError(
          err instanceof Error
            ? err.message
            : "ไม่สามารถดึงประวัติการทำงานได้"
        );
      }
    });
  };

  const buildExportUrl = (format: "csv" | "json") => {
    const params = new URLSearchParams();
    params.set("format", format);
    if (filters.search?.trim()) params.set("search", filters.search.trim());
    if (filters.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters.dateTo) params.set("dateTo", filters.dateTo);
    if (filters.userId && filters.userId !== "ALL") params.set("userId", filters.userId);
    if (filters.actorRole && filters.actorRole !== "ALL")
      params.set("actorRole", filters.actorRole);
    if (filters.projectId && filters.projectId !== "ALL")
      params.set("projectId", filters.projectId);
    if (filters.module && filters.module !== "ALL") params.set("module", filters.module);
    if (filters.actionKind && filters.actionKind !== "ALL")
      params.set("actionKind", filters.actionKind);
    if (filters.channel && filters.channel !== "ALL")
      params.set("channel", filters.channel);
    if (filters.status && filters.status !== "ALL") params.set("status", filters.status);
    if (filters.severity && filters.severity !== "ALL")
      params.set("severity", filters.severity);
    return `/api/settings/activity-logs/export?${params.toString()}`;
  };

  const selectedDiffRows = useMemo(() => {
    if (!selectedLog) return [];
    const before =
      selectedLog.beforeData &&
      typeof selectedLog.beforeData === "object" &&
      !Array.isArray(selectedLog.beforeData)
        ? (selectedLog.beforeData as Record<string, unknown>)
        : {};
    const after =
      selectedLog.afterData &&
      typeof selectedLog.afterData === "object" &&
      !Array.isArray(selectedLog.afterData)
        ? (selectedLog.afterData as Record<string, unknown>)
        : {};
    const keys = Array.from(
      new Set([
        ...selectedLog.changedFields,
        ...Object.keys(before),
        ...Object.keys(after),
      ])
    );
    return keys.map((field) => ({
      field,
      before: before[field],
      after: after[field],
      changed:
        JSON.stringify(before[field] ?? null) !==
        JSON.stringify(after[field] ?? null),
    }));
  }, [selectedLog]);

  const toggleMandatoryReasonAction = (code: string) => {
    if (!canEdit) return;
    setPolicyForm((prev) => {
      const exists = prev.mandatoryReasonActions.includes(code);
      return {
        ...prev,
        mandatoryReasonActions: exists
          ? prev.mandatoryReasonActions.filter((c) => c !== code)
          : [...prev.mandatoryReasonActions, code],
      };
    });
  };

  const handleSavePolicy = () => {
    setPolicyError(null);
    setPolicySuccess(null);
    if (
      savedPolicy.mandatoryReasonActions.includes("SETTINGS_CHANGE") &&
      !policyReason.trim()
    ) {
      setPolicyError("กรุณาระบุเหตุผลการแก้ไขตามนโยบายการเก็บประวัติของระบบ");
      return;
    }

    startTransition(async () => {
      try {
        const res = await updateActivityLogPolicyAction(
          policyForm,
          policyReason
        );
        setSavedPolicy(res.data);
        setPolicyForm(res.data);
        setPolicyReason("");
        setPolicySuccess("บันทึกนโยบายการเก็บประวัติการทำงานเรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setPolicyError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกนโยบายได้"
        );
      }
    });
  };

  if (!canViewActivityLog) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-gray-400 mx-auto" />
        <h3 className="text-sm font-bold text-[#0D255B]">
          จำกัดสิทธิ์การเข้าถึงประวัติการทำงานทั้งระบบ
        </h3>
        <p className="text-xs text-gray-500">
          เฉพาะผู้ดูแลระบบ (SYSTEM_ADMIN), ผู้บริหาร (EXECUTIVE) และ PM
          เท่านั้นที่สามารถตรวจสอบ Activity Log ระดับระบบได้
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setSubTab("explorer")}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition",
              subTab === "explorer"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <Activity className="w-3.5 h-3.5" />
            ตรวจสอบประวัติการทำงาน (Activity Explorer)
          </button>
          <button
            type="button"
            onClick={() => setSubTab("policy")}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2.5 border-b-2 transition",
              subTab === "policy"
                ? "border-[#075DD8] text-[#075DD8] font-bold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            ตั้งค่าการเก็บประวัติ (Log Policy &amp; Retention)
          </button>
        </div>

        <div className="pb-2 text-[11px] text-gray-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-emerald-600" />
          <span>Immutable Audit Trail (ห้ามแก้ไข/ลบรายรายการ)</span>
        </div>
      </div>

      {/* TAB 1: Activity Explorer */}
      {subTab === "explorer" && (
        <div className="space-y-4">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">กิจกรรมวันนี้</div>
              <div className="text-2xl font-extrabold text-[#0D255B] mt-1">
                {logsResult.kpis.todayCount.toLocaleString("th-TH")}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">การอนุมัติ / ส่งกลับ</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {logsResult.kpis.approvalCount.toLocaleString("th-TH")}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">ตั้งค่า &amp; สิทธิ์ผู้ใช้</div>
              <div className="text-2xl font-extrabold text-[#075DD8] mt-1">
                {logsResult.kpis.adminSettingsCount.toLocaleString("th-TH")}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>เตือน / ล้มเหลว / สิทธิ์</span>
                <ShieldAlert className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-extrabold text-rose-700 mt-1">
                {logsResult.kpis.alertCount.toLocaleString("th-TH")}
              </div>
            </div>
          </div>

          {explorerError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
              <span>{explorerError}</span>
            </div>
          )}

          {/* Advanced Filter Bar */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#0D255B]">
                <Filter className="w-3.5 h-3.5 text-[#075DD8]" />
                <span>ตัวกรองประวัติการทำงาน ({logsResult.total.toLocaleString("th-TH")} รายการ)</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => runQuery(EMPTY_FILTERS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  ล้างตัวกรอง
                </button>
                {canExport && (
                  <>
                    <a
                      href={buildExportUrl("csv")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold hover:bg-emerald-100"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </a>
                    <a
                      href={buildExportUrl("json")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      JSON
                    </a>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative sm:col-span-2">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ค้นหาสรุปเหตุการณ์ ผู้กระทำ รหัสอ้างอิง เหตุผล หรือ IP..."
                  value={filters.search || ""}
                  onChange={(e) =>
                    setFilters({ ...filters, search: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") runQuery({ ...filters, page: 1 });
                  }}
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-gray-300 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <input
                type="date"
                value={filters.dateFrom || ""}
                onChange={(e) =>
                  runQuery({ ...filters, dateFrom: e.target.value, page: 1 })
                }
                title="ตั้งแต่วันที่"
                className="rounded-lg border border-gray-300 px-3 py-2 bg-white"
              />
              <input
                type="date"
                value={filters.dateTo || ""}
                onChange={(e) =>
                  runQuery({ ...filters, dateTo: e.target.value, page: 1 })
                }
                title="ถึงวันที่"
                className="rounded-lg border border-gray-300 px-3 py-2 bg-white"
              />

              <select
                value={filters.userId || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, userId: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">ผู้กระทำ: ทั้งหมด</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>

              <select
                value={filters.projectId || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, projectId: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">โครงการ: ทั้งหมด</option>
                <option value="SYSTEM_ONLY">เฉพาะตั้งค่า/ระบบกลาง</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>

              <select
                value={filters.module || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, module: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">หมวดโมดูล: ทั้งหมด</option>
                {Object.entries(ACTIVITY_MODULES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label} ({code})
                  </option>
                ))}
              </select>

              <select
                value={filters.actionKind || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, actionKind: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">ประเภทการกระทำ: ทั้งหมด</option>
                {Object.entries(ACTIVITY_ACTION_KINDS).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={filters.channel || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, channel: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">ช่องทาง: ทั้งหมด</option>
                {Object.entries(ACTIVITY_CHANNELS).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={filters.status || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, status: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">ผลลัพธ์: ทั้งหมด</option>
                {Object.entries(ACTIVITY_STATUSES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={filters.severity || "ALL"}
                onChange={(e) =>
                  runQuery({ ...filters, severity: e.target.value, page: 1 })
                }
                className="rounded-lg border border-gray-300 px-2.5 py-2 bg-white"
              >
                <option value="ALL">ระดับความสำคัญ: ทั้งหมด</option>
                {Object.entries(ACTIVITY_SEVERITIES).map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={isPending}
                onClick={() => runQuery({ ...filters, page: 1 })}
                className="rounded-lg bg-[#075DD8] text-white font-semibold px-4 py-2 hover:bg-[#054AB0] disabled:opacity-60"
              >
                {isPending ? "กำลังค้นหา..." : "ค้นหาประวัติ"}
              </button>
            </div>
          </div>

          {/* Activity Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">วัน-เวลา</th>
                    <th className="py-3 px-4">ผู้กระทำ</th>
                    <th className="py-3 px-4">หมวด / เหตุการณ์</th>
                    <th className="py-3 px-4">โครงการ / เป้าหมาย</th>
                    <th className="py-3 px-4">ช่องทาง</th>
                    <th className="py-3 px-4">ผลลัพธ์ / ระดับ</th>
                    <th className="py-3 px-4 text-right">รายละเอียด</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {logsResult.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-500">
                        ไม่พบประวัติการทำงานที่ตรงกับเงื่อนไข
                      </td>
                    </tr>
                  ) : (
                    logsResult.items.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setSelectedLog(item);
                          setShowRawJson(false);
                        }}
                        className="hover:bg-blue-50/30 cursor-pointer transition"
                      >
                        <td className="py-3 px-4 whitespace-nowrap text-[11px] text-gray-600 font-mono">
                          {formatDateTime(item.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0D255B]">
                            {item.actorName}
                          </div>
                          <div className="text-[10px] text-gray-500">
                            {item.actorRole
                              ? userRoleLabel[item.actorRole] || item.actorRole
                              : "ระบบ"}
                            {item.ipAddress ? ` · ${item.ipAddress}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-md">
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#075DD8] font-semibold text-[10px]">
                              {ACTIVITY_MODULES[item.module] || item.module}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono">
                              {item.action}
                            </span>
                          </div>
                          <div className="font-medium text-gray-800 line-clamp-2">
                            {item.summary}
                          </div>
                          {item.changedFields.length > 0 && (
                            <div className="text-[10px] text-gray-500 mt-0.5">
                              เปลี่ยนฟิลด์: {item.changedFields.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[11px]">
                          {item.projectCode ? (
                            <span className="inline-flex px-2 py-0.5 rounded bg-slate-100 text-[#0D255B] font-semibold">
                              {item.projectCode}
                            </span>
                          ) : (
                            <span className="text-gray-400">ทั้งระบบ</span>
                          )}
                          {item.entityLabel && (
                            <div className="text-gray-600 truncate max-w-[180px] mt-0.5">
                              {item.entityLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[11px] text-gray-600 whitespace-nowrap">
                          {ACTIVITY_CHANNELS[item.channel] || item.channel}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full border text-[10px] font-semibold",
                                statusBadgeClass(item.status)
                              )}
                            >
                              {ACTIVITY_STATUSES[item.status] || item.status}
                            </span>
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full border text-[10px] font-semibold",
                                severityBadgeClass(item.severity)
                              )}
                            >
                              {ACTIVITY_SEVERITIES[item.severity] ||
                                item.severity}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLog(item);
                              setShowRawJson(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-gray-700 hover:bg-white hover:border-[#075DD8] hover:text-[#075DD8]"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            ดู
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-gray-200 bg-gray-50/70 flex items-center justify-between text-xs text-gray-600">
              <span>
                หน้า {logsResult.page} จาก {logsResult.totalPages} (ทั้งหมด{" "}
                {logsResult.total.toLocaleString("th-TH")} รายการ)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isPending || logsResult.page <= 1}
                  onClick={() =>
                    runQuery({ ...filters, page: logsResult.page - 1 })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  ก่อนหน้า
                </button>
                <button
                  type="button"
                  disabled={
                    isPending || logsResult.page >= logsResult.totalPages
                  }
                  onClick={() =>
                    runQuery({ ...filters, page: logsResult.page + 1 })
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-50"
                >
                  ถัดไป
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Policy & Retention */}
      {subTab === "policy" && (
        <div className="space-y-5">
          {policyError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
              <span>{policyError}</span>
            </div>
          )}
          {policySuccess && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
              <span>{policySuccess}</span>
            </div>
          )}

          {/* Capture Scopes */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-[#075DD8]" />
              <div>
                <h3 className="text-sm font-bold text-[#0D255B]">
                  ขอบเขตการบันทึกประวัติอัตโนมัติ (Capture Scope)
                </h3>
                <p className="text-[11px] text-gray-500">
                  กำหนดเหตุการณ์เพิ่มเติมที่ต้องการให้ระบบบันทึกนอกเหนือจากธุรกรรมหลัก
                </p>
              </div>
            </div>
            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                {
                  key: "captureAuthEvents" as const,
                  title: "บันทึกการเข้า-ออกระบบ (Login / Failed / Logout)",
                  desc: "รวมถึงความพยายามเข้าสู่ระบบไม่สำเร็จและบัญชีที่ถูกระงับ",
                },
                {
                  key: "captureMobileActions" as const,
                  title: "บันทึกกิจกรรมจากแอปมือถือทุกโมดูล",
                  desc: "หน้างาน QC ขนส่ง และพอร์ทัลเจ้าของ พร้อมระบุช่องทาง",
                },
                {
                  key: "captureDocumentDownloads" as const,
                  title: "บันทึกการดาวน์โหลดเอกสารและ Export รายงาน",
                  desc: "ติดตามการนำไฟล์เอกสารแบบก่อสร้าง สัญญา และ CSV ออกนอกระบบ",
                },
                {
                  key: "captureSensitiveViews" as const,
                  title: "บันทึกการเข้าถึงข้อมูลต้นทุนและการเงินสำคัญ",
                  desc: "บันทึกเมื่อผู้ใช้เปิดดูรายละเอียดงบประมาณ ต้นทุน หรือ Audit Log",
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50/70 cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-[#0D255B]">{opt.title}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">
                      {opt.desc}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={policyForm[opt.key]}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        [opt.key]: e.target.checked,
                      })
                    }
                    className="mt-1 h-4 w-4 accent-[#075DD8]"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Retention & Mandatory Reason */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#0D255B]">
                ระยะเวลาเก็บรักษาข้อมูล (Log Retention)
              </h3>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  เก็บประวัติการทำงานย้อนหลัง
                </label>
                <select
                  disabled={!canEdit}
                  value={policyForm.retentionDays}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      retentionDays: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  {RETENTION_DAY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-2.5 rounded-lg border border-gray-200 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={policyForm.autoArchiveBeforePurge}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      autoArchiveBeforePurge: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#075DD8]"
                />
                <div>
                  <div className="font-semibold text-[#0D255B]">
                    สำรองไฟล์ Archive อัตโนมัติก่อนล้างข้อมูลหมดอายุ
                  </div>
                  <div className="text-[11px] text-gray-500">
                    ป้องกันข้อมูลหลักฐานสูญหายเมื่อเกินระยะเวลาที่กำหนด
                  </div>
                </div>
              </label>

              <div className="pt-2 border-t border-gray-100 space-y-3">
                <h4 className="font-bold text-[#0D255B] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  เกณฑ์แจ้งเตือนเหตุการณ์ผิดปกติ (Security Alerts)
                </h4>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    แจ้งเตือนเมื่อล็อกอินผิดติดต่อกัน (ครั้ง)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    disabled={!canEdit}
                    value={policyForm.alertOnFailedLoginCount}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        alertOnFailedLoginCount: Math.max(
                          1,
                          Number(e.target.value) || 5
                        ),
                      })
                    }
                    className="w-32 rounded-lg border border-gray-300 px-3 py-1.5"
                  />
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={policyForm.alertOnSodViolation}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        alertOnSodViolation: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#075DD8]"
                  />
                  <span>แจ้งเตือนเมื่อมีการพยายามอนุมัติรายการตนเอง (SoD)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={policyForm.alertOnAdminRoleChange}
                    onChange={(e) =>
                      setPolicyForm({
                        ...policyForm,
                        alertOnAdminRoleChange: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#075DD8]"
                  />
                  <span>แจ้งเตือนทันทีเมื่อมีการเปลี่ยนสิทธิ์ SYSTEM_ADMIN</span>
                </label>
              </div>
            </section>

            <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-[#0D255B]">
                รายการที่บังคับระบุเหตุผล (Mandatory Reason)
              </h3>
              <p className="text-[11px] text-gray-500">
                ระบบจะบังคับให้ผู้ดำเนินการกรอกเหตุผลก่อนบันทึกเมื่อทำรายการต่อไปนี้
              </p>
              <div className="space-y-2">
                {MANDATORY_REASON_ACTION_OPTIONS.map((opt) => (
                  <label
                    key={opt.code}
                    className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3.5 py-2.5 hover:bg-gray-50 cursor-pointer"
                  >
                    <span className="font-medium text-gray-800">
                      {opt.label}
                    </span>
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={policyForm.mandatoryReasonActions.includes(
                        opt.code
                      )}
                      onChange={() => toggleMandatoryReasonAction(opt.code)}
                      className="h-4 w-4 accent-[#075DD8]"
                    />
                  </label>
                ))}
              </div>
            </section>
          </div>

          {canEdit && isPolicyDirty && (
            <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
                  มีการแก้ไขนโยบายที่ยังไม่บันทึก
                </span>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการแก้ไขนโยบายการเก็บประวัติ..."
                  value={policyReason}
                  onChange={(e) => setPolicyReason(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setPolicyForm(savedPolicy);
                    setPolicyReason("");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSavePolicy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "กำลังบันทึก..." : "บันทึกนโยบาย Log"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Slide-over Detail Drawer */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="bg-white w-full max-w-2xl h-full shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50/70">
              <div>
                <div className="text-[11px] font-mono text-gray-500">
                  LOG #{selectedLog.id} · {selectedLog.action}
                </div>
                <h3 className="text-base font-bold text-[#0D255B] mt-0.5">
                  {selectedLog.summary}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
              {/* 5W1H Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 rounded-xl border border-gray-200 p-4">
                <div>
                  <span className="text-gray-500 block">วัน-เวลาที่เกิดเหตุ</span>
                  <span className="font-bold text-[#0D255B]">
                    {formatDateTime(selectedLog.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block">ผู้กระทำและบทบาทขณะนั้น</span>
                  <span className="font-bold text-[#0D255B]">
                    {selectedLog.actorName}
                    {selectedLog.actorRole
                      ? ` (${userRoleLabel[selectedLog.actorRole] || selectedLog.actorRole})`
                      : ""}
                  </span>
                  {selectedLog.actorEmail && (
                    <span className="block text-[11px] text-gray-500">
                      {selectedLog.actorEmail}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-gray-500 block">หมวด / ประเภท</span>
                  <span className="font-semibold text-[#075DD8]">
                    {ACTIVITY_MODULES[selectedLog.module] || selectedLog.module}{" "}
                    ·{" "}
                    {ACTIVITY_ACTION_KINDS[selectedLog.actionKind] ||
                      selectedLog.actionKind}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block">โครงการ / เป้าหมาย</span>
                  <span className="font-semibold text-[#0D255B]">
                    {selectedLog.projectCode
                      ? `${selectedLog.projectCode}${selectedLog.projectName ? ` · ${selectedLog.projectName}` : ""}`
                      : "ระดับระบบกลาง"}
                  </span>
                  {selectedLog.entityLabel && (
                    <span className="block text-[11px] text-gray-500">
                      {selectedLog.entityLabel}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-gray-500 block">ช่องทาง / เส้นทาง</span>
                  <span className="font-semibold text-gray-800">
                    {ACTIVITY_CHANNELS[selectedLog.channel] ||
                      selectedLog.channel}
                    {selectedLog.requestPath
                      ? ` (${selectedLog.requestPath})`
                      : ""}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block">IP Address / สถานะ</span>
                  <span className="font-mono text-gray-800">
                    {selectedLog.ipAddress || "ไม่ทราบ IP"} ·{" "}
                    {ACTIVITY_STATUSES[selectedLog.status] || selectedLog.status}
                  </span>
                </div>
                {selectedLog.reason && (
                  <div className="sm:col-span-2 pt-2 border-t border-gray-200">
                    <span className="text-gray-500 block">เหตุผลที่ระบุ</span>
                    <span className="font-semibold text-amber-800">
                      {selectedLog.reason}
                    </span>
                  </div>
                )}
                {selectedLog.userAgent && (
                  <div className="sm:col-span-2">
                    <span className="text-gray-500 block">อุปกรณ์ / User-Agent</span>
                    <span className="text-[11px] font-mono text-gray-600 break-all">
                      {selectedLog.userAgent}
                    </span>
                  </div>
                )}
              </div>

              {/* Field Diff Table */}
              <div>
                <h4 className="font-bold text-[#0D255B] mb-2">
                  การเปรียบเทียบข้อมูลก่อนและหลังแก้ไข (Before → After Diff)
                </h4>
                {selectedDiffRows.length === 0 ? (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-gray-500">
                    ไม่มีการเปลี่ยนแปลงรายฟิลด์ในรายการนี้
                  </div>
                ) : (
                  <div className="rounded-xl border border-gray-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
                        <tr>
                          <th className="py-2.5 px-3">ฟิลด์</th>
                          <th className="py-2.5 px-3">ค่าเดิม (Before)</th>
                          <th className="py-2.5 px-3">ค่าใหม่ (After)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {selectedDiffRows.map((row) => (
                          <tr
                            key={row.field}
                            className={row.changed ? "bg-amber-50/30" : ""}
                          >
                            <td className="py-2.5 px-3 font-mono font-semibold text-[#0D255B] align-top">
                              {row.field}
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <span
                                className={cn(
                                  "inline-block px-2 py-0.5 rounded break-all",
                                  row.changed
                                    ? "bg-rose-50 text-rose-800"
                                    : "text-gray-600"
                                )}
                              >
                                {formatJsonValue(row.before)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <span
                                className={cn(
                                  "inline-block px-2 py-0.5 rounded break-all",
                                  row.changed
                                    ? "bg-emerald-50 text-emerald-800 font-semibold"
                                    : "text-gray-600"
                                )}
                              >
                                {formatJsonValue(row.after)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Raw Payload Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowRawJson((v) => !v)}
                  className="text-xs font-semibold text-[#075DD8] hover:underline"
                >
                  {showRawJson
                    ? "ซ่อนข้อมูล JSON ดิบ"
                    : "แสดงข้อมูล JSON ดิบทั้งหมด"}
                </button>
                {showRawJson && (
                  <pre className="mt-2 rounded-xl bg-slate-900 text-slate-100 p-4 text-[11px] overflow-x-auto">
                    {JSON.stringify(
                      {
                        beforeData: selectedLog.beforeData,
                        afterData: selectedLog.afterData,
                        data: selectedLog.data,
                      },
                      null,
                      2
                    )}
                  </pre>
                )}
              </div>
            </div>

            <div className="px-6 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between text-[11px] text-gray-500">
              <span className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                บันทึกประวัติการทำงานเป็นแบบอ่านอย่างเดียว ไม่สามารถแก้ไขหรือลบได้
              </span>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="px-3.5 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-100"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
