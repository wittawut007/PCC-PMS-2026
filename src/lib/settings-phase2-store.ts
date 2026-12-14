import { prisma } from "@/lib/prisma";
import { getSystemSetting } from "@/lib/settings-store";
import {
  DEFAULT_INTERNAL_CONTROL_POLICY,
  DEFAULT_PROJECT_WIZARD_DEFAULTS,
  DEFAULT_ROLE_PERMISSION_POLICIES,
  DEFAULT_ROLE_ROUTING_SETTINGS,
  InternalControlPolicySchema,
  ProjectWizardDefaultsSchema,
  RoleRoutingSettingsSchema,
  getMenuDefaultsForScope,
  type AdminProjectRow,
  type DelegationRuleItem,
  type InternalControlPolicy,
  type MenuConfigItem,
  type MenuScope,
  type PermissionActionCode,
  type ProjectWizardDefaults,
  type RolePermissionRow,
  type RoleRoutingSettings,
} from "@/lib/settings-phase2-defaults";
import type { UserRole } from "@prisma/client";

export async function getMenuConfigs(scope: MenuScope): Promise<MenuConfigItem[]> {
  const defaults = getMenuDefaultsForScope(scope);
  try {
    const rows = await prisma.menuConfig.findMany({
      where: { scope },
      orderBy: { sortOrder: "asc" },
    });
    if (rows.length === 0) return defaults;

    const rowMap = new Map(rows.map((r) => [r.code, r]));
    const merged: MenuConfigItem[] = defaults.map((def) => {
      const saved = rowMap.get(def.code);
      if (!saved) return def;
      return {
        scope,
        code: def.code,
        label: saved.label || def.label,
        href: saved.href ?? def.href,
        icon: saved.icon ?? def.icon,
        sortOrder: saved.sortOrder,
        isVisible: saved.isVisible,
        allowedRoles: (saved.allowedRoles || []) as UserRole[],
      };
    });

    // Include any extra custom items saved in DB not in defaults
    for (const r of rows) {
      if (!defaults.some((d) => d.code === r.code)) {
        merged.push({
          scope,
          code: r.code,
          label: r.label,
          href: r.href,
          icon: r.icon,
          sortOrder: r.sortOrder,
          isVisible: r.isVisible,
          allowedRoles: (r.allowedRoles || []) as UserRole[],
        });
      }
    }

    return merged.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return defaults;
  }
}

export async function getAllMenuConfigs() {
  const [sidebar, projectTabs, mobileModules] = await Promise.all([
    getMenuConfigs("DESKTOP_SIDEBAR"),
    getMenuConfigs("PROJECT_TAB"),
    getMenuConfigs("MOBILE_MODULE"),
  ]);
  return { sidebar, projectTabs, mobileModules };
}

export async function getRoleRoutingSettings(): Promise<RoleRoutingSettings> {
  const raw = await getSystemSetting(
    "navigation",
    "role_routing",
    DEFAULT_ROLE_ROUTING_SETTINGS
  );
  const parsed = RoleRoutingSettingsSchema.safeParse({
    ...DEFAULT_ROLE_ROUTING_SETTINGS,
    ...raw,
    landingRoutes: {
      ...DEFAULT_ROLE_ROUTING_SETTINGS.landingRoutes,
      ...(raw.landingRoutes && typeof raw.landingRoutes === "object"
        ? raw.landingRoutes
        : {}),
    },
  });
  return parsed.success ? parsed.data : DEFAULT_ROLE_ROUTING_SETTINGS;
}

export async function getRolePermissionPolicies(): Promise<RolePermissionRow[]> {
  try {
    const rows = await prisma.rolePermissionPolicy.findMany();
    if (rows.length === 0) return DEFAULT_ROLE_PERMISSION_POLICIES;

    const map = new Map(rows.map((r) => [`${r.role}:${r.module}`, r]));
    return DEFAULT_ROLE_PERMISSION_POLICIES.map((def) => {
      const saved = map.get(`${def.role}:${def.module}`);
      if (!saved) return def;
      return {
        role: saved.role,
        module: saved.module,
        actions: (saved.actions || []) as PermissionActionCode[],
        canViewCost: saved.canViewCost,
        maxApproveAmount:
          saved.maxApproveAmount !== null ? Number(saved.maxApproveAmount) : null,
        notes: saved.notes,
      };
    });
  } catch {
    return DEFAULT_ROLE_PERMISSION_POLICIES;
  }
}

