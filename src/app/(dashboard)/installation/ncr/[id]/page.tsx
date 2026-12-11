import { notFound } from "next/navigation";
import { getNcrData } from "@/app/actions/installation";
import { NcrRecordView } from "@/components/installation/NcrRecordView";

interface NcrPageProps {
  params: Promise<{ id: string }>;
}

export default async function NcrPage({ params }: NcrPageProps) {
  const { id } = await params;
  const ncr = await getNcrData(id);

  if (!ncr) {
    notFound();
  }

  return <NcrRecordView ncr={ncr as any} />;
}
