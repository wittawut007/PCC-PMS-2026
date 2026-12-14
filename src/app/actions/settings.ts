"use server";

import { auth } from "@/auth";
import { getSettingsData } from "@/app/actions/phase4";
import {
  computeFieldDiff,
  queryActivityLogs,
  recordActivityLog,
  type ActivityLogFilter,
  type ActivityLogQueryResult,
} from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import {
  ActivityLogPolicySchema,
  OrganizationSettingsSchema,
  type ActivityLogPolicy,
  type OrganizationSettings,
} from "@/lib/settings-defaults";
import {
  getActivityLogPolicy,
  getOrganizationSettings,
  setSystemSetting,
} from "@/lib/settings-store";
import {
  getAdminProjectsData,
  getAllMenuConfigs,
  getDelegationRules,
  getInternalControlPolicy,
  getProjectWizardDefaults,
  getRolePermissionPolicies,
  getRoleRoutingSettings,
} from "@/lib/settings-phase2-store";
import type {
  AdminProjectRow,
  DelegationRuleItem,
  InternalControlPolicy,
  MenuConfigItem,
  ProjectWizardDefaults,
  RolePermissionRow,
  RoleRoutingSettings,
} from "@/lib/settings-phase2-defaults";
import {
  getAiIntegrationSettings,
  getEnvIntegrationStatus,
  getMaintenancePolicy,
  getMapsIntegrationSettings,
  getMasterDataItems,
  getNcrPolicy,
  getNotificationPolicy,
  getNumberingSettings,
  getOwnerPortalPolicy,
  getSecurityPolicy,
  getStoragePolicy,
  getSystemHealthStats,
  getWorkflowTemplates,
} from "@/lib/settings-phase34-store";
import type {
  AiIntegrationSettings,
  EnvIntegrationStatus,
  MaintenancePolicy,
  MapsIntegrationSettings,
  MasterDataItemRow,
  NcrPolicy,
  NotificationPolicy,
  NumberingSettings,
  OwnerPortalPolicy,
  SecurityPolicy,
  StoragePolicy,
  SystemHealthStats,
  WorkflowTemplateRecord,
} from "@/lib/settings-phase34-defaults";
import { ProjectMemberRole, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export interface SettingsUserProjectItem {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  projectStatus: string;
  roleInProject: ProjectMemberRole;
}

export interface SettingsUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  phone: string | null;
  department: string | null;
  jobTitle: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  projectMembers: SettingsUserProjectItem[];
}

export interface SettingsProjectSummary {
  id: string;
  code: string;
  name: string;
  status: string;
}

export interface SettingsBootstrapData {
  currentUser: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  canEdit: boolean;
  canViewActivityLog: boolean;
  organization: OrganizationSettings;
  activityLogPolicy: ActivityLogPolicy;
  users: SettingsUserRow[];
  projects: SettingsProjectSummary[];
  activityLogs: ActivityLogQueryResult;
  rolePermissions: Awaited<ReturnType<typeof getSettingsData>>["rolePermissions"];
  policyNotice: string;
  menuConfigs: {
    sidebar: MenuConfigItem[];
    projectTabs: MenuConfigItem[];
    mobileModules: MenuConfigItem[];
  };
  roleRouting: RoleRoutingSettings;
  permissionPolicies: RolePermissionRow[];
  internalControls: InternalControlPolicy;
  delegations: DelegationRuleItem[];
  adminProjects: AdminProjectRow[];
  wizardDefaults: ProjectWizardDefaults;
  workflowTemplates: WorkflowTemplateRecord[];
  ncrPolicy: NcrPolicy;
  masterDataItems: MasterDataItemRow[];
  numberingSettings: NumberingSettings;
  ownerPortalPolicy: OwnerPortalPolicy;
  notificationPolicy: NotificationPolicy;
  mapsIntegration: MapsIntegrationSettings;
  aiIntegration: AiIntegrationSettings;
  storagePolicy: StoragePolicy;
  securityPolicy: SecurityPolicy;
  maintenancePolicy: MaintenancePolicy;
  systemHealth: SystemHealthStats;
  envStatus: EnvIntegrationStatus;
}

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
  policy: ActivityLogPolicy,
  actionKey: string,
  reason?: string | null
) {
  if (policy.mandatoryReasonActions.includes(actionKey) && !reason?.trim()) {
    throw new Error("กรุณาระบุเหตุผลการเปลี่ยนแปลงตามนโยบายการเก็บประวัติของระบบ");
  }
}

