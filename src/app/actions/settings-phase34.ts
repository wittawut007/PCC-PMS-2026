"use server";

import { auth } from "@/auth";
import { computeFieldDiff, recordActivityLog } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import {
  AiIntegrationSchema,
  DEFAULT_MASTER_DATA_ITEMS,
  MaintenancePolicySchema,
  MapsIntegrationSchema,
  NcrPolicySchema,
  NotificationPolicySchema,
  NumberingSettingsSchema,
  OwnerPortalPolicySchema,
  SecurityPolicySchema,
  StoragePolicySchema,
  type AiIntegrationSettings,
  type MaintenancePolicy,
  type MapsIntegrationSettings,
  type NcrPolicy,
  type NotificationPolicy,
  type NumberingSettings,
  type OwnerPortalPolicy,
  type SecurityPolicy,
  type StoragePolicy,
} from "@/lib/settings-phase34-defaults";
import {
  getAiIntegrationSettings,
  getMaintenancePolicy,
  getMapsIntegrationSettings,
  getNcrPolicy,
  getNotificationPolicy,
  getNumberingSettings,
  getOwnerPortalPolicy,
  getSecurityPolicy,
  getStoragePolicy,
} from "@/lib/settings-phase34-store";
import { getActivityLogPolicy, setSystemSetting } from "@/lib/settings-store";
import { UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

async function requireAdminSession(attemptedAction: string) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  if (session.user.role !== "SYSTEM_ADMIN") {
    await recordActivityLog({
      action: "PERMISSION_DENIED",
      module: "PERMISSION",
      actionKind: "SECURITY",
      status: "DENIED",
      severity: "WARNING",
      userId: session.user.id,
      actorName: session.user.name ?? null,
      actorEmail: session.user.email ?? null,
      actorRole: session.user.role ?? null,
      summary: `ถูกปฏิเสธสิทธิ์การตั้งค่าระบบ (${attemptedAction})`,
      reason: "ผู้ใช้ไม่มีสิทธิ์ SYSTEM_ADMIN",
      data: { attemptedAction },
    });
    throw new Error("ต้องใช้สิทธิ์ผู้ดูแลระบบ (SYSTEM_ADMIN) เพื่อดำเนินการนี้");
  }
  return session;
}

function assertMandatoryReason(
  mandatoryActions: string[],
  actionKey: string,
  reason?: string | null
) {
  if (mandatoryActions.includes(actionKey) && !reason?.trim()) {
    throw new Error("กรุณาระบุเหตุผลการเปลี่ยนแปลงตามนโยบายการเก็บประวัติของระบบ");
  }
}

const SaveWorkflowTemplateSchema = z.object({
  id: z.string().optional(),
  kind: z.enum(["WBS", "QC_CHECKLIST", "HANDOVER"]),
  workType: z.string().nullable().optional(),
  code: z.string().trim().min(1, "กรุณาระบุรหัสแม่แบบ").max(64),
  name: z.string().trim().min(1, "กรุณาระบุชื่อแม่แบบ").max(200),
  version: z.string().trim().min(1).max(32),
  items: z.array(z.unknown()).min(1, "ต้องมีรายการอย่างน้อย 1 รายการ"),
  effectiveDate: z.string().nullable().optional(),
  approvedBy: z.string().trim().max(150).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  createNewVersion: z.boolean().default(false),
});

