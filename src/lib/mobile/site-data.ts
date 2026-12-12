import { prisma } from "@/lib/prisma";
import { documentCategories, getProjectDocuments } from "@/lib/project-documents";
import { formatThaiDate } from "@/lib/utils";
import { WorkType, TaskStatus, TripStatus } from "@prisma/client";
import {
  isApprovalCheckpointTask,
  isTaskCompletedForFlow,
} from "./task-checkpoints";

export interface SiteMobileProjectOption {
  id: string;
  code: string;
  name: string;
  workType: WorkType;
  workTypeLabel: string;
  siteAddress: string;
  startDateLabel: string;
  targetDateLabel: string;
}

export interface SiteMobileTaskItem {
  id: string;
  packageId: string;
  packageCode: string;
  packageName: string;
  zone: string;
  code: string;
  name: string;
  stepIndex: number;
  status: TaskStatus;
  isGate: boolean;
  gateCode: string | null;
  plannedRange: string;
  readyToAct: boolean;
  blockerTitle: string | null;
  activeInspection: { id: string; inspectionNo: string; status: string } | null;
}

export interface SiteMobilePackageItem {
  id: string;
  code: string;
  name: string;
  zone: string;
  target: number;
  unit: string;
  doneQty: number;
  qcPassedQty: number;
  totalSteps: number;
  completedSteps: number;
  pendingSteps: number;
  stepsPct: number;
  donePct: number;
  qcPct: number;
  tasks: SiteMobileTaskItem[];
}

export interface SiteMobileInspectionItem {
  id: string;
  inspectionNo: string;
  packageCode: string;
  taskId: string | null;
  taskCode: string | null;
  taskName: string | null;
  scope: string;
  status: string;
  inspector: string;
  inspectedAtLabel: string;
  ncrCode: string | null;
}

export interface SiteMobileNcrItem {
  id: string;
  code: string;
  description: string;
  severity: string;
  status: string;
  location: string;
  dueDateLabel: string;
}

export interface SiteMobileGateItem {
  id: string;
  gateCode: string;
  title: string;
  unlockedAction: string;
  status: string;
  pourZone: string;
  approver: string;
}

export interface SiteMobileTripItem {
  id: string;
  tripNo: string;
  status: TripStatus;
  cargoDescription: string;
  cargoQty: number;
  unit: string;
  scheduledLabel: string;
  receivingStatus: string | null;
}

export interface SiteMobileDocumentItem {
  id: string;
  title: string;
  categoryName: string;
  revision: string;
  dateLabel: string;
  fileUrl: string | null;
  sourceLabel: string;
}

export interface SiteMobileData {
  projects: SiteMobileProjectOption[];
  currentProject: SiteMobileProjectOption | null;
  summary: {
    completedSteps: number;
    pendingSteps: number;
    totalSteps: number;
    pendingQcCount: number;
    openNcrCount: number;
    pendingGatesCount: number;
    arrivingTripsCount: number;
  };
  packages: SiteMobilePackageItem[];
  priorityTasks: SiteMobileTaskItem[];
  inspections: SiteMobileInspectionItem[];
  ncrs: SiteMobileNcrItem[];
  gates: SiteMobileGateItem[];
  trips: SiteMobileTripItem[];
  documents: SiteMobileDocumentItem[];
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  F: "งานเสารั้ว แผ่นรั้ว ทับหลัง",
  RW: "งานกำแพงกันดิน",
  RWF: "งานกำแพงกันดินพร้อมเสารั้ว",
  PT: "งานพื้นโพสเทนชั่น",
};

const SITE_MEMBER_SCOPED_ROLES = new Set(["SITE_ENGINEER", "QC_INSPECTOR"]);

