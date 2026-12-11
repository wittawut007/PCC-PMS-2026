import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { budgetBelongsToProject } from "@/lib/project-finance";
import { ProjectsClientView, ProjectItem } from "./ProjectsClientView";

export default async function ProjectsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const projects = await prisma.project.findMany({
    include: {
      workPackages: true,
      contracts: true,
      members: {
        include: {
          user: true,
        },
      },
      transportTrips: true,
      materialRequests: {
        include: {
          items: true,
        },
      },
      qcInspections: true,
      ncrRecords: true,
      tasks: true,
      drawings: {
        include: {
          bomItems: {
            include: {
              requestItems: true,
            },
          },
        },
      },
      evidenceFiles: true,
      budgetItems: {
        include: {
          workPackage: {
            select: { projectId: true },
          },
        },
      },
    },
    orderBy: { code: "asc" },
  });

  const now = new Date();
  const todayStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

  const mappedProjects: ProjectItem[] = projects.map((p) => {
    const formDetails = (p.formDetails && typeof p.formDetails === "object" ? p.formDetails : {}) as Record<string, unknown>;
    const pm = p.members.find((m) => m.roleInProject === "PM")?.user?.name || "—";

    // Contract & budget from DB
    const contractTotal = p.contracts.reduce(
      (sum, c) => sum + Number(c.baseValue) + Number(c.variationTotal),
      0
    );
    const formContractValue = Number(formDetails.value ?? formDetails.contractValue ?? 0);
    const baseValue = contractTotal > 0 ? contractTotal : (Number.isFinite(formContractValue) ? formContractValue : 0);

    const projectBudgets = p.budgetItems.filter((b) =>
      budgetBelongsToProject({
        projectId: b.projectId,
        packageId: b.packageId,
        packageTitle: b.packageTitle,
        project: { code: p.code, workType: p.workType },
        workPackage: b.workPackage,
      })
    );
    const budgetFromItems = projectBudgets.reduce((sum, b) => sum + Number(b.budgetAmount) * 1_000_000, 0);
    const formBudget = Number(formDetails.budget || 0);
    const budget = budgetFromItems > 0 ? budgetFromItems : (Number.isFinite(formBudget) ? formBudget : 0);
    const actualCost = projectBudgets.reduce((sum, b) => sum + Number(b.actualCost) * 1_000_000, 0);

    // Task progress & overdue tasks
    const totalTasks = p.tasks.length;
    const doneTasks = p.tasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length;
    const qcTasks = p.tasks.filter((t) => t.status === "QC_PASSED").length;
    const donePct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const qcPct = totalTasks > 0 ? Math.round((qcTasks / totalTasks) * 100) : 0;

    const overdueTasks = p.tasks.filter((t) => {
      if (t.status === "DONE" || t.status === "QC_PASSED" || t.status === "SKIPPED") return false;
      if (!t.plannedEnd) return false;
      const plannedEndStr = t.plannedEnd.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
      return plannedEndStr < todayStr;
    }).length;

    // Transport trips
    const totalTrips = p.transportTrips.length;
    const deliveredTrips = p.transportTrips.filter((t) => t.status === "COMPLETED").length;

    // Materials from BOM & MaterialRequests
    const bomItems = p.drawings.flatMap((d) => d.bomItems);
    let materialNeed = 0;
    let materialAllocated = 0;
    let materialUnit = "แผ่น";

    if (bomItems.length > 0) {
      materialUnit = bomItems[0].unit || "แผ่น";
      for (const b of bomItems) {
        materialNeed += Number(b.quantity) + Number(b.additionalQty || 0);
        materialAllocated += b.requestItems.reduce(
          (sum, ri) => sum + Number(ri.confirmed ?? ri.allocated ?? 0),
          0
        );
      }
    } else {
      const reqItems = p.materialRequests.flatMap((r) => r.items);
      if (reqItems.length > 0) {
        materialUnit = reqItems[0].unit || "แผ่น";
        for (const ri of reqItems) {
          materialNeed += Number(ri.quantity || 0);
          materialAllocated += Number(ri.confirmed ?? ri.allocated ?? 0);
        }
      }
    }

    const materialPct = materialNeed > 0 ? Math.min(100, Math.round((materialAllocated / materialNeed) * 100)) : 0;
    const materialSummary =
      materialNeed > 0
        ? `${Math.round(materialAllocated).toLocaleString("th-TH")} / ${Math.round(materialNeed).toLocaleString("th-TH")} ${materialUnit}`
        : "ยังไม่มี BOM";

    const awaitingMaterialsCount = p.materialRequests.filter(
      (r) => r.status === "DRAFT" || r.status === "SUBMITTED" || r.status === "UNDER_REVIEW"
    ).length;

    // Documents, QC & NCR
    const documentsCount = p.drawings.length + p.evidenceFiles.length;
    const qcPendingCount = p.qcInspections.filter(
      (i) => i.status === "PENDING" || i.status === "RE_INSPECT"
    ).length;
    const ncrCount = p.ncrRecords.filter((n) => n.status !== "CLOSED").length;
    const attentionCount = overdueTasks + awaitingMaterialsCount + qcPendingCount + ncrCount;

    // Dates & status
    const startDateStr = p.startDate ? p.startDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : null;
    const targetDateStr = p.targetDate ? p.targetDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : null;

    let status = "active";
    if (p.status === "DRAFT") status = "draft";
    else if (p.status === "ON_HOLD") status = "pending";
    else if (p.status === "CLOSED" || p.status === "COMPLETED") status = "closed";

    let daysRemaining: number | null = null;
    let isNear = false;
    let isLate = false;
    if (targetDateStr) {
      const diffMs = Date.parse(targetDateStr) - Date.parse(todayStr);
      daysRemaining = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (status !== "closed" && qcPct < 100) {
        if (daysRemaining < 0) {
          isLate = true;
        } else if (daysRemaining <= 30) {
          isNear = true;
        }
      }
    }

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      workType: p.workType,
      status,
      clientName: p.clientName || "—",
      contractNo: p.contractNo || "—",
      baseValue,
      budget,
      actualCost,
      startDate: startDateStr,
      targetDate: targetDateStr,
      pmName: pm,
      donePct,
      qcPct,
      deliveredTrips,
      totalTrips,
      materialAllocated: Math.round(materialAllocated),
      materialNeed: Math.round(materialNeed),
      materialUnit,
      materialPct,
      materialSummary,
      documentsCount,
      awaitingMaterialsCount,
      qcPendingCount,
      ncrCount,
      overdueTasks,
      attentionCount,
      daysRemaining,
      isNear,
      isLate,
      packagesCount: p.workPackages.length,
    };
  });

  return (
    <ProjectsClientView
      initialProjects={mappedProjects}
      currentUser={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
    />
  );
}