export async function saveWorkflowTemplateAction(
  input: z.infer<typeof SaveWorkflowTemplateSchema>,
  reason?: string
) {
  const session = await requireAdminSession("WORKFLOW_TEMPLATE_SAVED");
  const parsed = SaveWorkflowTemplateSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลแม่แบบไม่ถูกต้อง");
  }

  const logPolicy = await getActivityLogPolicy();
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "WORKFLOW_CHANGE",
    reason
  );

  const data = parsed.data;
  const effectiveDate = data.effectiveDate
    ? new Date(`${data.effectiveDate}T00:00:00Z`)
    : null;
  const jsonItems = JSON.parse(JSON.stringify(data.items));

  const savedId = await prisma.$transaction(async (tx) => {
    const existing =
      data.id && !data.id.startsWith("default-")
        ? await tx.workflowTemplate.findUnique({ where: { id: data.id } })
        : await tx.workflowTemplate.findFirst({
            where: {
              kind: data.kind,
              workType: data.workType ?? null,
              isActive: true,
            },
          });

    let targetId: string;
    if (data.createNewVersion || !existing) {
      await tx.workflowTemplate.updateMany({
        where: {
          kind: data.kind,
          workType: data.workType ?? null,
          isActive: true,
        },
        data: { isActive: false },
      });

      const created = await tx.workflowTemplate.create({
        data: {
          kind: data.kind,
          workType: data.workType ?? null,
          code: data.code,
          name: data.name,
          version: data.version,
          items: jsonItems,
          effectiveDate,
          approvedBy: data.approvedBy || session.user.name || null,
          isActive: true,
          notes: data.notes || null,
        },
      });
      targetId = created.id;
    } else {
      const updated = await tx.workflowTemplate.update({
        where: { id: existing.id },
        data: {
          code: data.code,
          name: data.name,
          version: data.version,
          items: jsonItems,
          effectiveDate,
          approvedBy: data.approvedBy || session.user.name || null,
          notes: data.notes || null,
          isActive: true,
        },
      });
      targetId = updated.id;
    }

    await recordActivityLog(
      {
        action: "WORKFLOW_TEMPLATE_SAVED",
        module: "SETTINGS",
        actionKind: data.createNewVersion || !existing ? "CREATE" : "UPDATE",
        entityType: "WorkflowTemplate",
        entityId: targetId,
        entityLabel: `${data.code} v${data.version}`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `บันทึกแม่แบบ ${data.name} (v${data.version} · ${data.items.length} ขั้นตอน)`,
        beforeData: existing
          ? {
              version: existing.version,
              itemCount: Array.isArray(existing.items) ? existing.items.length : 0,
              approvedBy: existing.approvedBy,
            }
          : null,
        afterData: {
          version: data.version,
          itemCount: data.items.length,
          approvedBy: data.approvedBy || session.user.name || null,
        },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { kind: data.kind, workType: data.workType, version: data.version },
      },
      tx
    );

    return targetId;
  });

  revalidatePath("/settings");
  revalidatePath("/projects/new");
  return { success: true, id: savedId };
}

