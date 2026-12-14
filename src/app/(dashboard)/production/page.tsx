import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Metadata } from "next";
import { getProductionOverviewData } from "@/app/actions/production";
import { ProductionDashboard } from "@/components/production/ProductionDashboard";

export const metadata: Metadata = {
  title: "ติดตามการผลิต | PCC PMS 2026",
  description: "ติดตามคำขอผลิตชิ้นส่วนสำเร็จรูป เทียบแผนงาน ยอดขาด BOM และวางแผนจัดส่ง",
};

interface ProductionPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function ProductionPage({ searchParams }: ProductionPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;
  const data = await getProductionOverviewData(projectId || "all");

  return <ProductionDashboard data={data} />;
}
