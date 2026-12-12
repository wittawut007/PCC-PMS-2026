import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { QcRequestForm } from "@/components/installation/QcRequestForm";

interface NewQcInspectionPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function NewQcInspectionPage({ searchParams }: NewQcInspectionPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;

  const project = await prisma.project.findFirst({
    where: projectId ? { id: projectId } : undefined,
    orderBy: { code: "asc" },
    include: {
      workPackages: {
        orderBy: { code: "asc" },
      },
    },
  });

  if (!project) {
    return <div className="p-8 text-center text-gray-500">ไม่พบโครงการ</div>;
  }

  return (
    <QcRequestForm
      project={{
        id: project.id,
        code: project.code,
        name: project.name,
      }}
      workPackages={project.workPackages.map((wp) => ({
        id: wp.id,
        code: wp.code,
        name: wp.name,
        zone: wp.zone || "โซนหลัก",
      }))}
    />
  );
}
