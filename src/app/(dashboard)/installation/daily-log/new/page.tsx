import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DailyLogForm } from "@/components/installation/DailyLogForm";

interface DailyLogPageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function NewDailyLogPage({ searchParams }: DailyLogPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { projectId } = await searchParams;

  const allProjects = await prisma.project.findMany({
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });

  const project =
    (projectId
      ? await prisma.project.findFirst({
          where: { OR: [{ id: projectId }, { code: projectId }] },
          include: {
            workPackages: {
              orderBy: { code: "asc" },
              include: {
                tasks: {
                  orderBy: [{ stepIndex: "asc" }, { code: "asc" }],
                },
              },
            },
          },
        })
      : null) ||
    (await prisma.project.findFirst({
      orderBy: { code: "asc" },
      include: {
        workPackages: {
          orderBy: { code: "asc" },
          include: {
            tasks: {
              orderBy: [{ stepIndex: "asc" }, { code: "asc" }],
            },
          },
        },
      },
    }));

  if (!project) {
    return <div className="p-8 text-center text-gray-500">ไม่พบโครงการ</div>;
  }

  const serializedProject = {
    id: project.id,
    code: project.code,
    name: project.name,
  };

  const serializedPackages = project.workPackages.map((wp) => ({
    id: wp.id,
    code: wp.code,
    name: wp.name,
    zone: wp.zone || "พื้นที่หลัก",
    unit: wp.unit || "หน่วย",
    tasks: wp.tasks.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      stepIndex: t.stepIndex,
      status: t.status,
      isGate: t.isGate,
    })),
  }));

  return (
    <DailyLogForm
      project={serializedProject}
      allProjects={allProjects}
      workPackages={serializedPackages}
    />
  );
}
