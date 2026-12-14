import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  ACTIVITY_ACTION_KINDS,
  ACTIVITY_ACTION_LABELS,
  ACTIVITY_CHANNELS,
  ACTIVITY_MODULES,
  ACTIVITY_SEVERITIES,
  ACTIVITY_STATUSES,
  type ActivityLogFilter,
  type ActivityLogItem,
  type ActivityLogQueryResult,
} from "@/lib/activity-log-types";

export {
  ACTIVITY_ACTION_KINDS,
  ACTIVITY_ACTION_LABELS,
  ACTIVITY_CHANNELS,
  ACTIVITY_MODULES,
  ACTIVITY_SEVERITIES,
  ACTIVITY_STATUSES,
  type ActivityLogFilter,
  type ActivityLogItem,
  type ActivityLogQueryResult,
};

const SENSITIVE_KEY_PATTERN = /(password|hash|secret|token|apikey|api_key)/i;

function sanitizeRecord(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeRecord(item));
  }
  if (typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitizeRecord(v);
      }
    }
    return out;
  }
  return value;
}

function stableEqual(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  } catch {
    return a === b;
  }
}

export function computeFieldDiff(
  before?: Record<string, unknown> | null,
  after?: Record<string, unknown> | null
): {
  changedFields: string[];
  diffs: Array<{ field: string; before: unknown; after: unknown }>;
} {
  const b = (before && typeof before === "object" ? sanitizeRecord(before) : {}) as Record<
    string,
    unknown
  >;
  const a = (after && typeof after === "object" ? sanitizeRecord(after) : {}) as Record<
    string,
    unknown
  >;
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  const changedFields: string[] = [];
  const diffs: Array<{ field: string; before: unknown; after: unknown }> = [];

  for (const key of keys) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    const bv = b[key] ?? null;
    const av = a[key] ?? null;
    if (!stableEqual(bv, av)) {
      changedFields.push(key);
      diffs.push({ field: key, before: bv, after: av });
    }
  }
  return { changedFields, diffs };
}

export async function extractRequestContext(): Promise<{
  ipAddress: string | null;
  userAgent: string | null;
  requestPath: string | null;
  channel: string;
}> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0].trim()
      : h.get("x-real-ip") || null;
    const userAgent = h.get("user-agent") || null;
    const referer = h.get("referer") || h.get("next-url") || null;

    let requestPath: string | null = null;
    if (referer) {
      try {
        requestPath = new URL(referer).pathname;
      } catch {
        requestPath = referer.slice(0, 200);
      }
    }

    let channel = "DESKTOP";
    if (requestPath) {
      if (requestPath.startsWith("/m/site")) channel = "MOBILE_SITE";
      else if (requestPath.startsWith("/m/qc")) channel = "MOBILE_QC";
      else if (requestPath.startsWith("/m/transport")) channel = "MOBILE_TRANSPORT";
      else if (requestPath.startsWith("/m/owner")) channel = "MOBILE_OWNER";
      else if (requestPath.startsWith("/api/")) channel = "API";
    }

    return {
      ipAddress: ipAddress ? ipAddress.slice(0, 64) : null,
      userAgent: userAgent ? userAgent.slice(0, 300) : null,
      requestPath,
      channel,
    };
  } catch {
    return {
      ipAddress: null,
      userAgent: null,
      requestPath: null,
      channel: "SYSTEM",
    };
  }
}

