import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSystemSetting } from "@/lib/settings-store";
import {
  WORK_TYPE_TEMPLATES,
  getTemplateForWorkType,
  type TemplateItem,
} from "@/lib/templates";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import {
  AiIntegrationSchema,
  DEFAULT_AI_INTEGRATION,
  DEFAULT_HANDOVER_TEMPLATE_ITEMS,
  DEFAULT_MAINTENANCE_POLICY,
  DEFAULT_MAPS_INTEGRATION,
  DEFAULT_MASTER_DATA_ITEMS,
  DEFAULT_NCR_POLICY,
  DEFAULT_NOTIFICATION_POLICY,
  DEFAULT_NUMBERING_SETTINGS,
  DEFAULT_OWNER_PORTAL_POLICY,
  DEFAULT_QC_CHECKLISTS_BY_WORK_TYPE,
  DEFAULT_SECURITY_POLICY,
  DEFAULT_STORAGE_POLICY,
  MaintenancePolicySchema,
  MapsIntegrationSchema,
  NcrPolicySchema,
  NotificationPolicySchema,
  NumberingSettingsSchema,
  OwnerPortalPolicySchema,
  SecurityPolicySchema,
  StoragePolicySchema,
  type AiIntegrationSettings,
  type EnvIntegrationStatus,
  type HandoverTemplateItem,
  type MaintenancePolicy,
  type MapsIntegrationSettings,
  type MasterDataItemRow,
  type NcrPolicy,
  type NotificationPolicy,
  type NumberingSettings,
  type OwnerPortalPolicy,
  type SecurityPolicy,
  type StoragePolicy,
  type SystemHealthStats,
  type WorkflowTemplateRecord,
} from "@/lib/settings-phase34-defaults";

const WORK_TYPES = ["F", "RW", "RWF", "PT"] as const;

export async function getWorkflowTemplates(): Promise<WorkflowTemplateRecord[]> {
  try {
    const rows = await prisma.workflowTemplate.findMany({
      orderBy: [{ kind: "asc" }, { workType: "asc" }, { updatedAt: "desc" }],
    });

    const records: WorkflowTemplateRecord[] = rows.map((r) => ({
      id: r.id,
      kind: r.kind as WorkflowTemplateRecord["kind"],
      workType: r.workType,
      code: r.code,
      name: r.name,
      version: r.version,
      items: Array.isArray(r.items) ? r.items : [],
      effectiveDate: r.effectiveDate ? r.effectiveDate.toISOString().slice(0, 10) : null,
      approvedBy: r.approvedBy,
      isActive: r.isActive,
      notes: r.notes,
      updatedAt: r.updatedAt.toISOString(),
    }));

    // Ensure defaults appear if not yet saved in DB
    for (const wt of WORK_TYPES) {
      if (!records.some((r) => r.kind === "WBS" && r.workType === wt && r.isActive)) {
        records.push({
          id: `default-wbs-${wt}`,
          kind: "WBS",
          workType: wt,
          code: `WBS-${wt}`,
          name: `แม่แบบ WBS มาตรฐาน (${wt})`,
          version: "1.0",
          items: (WORK_TYPE_TEMPLATES[wt] || []).map((t) => ({
            code: t.code,
            title: t.title,
            type: t.type,
            duration: t.duration ?? 1,
            predecessor: t.predecessor || "",
            responsible: t.responsible || "วิศวกรโครงการ",
            criteria: t.criteria || "",
          })),
          effectiveDate: null,
          approvedBy: "ค่ามาตรฐานระบบ",
          isActive: true,
          notes: "โหลดจาก templates.json เริ่มต้น",
          updatedAt: new Date(0).toISOString(),
        });
      }
      if (
        !records.some(
          (r) => r.kind === "QC_CHECKLIST" && r.workType === wt && r.isActive
        )
      ) {
        records.push({
          id: `default-qc-${wt}`,
          kind: "QC_CHECKLIST",
          workType: wt,
          code: `QC-${wt}`,
          name: `แม่แบบจุดตรวจ QC (${wt})`,
          version: "1.0",
          items: DEFAULT_QC_CHECKLISTS_BY_WORK_TYPE[wt],
          effectiveDate: null,
          approvedBy: "ค่ามาตรฐานระบบ",
          isActive: true,
          notes: "Checklist มาตรฐานตามประเภทงาน",
          updatedAt: new Date(0).toISOString(),
        });
      }
    }

    if (!records.some((r) => r.kind === "HANDOVER" && r.isActive)) {
      records.push({
        id: "default-handover",
        kind: "HANDOVER",
        workType: null,
        code: "HANDOVER-STD",
        name: "แม่แบบรายการส่งมอบโครงการมาตรฐาน",
        version: "1.0",
        items: DEFAULT_HANDOVER_TEMPLATE_ITEMS,
        effectiveDate: null,
        approvedBy: "ค่ามาตรฐานระบบ",
        isActive: true,
        notes: "รายการตรวจรับมอบมาตรฐาน 5 หมวด",
        updatedAt: new Date(0).toISOString(),
      });
    }

    return records;
  } catch {
    return [];
  }
}

