import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { budgetBelongsToProject } from "@/lib/project-finance";
import { parseTripGpsRoute } from "@/lib/maps/route-utils";
import {
  DashboardClientView,
  ProjectDashboardItem,
  TripDashboardItem,
  ActivityDashboardItem,
  DashboardStats,
} from "./DashboardClientView";

function mapTripStatus(status: string): TripDashboardItem["status"] {
  if (status === "COMPLETED") return "delivered";
  if (status === "ARRIVED") return "arrived";
  if (status === "IN_TRANSIT") return "departed";
  if (status === "LOADING") return "ready";
  return "planned";
}

function mapAuditActivity(log: {
  id: bigint;
  projectId: string | null;
  action: string;
  entityId: string | null;
  data: unknown;
  createdAt: Date;
  project: { id: string; name: string } | null;
}): ActivityDashboardItem {
  const payload = (log.data && typeof log.data === "object" ? log.data : {}) as Record<string, unknown>;
  const customTitle = typeof payload.title === "string" && payload.title.trim() ? payload.title.trim() : "";

  let title = customTitle || log.action;
  let kind = "activity";
  let href = log.projectId ? `/projects/${log.projectId}` : "/dashboard";

  if (log.action.includes("TRIP") || log.action.includes("TRANSPORT")) {
    kind = "trip";
    href = "/transport";
    if (!customTitle) title = "อัปเดตเที่ยวขนส่ง";
  } else if (log.action.includes("MATERIAL") || log.action.includes("DISPATCH")) {
    kind = "material";
    href = "/materials";
    if (!customTitle) title = "รายการเบิก/จัดเตรียมวัสดุ";
  } else if (log.action.includes("APPROVE") || log.action.includes("REJECT")) {
    kind = "approval";
    href = "/approvals";
    if (!customTitle) title = "ดำเนินการอนุมัติ";
  } else if (log.action.includes("QC") || log.action.includes("NCR") || log.action.includes("DAILY_LOG")) {
    kind = "qc";
    href = "/installation";
    if (!customTitle) title = "อัปเดตงานติดตั้งและ QC";
  } else if (log.action.includes("PROJECT")) {
    kind = "project";
    href = log.projectId ? `/projects/${log.projectId}` : "/projects";
    if (!customTitle) title = "อัปเดตข้อมูลโครงการ";
  }

  const createdAt = log.createdAt.toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return {
    logId: log.id.toString(),
    id: log.entityId || log.id.toString(),
    projectId: log.projectId || "",
    projectName: log.project?.name || "ทั้งระบบ",
    kind,
    title,
    createdAt,
    href,
  };
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const now = new Date();
  const todayStr = now.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const formattedTodayThai = now.toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const formattedTimeThai = now.toLocaleTimeString("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const [dbProjects, recentTrips, recentLogs, bomItems] = await Promise.all([
    prisma.project.findMany({
      include: {
        workPackages: true,
        contracts: true,
        transportTrips: true,
        materialRequests: { include: { items: true } },
        qcInspections: true,
        ncrRecords: true,
        tasks: true,
        budgetItems: { include: { workPackage: { select: { projectId: true } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.transportTrip.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { project: { select: { id: true, name: true } } },
    }),
    prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { project: { select: { id: true, name: true } } },
    }),
    prisma.bomItem.findMany({
      include: { requestItems: true },
    }),
  ]);

  const mappedProjects: ProjectDashboardItem[] = dbProjects.map((p) => {
    const formDetails = (p.formDetails && typeof p.formDetails === "object" ? p.formDetails : {}) as Record<string, unknown>;
    const projectBudgets = p.budgetItems.filter((b) =>
      budgetBelongsToProject({
        projectId: b.projectId,
        packageId: b.packageId,
        packageTitle: b.packageTitle,
        project: { code: p.code, workType: p.workType },
        workPackage: b.workPackage,
      })
    );

    const contractTotal = p.contracts.reduce(
      (sum, c) => sum + Number(c.baseValue) + Number(c.variationTotal),
      0
    );
    const formContractValue = Number(formDetails.value ?? formDetails.contractValue ?? 0);
    const baseValue = contractTotal > 0 ? contractTotal : (Number.isFinite(formContractValue) ? formContractValue : 0);

    const budgetFromItems = projectBudgets.reduce((sum, b) => sum + Number(b.budgetAmount) * 1_000_000, 0);
    const formBudget = Number(formDetails.budget || 0);
    const budget = budgetFromItems > 0 ? budgetFromItems : (Number.isFinite(formBudget) ? formBudget : 0);
    const actualCost = projectBudgets.reduce((sum, b) => sum + Number(b.actualCost) * 1_000_000, 0);

    const totalTasks = p.tasks.length;
    const doneTasks = p.tasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length;
    const qcPassedTasks = p.tasks.filter((t) => t.status === "QC_PASSED").length;
    const donePct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const qcPct = totalTasks > 0 ? Math.round((qcPassedTasks / totalTasks) * 100) : 0;

    const startDateStr = p.startDate ? p.startDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : "";
    const targetDateStr = p.targetDate ? p.targetDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : "";

    let status: ProjectDashboardItem["status"] = "active";
    if (p.status === "DRAFT") status = "draft";
    else if (p.status === "CLOSED" || p.status === "COMPLETED") status = "closed";
    else if (p.status === "ON_HOLD") status = "waiting";
    else if (targetDateStr && targetDateStr < todayStr && qcPct < 100) status = "late";

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      client: p.clientName || "—",
      status,
      start: startDateStr,
      end: targetDateStr,
      budget,
      value: baseValue,
      cost: actualCost,
      progress: {
        done: donePct,
        qc: qcPct,
      },
    };
  });

  const mappedTrips: TripDashboardItem[] = recentTrips.map((t) => ({
    id: t.tripNo,
    projectId: t.projectId || "",
    projectName: t.project?.name || "ไม่ระบุโครงการ",
    origin: t.origin || "คลังสินค้า PCC",
    destination: t.destination || "หน้างานโครงการ",
    eta: t.scheduledAt ? t.scheduledAt.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : "",
    status: mapTripStatus(t.status),
    gpsRoute: parseTripGpsRoute(t.gpsRoute),
  }));

  const mappedActivities: ActivityDashboardItem[] = recentLogs.map(mapAuditActivity);

  // Aggregate real stats across all projects
  const allTasks = dbProjects.flatMap((p) => p.tasks);
  const allTrips = dbProjects.flatMap((p) => p.transportTrips);
  const allPackages = dbProjects.flatMap((p) => p.workPackages);
  const allQc = dbProjects.flatMap((p) => p.qcInspections);
  const allNcr = dbProjects.flatMap((p) => p.ncrRecords);

  const unitMap = new Map<string, { needed: number; confirmed: number }>();
  let materialStocked = 0;
  let materialPending = 0;
  let materialShortage = 0;

  for (const item of bomItems) {
    const needed = Number(item.quantity) + Number(item.additionalQty || 0);
    const confirmed = item.requestItems.reduce(
      (sum, ri) => sum + Number(ri.confirmed ?? ri.allocated ?? 0),
      0
    );
    const unit = item.unit || "ชิ้น";
    const prev = unitMap.get(unit) || { needed: 0, confirmed: 0 };
    unitMap.set(unit, { needed: prev.needed + needed, confirmed: prev.confirmed + confirmed });

    if (confirmed >= needed && needed > 0) materialStocked++;
    else if (item.requestItems.some((ri) => Number(ri.shortage ?? 0) > 0)) materialShortage++;
    else materialPending++;
  }

  const unitLines = Array.from(unitMap.entries())
    .slice(0, 3)
    .map(
      ([unit, vals]) =>
        `ต้องใช้ ${Math.round(vals.needed).toLocaleString("th-TH")} ${unit} · คลังยืนยัน ${Math.round(vals.confirmed).toLocaleString("th-TH")} ${unit}`
    );

  // Start & end of current Bangkok week (Mon..Sun)
  const dayOfWeek = new Date(`${todayStr}T00:00:00+07:00`).getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStartDate = new Date(`${todayStr}T00:00:00+07:00`);
  weekStartDate.setDate(weekStartDate.getDate() + mondayOffset);
  const weekEndDate = new Date(weekStartDate);
  weekEndDate.setDate(weekEndDate.getDate() + 6);
  const weekStartStr = weekStartDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const weekEndStr = weekEndDate.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

  let todayTripsCount = 0;
  let thisWeekTripsCount = 0;
  let transportingCount = 0;
  let plannedCount = 0;
  let deliveredCount = 0;

  for (const trip of allTrips) {
    const schedStr = trip.scheduledAt
      ? trip.scheduledAt.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" })
      : "";
    if (schedStr === todayStr) todayTripsCount++;
    if (schedStr && schedStr >= weekStartStr && schedStr <= weekEndStr) thisWeekTripsCount++;

    if (trip.status === "IN_TRANSIT" || trip.status === "ARRIVED") transportingCount++;
    else if (trip.status === "SCHEDULED" || trip.status === "LOADING") plannedCount++;
    else if (trip.status === "COMPLETED") deliveredCount++;
  }

  const todayActivitiesCount = recentLogs.filter(
    (log) => log.createdAt.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) === todayStr
  ).length;

  const stats: DashboardStats = {
    taskCounts: {
      completed: allTasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length,
      active: allTasks.filter((t) => t.status === "IN_PROGRESS").length,
      pending: allTasks.filter((t) => t.status === "PENDING" || t.status === "BLOCKED").length,
    },
    materials: {
      total: bomItems.length,
      stocked: materialStocked,
      pending: materialPending,
      shortage: materialShortage,
      unitLines,
    },
    transport: {
      today: todayTripsCount,
      thisWeek: thisWeekTripsCount,
      transporting: transportingCount,
      planned: plannedCount,
      delivered: deliveredCount,
    },
    installation: {
      workingPackages: allPackages.filter(
        (wp) => wp.status === "IN_PROGRESS" || wp.status === "READY"
      ).length,
      qcApproved: allQc.filter((q) => q.status === "APPROVED" || q.status === "PASSED").length,
      qcPending: allQc.filter((q) => q.status === "PENDING" || q.status === "RE_INSPECT").length,
      openNcr: allNcr.filter((n) => n.status !== "CLOSED").length,
    },
    todayActivitiesCount,
  };

  return (
    <DashboardClientView
      initialProjects={mappedProjects}
      initialTrips={mappedTrips}
      initialActivities={mappedActivities}
      todayStr={todayStr}
      formattedTodayThai={formattedTodayThai}
      formattedTimeThai={formattedTimeThai}
      stats={stats}
    />
  );
}