export async function getInternalControlPolicy(): Promise<InternalControlPolicy> {
  const raw = await getSystemSetting(
    "governance",
    "internal_controls",
    DEFAULT_INTERNAL_CONTROL_POLICY
  );
  const parsed = InternalControlPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_INTERNAL_CONTROL_POLICY;
}

export async function getDelegationRules(): Promise<DelegationRuleItem[]> {
  try {
    const [rules, users, projects] = await Promise.all([
      prisma.delegationRule.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.user.findMany({ select: { id: true, name: true, role: true } }),
      prisma.project.findMany({ select: { id: true, code: true, name: true } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const projectMap = new Map(projects.map((p) => [p.id, p]));

    return rules.map((r) => {
      const delegator = userMap.get(r.delegatorId);
      const delegatee = userMap.get(r.delegateeId);
      const proj = r.projectId ? projectMap.get(r.projectId) : null;
      return {
        id: r.id,
        delegatorId: r.delegatorId,
        delegatorName: delegator?.name || r.delegatorId,
        delegatorRole: delegator?.role || "",
        delegateeId: r.delegateeId,
        delegateeName: delegatee?.name || r.delegateeId,
        delegateeRole: delegatee?.role || "",
        projectId: r.projectId,
        projectCode: proj?.code || null,
        projectName: proj?.name || null,
        scope: r.scope,
        maxAmount: r.maxAmount !== null ? Number(r.maxAmount) : null,
        validFrom: r.validFrom.toISOString(),
        validTo: r.validTo.toISOString(),
        reason: r.reason,
        isActive: r.isActive,
        createdAt: r.createdAt.toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function getProjectWizardDefaults(): Promise<ProjectWizardDefaults> {
  const raw = await getSystemSetting(
    "projects",
    "wizard_defaults",
    DEFAULT_PROJECT_WIZARD_DEFAULTS
  );
  const parsed = ProjectWizardDefaultsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_PROJECT_WIZARD_DEFAULTS;
}

export async function getAdminProjectsData(): Promise<AdminProjectRow[]> {
  const projects = await prisma.project.findMany({
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { assignedAt: "asc" },
      },
      approvalGates: {
        orderBy: { gateCode: "asc" },
      },
      ncrRecords: {
        where: { status: { not: "CLOSED" } },
        select: { id: true },
      },
      _count: {
        select: {
          workPackages: true,
          tasks: true,
        },
      },
    },
    orderBy: { code: "asc" },
  });

  return projects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    workType: p.workType,
    status: p.status,
    clientName: p.clientName,
    contractNo: p.contractNo,
    siteAddress: p.siteAddress,
    startDate: p.startDate ? p.startDate.toISOString().slice(0, 10) : null,
    targetDate: p.targetDate ? p.targetDate.toISOString().slice(0, 10) : null,
    notes: p.notes,
    packageCount: p._count.workPackages,
    taskCount: p._count.tasks,
    openNcrCount: p.ncrRecords.length,
    members: p.members.map((m) => ({
      id: m.id,
      userId: m.userId,
      userName: m.user.name,
      userEmail: m.user.email,
      userRole: m.user.role,
      roleInProject: m.roleInProject,
    })),
    gates: p.approvalGates.map((g) => ({
      id: g.id,
      gateCode: g.gateCode,
      title: g.title,
      unlockedAction: g.unlockedAction,
      status: g.status,
      pourZone: g.pourZone,
      standardRef: g.standardRef,
      approver: g.approver,
      notes: g.notes,
      updatedAt: g.updatedAt.toISOString(),
    })),
  }));
}