export async function getActiveWbsTemplate(
  workType: string
): Promise<TemplateItem[]> {
  const wt = workType.toUpperCase();
  try {
    const active = await prisma.workflowTemplate.findFirst({
      where: { kind: "WBS", workType: wt, isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    if (active && Array.isArray(active.items) && active.items.length > 0) {
      return active.items as unknown as TemplateItem[];
    }
  } catch {
    // fallback below
  }
  return getTemplateForWorkType(wt);
}

export async function getActiveHandoverTemplate(): Promise<HandoverTemplateItem[]> {
  try {
    const active = await prisma.workflowTemplate.findFirst({
      where: { kind: "HANDOVER", isActive: true },
      orderBy: { updatedAt: "desc" },
    });
    if (active && Array.isArray(active.items) && active.items.length > 0) {
      return active.items as unknown as HandoverTemplateItem[];
    }
  } catch {
    // fallback below
  }
  return DEFAULT_HANDOVER_TEMPLATE_ITEMS;
}

export async function getNcrPolicy(): Promise<NcrPolicy> {
  const raw = await getSystemSetting("workflow", "ncr_policy", DEFAULT_NCR_POLICY);
  const parsed = NcrPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_NCR_POLICY;
}

export async function getMasterDataItems(
  category?: string
): Promise<MasterDataItemRow[]> {
  try {
    const rows = await prisma.masterDataItem.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { code: "asc" }],
    });

    const dbCategories = new Set(rows.map((r) => r.category));
    const result: MasterDataItemRow[] = rows.map((r) => ({
      id: r.id,
      category: r.category,
      code: r.code,
      label: r.label,
      description: r.description,
      metadata:
        r.metadata && typeof r.metadata === "object" && !Array.isArray(r.metadata)
          ? (r.metadata as Record<string, unknown>)
          : null,
      sortOrder: r.sortOrder,
      isActive: r.isActive,
    }));

    // Include defaults for categories that haven't been seeded/customized yet
    for (const def of DEFAULT_MASTER_DATA_ITEMS) {
      if (category && def.category !== category) continue;
      if (!dbCategories.has(def.category)) {
        result.push({
          id: `default-${def.category}-${def.code}`,
          ...def,
        });
      }
    }

    return result;
  } catch {
    return DEFAULT_MASTER_DATA_ITEMS.filter(
      (d) => !category || d.category === category
    ).map((d) => ({
      id: `default-${d.category}-${d.code}`,
      ...d,
    }));
  }
}

export async function getNumberingSettings(): Promise<NumberingSettings> {
  const raw = await getSystemSetting(
    "master",
    "document_numbering",
    DEFAULT_NUMBERING_SETTINGS
  );
  const parsed = NumberingSettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_NUMBERING_SETTINGS;
}

