"use server";

import { auth } from "@/auth";
import { computeFieldDiff, recordActivityLog } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import {
  InternalControlPolicySchema,
  ProjectWizardDefaultsSchema,
  RoleRoutingSettingsSchema,
  STANDARD_GATES_BY_WORK_TYPE,
  getMenuDefaultsForScope,
  type InternalControlPolicy,
  type MenuConfigItem,
  type MenuScope,
  type PermissionActionCode,
  type ProjectWizardDefaults,
  type RoleRoutingSettings,
} from "@/lib/settings-phase2-defaults";
import {
  getInternalControlPolicy,
  getMenuConfigs,
  getProjectWizardDefaults,
  getRolePermissionPolicies,
  getRoleRoutingSettings,
} from "@/lib/settings-phase2-store";
import { getActivityLogPolicy, setSystemSetting } from "@/lib/settings-store";
import { ProjectMemberRole, ProjectStatus, UserRole } from "@prisma/client";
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
      summary: `ถูกปฏิเสธสิทธิ์การตั้งค่าเฟส 2 (${attemptedAction})`,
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

const MenuItemSchema = z.object({
  scope: z.enum(["DESKTOP_SIDEBAR", "PROJECT_TAB", "MOBILE_MODULE"]),
  code: z.string().trim().min(1),
  label: z.string().trim().min(1, "กรุณาระบุชื่อเมนู").max(100),
  href: z.string().nullable(),
  icon: z.string().nullable(),
  sortOrder: z.number().int().min(0),
  isVisible: z.boolean(),
  allowedRoles: z.array(z.nativeEnum(UserRole)),
});