export async function getSiteMobileData(
  userId: string,
  userRole: string,
  requestedProjectId?: string
): Promise<SiteMobileData> {
  const isMemberScoped = SITE_MEMBER_SCOPED_ROLES.has(userRole);

  let rawProjects = await prisma.project.findMany({
    where: isMemberScoped ? { members: { some: { userId } } } : undefined,
    select: {
      id: true,
      code: true,
      name: true,
      workType: true,
      siteAddress: true,
      startDate: true,
      targetDate: true,
    },
    orderBy: { code: "asc" },
  });

  if (rawProjects.length === 0 && isMemberScoped) {
    rawProjects = await prisma.project.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        workType: true,
        siteAddress: true,
        startDate: true,
        targetDate: true,
      },
      orderBy: { code: "asc" },
    });
  }

  const projects: SiteMobileProjectOption[] = rawProjects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    workType: p.workType,
    workTypeLabel: WORK_TYPE_LABELS[p.workType] || p.workType,
    siteAddress: p.siteAddress || "ไม่ระบุสถานที่",
    startDateLabel: p.startDate ? formatThaiDate(p.startDate) : "ยังไม่ระบุ",
    targetDateLabel: p.targetDate ? formatThaiDate(p.targetDate) : "ยังไม่ระบุ",
  }));

  const currentProject =
    projects.find((p) => p.id === requestedProjectId || p.code === requestedProjectId) ??
    projects[0] ??
    null;

  if (!currentProject) {
    return {
      projects: [],
      currentProject: null,
      summary: {
        completedSteps: 0,
        pendingSteps: 0,
        totalSteps: 0,
        pendingQcCount: 0,
        openNcrCount: 0,
        pendingGatesCount: 0,
        arrivingTripsCount: 0,
      },
      packages: [],
      priorityTasks: [],
      inspections: [],
      ncrs: [],
      gates: [],
      trips: [],
      documents: [],
    };
  }

  const [rawPackages, rawInspections, rawNcrs, rawGates, rawTrips, rawDrawings, docBundle] =
    await Promise.all([
      prisma.workPackage.findMany({
        where: { projectId: currentProject.id },
        include: {
          tasks: { orderBy: { stepIndex: "asc" } },
          dailyLogs: { select: { quantity: true, qcStatus: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.qcInspection.findMany({
        where: { projectId: currentProject.id },
        include: {
          workPackage: { select: { code: true } },
          task: { select: { id: true, code: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.ncrRecord.findMany({
        where: { projectId: currentProject.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.approvalGate.findMany({
        where: { projectId: currentProject.id },
        orderBy: { gateCode: "asc" },
      }),
      prisma.transportTrip.findMany({
        where: { projectId: currentProject.id },
        include: { receiving: { select: { status: true } } },
        orderBy: { scheduledAt: "desc" },
        take: 10,
      }),
      prisma.drawing.findMany({
        where: { projectId: currentProject.id },
        orderBy: { createdAt: "desc" },
      }),
      getProjectDocuments(currentProject.id),
    ]);

  const latestInspectionByTaskId = new Map<
    string,
    { id: string; inspectionNo: string; status: string }
  >();
  for (const ins of rawInspections) {
    if (ins.taskId && !latestInspectionByTaskId.has(ins.taskId)) {
      latestInspectionByTaskId.set(ins.taskId, {
        id: ins.id,
        inspectionNo: ins.inspectionNo,
        status: ins.status,
      });
    }
  }

  const packages: SiteMobilePackageItem[] = rawPackages.map((pkg) => {
    const target = Number(pkg.target) || 0;
    const doneQty = pkg.dailyLogs.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
    const qcPassedQty = pkg.dailyLogs
      .filter((l) => l.qcStatus === "VERIFIED" || l.qcStatus === "APPROVED" || l.qcStatus === "PASSED")
      .reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);

    const completedSet = new Set<string>();
    for (const t of pkg.tasks) {
      if (isTaskCompletedForFlow(t)) {
        completedSet.add(t.code);
      }
    }

    const tasks: SiteMobileTaskItem[] = pkg.tasks.map((t, idx) => {
      const prevTask = idx > 0 ? pkg.tasks[idx - 1] : null;
      const depsMet =
        t.dependsOn.length > 0
          ? t.dependsOn.every((dep) => completedSet.has(dep))
          : !prevTask || completedSet.has(prevTask.code);

      const isCheckpoint = isApprovalCheckpointTask(t);
      const isDone = isTaskCompletedForFlow({ ...t, isGate: isCheckpoint });

      const blockerTask =
        !depsMet && t.dependsOn.length > 0
          ? pkg.tasks.find((cand) => cand.code === t.dependsOn[0] && !completedSet.has(cand.code))
          : !depsMet && prevTask
          ? prevTask
          : null;

      const startStr = t.plannedStart ? formatThaiDate(t.plannedStart) : "—";
      const endStr = t.plannedEnd ? formatThaiDate(t.plannedEnd) : "—";

      return {
        id: t.id,
        packageId: pkg.id,
        packageCode: pkg.code,
        packageName: pkg.name,
        zone: pkg.zone || "พื้นที่หลัก",
        code: t.code,
        name: t.name,
        stepIndex: t.stepIndex,
        status: t.status,
        isGate: isCheckpoint,
        gateCode: t.gateCode || (isCheckpoint ? t.code : null),
        plannedRange: `${startStr} – ${endStr}`,
        readyToAct: !isDone && depsMet,
        blockerTitle: blockerTask ? `${blockerTask.code} · ${blockerTask.name}` : null,
        activeInspection: latestInspectionByTaskId.get(t.id) ?? null,
      };
    });

    const totalSteps = tasks.length;
    const completedSteps = tasks.filter((t) => isTaskCompletedForFlow(t)).length;
    const pendingSteps = Math.max(0, totalSteps - completedSteps);
    const stepsPct = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
    const donePct = target > 0 ? Math.min(100, Math.round((doneQty / target) * 100)) : 0;
    const qcPct = target > 0 ? Math.min(100, Math.round((qcPassedQty / target) * 100)) : 0;

    return {
      id: pkg.id,
      code: pkg.code,
      name: pkg.name,
      zone: pkg.zone || "พื้นที่หลัก",
      target,
      unit: pkg.unit,
      doneQty,
      qcPassedQty,
      totalSteps,
      completedSteps,
      pendingSteps,
      stepsPct,
      donePct,
      qcPct,
      tasks,
    };
  });

  const allTasks = packages.flatMap((p) => p.tasks);
  const completedSteps = packages.reduce((sum, p) => sum + p.completedSteps, 0);
  const pendingSteps = packages.reduce((sum, p) => sum + p.pendingSteps, 0);
  const totalSteps = packages.reduce((sum, p) => sum + p.totalSteps, 0);

  const priorityTasks = allTasks
    .filter((t) => !isTaskCompletedForFlow(t))
    .sort((a, b) => Number(b.readyToAct) - Number(a.readyToAct) || a.stepIndex - b.stepIndex)
    .slice(0, 6);

  const inspections: SiteMobileInspectionItem[] = rawInspections.map((ins) => ({
    id: ins.id,
    inspectionNo: ins.inspectionNo,
    packageCode: ins.workPackage?.code || "—",
    taskId: ins.taskId ?? null,
    taskCode: ins.task?.code ?? null,
    taskName: ins.task?.name ?? null,
    scope: ins.scope || "ตรวจรับคุณภาพงานติดตั้ง",
    status: ins.status,
    inspector: ins.inspector || "เจ้าหน้าที่ QC",
    inspectedAtLabel: ins.inspectedAt ? formatThaiDate(ins.inspectedAt) : "รอตรวจ",
    ncrCode: ins.ncrCode,
  }));

  const ncrs: SiteMobileNcrItem[] = rawNcrs.map((ncr) => ({
    id: ncr.id,
    code: ncr.code,
    description: ncr.description,
    severity: ncr.severity,
    status: ncr.status,
    location: ncr.location || "หน้างาน",
    dueDateLabel: ncr.dueDate ? formatThaiDate(ncr.dueDate) : "ยังไม่กำหนด",
  }));

  const gates: SiteMobileGateItem[] = rawGates.map((g) => ({
    id: g.id,
    gateCode: g.gateCode,
    title: g.title,
    unlockedAction: g.unlockedAction,
    status: g.status,
    pourZone: g.pourZone || "พื้นที่หลัก",
    approver: g.approver || "รอผู้มีอำนาจอนุมัติ",
  }));

  const trips: SiteMobileTripItem[] = rawTrips.map((t) => ({
    id: t.id,
    tripNo: t.tripNo,
    status: t.status,
    cargoDescription: t.cargoDescription || "วัสดุก่อสร้างสำเร็จรูป",
    cargoQty: Number(t.cargoQty) || 0,
    unit: t.unit || "ชิ้น",
    scheduledLabel: t.scheduledAt ? formatThaiDate(t.scheduledAt) : "ตามแผน",
    receivingStatus: t.receiving?.status ?? null,
  }));

  const drawingDocs: SiteMobileDocumentItem[] = rawDrawings.map((d) => ({
    id: `drawing-${d.id}`,
    title: `${d.code} · ${d.title}`,
    categoryName: "แบบก่อสร้างที่อนุมัติ",
    revision: d.revision,
    dateLabel: d.approvedAt ? formatThaiDate(d.approvedAt) : formatThaiDate(d.createdAt),
    fileUrl: null,
    sourceLabel: d.approvedBy || "วิศวกรแบบ",
  }));

  const categoryNameMap = new Map(documentCategories.map((c) => [c.id, c.name]));

  const fileDocs: SiteMobileDocumentItem[] = docBundle.documents.map((doc) => ({
    id: doc.id,
    title: doc.title,
    categoryName: categoryNameMap.get(doc.category) || doc.folder || "เอกสารโครงการ",
    revision: doc.revision || "—",
    dateLabel: doc.date ? formatThaiDate(doc.date) : "—",
    fileUrl: doc.href || null,
    sourceLabel: doc.by || doc.reference || "ทีมโครงการ",
  }));

  const pendingQcCount = inspections.filter(
    (i) => i.status === "PENDING" || i.status === "RE_INSPECT"
  ).length;
  const openNcrCount = ncrs.filter((n) => n.status !== "CLOSED").length;
  const pendingGatesCount = gates.filter((g) => g.status !== "APPROVED").length;
  const arrivingTripsCount = trips.filter(
    (t) => t.status === TripStatus.IN_TRANSIT || t.status === TripStatus.ARRIVED
  ).length;

  const existingDocIds = new Set(fileDocs.map((d) => d.id));
  const uniqueDrawingDocs = drawingDocs.filter((d) => !existingDocIds.has(d.id));

  return {
    projects,
    currentProject,
    summary: {
      completedSteps,
      pendingSteps,
      totalSteps,
      pendingQcCount,
      openNcrCount,
      pendingGatesCount,
      arrivingTripsCount,
    },
    packages,
    priorityTasks,
    inspections,
    ncrs,
    gates,
    trips,
    documents: [...fileDocs, ...uniqueDrawingDocs],
  };
}