export async function getOwnerPortalPolicy(): Promise<OwnerPortalPolicy> {
  const raw = await getSystemSetting(
    "portal",
    "owner_portal",
    DEFAULT_OWNER_PORTAL_POLICY
  );
  const parsed = OwnerPortalPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_OWNER_PORTAL_POLICY;
}

export async function getNotificationPolicy(): Promise<NotificationPolicy> {
  const raw = await getSystemSetting(
    "notifications",
    "alert_rules",
    DEFAULT_NOTIFICATION_POLICY
  );
  const parsed = NotificationPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_NOTIFICATION_POLICY;
}

export async function getMapsIntegrationSettings(): Promise<MapsIntegrationSettings> {
  const raw = await getSystemSetting(
    "integrations",
    "maps",
    DEFAULT_MAPS_INTEGRATION
  );
  const parsed = MapsIntegrationSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_MAPS_INTEGRATION;
}

export async function getAiIntegrationSettings(): Promise<AiIntegrationSettings> {
  const raw = await getSystemSetting(
    "integrations",
    "ai",
    DEFAULT_AI_INTEGRATION
  );
  const parsed = AiIntegrationSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_AI_INTEGRATION;
}

export async function getStoragePolicy(): Promise<StoragePolicy> {
  const raw = await getSystemSetting(
    "integrations",
    "storage",
    DEFAULT_STORAGE_POLICY
  );
  const parsed = StoragePolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_STORAGE_POLICY;
}

export async function getSecurityPolicy(): Promise<SecurityPolicy> {
  const raw = await getSystemSetting(
    "security",
    "policy",
    DEFAULT_SECURITY_POLICY
  );
  const parsed = SecurityPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_SECURITY_POLICY;
}

export async function getMaintenancePolicy(): Promise<MaintenancePolicy> {
  const raw = await getSystemSetting(
    "system",
    "maintenance",
    DEFAULT_MAINTENANCE_POLICY
  );
  const parsed = MaintenancePolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_MAINTENANCE_POLICY;
}

export async function getSystemHealthStats(): Promise<SystemHealthStats> {
  const started = Date.now();
  let dbStatus: "OK" | "ERROR" = "OK";
  let counts = {
    users: 0,
    activeUsers: 0,
    projects: 0,
    workPackages: 0,
    tasks: 0,
    auditLogs: 0,
    evidenceFiles: 0,
    systemSettings: 0,
  };

  try {
    const [
      users,
      activeUsers,
      projects,
      workPackages,
      tasks,
      auditLogs,
      evidenceFiles,
      systemSettings,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.project.count(),
      prisma.workPackage.count(),
      prisma.task.count(),
      prisma.auditLog.count(),
      prisma.evidenceFile.count(),
      prisma.systemSetting.count(),
    ]);
    counts = {
      users,
      activeUsers,
      projects,
      workPackages,
      tasks,
      auditLogs,
      evidenceFiles,
      systemSettings,
    };
  } catch {
    dbStatus = "ERROR";
  }

  const dbLatencyMs = Math.max(1, Date.now() - started);
  const docsDir = path.join(process.cwd(), ".data", "documents");
  let fileCount = 0;
  let totalBytes = 0;

  try {
    const entries = await fs.readdir(docsDir, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      fileCount++;
      const st = await fs.stat(path.join(docsDir, ent.name));
      totalBytes += st.size;
    }
  } catch {
    // directory may not exist yet
  }

  return {
    dbStatus,
    dbLatencyMs,
    checkedAt: new Date().toISOString(),
    counts,
    storage: {
      directory: ".data/documents",
      fileCount,
      totalBytes,
    },
  };
}

export function getEnvIntegrationStatus(): EnvIntegrationStatus {
  return {
    geminiConfigured: isGeminiConfigured(),
    geminiEnvModel: process.env.GEMINI_MODEL?.trim() || null,
    mapsEnvProvider:
      process.env.MAP_PROVIDER?.trim().toLowerCase() === "google"
        ? "google"
        : "osm",
    hasMapsEnvKey: Boolean(process.env.GOOGLE_MAPS_BROWSER_API_KEY?.trim()),
  };
}