export async function saveMenuConfigsAction(
  scope: MenuScope,
  items: MenuConfigItem[],
  reason?: string
) {
  const session = await requireAdminSession("MENU_CONFIG_UPDATED");
  const parsed = z.array(MenuItemSchema).min(1).safeParse(items);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลเมนูไม่ถูกต้อง");
  }

  const [before, policy] = await Promise.all([
    getMenuConfigs(scope),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(policy.mandatoryReasonActions, "SETTINGS_CHANGE", reason);

  const normalized: MenuConfigItem[] = parsed.data.map((item, idx) => ({
    ...item,
    scope,
    sortOrder: idx + 1,
    // Keep SYSTEM_ADMIN access on settings-safe menus, never lock out admin accidentally on project tabs
    allowedRoles: item.allowedRoles,
  }));

  await prisma.$transaction(async (tx) => {
    for (const item of normalized) {
      await tx.menuConfig.upsert({
        where: { scope_code: { scope, code: item.code } },
        update: {
          label: item.label,
          href: item.href,
          icon: item.icon,
          sortOrder: item.sortOrder,
          isVisible: item.isVisible,
          allowedRoles: item.allowedRoles,
        },
        create: {
          scope,
          code: item.code,
          label: item.label,
          href: item.href,
          icon: item.icon,
          sortOrder: item.sortOrder,
          isVisible: item.isVisible,
          allowedRoles: item.allowedRoles,
        },
      });
    }

    await recordActivityLog(
      {
        action: "MENU_CONFIG_UPDATED",
        module: "MENU",
        actionKind: "UPDATE",
        entityType: "MenuConfig",
        entityId: scope,
        entityLabel: scope,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงโครงสร้างเมนูและหน้าจอ (${scope}) จำนวน ${normalized.length} รายการ`,
        beforeData: { items: before },
        afterData: { items: normalized },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { scope, count: normalized.length },
      },
      tx
    );
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/projects/[id]", "page");
  return { success: true, items: normalized };
}

export async function resetMenuConfigsAction(scope: MenuScope, reason?: string) {
  const session = await requireAdminSession("MENU_CONFIG_RESET");
  const [before, policy] = await Promise.all([
    getMenuConfigs(scope),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(policy.mandatoryReasonActions, "SETTINGS_CHANGE", reason);

  const defaults = getMenuDefaultsForScope(scope);

  await prisma.$transaction(async (tx) => {
    await tx.menuConfig.deleteMany({ where: { scope } });
    await recordActivityLog(
      {
        action: "MENU_CONFIG_RESET",
        module: "MENU",
        actionKind: "UPDATE",
        entityType: "MenuConfig",
        entityId: scope,
        entityLabel: scope,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `คืนค่าเมนู (${scope}) กลับเป็นค่ามาตรฐานเริ่มต้น`,
        beforeData: { items: before },
        afterData: { items: defaults },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { scope },
      },
      tx
    );
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  revalidatePath("/projects/[id]", "page");
  return { success: true, items: defaults };
}

export async function saveRoleRoutingSettingsAction(
  input: RoleRoutingSettings,
  reason?: string
) {
  const session = await requireAdminSession("ROLE_ROUTING_UPDATED");
  const parsed = RoleRoutingSettingsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลเส้นทางหน้าแรกของบทบาทไม่ถูกต้อง");
  }

  const [before, policy] = await Promise.all([
    getRoleRoutingSettings(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(policy.mandatoryReasonActions, "SETTINGS_CHANGE", reason);

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "navigation",
      "role_routing",
      after,
      { id: session.user.id, name: session.user.name },
      "การกำหนดหน้าแรกหลังล็อกอินและโหมดมือถือรายบทบาท",
      tx
    );
    await recordActivityLog(
      {
        action: "ROLE_ROUTING_UPDATED",
        module: "MENU",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "navigation.role_routing",
        entityLabel: "เส้นทางหน้าแรกและโหมดมือถือ",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงเส้นทางหน้าแรกและโหมดมือถือรายบทบาท`,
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

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return { success: true, data: after };
}

const RolePolicyRowSchema = z.object({
  module: z.string().min(1),
  actions: z.array(
    z.enum(["view", "create", "edit", "delete", "approve", "publish", "export"])
  ),
  canViewCost: z.boolean(),
  maxApproveAmount: z.number().min(0).nullable(),
  notes: z.string().max(300).nullable().optional(),
});

export async function saveRolePermissionsAction(
  role: UserRole,
  policies: Array<{
    module: string;
    actions: PermissionActionCode[];
    canViewCost: boolean;
    maxApproveAmount: number | null;
    notes?: string | null;
  }>,
  reason?: string
) {
  const session = await requireAdminSession("ROLE_PERMISSIONS_UPDATED");
  const parsed = z.array(RolePolicyRowSchema).min(1).safeParse(policies);
  if (!parsed.success) {
    throw new Error("ข้อมูลสิทธิ์บทบาทไม่ถูกต้อง");
  }

  const [allBefore, logPolicy] = await Promise.all([
    getRolePermissionPolicies(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "PERMISSION_CHANGE",
    reason
  );

  const beforeForRole = allBefore.filter((p) => p.role === role);

  await prisma.$transaction(async (tx) => {
    for (const row of parsed.data) {
      await tx.rolePermissionPolicy.upsert({
        where: { role_module: { role, module: row.module } },
        update: {
          actions: row.actions,
          canViewCost: row.canViewCost,
          maxApproveAmount: row.maxApproveAmount,
          notes: row.notes ?? null,
        },
        create: {
          role,
          module: row.module,
          actions: row.actions,
          canViewCost: row.canViewCost,
          maxApproveAmount: row.maxApproveAmount,
          notes: row.notes ?? null,
        },
      });
    }

    await recordActivityLog(
      {
        action: "ROLE_PERMISSIONS_UPDATED",
        module: "PERMISSION",
        actionKind: "UPDATE",
        entityType: "RolePermissionPolicy",
        entityId: role,
        entityLabel: `สิทธิ์บทบาท ${role}`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงตารางสิทธิ์ของบทบาท ${role} (${parsed.data.length} โมดูล)`,
        beforeData: { policies: beforeForRole },
        afterData: { policies: parsed.data },
        reason: reason?.trim() || null,
        severity: role === UserRole.SYSTEM_ADMIN ? "CRITICAL" : "WARNING",
        data: { role, moduleCount: parsed.data.length },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true };
}

export async function saveInternalControlPolicyAction(
  input: InternalControlPolicy,
  reason?: string
) {
  const session = await requireAdminSession("INTERNAL_CONTROL_UPDATED");
  const parsed = InternalControlPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error("ข้อมูลกฎควบคุมภายในไม่ถูกต้อง");
  }

  const [before, logPolicy] = await Promise.all([
    getInternalControlPolicy(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(
    logPolicy.mandatoryReasonActions,
    "PERMISSION_CHANGE",
    reason
  );

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "governance",
      "internal_controls",
      after,
      { id: session.user.id, name: session.user.name },
      "กฎควบคุมภายใน SoD และวงเงินอนุมัติมาตรฐาน",
      tx
    );
    await recordActivityLog(
      {
        action: "INTERNAL_CONTROL_UPDATED",
        module: "PERMISSION",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "governance.internal_controls",
        entityLabel: "กฎควบคุมภายในและ SoD",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงกฎควบคุมภายในและ Segregation of Duties`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "CRITICAL",
        data: { changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/approvals");
  return { success: true, data: after };
}

const CreateDelegationSchema = z.object({
  delegatorId: z.string().min(1, "กรุณาเลือกผู้มอบอำนาจ"),
  delegateeId: z.string().min(1, "กรุณาเลือกผู้รับมอบอำนาจ"),
  projectId: z.string().nullable().optional(),
  scope: z.string().min(1, "กรุณาเลือกขอบเขตการมอบอำนาจ"),
  maxAmount: z.number().min(0).nullable().optional(),
  validFrom: z.string().min(1, "กรุณาระบุวันเริ่มต้น"),
  validTo: z.string().min(1, "กรุณาระบุวันสิ้นสุด"),
  reason: z.string().trim().min(1, "กรุณาระบุเหตุผลการมอบอำนาจ").max(400),
});

export async function createDelegationRuleAction(
  input: z.infer<typeof CreateDelegationSchema>
) {
  const session = await requireAdminSession("DELEGATION_CREATED");
  const parsed = CreateDelegationSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลการมอบอำนาจไม่ถูกต้อง");
  }

  const data = parsed.data;
  if (data.delegatorId === data.delegateeId) {
    throw new Error("ผู้มอบอำนาจและผู้รับมอบอำนาจต้องเป็นคนละบัญชีกัน");
  }

  const validFrom = new Date(`${data.validFrom}T00:00:00+07:00`);
  const validTo = new Date(`${data.validTo}T23:59:59+07:00`);
  if (isNaN(validFrom.getTime()) || isNaN(validTo.getTime()) || validTo <= validFrom) {
    throw new Error("ช่วงวันที่มีผลของการมอบอำนาจไม่ถูกต้อง");
  }

  const [delegator, delegatee] = await Promise.all([
    prisma.user.findUnique({ where: { id: data.delegatorId }, select: { name: true, isActive: true } }),
    prisma.user.findUnique({ where: { id: data.delegateeId }, select: { name: true, isActive: true } }),
  ]);
  if (!delegator || !delegatee || !delegatee.isActive) {
    throw new Error("ไม่พบผู้ใช้หรือผู้รับมอบอำนาจถูกระงับการใช้งานอยู่");
  }

  const created = await prisma.$transaction(async (tx) => {
    const rule = await tx.delegationRule.create({
      data: {
        delegatorId: data.delegatorId,
        delegateeId: data.delegateeId,
        projectId: data.projectId || null,
        scope: data.scope,
        maxAmount: data.maxAmount ?? null,
        validFrom,
        validTo,
        reason: data.reason,
        isActive: true,
        createdById: session.user.id,
      },
    });

    await recordActivityLog(
      {
        action: "DELEGATION_CREATED",
        module: "PERMISSION",
        actionKind: "CREATE",
        entityType: "DelegationRule",
        entityId: rule.id,
        entityLabel: `${delegator.name} → ${delegatee.name} (${data.scope})`,
        projectId: data.projectId || null,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `สร้างการมอบอำนาจชั่วคราว ${delegator.name} → ${delegatee.name}`,
        afterData: {
          delegator: delegator.name,
          delegatee: delegatee.name,
          scope: data.scope,
          maxAmount: data.maxAmount ?? null,
          validFrom: data.validFrom,
          validTo: data.validTo,
        },
        reason: data.reason,
        severity: "WARNING",
        data: { ruleId: rule.id, scope: data.scope },
      },
      tx
    );

    return rule;
  });

  revalidatePath("/settings");
  return { success: true, id: created.id };
}

export async function toggleDelegationRuleAction(
  id: string,
  isActive: boolean,
  reason: string
) {
  const session = await requireAdminSession("DELEGATION_UPDATED");
  if (!reason?.trim()) {
    throw new Error("กรุณาระบุเหตุผลการเปลี่ยนสถานะการมอบอำนาจ");
  }

  const existing = await prisma.delegationRule.findUnique({ where: { id } });
  if (!existing) {
    throw new Error("ไม่พบรายการมอบอำนาจนี้");
  }

  await prisma.$transaction(async (tx) => {
    await tx.delegationRule.update({
      where: { id },
      data: { isActive },
    });

    await recordActivityLog(
      {
        action: "DELEGATION_UPDATED",
        module: "PERMISSION",
        actionKind: isActive ? "UPDATE" : "DELETE",
        entityType: "DelegationRule",
        entityId: id,
        entityLabel: existing.scope,
        projectId: existing.projectId,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: isActive
          ? `เปิดใช้งานการมอบอำนาจ (${existing.scope})`
          : `ยกเลิกการมอบอำนาจ (${existing.scope})`,
        beforeData: { isActive: existing.isActive },
        afterData: { isActive },
        reason: reason.trim(),
        severity: "WARNING",
        data: { id, isActive },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true };
}

const AdminUpdateProjectSchema = z.object({
  name: z.string().trim().min(2, "กรุณาระบุชื่อโครงการ").max(200),
  status: z.nativeEnum(ProjectStatus),
  clientName: z.string().trim().min(1, "กรุณาระบุชื่อลูกค้า").max(200),
  contractNo: z.string().trim().max(100).nullable().optional(),
  siteAddress: z.string().trim().max(300).nullable().optional(),
  startDate: z.string().nullable().optional(),
  targetDate: z.string().nullable().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export async function adminUpdateProjectDetailsAction(
  projectId: string,
  input: z.infer<typeof AdminUpdateProjectSchema>,
  reason?: string
) {
  const session = await requireAdminSession("PROJECT_ADMIN_UPDATED");
  const parsed = AdminUpdateProjectSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลโครงการไม่ถูกต้อง");
  }

  const existing = await prisma.project.findUnique({ where: { id: projectId } });
  if (!existing) {
    throw new Error("ไม่พบโครงการนี้ในระบบ");
  }

  const data = parsed.data;
  const statusChanged = existing.status !== data.status;
  if (statusChanged) {
    const policy = await getActivityLogPolicy();
    assertMandatoryReason(
      policy.mandatoryReasonActions,
      "PROJECT_STATUS_CHANGE",
      reason
    );
  }

  const beforeSnapshot = {
    name: existing.name,
    status: existing.status,
    clientName: existing.clientName,
    contractNo: existing.contractNo,
    siteAddress: existing.siteAddress,
    startDate: existing.startDate ? existing.startDate.toISOString().slice(0, 10) : null,
    targetDate: existing.targetDate ? existing.targetDate.toISOString().slice(0, 10) : null,
    notes: existing.notes,
  };

  const afterSnapshot = {
    name: data.name,
    status: data.status,
    clientName: data.clientName,
    contractNo: data.contractNo || null,
    siteAddress: data.siteAddress || null,
    startDate: data.startDate || null,
    targetDate: data.targetDate || null,
    notes: data.notes || null,
  };

  const diff = computeFieldDiff(beforeSnapshot, afterSnapshot);

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: {
        name: data.name,
        status: data.status,
        clientName: data.clientName,
        contractNo: data.contractNo || null,
        siteAddress: data.siteAddress || null,
        startDate: data.startDate ? new Date(`${data.startDate}T00:00:00Z`) : null,
        targetDate: data.targetDate ? new Date(`${data.targetDate}T00:00:00Z`) : null,
        notes: data.notes || null,
      },
    });

    await recordActivityLog(
      {
        action: "PROJECT_ADMIN_UPDATED",
        module: "PROJECT",
        actionKind: "UPDATE",
        entityType: "Project",
        entityId: projectId,
        entityLabel: `${existing.code} · ${data.name}`,
        projectId,
        projectCode: existing.code,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: statusChanged
          ? `เปลี่ยนสถานะโครงการ ${existing.code} จาก ${existing.status} เป็น ${data.status}`
          : `แก้ไขข้อมูลโครงการ ${existing.code} จากหน้าตั้งค่าแอดมิน`,
        changedFields: diff.changedFields,
        beforeData: beforeSnapshot,
        afterData: afterSnapshot,
        reason: reason?.trim() || null,
        severity: statusChanged ? "WARNING" : "INFO",
        data: { title: data.name, reference: existing.code },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
  return { success: true };
}

export async function adminSyncProjectMembersAction(
  projectId: string,
  members: Array<{ userId: string; roleInProject: ProjectMemberRole }>,
  reason?: string
) {
  const session = await requireAdminSession("PROJECT_MEMBERS_UPDATED");
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        include: { user: { select: { name: true } } },
      },
    },
  });
  if (!project) {
    throw new Error("ไม่พบโครงการนี้ในระบบ");
  }

  const uniqueMembers = Array.from(
    new Map(members.map((m) => [m.userId, m])).values()
  );

  const beforeList = project.members.map(
    (m) => `${m.user.name} (${m.roleInProject})`
  );

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({ where: { projectId } });
    for (const m of uniqueMembers) {
      await tx.projectMember.create({
        data: {
          projectId,
          userId: m.userId,
          roleInProject: m.roleInProject,
        },
      });
    }

    const afterRows = await tx.projectMember.findMany({
      where: { projectId },
      include: { user: { select: { name: true } } },
    });
    const afterList = afterRows.map(
      (m) => `${m.user.name} (${m.roleInProject})`
    );

    await recordActivityLog(
      {
        action: "PROJECT_MEMBERS_UPDATED",
        module: "PROJECT",
        actionKind: "UPDATE",
        entityType: "ProjectMember",
        entityId: projectId,
        entityLabel: `${project.code} · ${project.name}`,
        projectId,
        projectCode: project.code,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `อัปเดตทีมงานโครงการ ${project.code} (${afterList.length} คน)`,
        beforeData: { members: beforeList },
        afterData: { members: afterList },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { projectCode: project.code, memberCount: afterList.length },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}

const UpsertGateSchema = z.object({
  gateCode: z.string().trim().min(1, "กรุณาระบุรหัส Gate").max(32),
  title: z.string().trim().min(1, "กรุณาระบุชื่อ Gate").max(200),
  unlockedAction: z.string().trim().min(1, "กรุณาระบุขั้นตอนที่ปลดล็อก").max(300),
  status: z.string().trim().min(1).default("WAITING"),
  pourZone: z.string().trim().max(120).nullable().optional(),
  standardRef: z.string().trim().max(200).nullable().optional(),
  approver: z.string().trim().max(150).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function adminUpsertProjectGateAction(
  projectId: string,
  input: z.infer<typeof UpsertGateSchema>,
  reason?: string
) {
  const session = await requireAdminSession("PROJECT_GATE_ASSIGNED");
  const parsed = UpsertGateSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูล Gate ไม่ถูกต้อง");
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, code: true, name: true },
  });
  if (!project) {
    throw new Error("ไม่พบโครงการนี้");
  }

  const data = parsed.data;
  const existing = await prisma.approvalGate.findUnique({
    where: { projectId_gateCode: { projectId, gateCode: data.gateCode } },
  });

  await prisma.$transaction(async (tx) => {
    const saved = await tx.approvalGate.upsert({
      where: { projectId_gateCode: { projectId, gateCode: data.gateCode } },
      update: {
        title: data.title,
        unlockedAction: data.unlockedAction,
        status: data.status,
        pourZone: data.pourZone || null,
        standardRef: data.standardRef || null,
        approver: data.approver || null,
        notes: data.notes || null,
      },
      create: {
        projectId,
        gateCode: data.gateCode,
        title: data.title,
        unlockedAction: data.unlockedAction,
        status: data.status,
        pourZone: data.pourZone || null,
        standardRef: data.standardRef || null,
        approver: data.approver || null,
        notes: data.notes || null,
      },
    });

    await recordActivityLog(
      {
        action: "PROJECT_GATE_ASSIGNED",
        module: "QC",
        actionKind: existing ? "UPDATE" : "CREATE",
        entityType: "ApprovalGate",
        entityId: saved.id,
        entityLabel: `${project.code} · ${data.gateCode}`,
        projectId,
        projectCode: project.code,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ตั้งค่าและแต่งตั้งผู้อนุมัติ Gate ${data.gateCode} โครงการ ${project.code}${data.approver ? ` (${data.approver})` : ""}`,
        beforeData: existing
          ? {
              approver: existing.approver,
              status: existing.status,
              pourZone: existing.pourZone,
              standardRef: existing.standardRef,
            }
          : null,
        afterData: {
          approver: data.approver || null,
          status: data.status,
          pourZone: data.pourZone || null,
          standardRef: data.standardRef || null,
        },
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { gateCode: data.gateCode, approver: data.approver || null },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/installation");
  revalidatePath(`/projects/${projectId}`);
  return { success: true };
}

export async function adminInitializeProjectGatesAction(projectId: string) {
  const session = await requireAdminSession("PROJECT_GATES_INITIALIZED");
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { approvalGates: true },
  });
  if (!project) {
    throw new Error("ไม่พบโครงการนี้");
  }

  const standardGates = STANDARD_GATES_BY_WORK_TYPE[project.workType] || [];
  const existingCodes = new Set(project.approvalGates.map((g) => g.gateCode));
  const missing = standardGates.filter((g) => !existingCodes.has(g.gateCode));

  if (missing.length === 0) {
    return { success: true, createdCount: 0 };
  }

  await prisma.$transaction(async (tx) => {
    for (const gate of missing) {
      await tx.approvalGate.create({
        data: {
          projectId,
          gateCode: gate.gateCode,
          title: gate.title,
          unlockedAction: gate.unlockedAction,
          standardRef: gate.standardRef,
          status: "WAITING",
        },
      });
    }

    await recordActivityLog(
      {
        action: "PROJECT_GATES_INITIALIZED",
        module: "QC",
        actionKind: "CREATE",
        entityType: "ApprovalGate",
        entityId: projectId,
        entityLabel: `${project.code} (${project.workType})`,
        projectId,
        projectCode: project.code,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `สร้าง Quality Gate มาตรฐาน ${missing.length} จุด สำหรับโครงการ ${project.code}`,
        afterData: { createdGates: missing.map((g) => g.gateCode) },
        severity: "INFO",
        data: { workType: project.workType, createdCount: missing.length },
      },
      tx
    );
  });

  revalidatePath("/settings");
  revalidatePath("/installation");
  revalidatePath(`/projects/${projectId}`);
  return { success: true, createdCount: missing.length };
}

export async function saveProjectWizardDefaultsAction(
  input: ProjectWizardDefaults,
  reason?: string
) {
  const session = await requireAdminSession("PROJECT_WIZARD_DEFAULTS_UPDATED");
  const parsed = ProjectWizardDefaultsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ค่าเริ่มต้นโครงการไม่ถูกต้อง");
  }

  const [before, policy] = await Promise.all([
    getProjectWizardDefaults(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(policy.mandatoryReasonActions, "SETTINGS_CHANGE", reason);

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "projects",
      "wizard_defaults",
      after,
      { id: session.user.id, name: session.user.name },
      "ค่าเริ่มต้นสำหรับหน้าสร้างโครงการใหม่",
      tx
    );

    await recordActivityLog(
      {
        action: "PROJECT_WIZARD_DEFAULTS_UPDATED",
        module: "PROJECT",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "projects.wizard_defaults",
        entityLabel: "ค่าเริ่มต้นการสร้างโครงการใหม่",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `อัปเดตค่าเริ่มต้นหน้าสร้างโครงการใหม่ (${diff.changedFields.length} รายการ)`,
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
  revalidatePath("/projects/new");
  return { success: true, data: after };
}
