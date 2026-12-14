import { prisma } from "@/lib/prisma";
import {
  ActivityLogPolicy,
  ActivityLogPolicySchema,
  DEFAULT_ACTIVITY_LOG_POLICY,
  DEFAULT_ORGANIZATION_SETTINGS,
  OrganizationSettings,
  OrganizationSettingsSchema,
} from "@/lib/settings-defaults";
import type { Prisma } from "@prisma/client";

export async function getSystemSetting<T extends Record<string, unknown>>(
  group: string,
  key: string,
  fallback: T
): Promise<T> {
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { group_key: { group, key } },
    });
    if (!row || !row.value || typeof row.value !== "object" || Array.isArray(row.value)) {
      return fallback;
    }
    return { ...fallback, ...(row.value as Record<string, unknown>) } as T;
  } catch {
    return fallback;
  }
}

export async function setSystemSetting(
  group: string,
  key: string,
  value: unknown,
  actor?: { id?: string | null; name?: string | null },
  description?: string,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma;
  const jsonValue = JSON.parse(JSON.stringify(value));
  await client.systemSetting.upsert({
    where: { group_key: { group, key } },
    update: {
      value: jsonValue,
      ...(description !== undefined ? { description } : {}),
      updatedById: actor?.id ?? null,
      updatedByName: actor?.name ?? null,
    },
    create: {
      group,
      key,
      value: jsonValue,
      description: description ?? null,
      updatedById: actor?.id ?? null,
      updatedByName: actor?.name ?? null,
    },
  });
}

export async function getOrganizationSettings(): Promise<OrganizationSettings> {
  const raw = await getSystemSetting(
    "organization",
    "general",
    DEFAULT_ORGANIZATION_SETTINGS
  );
  const parsed = OrganizationSettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_ORGANIZATION_SETTINGS;
}

export async function getActivityLogPolicy(): Promise<ActivityLogPolicy> {
  const raw = await getSystemSetting(
    "activity_log",
    "policy",
    DEFAULT_ACTIVITY_LOG_POLICY
  );
  const parsed = ActivityLogPolicySchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_ACTIVITY_LOG_POLICY;
}