export async function getSettingsBootstrapData(): Promise<SettingsBootstrapData> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนเข้าหน้าตั้งค่า");
  }

  const canEdit = session.user.role === "SYSTEM_ADMIN";
  const canViewActivityLog = ["SYSTEM_ADMIN", "EXECUTIVE", "PM"].includes(
    session.user.role
  );

  const [
    organization,
    activityLogPolicy,
    usersRaw,
    projects,
    activityLogs,
    legacy,
    menuConfigs,
    roleRouting,
    permissionPolicies,
    internalControls,
    delegations,
    adminProjects,
    wizardDefaults,
    workflowTemplates,
    ncrPolicy,
    masterDataItems,
    numberingSettings,
    ownerPortalPolicy,
    notificationPolicy,
    mapsIntegration,
    aiIntegration,
    storagePolicy,
    securityPolicy,
    maintenancePolicy,
    systemHealth,
  ] = await Promise.all([
    getOrganizationSettings(),
    getActivityLogPolicy(),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        phone: true,
        department: true,
        jobTitle: true,
        lastLoginAt: true,
        createdAt: true,
        projectMembers: {
          select: {
            id: true,
            projectId: true,
            roleInProject: true,
            project: {
              select: { id: true, code: true, name: true, status: true },
            },
          },
          orderBy: { assignedAt: "desc" },
        },
      },
      orderBy: [{ isActive: "desc" }, { role: "asc" }, { name: "asc" }],
    }),
    prisma.project.findMany({
      select: { id: true, code: true, name: true, status: true },
      orderBy: { code: "asc" },
    }),
    canViewActivityLog
      ? queryActivityLogs({ page: 1, pageSize: 25 })
      : Promise.resolve<ActivityLogQueryResult>({
          items: [],
          total: 0,
          page: 1,
          pageSize: 25,
          totalPages: 1,
          kpis: {
            todayCount: 0,
            approvalCount: 0,
            adminSettingsCount: 0,
            alertCount: 0,
          },
        }),
    getSettingsData(),
    getAllMenuConfigs(),
    getRoleRoutingSettings(),
    getRolePermissionPolicies(),
    getInternalControlPolicy(),
    getDelegationRules(),
    getAdminProjectsData(),
    getProjectWizardDefaults(),
    getWorkflowTemplates(),
    getNcrPolicy(),
    getMasterDataItems(),
    getNumberingSettings(),
    getOwnerPortalPolicy(),
    getNotificationPolicy(),
    getMapsIntegrationSettings(),
    getAiIntegrationSettings(),
    getStoragePolicy(),
    getSecurityPolicy(),
    getMaintenancePolicy(),
    getSystemHealthStats(),
  ]);
  const envStatus = getEnvIntegrationStatus();

  const users: SettingsUserRow[] = usersRaw.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    phone: u.phone,
    department: u.department,
    jobTitle: u.jobTitle,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
    projectMembers: u.projectMembers.map((pm) => ({
      id: pm.id,
      projectId: pm.projectId,
      projectCode: pm.project.code,
      projectName: pm.project.name,
      projectStatus: pm.project.status,
      roleInProject: pm.roleInProject,
    })),
  }));

  return {
    currentUser: {
      id: session.user.id,
      name: session.user.name || "ผู้ใช้งาน",
      email: session.user.email || "",
      role: session.user.role,
    },
    canEdit,
    canViewActivityLog,
    organization,
    activityLogPolicy,
    users,
    projects,
    activityLogs,
    rolePermissions: legacy.rolePermissions,
    policyNotice: legacy.policyNotice,
    menuConfigs,
    roleRouting,
    permissionPolicies,
    internalControls,
    delegations,
    adminProjects,
    wizardDefaults,
    workflowTemplates,
    ncrPolicy,
    masterDataItems,
    numberingSettings,
    ownerPortalPolicy,
    notificationPolicy,
    mapsIntegration,
    aiIntegration,
    storagePolicy,
    securityPolicy,
    maintenancePolicy,
    systemHealth,
    envStatus,
  };
}

