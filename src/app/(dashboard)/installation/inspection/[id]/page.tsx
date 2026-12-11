import { notFound } from "next/navigation";
import { getQcInspectionData } from "@/app/actions/installation";
import { QcInspectionView } from "@/components/installation/QcInspectionView";

interface InspectionPageProps {
  params: Promise<{ id: string }>;
}

export default async function InspectionPage({ params }: InspectionPageProps) {
  const { id } = await params;
  const inspection = await getQcInspectionData(id);

  if (!inspection) {
    notFound();
  }

  return <QcInspectionView inspection={inspection as any} />;
}
