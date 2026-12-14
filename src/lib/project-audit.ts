import { auth } from "@/auth";
import { documentAccess } from "@/lib/document-files";
import { recordActivityLog } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export interface AuditedMutationMeta {
  projectId: string | null;
  action: string;
  entityId?: string;
  data: unknown;
  module?: string;
  actionKind?: string;
  entityType?: string;
  entityLabel?: string;
  summary?: string;
  reason?: string;
  severity?: "INFO" | "WARNING" | "CRITICAL" | "SECURITY";
  beforeData?: unknown;
  afterData?: unknown;
}

/** Commit the business change and its audit record together. */
export async function auditedMutation<T>(
  meta: AuditedMutationMeta,
  work: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  const session = await auth();
  if (!session?.user?.id) throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  if (meta.projectId && !(await documentAccess(meta.projectId, session.user.id)).write) {
    await recordActivityLog({
      action: "PERMISSION_DENIED",
      module: meta.module ?? "PERMISSION",
      actionKind: "SECURITY",
      status: "DENIED",
      severity: "WARNING",
      userId: session.user.id,
      actorName: session.user.name ?? null,
      actorEmail: session.user.email ?? null,
      actorRole: session.user.role ?? null,
      projectId: meta.projectId,
      entityId: meta.entityId ?? null,
      summary: `ถูกปฏิเสธสิทธิ์การทำรายการ (${meta.action}) ในโครงการ`,
      data: { attemptedAction: meta.action },
    });
    throw new Error("คุณไม่มีสิทธิ์ทำรายการในโครงการนี้");
  }

  return prisma.$transaction(async (tx) => {
    const result = await work(tx);
    const id =
      result && typeof result === "object" && "id" in result
        ? String((result as { id: unknown }).id)
        : undefined;
    const dataObj =
      meta.data && typeof meta.data === "object" && !Array.isArray(meta.data)
        ? (meta.data as Record<string, unknown>)
        : {};
    const beforeData = meta.beforeData !== undefined ? meta.beforeData : dataObj.before;
    const afterData = meta.afterData !== undefined ? meta.afterData : dataObj.after;
    const entityLabel =
      meta.entityLabel ??
      (typeof dataObj.title === "string" && dataObj.title.trim()
        ? dataObj.title.trim()
        : typeof dataObj.reference === "string" && dataObj.reference.trim()
          ? dataObj.reference.trim()
          : undefined);

    await recordActivityLog(
      {
        projectId: meta.projectId,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role ?? null,
        action: meta.action,
        entityId: meta.entityId || id,
        entityType: meta.entityType ?? null,
        entityLabel: entityLabel ?? null,
        module: meta.module,
        actionKind: meta.actionKind,
        summary: meta.summary ?? null,
        reason: meta.reason ?? null,
        severity: meta.severity,
        beforeData,
        afterData,
        data: meta.data,
      },
      tx
    );

    return result;
  });
}