export async function saveNcrPolicyAction(input: NcrPolicy, reason?: string) {
  const session = await requireAdminSession("NCR_POLICY_UPDATED");
  const parsed = NcrPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลเกณฑ์ NCR ไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getNcrPolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "WORKFLOW_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "workflow",
      "ncr_policy",
      after,
      { id: session.user.id, name: session.user.name },
      "เกณฑ์ระยะเวลาแก้ไข NCR และเงื่อนไขการตรวจซ้ำ",
      tx
    );
    await recordActivityLog(
      {
        action: "NCR_POLICY_UPDATED",
        module: "NCR",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "workflow.ncr_policy",
        entityLabel: "เกณฑ์ NCR & SLA",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงเกณฑ์ข้อบกพร่อง NCR & SLA (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

const UpsertMasterDataSchema = z.object({
  id: z.string().optional(),
  category: z.string().trim().min(1),
  code: z.string().trim().min(1, "กรุณาระบุรหัส").max(64),
  label: z.string().trim().min(1, "กรุณาระบุชื่อรายการ").max(200),
  description: z.string().trim().max(400).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).nullable().optional(),
  sortOrder: z.number().int().min(0).default(1),
  isActive: z.boolean().default(true),
});

export async function upsertMasterDataItemAction(
  input: z.infer<typeof UpsertMasterDataSchema>,
  reason?: string
) {
  const session = await requireAdminSession("MASTER_DATA_UPDATED");
  const parsed = UpsertMasterDataSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูล Master Data ไม่ถูกต้อง");
  }

  const data = parsed.data;

  // Ensure default items of this category are persisted if customizing a default category
  await seedMasterDataCategoryInternal(data.category);

  const existing =
    data.id && !data.id.startsWith("default-")
      ? await prisma.masterDataItem.findUnique({ where: { id: data.id } })
      : await prisma.masterDataItem.findUnique({
          where: {
            category_code: { category: data.category, code: data.code },
          },
        });

  const saved = await prisma.$transaction(async (tx) => {
    const row = existing
      ? await tx.masterDataItem.update({
          where: { id: existing.id },
          data: {
            code: data.code,
            label: data.label,
            description: data.description ?? null,
            metadata: data.metadata
              ? JSON.parse(JSON.stringify(data.metadata))
              : undefined,
            sortOrder: data.sortOrder,
            isActive: data.isActive,
          },
        })
      : await tx.masterDataItem.create({
          data: {
            category: data.category,
            code: data.code,
            label: data.label,
            description: data.description ?? null,
            metadata: data.metadata
              ? JSON.parse(JSON.stringify(data.metadata))
              : undefined,
            sortOrder: data.sortOrder,
            isActive: data.isActive,
          },
        });

    await recordActivityLog(
      {
        action: existing ? "MASTER_DATA_UPDATED" : "MASTER_DATA_CREATED",
        module: "SETTINGS",
        actionKind: existing ? "UPDATE" : "CREATE",
        entityType: "MasterDataItem",
        entityId: row.id,
        entityLabel: `${data.category} · ${data.code} (${data.label})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `${existing ? "แก้ไข" : "เพิ่ม"}ข้อมูลหลัก [${data.category}] ${data.code}: ${data.label}`,
        beforeData: existing
          ? { code: existing.code, label: existing.label, isActive: existing.isActive }
          : null,
        afterData: { code: data.code, label: data.label, isActive: data.isActive },
        reason: reason?.trim() || null,
        severity: "INFO",
        data: { category: data.category, code: data.code },
      },
      tx
    );

    return row;
  });

  revalidatePath("/settings");
  revalidatePath("/projects/new");
  return { success: true, id: saved.id };
}

export async function deleteMasterDataItemAction(id: string, reason?: string) {
  const session = await requireAdminSession("MASTER_DATA_DELETED");
  if (id.startsWith("default-")) {
    throw new Error("กรุณาโหลดค่ามาตรฐานเข้าฐานข้อมูลก่อนลบหรือปิดใช้งาน");
  }
  const existing = await prisma.masterDataItem.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("ไม่พบรายการข้อมูลหลักนี้");
  }

  await prisma.$transaction(async (tx) => {
    await tx.masterDataItem.delete({ where: { id } });
    await recordActivityLog(
      {
        action: "MASTER_DATA_DELETED",
        module: "SETTINGS",
        actionKind: "DELETE",
        entityType: "MasterDataItem",
        entityId: id,
        entityLabel: `${existing.category} · ${existing.code}`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ลบข้อมูลหลัก [${existing.category}] ${existing.code}: ${existing.label}`,
        beforeData: {
          category: existing.category,
          code: existing.code,
          label: existing.label,
        },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { category: existing.category, code: existing.code },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/projects/new");
  return { success: true };
}

async function seedMasterDataCategoryInternal(category: string): Promise<number> {
  const existingCount = await prisma.masterDataItem.count({
    where: { category },
  });
  if (existingCount > 0) return 0;

  const defaults = DEFAULT_MASTER_DATA_ITEMS.filter(
    (d) => d.category === category
  );
  if (defaults.length === 0) return 0;

  const created = await prisma.masterDataItem.createMany({
    data: defaults.map((d) => ({
      category: d.category,
      code: d.code,
      label: d.label,
      description: d.description,
      metadata: d.metadata
        ? JSON.parse(JSON.stringify(d.metadata))
        : undefined,
      sortOrder: d.sortOrder,
      isActive: d.isActive,
    })),
    skipDuplicates: true,
  });
  return created.count;
}

export async function seedMasterDataCategoryAction(category: string) {
  const session = await requireAdminSession("MASTER_DATA_SEEDED");
  const createdCount = await seedMasterDataCategoryInternal(category);
  await recordActivityLog({
    action: "MASTER_DATA_SEEDED",
    module: "SETTINGS",
    actionKind: "CREATE",
    entityType: "MasterDataItem",
    entityId: category,
    entityLabel: category,
    userId: session.user.id,
    actorName: session.user.name ?? null,
    actorEmail: session.user.email ?? null,
    actorRole: session.user.role,
    summary: `นำเข้าค่ามาตรฐาน Master Data หมวด ${category} (${createdCount} รายการ)`,
    severity: "INFO",
    data: { category, createdCount },
  });
  revalidatePath("/settings");
  return { success: true, createdCount };
}

export async function saveNumberingSettingsAction(
  input: NumberingSettings,
  reason?: string
) {
  const session = await requireAdminSession("NUMBERING_SETTINGS_UPDATED");
  const parsed = NumberingSettingsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "รูปแบบรหัสเอกสารไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getNumberingSettings(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "master",
      "document_numbering",
      after,
      { id: session.user.id, name: session.user.name },
      "รูปแบบรหัสและเลขรันเอกสารอัตโนมัติ",
      tx
    );
    await recordActivityLog(
      {
        action: "NUMBERING_SETTINGS_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "master.document_numbering",
        entityLabel: "รูปแบบรหัสเอกสารอัตโนมัติ",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงรูปแบบรหัสเอกสารอัตโนมัติ (${after.rules.length} ประเภท)`,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { ruleCount: after.rules.length },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

export async function saveOwnerPortalPolicyAction(
  input: OwnerPortalPolicy,
  reason?: string
) {
  const session = await requireAdminSession("OWNER_PORTAL_POLICY_UPDATED");
  const parsed = OwnerPortalPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลนโยบายพอร์ทัลเจ้าของไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getOwnerPortalPolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "portal",
      "owner_portal",
      after,
      { id: session.user.id, name: session.user.name },
      "นโยบายการแสดงผลและเผยแพร่บนพอร์ทัลเจ้าของโครงการ",
      tx
    );
    await recordActivityLog(
      {
        action: "OWNER_PORTAL_POLICY_UPDATED",
        module: "OWNER_PORTAL",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "portal.owner_portal",
        entityLabel: "นโยบายพอร์ทัลเจ้าของ",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `แก้ไขนโยบายพอร์ทัลเจ้าของโครงการ (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/owner");
  revalidatePath("/m/owner");
  return { success: true, data: after };
}

export async function saveNotificationPolicyAction(
  input: NotificationPolicy,
  reason?: string
) {
  const session = await requireAdminSession("NOTIFICATION_POLICY_UPDATED");
  const parsed = NotificationPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลกฎการแจ้งเตือนไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getNotificationPolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "notifications",
      "alert_rules",
      after,
      { id: session.user.id, name: session.user.name },
      "กฎเกณฑ์การแจ้งเตือนเหตุการณ์และงบประมาณ",
      tx
    );
    await recordActivityLog(
      {
        action: "NOTIFICATION_POLICY_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "notifications.alert_rules",
        entityLabel: "กฎการแจ้งเตือนอัตโนมัติ",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงกฎการแจ้งเตือนอัตโนมัติ (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "INFO",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

export async function saveMapsIntegrationAction(
  input: MapsIntegrationSettings,
  reason?: string
) {
  const session = await requireAdminSession("MAPS_SETTINGS_UPDATED");
  const parsed = MapsIntegrationSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลการตั้งค่าแผนที่ไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getMapsIntegrationSettings(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "integrations",
      "maps",
      after,
      { id: session.user.id, name: session.user.name },
      "การเชื่อมต่อผู้ให้บริการแผนที่และพิกัดต้นทาง",
      tx
    );
    await recordActivityLog(
      {
        action: "MAPS_SETTINGS_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "integrations.maps",
        entityLabel: `Map Provider: ${after.provider.toUpperCase()}`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `แก้ไขการตั้งค่าแผนที่ระดับระบบ (${after.provider.toUpperCase()})`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { provider: after.provider },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/transport");
  revalidatePath("/dashboard");
  return { success: true, data: after };
}

export async function saveAiIntegrationAction(
  input: AiIntegrationSettings,
  reason?: string
) {
  const session = await requireAdminSession("AI_SETTINGS_UPDATED");
  const parsed = AiIntegrationSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลการตั้งค่า AI ไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getAiIntegrationSettings(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "integrations",
      "ai",
      after,
      { id: session.user.id, name: session.user.name },
      "การตั้งค่า Gemini AI Document Extraction",
      tx
    );
    await recordActivityLog(
      {
        action: "AI_SETTINGS_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "integrations.ai",
        entityLabel: `Gemini AI (${after.model})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `แก้ไขการตั้งค่า Gemini AI (${after.enabled ? "เปิดใช้งาน" : "ปิดใช้งาน"} · ${after.model})`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { enabled: after.enabled, model: after.model },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/projects/new");
  return { success: true, data: after };
}

export async function saveStoragePolicyAction(
  input: StoragePolicy,
  reason?: string
) {
  const session = await requireAdminSession("STORAGE_POLICY_UPDATED");
  const parsed = StoragePolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลนโยบายจัดเก็บไฟล์ไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getStoragePolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "integrations",
      "storage",
      after,
      { id: session.user.id, name: session.user.name },
      "นโยบายขนาดไฟล์อัปโหลดและพิกัด GPS กล้องหน้างาน",
      tx
    );
    await recordActivityLog(
      {
        action: "STORAGE_POLICY_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "integrations.storage",
        entityLabel: "นโยบายไฟล์แนบและกล้องหน้างาน",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงนโยบายไฟล์แนบและ GPS (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "INFO",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

export async function saveSecurityPolicyAction(
  input: SecurityPolicy,
  reason?: string
) {
  const session = await requireAdminSession("SECURITY_POLICY_UPDATED");
  const parsed = SecurityPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลนโยบายความปลอดภัยไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getSecurityPolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "security",
      "policy",
      after,
      { id: session.user.id, name: session.user.name },
      "นโยบายรหัสผ่าน Session และการเข้าสู่ระบบ",
      tx
    );
    await recordActivityLog(
      {
        action: "SECURITY_POLICY_UPDATED",
        module: "PERMISSION",
        actionKind: "SECURITY",
        entityType: "SystemSetting",
        entityId: "security.policy",
        entityLabel: "นโยบายความปลอดภัยระบบ",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงนโยบายความปลอดภัยระบบ (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "SECURITY",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

export async function saveMaintenancePolicyAction(
  input: MaintenancePolicy,
  reason?: string
) {
  const session = await requireAdminSession("MAINTENANCE_POLICY_UPDATED");
  const parsed = MaintenancePolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลประกาศระบบไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getMaintenancePolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "SETTINGS_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "system",
      "maintenance",
      after,
      { id: session.user.id, name: session.user.name },
      "ประกาศแจ้งเตือนทั่วระบบและโหมดปิดปรับปรุง",
      tx
    );
    await recordActivityLog(
      {
        action: "MAINTENANCE_POLICY_UPDATED",
        module: "SYSTEM",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "system.maintenance",
        entityLabel: "System Banner & Maintenance Mode",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: after.maintenanceMode
          ? "เปิดโหมดปิดปรับปรุงระบบ (Maintenance Mode)"
          : "อัปเดตการตั้งค่าแถบประกาศและโหมดบำรุงรักษาระบบ",
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: after.maintenanceMode !== before.maintenanceMode ? "CRITICAL" : "WARNING",
        data: { maintenanceMode: after.maintenanceMode, bannerEnabled: after.bannerEnabled },
      },
      tx
    );
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return { success: true, data: after };
}

const ImportBackupSchema = z.object({
  systemSettings: z
    .array(
      z.object({
        group: z.string().min(1),
        key: z.string().min(1),
        value: z.unknown(),
        description: z.string().nullable().optional(),
      })
    )
    .optional()
    .default([]),
  menuConfigs: z
    .array(
      z.object({
        scope: z.string().min(1),
        code: z.string().min(1),
        label: z.string().min(1),
        href: z.string().nullable().optional(),
        icon: z.string().nullable().optional(),
        sortOrder: z.number().int(),
        isVisible: z.boolean(),
        allowedRoles: z.array(z.nativeEnum(UserRole)),
      })
    )
    .optional()
    .default([]),
  masterDataItems: z
    .array(
      z.object({
        category: z.string().min(1),
        code: z.string().min(1),
        label: z.string().min(1),
        description: z.string().nullable().optional(),
        metadata: z.unknown().optional(),
        sortOrder: z.number().int().default(1),
        isActive: z.boolean().default(true),
      })
    )
    .optional()
    .default([]),
});

export async function importSettingsConfigAction(
  jsonText: string,
  reason: string
) {
  const session = await requireAdminSession("SETTINGS_CONFIG_IMPORTED");
  if (!reason?.trim()) {
    throw new Error("กรุณาระบุเหตุผลการนำเข้าการตั้งค่า (Restore)");
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(jsonText);
  } catch {
    throw new Error("รูปแบบไฟล์ JSON ไม่ถูกต้อง");
  }

  const parsed = ImportBackupSchema.safeParse(parsedRaw);
  if (!parsed.success) {
    throw new Error("โครงสร้างไฟล์ Backup ไม่ตรงตามมาตรฐานของระบบ");
  }

  const data = parsed.data;
  let settingsCount = 0;
  let menusCount = 0;
  let masterCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const s of data.systemSettings) {
      let val = s.value;
      if (
        s.group === "integrations" &&
        s.key === "maps" &&
        val &&
        typeof val === "object" &&
        !Array.isArray(val)
      ) {
        const obj = { ...(val as Record<string, unknown>) };
        if (obj.googleMapsApiKey === "[REDACTED]") {
          const currentMaps = await getMapsIntegrationSettings();
          obj.googleMapsApiKey = currentMaps.googleMapsApiKey;
        }
        val = obj;
      }
      await setSystemSetting(
        s.group,
        s.key,
        val,
        { id: session.user.id, name: session.user.name },
        s.description || undefined,
        tx
      );
      settingsCount++;
    }

    for (const m of data.menuConfigs) {
      await tx.menuConfig.upsert({
        where: { scope_code: { scope: m.scope, code: m.code } },
        update: {
          label: m.label,
          href: m.href ?? null,
          icon: m.icon ?? null,
          sortOrder: m.sortOrder,
          isVisible: m.isVisible,
          allowedRoles: m.allowedRoles,
        },
        create: {
          scope: m.scope,
          code: m.code,
          label: m.label,
          href: m.href ?? null,
          icon: m.icon ?? null,
          sortOrder: m.sortOrder,
          isVisible: m.isVisible,
          allowedRoles: m.allowedRoles,
        },
      });
      menusCount++;
    }

    for (const item of data.masterDataItems) {
      await tx.masterDataItem.upsert({
        where: {
          category_code: { category: item.category, code: item.code },
        },
        update: {
          label: item.label,
          description: item.description ?? null,
          metadata: item.metadata
            ? JSON.parse(JSON.stringify(item.metadata))
            : undefined,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        },
        create: {
          category: item.category,
          code: item.code,
          label: item.label,
          description: item.description ?? null,
          metadata: item.metadata
            ? JSON.parse(JSON.stringify(item.metadata))
            : undefined,
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        },
      });
      masterCount++;
    }

    await recordActivityLog(
      {
        action: "SETTINGS_CONFIG_IMPORTED",
        module: "SYSTEM",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "backup.restore",
        entityLabel: "Restore Settings JSON",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `นำเข้าการตั้งค่าระบบจากไฟล์ Backup (Settings ${settingsCount}, Menus ${menusCount}, Master ${masterCount})`,
        reason: reason.trim(),
        severity: "CRITICAL",
        data: { settingsCount, menusCount, masterCount },
      },
      tx
    );
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return { success: true, settingsCount, menusCount, masterCount };
}
