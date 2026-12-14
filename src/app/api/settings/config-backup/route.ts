import { auth } from "@/auth";
import { recordActivityLog } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "SYSTEM_ADMIN") {
    await recordActivityLog({
      action: "PERMISSION_DENIED",
      module: "SYSTEM",
      actionKind: "SECURITY",
      status: "DENIED",
      severity: "WARNING",
      userId: session.user.id,
      actorName: session.user.name ?? null,
      actorEmail: session.user.email ?? null,
      actorRole: session.user.role,
      summary: "ถูกปฏิเสธสิทธิ์ส่งออกไฟล์สำรองการตั้งค่าระบบ",
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [
    systemSettingsRaw,
    menuConfigs,
    rolePermissionPolicies,
    workflowTemplates,
    masterDataItems,
  ] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: [{ group: "asc" }, { key: "asc" }] }),
    prisma.menuConfig.findMany({ orderBy: [{ scope: "asc" }, { sortOrder: "asc" }] }),
    prisma.rolePermissionPolicy.findMany({ orderBy: [{ role: "asc" }, { module: "asc" }] }),
    prisma.workflowTemplate.findMany({ orderBy: [{ kind: "asc" }, { workType: "asc" }] }),
    prisma.masterDataItem.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] }),
  ]);

  // Redact API key secrets before exporting
  const systemSettings = systemSettingsRaw.map((s) => {
    if (
      s.group === "integrations" &&
      s.key === "maps" &&
      s.value &&
      typeof s.value === "object" &&
      !Array.isArray(s.value)
    ) {
      const val = { ...(s.value as Record<string, unknown>) };
      if (typeof val.googleMapsApiKey === "string" && val.googleMapsApiKey.trim()) {
        val.googleMapsApiKey = "[REDACTED]";
      }
      return {
        group: s.group,
        key: s.key,
        value: val,
        description: s.description,
      };
    }
    return {
      group: s.group,
      key: s.key,
      value: s.value,
      description: s.description,
    };
  });

  const payload = {
    schemaVersion: "pcc-pms-2026-settings-v1",
    exportedAt: new Date().toISOString(),
    exportedBy: session.user.email,
    systemSettings,
    menuConfigs,
    rolePermissionPolicies: rolePermissionPolicies.map((p) => ({
      ...p,
      maxApproveAmount:
        p.maxApproveAmount !== null ? Number(p.maxApproveAmount) : null,
    })),
    workflowTemplates,
    masterDataItems,
  };

  await recordActivityLog({
    action: "SETTINGS_CONFIG_EXPORTED",
    module: "SYSTEM",
    actionKind: "EXPORT",
    entityType: "SystemSetting",
    entityId: "backup.export",
    entityLabel: "PCC Settings Backup JSON",
    userId: session.user.id,
    actorName: session.user.name ?? null,
    actorEmail: session.user.email ?? null,
    actorRole: session.user.role,
    summary: `ส่งออกไฟล์สำรองการตั้งค่าระบบ (Settings ${systemSettings.length}, Menus ${menuConfigs.length}, Master ${masterDataItems.length})`,
    severity: "WARNING",
    data: {
      settingsCount: systemSettings.length,
      menuCount: menuConfigs.length,
      masterCount: masterDataItems.length,
    },
  });

  const dateTag = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Bangkok",
  });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pcc-settings-backup-${dateTag}.json"`,
    },
  });
}
