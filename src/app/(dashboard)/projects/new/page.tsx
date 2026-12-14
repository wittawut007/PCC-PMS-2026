import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getProjectWizardDefaults } from "@/lib/settings-phase2-store";
import {
  getAiIntegrationSettings,
  getMasterDataItems,
} from "@/lib/settings-phase34-store";
import { ProjectWizardClient } from "./ProjectWizardClient";

export default async function NewProjectPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [users, wizardDefaults, aiSettings, masterContractTypes, masterPaymentTerms] =
    await Promise.all([
      prisma.user.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
        orderBy: { name: "asc" },
      }),
      getProjectWizardDefaults(),
      getAiIntegrationSettings(),
      getMasterDataItems("CONTRACT_TYPE"),
      getMasterDataItems("PAYMENT_TERM"),
    ]);

  const contractTypeOptions = masterContractTypes
    .filter((i) => i.isActive)
    .map((i) => i.label);
  const paymentTermOptions = masterPaymentTerms
    .filter((i) => i.isActive)
    .map((i) => i.label);

  return (
    <ProjectWizardClient
      initialUsers={users}
      currentUserRole={session.user.role}
      wizardDefaults={{
        ...wizardDefaults,
        enableAiExtraction:
          wizardDefaults.enableAiExtraction && aiSettings.enabled,
      }}
      contractTypeOptions={contractTypeOptions}
      paymentTermOptions={paymentTermOptions}
    />
  );
}