export async function updateOrganizationSettingsAction(
  input: OrganizationSettings,
  reason?: string
) {
  const session = await requireAdminSession("ORG_SETTINGS_UPDATED");
  const parsed = OrganizationSettingsSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลองค์กรไม่ถูกต้อง");
  }

  const [before, policy] = await Promise.all([
    getOrganizationSettings(),
    getActivityLogPolicy(),
  ]);
  assertMandatoryReason(policy, "SETTINGS_CHANGE", reason);

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "organization",
      "general",
      after,
      { id: session.user.id, name: session.user.name },
      "ข้อมูลองค์กร Branding และค่าภูมิภาคของระบบ",
      tx
    );

    await recordActivityLog(
      {
        action: "ORG_SETTINGS_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "organization.general",
        entityLabel: `${after.systemFullName} (${after.companyNameTh})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `แก้ไขข้อมูลองค์กรและระบบ (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "INFO",
        data: { title: "ข้อมูลองค์กรและระบบ", changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/", "layout");
  revalidatePath("/settings");
  return { success: true, data: after };
}

export async function updateActivityLogPolicyAction(
  input: ActivityLogPolicy,
  reason?: string
) {
  const session = await requireAdminSession("ACTIVITY_LOG_POLICY_UPDATED");
  const parsed = ActivityLogPolicySchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "นโยบายการเก็บประวัติไม่ถูกต้อง");
  }

  const before = await getActivityLogPolicy();
  assertMandatoryReason(before, "SETTINGS_CHANGE", reason);

  const after = parsed.data;
  const diff = computeFieldDiff(
    before as unknown as Record<string, unknown>,
    after as unknown as Record<string, unknown>
  );

  await prisma.$transaction(async (tx) => {
    await setSystemSetting(
      "activity_log",
      "policy",
      after,
      { id: session.user.id, name: session.user.name },
      "นโยบายการบันทึกและเก็บรักษา Activity Log",
      tx
    );

    await recordActivityLog(
      {
        action: "ACTIVITY_LOG_POLICY_UPDATED",
        module: "SETTINGS",
        actionKind: "UPDATE",
        entityType: "SystemSetting",
        entityId: "activity_log.policy",
        entityLabel: "นโยบายการเก็บประวัติการทำงาน",
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `ปรับปรุงนโยบายการเก็บประวัติการทำงาน (${diff.changedFields.length} รายการ)`,
        changedFields: diff.changedFields,
        beforeData: before,
        afterData: after,
        reason: reason?.trim() || null,
        severity: "WARNING",
        data: { title: "นโยบายการเก็บประวัติการทำงาน", changedFields: diff.changedFields },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true, data: after };
}

const ProjectMemberAssignmentSchema = z.object({
  projectId: z.string().min(1),
  roleInProject: z.nativeEnum(ProjectMemberRole),
});

const CreateUserSchema = z.object({
  name: z.string().trim().min(2, "กรุณาระบุชื่อ-นามสกุลอย่างน้อย 2 ตัวอักษร").max(120),
  email: z.string().trim().email("รูปแบบอีเมลไม่ถูกต้อง").max(160),
  password: z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร").max(128),
  role: z.nativeEnum(UserRole),
  phone: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  jobTitle: z.string().trim().max(100).optional().nullable(),
  isActive: z.boolean().default(true),
  projectMembers: z.array(ProjectMemberAssignmentSchema).default([]),
  reason: z.string().trim().max(500).optional(),
});

export async function createUserAction(input: z.infer<typeof CreateUserSchema>) {
  const session = await requireAdminSession("USER_CREATED");
  const parsed = CreateUserSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลผู้ใช้ไม่ถูกต้อง");
  }

  const data = parsed.data;
  const securityPolicy = await getSecurityPolicy();
  if (data.password.length < securityPolicy.minPasswordLength) {
    throw new Error(`รหัสผ่านต้องมีอย่างน้อย ${securityPolicy.minPasswordLength} ตัวอักษรตามนโยบายความปลอดภัย`);
  }
  const normalizedEmail = data.email.toLowerCase();

  const existing = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) {
    throw new Error(`อีเมล ${normalizedEmail} ถูกใช้งานในระบบแล้ว`);
  }

  const passwordHash = await bcrypt.hash(data.password, 12);
  const uniqueMembers = Array.from(
    new Map(data.projectMembers.map((m) => [m.projectId, m])).values()
  );

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: data.name,
        email: normalizedEmail,
        passwordHash,
        role: data.role,
        isActive: data.isActive,
        phone: data.phone || null,
        department: data.department || null,
        jobTitle: data.jobTitle || null,
      },
    });

    for (const member of uniqueMembers) {
      await tx.projectMember.create({
        data: {
          projectId: member.projectId,
          userId: user.id,
          roleInProject: member.roleInProject,
        },
      });
    }

    await recordActivityLog(
      {
        action: "USER_CREATED",
        module: "USER",
        actionKind: "CREATE",
        entityType: "User",
        entityId: user.id,
        entityLabel: `${user.name} (${user.email})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `สร้างบัญชีผู้ใช้ใหม่ ${user.name} (${user.role})`,
        afterData: {
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          phone: user.phone,
          department: user.department,
          jobTitle: user.jobTitle,
          projectCount: uniqueMembers.length,
        },
        reason: data.reason || null,
        severity: user.role === UserRole.SYSTEM_ADMIN ? "WARNING" : "INFO",
        data: {
          title: user.name,
          reference: user.email,
          role: user.role,
        },
      },
      tx
    );

    return user;
  });

  revalidatePath("/settings");
  return { success: true, userId: created.id };
}

const UpdateUserSchema = z.object({
  name: z.string().trim().min(2, "กรุณาระบุชื่อ-นามสกุล").max(120),
  email: z.string().trim().email("รูปแบบอีเมลไม่ถูกต้อง").max(160),
  role: z.nativeEnum(UserRole),
  phone: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  jobTitle: z.string().trim().max(100).optional().nullable(),
  projectMembers: z.array(ProjectMemberAssignmentSchema).default([]),
  reason: z.string().trim().max(500).optional(),
});

export async function updateUserAction(
  userId: string,
  input: z.infer<typeof UpdateUserSchema>
) {
  const session = await requireAdminSession("USER_UPDATED");
  const parsed = UpdateUserSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "ข้อมูลผู้ใช้ไม่ถูกต้อง");
  }

  const data = parsed.data;
  const normalizedEmail = data.email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      projectMembers: {
        select: { projectId: true, roleInProject: true },
      },
    },
  });
  if (!existing) {
    throw new Error("ไม่พบบัญชีผู้ใช้งานนี้ในระบบ");
  }

  const emailOwner = await prisma.user.findFirst({
    where: {
      email: { equals: normalizedEmail, mode: "insensitive" },
      id: { not: userId },
    },
    select: { id: true },
  });
  if (emailOwner) {
    throw new Error(`อีเมล ${normalizedEmail} ถูกใช้งานโดยบัญชีอื่นแล้ว`);
  }

  const roleChanged = existing.role !== data.role;
  if (roleChanged) {
    if (userId === session.user.id && data.role !== UserRole.SYSTEM_ADMIN) {
      throw new Error("ไม่สามารถลดระดับสิทธิ์ SYSTEM_ADMIN ของตนเองได้");
    }
    if (
      existing.role === UserRole.SYSTEM_ADMIN &&
      data.role !== UserRole.SYSTEM_ADMIN
    ) {
      const otherAdmins = await prisma.user.count({
        where: {
          id: { not: userId },
          role: UserRole.SYSTEM_ADMIN,
          isActive: true,
        },
      });
      if (otherAdmins === 0) {
        throw new Error("ต้องมีผู้ดูแลระบบ (SYSTEM_ADMIN) ที่ใช้งานอยู่อย่างน้อย 1 บัญชี");
      }
    }
    const policy = await getActivityLogPolicy();
    assertMandatoryReason(policy, "USER_ROLE_CHANGE", data.reason);
  }

  const uniqueMembers = Array.from(
    new Map(data.projectMembers.map((m) => [m.projectId, m])).values()
  );

  const beforeSnapshot = {
    name: existing.name,
    email: existing.email,
    role: existing.role,
    phone: existing.phone,
    department: existing.department,
    jobTitle: existing.jobTitle,
    projects: existing.projectMembers
      .map((m) => `${m.projectId}:${m.roleInProject}`)
      .sort(),
  };

  const afterSnapshot = {
    name: data.name,
    email: normalizedEmail,
    role: data.role,
    phone: data.phone || null,
    department: data.department || null,
    jobTitle: data.jobTitle || null,
    projects: uniqueMembers
      .map((m) => `${m.projectId}:${m.roleInProject}`)
      .sort(),
  };

  const diff = computeFieldDiff(beforeSnapshot, afterSnapshot);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        name: data.name,
        email: normalizedEmail,
        role: data.role,
        phone: data.phone || null,
        department: data.department || null,
        jobTitle: data.jobTitle || null,
      },
    });

    await tx.projectMember.deleteMany({ where: { userId } });
    for (const member of uniqueMembers) {
      await tx.projectMember.create({
        data: {
          projectId: member.projectId,
          userId,
          roleInProject: member.roleInProject,
        },
      });
    }

    const involvesAdmin =
      existing.role === UserRole.SYSTEM_ADMIN ||
      data.role === UserRole.SYSTEM_ADMIN;

    await recordActivityLog(
      {
        action: roleChanged ? "USER_ROLE_CHANGED" : "USER_UPDATED",
        module: roleChanged ? "PERMISSION" : "USER",
        actionKind: "UPDATE",
        entityType: "User",
        entityId: userId,
        entityLabel: `${data.name} (${normalizedEmail})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: roleChanged
          ? `เปลี่ยนบทบาท ${data.name} จาก ${existing.role} เป็น ${data.role}`
          : `แก้ไขข้อมูลบัญชีผู้ใช้ ${data.name}`,
        changedFields: diff.changedFields,
        beforeData: beforeSnapshot,
        afterData: afterSnapshot,
        reason: data.reason?.trim() || null,
        severity: roleChanged
          ? involvesAdmin
            ? "CRITICAL"
            : "WARNING"
          : "INFO",
        data: {
          title: data.name,
          reference: normalizedEmail,
          changedFields: diff.changedFields,
        },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true };
}

