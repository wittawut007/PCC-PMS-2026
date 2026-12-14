import { getOwnerPortalData } from "@/app/actions/phase4";
import { OwnerPortalView } from "@/components/owner/OwnerPortalView";
import { getOwnerPortalPolicy } from "@/lib/settings-phase34-store";

interface OwnerPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function OwnerPage({ searchParams }: OwnerPageProps) {
  const { projectId } = await searchParams;
  const [data, policy] = await Promise.all([
    getOwnerPortalData(projectId),
    getOwnerPortalPolicy(),
  ]);

  return <OwnerPortalView data={data} policy={policy} />;
}
