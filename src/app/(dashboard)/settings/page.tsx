import { Suspense } from "react";
import { getSettingsBootstrapData } from "@/app/actions/settings";
import { SettingsConsole } from "@/components/settings/SettingsConsole";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const [data, params] = await Promise.all([
    getSettingsBootstrapData(),
    searchParams,
  ]);

  return (
    <Suspense fallback={<div className="p-6 text-xs text-gray-500">กำลังโหลดหน้าตั้งค่าระบบ...</div>}>
      <SettingsConsole initialData={data} initialSection={params.section} />
    </Suspense>
  );
}