export async function resetUserPasswordAction(
  userId: string,
  newPassword: string,
  reason: string
) {
  const session = await requireAdminSession("USER_PASSWORD_RESET");
  const securityPolicy = await getSecurityPolicy();
  const minLen = Math.max(6, securityPolicy.minPasswordLength);
  if (!newPassword || newPassword.length < minLen) {
    throw new Error(`รหัสผ่านใหม่ต้องมีอย่างน้อย ${minLen} ตัวอักษรตามนโยบายความปลอดภัย`);
  }
  if (!reason?.trim()) {
    throw new Error("กรุณาระบุเหตุผลการรีเซ็ตรหัสผ่าน");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!target) {
    throw new Error("ไม่พบบัญชีผู้ใช้งานนี้");
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await tx.session.deleteMany({ where: { userId } });

    await recordActivityLog(
      {
        action: "USER_PASSWORD_RESET",
        module: "USER",
        actionKind: "SECURITY",
        entityType: "User",
        entityId: target.id,
        entityLabel: `${target.name} (${target.email})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: `รีเซ็ตรหัสผ่านบัญชี ${target.name} (${target.email})`,
        reason: reason.trim(),
        severity: "SECURITY",
        data: { title: target.name, reference: target.email },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return { success: true };
}

export async function toggleUserActiveAction(
  userId: string,
  isActive: boolean,
  reason: string,
  reassignToUserId?: string
) {
  const session = await requireAdminSession(
    isActive ? "USER_REACTIVATED" : "USER_SUSPENDED"
  );

  const policy = await getActivityLogPolicy();
  if (!isActive || policy.mandatoryReasonActions.includes("USER_SUSPEND")) {
    if (!reason?.trim()) {
      throw new Error("กรุณาระบุเหตุผลการเปลี่ยนสถานะบัญชีผู้ใช้");
    }
  }

  if (!isActive && userId === session.user.id) {
    throw new Error("ไม่สามารถระงับการใช้งานบัญชีของตนเองได้");
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    include: { projectMembers: true },
  });
  if (!target) {
    throw new Error("ไม่พบบัญชีผู้ใช้งานนี้");
  }

  if (!isActive && target.role === UserRole.SYSTEM_ADMIN) {
    const otherAdmins = await prisma.user.count({
      where: {
        id: { not: userId },
        role: UserRole.SYSTEM_ADMIN,
        isActive: true,
      },
    });
    if (otherAdmins === 0) {
      throw new Error("ไม่สามารถระงับผู้ดูแลระบบ (SYSTEM_ADMIN) คนสุดท้ายของระบบได้");
    }
  }

  let reassignedTasksCount = 0;
  let reassignedProjectsCount = 0;
  let reassignTargetName: string | null = null;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { isActive },
    });

    if (!isActive) {
      await tx.session.deleteMany({ where: { userId } });

      if (reassignToUserId && reassignToUserId !== userId) {
        const reassignTarget = await tx.user.findUnique({
          where: { id: reassignToUserId },
          select: { id: true, name: true, isActive: true },
        });
        if (!reassignTarget || !reassignTarget.isActive) {
          throw new Error("บัญชีผู้รับโอนงานค้างต้องเป็นบัญชีที่เปิดใช้งานอยู่");
        }
        reassignTargetName = reassignTarget.name;

        const updatedTasks = await tx.approvalTask.updateMany({
          where: {
            assignedTo: target.name,
            status: "PENDING",
          },
          data: {
            assignedTo: reassignTarget.name,
          },
        });
        reassignedTasksCount = updatedTasks.count;

        for (const pm of target.projectMembers) {
          const exists = await tx.projectMember.findUnique({
            where: {
              projectId_userId: {
                projectId: pm.projectId,
                userId: reassignTarget.id,
              },
            },
          });
          if (!exists) {
            await tx.projectMember.create({
              data: {
                projectId: pm.projectId,
                userId: reassignTarget.id,
                roleInProject: pm.roleInProject,
              },
            });
            reassignedProjectsCount++;
          }
        }
      }
    }

    await recordActivityLog(
      {
        action: isActive ? "USER_REACTIVATED" : "USER_SUSPENDED",
        module: "USER",
        actionKind: isActive ? "UPDATE" : "DELETE",
        entityType: "User",
        entityId: target.id,
        entityLabel: `${target.name} (${target.email})`,
        userId: session.user.id,
        actorName: session.user.name ?? null,
        actorEmail: session.user.email ?? null,
        actorRole: session.user.role,
        summary: isActive
          ? `เปิดใช้งานบัญชี ${target.name} อีกครั้ง`
          : reassignTargetName
            ? `ระงับบัญชี ${target.name} และโอนงานค้างให้ ${reassignTargetName}`
            : `ระงับการใช้งานบัญชี ${target.name}`,
        beforeData: { isActive: target.isActive },
        afterData: {
          isActive,
          reassignTo: reassignTargetName,
          reassignedTasksCount,
          reassignedProjectsCount,
        },
        reason: reason.trim(),
        severity: "WARNING",
        data: {
          title: target.name,
          reference: target.email,
          reassignedTasksCount,
          reassignedProjectsCount,
        },
      },
      tx
    );
  });

  revalidatePath("/settings");
  return {
    success: true,
    reassignedTasksCount,
    reassignedProjectsCount,
  };
}

export async function queryActivityLogsAction(
  filters: ActivityLogFilter
): Promise<ActivityLogQueryResult> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนดูประวัติการทำงาน");
  }
  if (!["SYSTEM_ADMIN", "EXECUTIVE", "PM"].includes(session.user.role)) {
    throw new Error("คุณไม่มีสิทธิ์ดูประวัติการทำงานทั้งระบบ");
  }
  return queryActivityLogs(filters);
}
