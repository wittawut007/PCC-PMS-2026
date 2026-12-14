import { getProjectHistory } from "@/lib/project-history";
import { auth } from "@/auth";
import { redirect, notFound } from "next/navigation";
import { getProjectPhotos } from "@/lib/project-photos";
import { getProjectDocuments } from "@/lib/project-documents";
import { getProjectFinance } from "@/lib/project-finance";
import { getInstallationTimeline } from "@/lib/installation-data";
import { getTransportTrips } from "@/lib/transport-data";
import { getPlanningData } from "@/app/actions/planning";
import { getProjectMaterialOverview } from "@/lib/project-materials";
import { prisma } from "@/lib/prisma";
import {
  ProjectDetailClientView,
  ProjectDetailData,
} from "./ProjectDetailClientView";
import { formatThaiDate, workTypeLabel, projectStatusLabel } from "@/lib/utils";
import { canManageProjects, type ProjectForm, type WorkPackageItem } from "@/lib/project-form";
import { parseSiteCoords } from "@/lib/maps/route-utils";
import { getMenuConfigs } from "@/lib/settings-phase2-store";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ tab?: string }>;
}

const billingStatusLabelMap: Record<string, string> = {
  PAID: "ชำระครบแล้ว",
  PARTIALLY_PAID: "ชำระบางส่วน",
  INVOICED: "ออกใบแจ้งหนี้แล้ว",
  APPROVED: "อนุมัติแล้ว",
  SUBMITTED: "ยื่นขอเบิกแล้ว",
  DISPUTED: "รอตรวจสอบ",
  DRAFT: "ฉบับร่าง",
};