export function inferAuditMeta(
  action: string,
  data?: Record<string, unknown> | null
): {
  module: string;
  actionKind: string;
  severity: string;
  summary: string;
} {
  const upper = action.toUpperCase();
  let module = "SYSTEM";
  if (upper.includes("LOGIN") || upper.includes("LOGOUT")) module = "AUTH";
  else if (upper.includes("USER")) module = "USER";
  else if (upper.includes("PERMISSION") || upper.includes("ROLE") || upper.includes("DELEGATION"))
    module = "PERMISSION";
  else if (upper.includes("MENU")) module = "MENU";
  else if (upper.includes("SETTING") || upper.includes("ACTIVITY_LOG")) module = "SETTINGS";
  else if (upper.includes("PROJECT")) module = "PROJECT";
  else if (upper.includes("PLAN")) module = "PLANNING";
  else if (upper.includes("MATERIAL") || upper.includes("WAREHOUSE")) module = "MATERIALS";
  else if (upper.includes("PRODUCTION")) module = "PRODUCTION";
  else if (upper.includes("TRIP") || upper.includes("TRANSPORT") || upper.includes("RECEIVING"))
    module = "TRANSPORT";
  else if (upper.includes("DAILY_LOG") || upper.includes("GATE")) module = "INSTALLATION";
  else if (upper.includes("QC")) module = "QC";
  else if (upper.includes("NCR")) module = "NCR";
  else if (upper.includes("BUDGET") || upper.includes("CONTRACT") || upper.includes("PAYMENT") || upper.includes("BILLING"))
    module = "FINANCE";
  else if (upper.includes("DOCUMENT")) module = "DOCUMENT";
  else if (upper.includes("OWNER") || upper.includes("PUBLISH")) module = "OWNER_PORTAL";
  else if (upper.includes("HANDOVER")) module = "HANDOVER";

  let actionKind = "UPDATE";
  if (upper.includes("FAILED") || upper.includes("DENIED")) actionKind = "SECURITY";
  else if (upper.includes("LOGIN")) actionKind = "LOGIN";
  else if (upper.includes("LOGOUT")) actionKind = "LOGOUT";
  else if (upper.includes("EXPORT")) actionKind = "EXPORT";
  else if (upper.includes("APPROVE")) actionKind = "APPROVE";
  else if (upper.includes("REJECT")) actionKind = "REJECT";
  else if (upper.includes("PUBLISH")) actionKind = "PUBLISH";
  else if (upper.includes("CREATED") || upper.includes("UPLOADED") || upper.includes("RECORDED"))
    actionKind = "CREATE";
  else if (upper.includes("DELETED") || upper.includes("SUSPENDED")) actionKind = "DELETE";

  let severity = "INFO";
  if (upper.includes("FAILED") || upper.includes("PASSWORD") || upper.includes("SECURITY"))
    severity = "SECURITY";
  else if (upper.includes("DELETED")) severity = "CRITICAL";
  else if (upper.includes("SUSPENDED") || upper.includes("ROLE_CHANGED") || upper.includes("DENIED") || upper.includes("REJECT"))
    severity = "WARNING";

  const title =
    data && typeof data.title === "string" && data.title.trim() ? data.title.trim() : "";
  const ref =
    data && typeof data.reference === "string" && data.reference.trim()
      ? data.reference.trim()
      : "";
  const baseLabel = ACTIVITY_ACTION_LABELS[action] || action;
  const summary = title
    ? ref
      ? `${baseLabel}: ${title} (${ref})`
      : `${baseLabel}: ${title}`
    : baseLabel;

  return { module, actionKind, severity, summary };
}

export interface RecordActivityLogInput {
  action: string;
  userId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  projectId?: string | null;
  projectCode?: string | null;
  module?: string;
  actionKind?: string;
  entityType?: string | null;
  entityId?: string | null;
  entityLabel?: string | null;
  summary?: string | null;
  changedFields?: string[];
  beforeData?: unknown;
  afterData?: unknown;
  reason?: string | null;
  status?: "SUCCESS" | "FAILED" | "DENIED";
  severity?: "INFO" | "WARNING" | "CRITICAL" | "SECURITY";
  channel?: string;
  data?: unknown;
}

