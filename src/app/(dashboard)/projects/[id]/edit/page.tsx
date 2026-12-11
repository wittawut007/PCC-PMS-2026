import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canManageProjects } from "@/lib/project-form";
import { loadProjectEditor } from "@/lib/project-editor";
import { ProjectWizardClient } from "../../new/ProjectWizardClient";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canManageProjects(session.user.role)) redirect("/projects");
  const { id } = await params;
  const project = await loadProjectEditor(id);
  if (!project) notFound();
  const assigned = [...Object.values(project.form.personnel), ...project.form.packages.map(p => p.crewUserId)].filter(Boolean);
  const users = await prisma.user.findMany({
    where: { OR: [{ isActive: true }, { id: { in: assigned } }] },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: "asc" },
  });
  return <ProjectWizardClient key={project.id} initialProject={project} initialUsers={users} />;
}