export default async function ProjectDetailPage({
  params,
  searchParams,
}: ProjectDetailPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const search = searchParams ? await searchParams : undefined;
  const initialTab = search?.tab || "overview";

  const dbProject = await prisma.project.findFirst({
    where: {
      OR: [{ id: id }, { code: id }],
    },
    include: {
      workPackages: {
        orderBy: { code: "asc" },
      },
      contracts: true,
      members: {
        include: {
          user: true,
        },
      },
      transportTrips: true,
      materialRequests: true,
      qcInspections: true,
      ncrRecords: true,
      tasks: {
        orderBy: { stepIndex: "asc" },
      },
    },
  });

  if (!dbProject) {
    notFound();
  }

  const [
    { currentProject: planningProject },
    materialsOverview,
    transportTrips,
    installationData,
    financeData,
    documentsData,
  ] = await Promise.all([
    getPlanningData(dbProject.id),
    getProjectMaterialOverview(dbProject.id),
    getTransportTrips(dbProject.id),
    getInstallationTimeline(dbProject.id),
    getProjectFinance(dbProject.id),
    getProjectDocuments(dbProject.id, session.user.id),
  ]);

  const [photosData, historyData, tabConfigs] = await Promise.all([
    getProjectPhotos(dbProject.id, documentsData),
    getProjectHistory(dbProject.id, session.user.id, documentsData.documents),
    getMenuConfigs("PROJECT_TAB"),
  ]);

  const now = new Date();
  const todayStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const formExtra = (dbProject.formDetails && typeof dbProject.formDetails === "object"
    ? dbProject.formDetails
    : {}) as Partial<ProjectForm> & { contractValue?: number };

  // Task progress from DB
  const totalTasks = dbProject.tasks.length;
  const doneTasks = dbProject.tasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length;
  const qcTasks = dbProject.tasks.filter((t) => t.status === "QC_PASSED").length;
  const donePct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const qcPct = totalTasks > 0 ? Math.round((qcTasks / totalTasks) * 100) : 0;

  const overdueTasksCount = dbProject.tasks.filter((t) => {
    if (t.status === "DONE" || t.status === "QC_PASSED" || t.status === "SKIPPED") return false;
    if (!t.plannedEnd) return false;
    return t.plannedEnd.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) < todayStr;
  }).length;
  const pendingQcCount = dbProject.qcInspections.filter(
    (q) => q.status === "PENDING" || q.status === "RE_INSPECT"
  ).length;
  const openNcrCount = dbProject.ncrRecords.filter((n) => n.status !== "CLOSED").length;
  const awaitingMaterialsCount = dbProject.materialRequests.filter(
    (r) => r.status === "DRAFT" || r.status === "SUBMITTED" || r.status === "UNDER_REVIEW"
  ).length;
  const attentionCount = overdueTasksCount + pendingQcCount + openNcrCount + awaitingMaterialsCount;

  // Days remaining
  const target = dbProject.targetDate ? new Date(dbProject.targetDate) : null;
  const diffDays = target
    ? Math.max(0, Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  // Finance from DB
  const formValue = Number(formExtra.value ?? formExtra.contractValue ?? 0);
  const contractValue =
    financeData.summary.contract > 0
      ? financeData.summary.contract
      : (Number.isFinite(formValue) ? formValue : 0);
  const formBudget = Number(formExtra.budget || 0);
  const budget =
    financeData.summary.budget > 0
      ? financeData.summary.budget
      : (Number.isFinite(formBudget) ? formBudget : 0);
  const actualCost = financeData.summary.actual;

  // 6 Personnel Roles from ProjectMember
  const getMemberName = (role: string) =>
    dbProject.members.find((m) => m.roleInProject === role)?.user?.name || "—";

  const pmMember = getMemberName("PM");
  const engMember = getMemberName("ENGINEER");
  const siteMember = getMemberName("SITE_ENGINEER");
  const qcMember = getMemberName("QC_INSPECTOR");
  const whMember = getMemberName("WAREHOUSE");
  const costMember = getMemberName("COST_CONTROLLER");

  // Status mapping
  const targetStr = dbProject.targetDate
    ? dbProject.targetDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" })
    : "";
  let uiStatus: ProjectDetailData["status"] = "active";
  if (dbProject.status === "DRAFT") uiStatus = "draft";
  else if (dbProject.status === "CLOSED" || dbProject.status === "COMPLETED") uiStatus = "closed";
  else if (dbProject.status === "ON_HOLD") uiStatus = "waiting";
  else if (targetStr && targetStr < todayStr && qcPct < 100) uiStatus = "late";

  // Work packages from DB
  const mappedPackages = dbProject.workPackages.map((wp) => {
    const wpForm = (wp.formDetails && typeof wp.formDetails === "object"
      ? wp.formDetails
      : {}) as Partial<WorkPackageItem>;
    const pkgTasks = dbProject.tasks.filter((t) => t.packageId === wp.id);
    const pkgDone = pkgTasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length;
    const pkgQc = pkgTasks.filter((t) => t.status === "QC_PASSED").length;
    const wpDone = pkgTasks.length > 0 ? Math.round((pkgDone / pkgTasks.length) * 100) : 0;
    const wpQc = pkgTasks.length > 0 ? Math.round((pkgQc / pkgTasks.length) * 100) : 0;

    const pkgTrips = transportTrips.filter((tr) => tr.packageId === wp.id);
    const receivedGood = pkgTrips.reduce((s, tr) => s + (tr.receiving?.goodQty ?? 0), 0);
    const damaged = pkgTrips.reduce((s, tr) => s + (tr.receiving?.badQty ?? 0), 0);
    const missing = pkgTrips.reduce((s, tr) => s + (tr.receiving?.missingQty ?? 0), 0);

    return {
      id: wp.id,
      code: wp.code,
      name: wp.name,
      zone: wp.zone || "—",
      scope: wpForm.scope || wp.notes || "—",
      target: Number(wp.target) || 0,
      unit: wp.unit || "แผ่น",
      weight: Number(wp.weight) || 0,
      siteStatus: wpForm.siteStatus || "ready",
      crew: wpForm.crew || "—",
      crewContact: wpForm.crewContact || "—",
      progress: {
        donePct: wpDone,
        qcPct: wpQc,
        receivedGood,
        damaged,
        missing,
      },
    };
  });

  // Trips from DB
  const tripsData = transportTrips.map((t) => ({
    id: t.tripNo,
    destination: t.destination,
    vehicle: t.plateNo,
    driver: t.driverName,
    eta: t.scheduledAt ? formatThaiDate(t.scheduledAt) : "—",
    status: t.status.toLowerCase(),
    qty: t.cargoQty,
    good: t.receiving?.goodQty ?? 0,
    damaged: t.receiving?.badQty ?? 0,
    missing: t.receiving?.missingQty ?? 0,
  }));

  // Tasks from DB
  const tasksData = dbProject.tasks.map((t) => {
    const durationDays =
      t.plannedStart && t.plannedEnd
        ? Math.max(1, Math.ceil((t.plannedEnd.getTime() - t.plannedStart.getTime()) / (1000 * 60 * 60 * 24)) + 1)
        : 1;
    return {
      id: t.id,
      code: t.code,
      name: t.name,
      packageId: t.packageId,
      stepIndex: t.stepIndex,
      duration: durationDays,
      predecessor: t.dependsOn[0] || "—",
      responsible: "—",
      criteria: t.notes || "—",
      status: t.status,
    };
  });

  // Invoices from financeData.periods
  const invoicesData = financeData.periods.map((p) => ({
    id: `${p.contractNo}-P${p.periodNo}`,
    title: `งวดที่ ${p.periodNo} (${p.contractNo})`,
    amount: p.net,
    paid: p.received,
    due: p.dueDate ? formatThaiDate(p.dueDate) : "—",
    status: billingStatusLabelMap[p.status] || p.status,
  }));

  const projectData: ProjectDetailData = {
    id: dbProject.id,
    code: dbProject.code,
    name: dbProject.name,
    clientName: dbProject.clientName || "—",
    contractNo: dbProject.contractNo || "—",
    contractType: formExtra.contractType || "—",
    workType: dbProject.workType,
    workTypeLabel: workTypeLabel[dbProject.workType] || dbProject.workType,
    status: uiStatus,
    statusLabel: projectStatusLabel[dbProject.status] || dbProject.status,
    startDate: formatThaiDate(dbProject.startDate),
    targetDate: formatThaiDate(dbProject.targetDate),
    siteAddress: dbProject.siteAddress || "—",
    siteCoords: parseSiteCoords(dbProject.formDetails),
    stagingArea: formExtra.stagingArea || "—",
    accessRoute: formExtra.accessRoute || "—",
    readiness: dbProject.notes || "—",
    contractValue,
    budget,
    actualCost,
    paymentTerms: formExtra.paymentTerms || "—",
    teamDescription: "PM / วิศวกรหน้างาน / QC",
    personnel: {
      pm: pmMember,
      engineer: engMember,
      site: siteMember,
      qc: qcMember,
      logistics: whMember,
      cost: costMember,
    },
    progress: {
      done: donePct,
      qc: qcPct,
    },
    workPackages: mappedPackages,
    attentionCount,
    daysRemaining: diffDays,
    trips: tripsData,
    tasks: tasksData,
    invoices: invoicesData,
  };

  return (
    <ProjectDetailClientView
      project={projectData}
      planningProject={planningProject}
      materialsOverview={materialsOverview}
      transportTrips={transportTrips}
      installationData={installationData}
      financeData={financeData}
      documentsData={documentsData}
      photosData={photosData}
      historyData={historyData}
      initialTab={initialTab}
      canEdit={canManageProjects(session.user.role)}
      tabConfigs={tabConfigs}
      userRole={session.user.role}
    />
  );
}