export async function recordActivityLog(
  input: RecordActivityLogInput,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const run = async () => {
    const client = tx ?? prisma;
    const ctx = await extractRequestContext();

    let actorName = input.actorName ?? null;
    let actorEmail = input.actorEmail ?? null;
    let actorRole = input.actorRole ?? null;

    if (input.userId && (!actorName || !actorEmail || !actorRole)) {
      const user = await client.user.findUnique({
        where: { id: input.userId },
        select: { name: true, email: true, role: true },
      });
      if (user) {
        actorName = actorName ?? user.name;
        actorEmail = actorEmail ?? user.email;
        actorRole = actorRole ?? user.role;
      }
    }

    let projectCode = input.projectCode ?? null;
    if (input.projectId && !projectCode) {
      const proj = await client.project.findUnique({
        where: { id: input.projectId },
        select: { code: true },
      });
      if (proj) projectCode = proj.code;
    }

    const sanitizedData =
      input.data !== undefined ? sanitizeRecord(input.data) : {};
    const sanitizedBefore =
      input.beforeData !== undefined ? sanitizeRecord(input.beforeData) : undefined;
    const sanitizedAfter =
      input.afterData !== undefined ? sanitizeRecord(input.afterData) : undefined;

    let changedFields = input.changedFields ?? [];
    if (
      changedFields.length === 0 &&
      sanitizedBefore &&
      sanitizedAfter &&
      typeof sanitizedBefore === "object" &&
      typeof sanitizedAfter === "object" &&
      !Array.isArray(sanitizedBefore) &&
      !Array.isArray(sanitizedAfter)
    ) {
      changedFields = computeFieldDiff(
        sanitizedBefore as Record<string, unknown>,
        sanitizedAfter as Record<string, unknown>
      ).changedFields;
    }

    const inferred = inferAuditMeta(
      input.action,
      sanitizedData && typeof sanitizedData === "object" && !Array.isArray(sanitizedData)
        ? (sanitizedData as Record<string, unknown>)
        : null
    );

    await client.auditLog.create({
      data: {
        userId: input.userId ?? null,
        projectId: input.projectId ?? null,
        action: input.action,
        entityId: input.entityId ?? null,
        data: JSON.parse(JSON.stringify(sanitizedData ?? {})),
        module: input.module ?? inferred.module,
        actionKind: input.actionKind ?? inferred.actionKind,
        entityType: input.entityType ?? null,
        entityLabel: input.entityLabel ?? null,
        actorName,
        actorEmail,
        actorRole,
        projectCode,
        summary: input.summary ?? inferred.summary,
        changedFields,
        ...(sanitizedBefore !== undefined
          ? { beforeData: JSON.parse(JSON.stringify(sanitizedBefore)) }
          : {}),
        ...(sanitizedAfter !== undefined
          ? { afterData: JSON.parse(JSON.stringify(sanitizedAfter)) }
          : {}),
        reason: input.reason ?? null,
        status: input.status ?? "SUCCESS",
        severity: input.severity ?? inferred.severity,
        channel: input.channel ?? ctx.channel,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
        requestPath: ctx.requestPath,
      },
    });
  };

  if (tx) {
    await run();
    return;
  }

  try {
    await run();
  } catch (err) {
    console.error("[activity-log] Failed to record activity log:", err);
  }
}

function buildWhereClause(filters: ActivityLogFilter): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  const andConditions: Prisma.AuditLogWhereInput[] = [];

  if (filters.dateFrom || filters.dateTo) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.dateFrom) {
      createdAt.gte = new Date(`${filters.dateFrom}T00:00:00+07:00`);
    }
    if (filters.dateTo) {
      createdAt.lte = new Date(`${filters.dateTo}T23:59:59.999+07:00`);
    }
    where.createdAt = createdAt;
  }

  if (filters.userId && filters.userId !== "ALL") {
    where.userId = filters.userId;
  }
  if (filters.actorRole && filters.actorRole !== "ALL") {
    where.actorRole = filters.actorRole;
  }
  if (filters.projectId && filters.projectId !== "ALL") {
    if (filters.projectId === "SYSTEM_ONLY") {
      where.projectId = null;
    } else {
      where.projectId = filters.projectId;
    }
  }
  if (filters.module && filters.module !== "ALL") {
    where.module = filters.module;
  }
  if (filters.actionKind && filters.actionKind !== "ALL") {
    where.actionKind = filters.actionKind;
  }
  if (filters.channel && filters.channel !== "ALL") {
    where.channel = filters.channel;
  }
  if (filters.status && filters.status !== "ALL") {
    where.status = filters.status;
  }
  if (filters.severity && filters.severity !== "ALL") {
    where.severity = filters.severity;
  }

  const q = filters.search?.trim();
  if (q) {
    andConditions.push({
      OR: [
        { summary: { contains: q, mode: "insensitive" } },
        { action: { contains: q, mode: "insensitive" } },
        { actorName: { contains: q, mode: "insensitive" } },
        { actorEmail: { contains: q, mode: "insensitive" } },
        { entityLabel: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q, mode: "insensitive" } },
        { projectCode: { contains: q, mode: "insensitive" } },
        { reason: { contains: q, mode: "insensitive" } },
        { ipAddress: { contains: q, mode: "insensitive" } },
        { user: { name: { contains: q, mode: "insensitive" } } },
        { project: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

export async function queryActivityLogs(
  filters: ActivityLogFilter = {}
): Promise<ActivityLogQueryResult> {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = Math.min(5000, Math.max(1, Number(filters.pageSize) || 25));
  const where = buildWhereClause(filters);

  const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const todayStart = new Date(`${todayStr}T00:00:00+07:00`);

  const [total, rows, todayCount, approvalCount, adminSettingsCount, alertCount] =
    await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { name: true, email: true, role: true } },
          project: { select: { code: true, name: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({
        where: { createdAt: { gte: todayStart } },
      }),
      prisma.auditLog.count({
        where: { actionKind: { in: ["APPROVE", "REJECT"] } },
      }),
      prisma.auditLog.count({
        where: { module: { in: ["USER", "PERMISSION", "MENU", "SETTINGS"] } },
      }),
      prisma.auditLog.count({
        where: {
          OR: [
            { status: { in: ["FAILED", "DENIED"] } },
            { severity: { in: ["WARNING", "CRITICAL", "SECURITY"] } },
          ],
        },
      }),
    ]);

  const items: ActivityLogItem[] = rows.map((row) => {
    const dataObj =
      row.data && typeof row.data === "object" && !Array.isArray(row.data)
        ? (row.data as Record<string, unknown>)
        : {};
    const inferred = inferAuditMeta(row.action, dataObj);
    const beforeFallback =
      row.beforeData ?? (dataObj.before !== undefined ? dataObj.before : null);
    const afterFallback =
      row.afterData ?? (dataObj.after !== undefined ? dataObj.after : null);

    return {
      id: row.id.toString(),
      createdAt: row.createdAt.toISOString(),
      userId: row.userId,
      actorName: row.actorName || row.user?.name || row.actorEmail || "ระบบอัตโนมัติ",
      actorEmail: row.actorEmail || row.user?.email || null,
      actorRole: row.actorRole || row.user?.role || null,
      projectId: row.projectId,
      projectCode: row.projectCode || row.project?.code || null,
      projectName: row.project?.name || null,
      module: row.module || inferred.module,
      action: row.action,
      actionLabel: ACTIVITY_ACTION_LABELS[row.action] || row.action,
      actionKind: row.actionKind || inferred.actionKind,
      entityType: row.entityType,
      entityId: row.entityId,
      entityLabel:
        row.entityLabel ||
        (typeof dataObj.title === "string" ? dataObj.title : null) ||
        (typeof dataObj.reference === "string" ? dataObj.reference : null),
      summary: row.summary || inferred.summary,
      changedFields: row.changedFields || [],
      beforeData: beforeFallback,
      afterData: afterFallback,
      reason: row.reason,
      status: row.status || "SUCCESS",
      severity: row.severity || inferred.severity,
      channel: row.channel || "DESKTOP",
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      requestPath: row.requestPath,
      data: row.data,
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    kpis: {
      todayCount,
      approvalCount,
      adminSettingsCount,
      alertCount,
    },
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatActivityLogsCsv(items: ActivityLogItem[]): string {
  const headers = [
    "รหัส Log",
    "วัน-เวลา",
    "ผู้กระทำ",
    "อีเมล",
    "บทบาท",
    "หมวดโมดูล",
    "รหัสเหตุการณ์",
    "ประเภทการกระทำ",
    "สรุปรายการ",
    "โครงการ",
    "เป้าหมาย",
    "ฟิลด์ที่เปลี่ยน",
    "เหตุผล",
    "ผลลัพธ์",
    "ระดับความสำคัญ",
    "ช่องทาง",
    "IP Address",
  ];

  const rows = items.map((item) => [
    item.id,
    new Date(item.createdAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
    item.actorName,
    item.actorEmail || "",
    item.actorRole || "",
    ACTIVITY_MODULES[item.module] || item.module,
    item.action,
    ACTIVITY_ACTION_KINDS[item.actionKind] || item.actionKind,
    item.summary,
    item.projectCode
      ? `${item.projectCode}${item.projectName ? ` - ${item.projectName}` : ""}`
      : "ทั้งระบบ",
    item.entityLabel || item.entityId || "",
    item.changedFields.join(", "),
    item.reason || "",
    ACTIVITY_STATUSES[item.status] || item.status,
    ACTIVITY_SEVERITIES[item.severity] || item.severity,
    ACTIVITY_CHANNELS[item.channel] || item.channel,
    item.ipAddress || "",
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];

  return "\uFEFF" + lines.join("\r\n");
}
