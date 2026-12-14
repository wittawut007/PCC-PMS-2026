"use server";

import { auditedMutation } from "@/lib/project-audit";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { RecordStatus, TaskStatus, WorkPackageStatus } from "@prisma/client";
import { getProjectDocuments } from "@/lib/project-documents";
import { getProjectPhotos } from "@/lib/project-photos";
import { getInternalControlPolicy } from "@/lib/settings-phase2-store";
import { recordActivityLog } from "@/lib/activity-log";

// =============================================================================
// 1. Budget & Cost Breakdown (SVG 27)
// =============================================================================
export async function getBudgetData(targetProjectId?: string) {
  const allProjects = await prisma.project.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      workType: true,
      status: true,
      clientName: true,
    },
    orderBy: { code: "asc" },
  });

  let currentProject = allProjects.find((p) => p.id === targetProjectId || p.code === targetProjectId);
  if (!currentProject) {
    currentProject = allProjects.find((p) => p.code === "PCC-26001") || allProjects[0];
  }

  if (!currentProject) {
    return {
      allProjects: [],
      currentProject: null,
      summary: {
        currentBudget: 0,
        baseBudget: 0,
        approvedIncrease: 0,
        actualCost: 0,
        committedRemaining: 0,
        forecastTotal: 0,
        overBudget: 0,
        paidAmount: 0,
      },
      items: [],
    };
  }

  const [budgetItems, contract] = await Promise.all([
    prisma.budgetItem.findMany({
      where: { projectId: currentProject.id },
      orderBy: { createdAt: "asc" },
    }),
    prisma.contract.findFirst({
      where: { projectId: currentProject.id },
    }),
  ]);

  let currentBudget = 0;
  let baseBudget = 0;
  let approvedIncrease = 0;
  let actualCost = 0;
  let committedRemaining = 0;
  let forecastTotal = 0;
  let overBudget = 0;
  let paidAmount = 0;

  if (budgetItems.length > 0) {
    currentBudget = Number(budgetItems.reduce((acc, b) => acc + Number(b.budgetAmount), 0).toFixed(2));
    actualCost = Number(budgetItems.reduce((acc, b) => acc + Number(b.actualCost), 0).toFixed(2));
    committedRemaining = Number(budgetItems.reduce((acc, b) => acc + Number(b.committedCost), 0).toFixed(2));
    forecastTotal = Number(budgetItems.reduce((acc, b) => acc + Number(b.forecastTotal), 0).toFixed(2));
    paidAmount = Number(budgetItems.reduce((acc, b) => acc + Number(b.paidAmount), 0).toFixed(2));
    const totalVariance = Number(budgetItems.reduce((acc, b) => acc + Number(b.variance), 0).toFixed(2));

    const contractBase = contract?.baseValue ? Number((Number(contract.baseValue) / 1_000_000).toFixed(2)) : null;
    if (contractBase !== null && contractBase <= currentBudget) {
      baseBudget = contractBase;
      approvedIncrease = Number((currentBudget - contractBase).toFixed(2));
    } else {
      approvedIncrease = totalVariance > 0 ? 0.5 : 0;
      baseBudget = Number(Math.max(0, currentBudget - approvedIncrease).toFixed(2));
    }
    overBudget = totalVariance > 0 ? totalVariance : Math.max(0, Number((forecastTotal - currentBudget).toFixed(2)));
  } else if (contract) {
    const valInMillion = Number((Number(contract.baseValue) / 1_000_000).toFixed(2));
    currentBudget = valInMillion;
    baseBudget = valInMillion;
    approvedIncrease = 0;
    actualCost = 0;
    committedRemaining = 0;
    forecastTotal = valInMillion;
    overBudget = 0;
    paidAmount = 0;
  }

  return {
    allProjects,
    currentProject,
    summary: {
      currentBudget,
      baseBudget,
      approvedIncrease,
      actualCost,
      committedRemaining,
      forecastTotal,
      overBudget,
      paidAmount,
    },
    items: budgetItems.map((b) => ({
      id: b.id,
      packageTitle: b.packageTitle,
      budgetAmount: Number(b.budgetAmount),
      actualCost: Number(b.actualCost),
      committedCost: Number(b.committedCost),
      forecastTotal: Number(b.forecastTotal),
      paidAmount: Number(b.paidAmount),
      variance: Number(b.variance),
      notes: b.notes,
    })),
  };
}

// =============================================================================
// 2. Project Reports & S-Curve (SVG 28)
// =============================================================================
export async function getProjectReportsData(targetProjectId?: string) {
  const allProjects = await prisma.project.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      workType: true,
      status: true,
    },
    orderBy: { code: "asc" },
  });

  let currentProject = allProjects.find((p) => p.id === targetProjectId || p.code === targetProjectId);
  if (!currentProject) {
    currentProject = allProjects.find((p) => p.code === "PCC-26001") || allProjects[0];
  }

  if (!currentProject) {
    return {
      allProjects: [],
      currentProject: null,
      stats: { actualProgress: 0, qcProgress: 0, pendingIssuesCount: 0, openNcrCount: 0 },
      packageProgress: [],
      sCurveData: [],
      keyIssues: [],
    };
  }

  const projectDetails = await prisma.project.findUnique({
    where: { id: currentProject.id },
    include: {
      workPackages: {
        include: {
          tasks: true,
        },
      },
      qcInspections: true,
      ncrRecords: true,
      approvalGates: true,
      budgetItems: true,
    },
  });

  const workPackages = projectDetails?.workPackages || [];
  const allTasks = workPackages.flatMap((wp) => wp.tasks);
  const totalTasks = allTasks.length;
  const completedTasks = allTasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED");
  const qcPassedTasks = allTasks.filter((t) => t.status === "QC_PASSED");

  const actualProgress = totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;
  const qcProgress = totalTasks > 0 ? Math.round((qcPassedTasks.length / totalTasks) * 100) : 0;

  const openNcrs = (projectDetails?.ncrRecords || []).filter(
    (n) => n.status !== "CLOSED"
  );
  const waitingGates = (projectDetails?.approvalGates || []).filter(
    (g) => g.status === "WAITING" || g.status === "PENDING"
  );
  const pendingIrCount = (projectDetails?.qcInspections || []).filter(
    (i) => i.status === "PENDING" || i.status === "RE_INSPECT"
  ).length;

  const openNcrCount = openNcrs.length;
  const pendingIssuesCount = openNcrCount + waitingGates.length + pendingIrCount;

  // Dynamic package progress
  const packageProgress = workPackages.map((wp) => {
    const pkgTasks = wp.tasks;
    const pDone = pkgTasks.filter((t) => t.status === "DONE" || t.status === "QC_PASSED").length;
    const pQc = pkgTasks.filter((t) => t.status === "QC_PASSED").length;
    const actual = pkgTasks.length > 0 ? Math.round((pDone / pkgTasks.length) * 100) : 0;
    const qc = pkgTasks.length > 0 ? Math.round((pQc / pkgTasks.length) * 100) : 0;
    return {
      name: wp.name,
      actual,
      qc,
    };
  });

  // Dynamic Key Issues from DB
  const keyIssues: Array<{ title: string; desc: string; tone: string }> = [];

  for (const ncr of openNcrs) {
    keyIssues.push({
      title: `ข้อบกพร่อง ${ncr.code}: ${ncr.description}`,
      desc: ncr.correctiveAction || ncr.description || "อยู่ระหว่างดำเนินการแก้ไขและรอตรวจซ้ำ",
      tone: "rose",
    });
  }

  for (const gate of waitingGates.slice(0, 2)) {
    keyIssues.push({
      title: `จุดอนุมัติ ${gate.gateCode}: ${gate.title}`,
      desc: gate.unlockedAction || "รอการตรวจสอบและรับรองผลทางวิศวกรรม",
      tone: "amber",
    });
  }

  for (const b of (projectDetails?.budgetItems || []).filter((item) => Number(item.variance) > 0).slice(0, 1)) {
    keyIssues.push({
      title: `คาดการณ์งบประมาณเกินใน ${b.packageTitle} (${Number(b.variance)} ลบ.)`,
      desc: b.notes || "งบประมาณคาดการณ์สูงกว่าแผนที่อนุมัติ",
      tone: "rose",
    });
  }

  if (keyIssues.length === 0) {
    keyIssues.push({
      title: "สถานะการดำเนินงานปกติ",
      desc: "ไม่มีรายงานข้อบกพร่องหรือจุดอนุมัติค้างที่เกินกำหนด",
      tone: "green",
    });
  }

  // Dynamic S-Curve built from project dates & tasks
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const startCandidates = [
    projectDetails?.startDate,
    ...allTasks.map((t) => t.plannedStart),
  ].filter((d): d is Date => Boolean(d));
  const endCandidates = [
    projectDetails?.targetDate,
    ...allTasks.map((t) => t.plannedEnd),
  ].filter((d): d is Date => Boolean(d));

  const minDate = startCandidates.length > 0
    ? new Date(Math.min(...startCandidates.map((d) => d.getTime())))
    : now;
  const maxDate = endCandidates.length > 0
    ? new Date(Math.max(...endCandidates.map((d) => d.getTime())))
    : now;

  const startMonth = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
  const endMonth = new Date(Math.max(maxDate.getTime(), startMonth.getTime()));
  endMonth.setDate(1);

  const sCurveData: Array<{ month: string; planned: number; actual: number | null; qc: number | null }> = [];
  const cursor = new Date(startMonth);
  let safety = 0;
  while (cursor <= endMonth && safety < 24) {
    safety++;
    const y = cursor.getFullYear();
    const m = cursor.getMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
    const monthEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);
    const label = cursor.toLocaleDateString("th-TH", { month: "short", year: "2-digit" });

    let planned = 0;
    if (totalTasks > 0) {
      const plannedCount = allTasks.filter((t) => {
        const refDate = t.plannedEnd || t.plannedStart || projectDetails?.targetDate;
        return refDate ? refDate <= monthEnd : false;
      }).length;
      planned = Math.round((plannedCount / totalTasks) * 100);
    }

    const isPastOrCurrent = monthKey <= currentMonthKey;
    let actual: number | null = null;
    let qc: number | null = null;
    if (isPastOrCurrent) {
      if (totalTasks > 0) {
        const doneByMonth = completedTasks.filter((t) => {
          const refDate = t.actualEnd || t.updatedAt;
          return refDate <= monthEnd;
        }).length;
        const qcByMonth = qcPassedTasks.filter((t) => {
          const refDate = t.actualEnd || t.updatedAt;
          return refDate <= monthEnd;
        }).length;
        actual = Math.round((doneByMonth / totalTasks) * 100);
        qc = Math.round((qcByMonth / totalTasks) * 100);
      } else {
        actual = 0;
        qc = 0;
      }
    }

    sCurveData.push({ month: label, planned, actual, qc });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  if (sCurveData.length === 0) {
    const label = now.toLocaleDateString("th-TH", { month: "short", year: "2-digit" });
    sCurveData.push({ month: label, planned: 0, actual: actualProgress, qc: qcProgress });
  }

  return {
    allProjects,
    currentProject,
    stats: {
      actualProgress,
      qcProgress,
      pendingIssuesCount,
      openNcrCount,
    },
    packageProgress,
    sCurveData,
    keyIssues,
  };
}

// =============================================================================
// 3. Handover & Project Closeout (SVG 29)
// =============================================================================
export async function getHandoverData(targetProjectId?: string) {
  const allProjects = await prisma.project.findMany({
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });

  let currentProject = allProjects.find((p) => p.id === targetProjectId || p.code === targetProjectId);
  if (!currentProject) {
    currentProject = allProjects.find((p) => p.code === "PCC-26001") || allProjects[0];
  }

  const items = currentProject
    ? await prisma.handoverItem.findMany({
        where: { projectId: currentProject.id },
        orderBy: { sortOrder: "asc" },
      })
    : [];

  const completedCount = items.filter(
    (it) => it.status === "COMPLETED" || it.status === "DONE" || it.statusLabel.includes("ครบ") || it.statusTone === "green"
  ).length;

  const readinessPercent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;
  const canClose = items.length > 0 && completedCount === items.length;
  const alertMessage = canClose
    ? "เอกสารและจุดตรวจรับมอบครบถ้วน 100% พร้อมดำเนินการปิดโครงการ"
    : `มีรายการตรวจรับมอบและเอกสารค้างอีก ${items.length - completedCount} รายการ ต้องดำเนินการให้ครบถ้วนก่อนปิดโครงการ`;

  return {
    allProjects,
    currentProject,
    items,
    readinessPercent,
    canClose,
    alertMessage,
  };
}

export async function updateHandoverItemStatusAction(id: string, status: string, statusLabel: string, statusTone: string) {
  const session = await auth();
  if (!session?.user) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }

  const updated = await auditedMutation({ projectId: (await prisma.handoverItem.findUniqueOrThrow({ where: { id } })).projectId, action: "HANDOVER_UPDATED", entityId: id, data: { title: "ปรับสถานะส่งมอบงาน", status, statusLabel } }, async tx => {
  const updated = await tx.handoverItem.update({
    where: { id },
    data: { status, statusLabel, statusTone },
  });

    return updated;

  });

  revalidatePath("/handover");
  return updated;
}

// =============================================================================
// 4. Owner Portal (SVG 30)
// =============================================================================
export async function getOwnerPortalData(targetProjectId?: string) {
  const session = await auth();
  const project = await prisma.project.findFirst({
    where: targetProjectId ? { OR: [{ id: targetProjectId }, { code: targetProjectId }] } : {},
    orderBy: { code: "asc" },
    include: {
      contracts: {
        include: {
          billingPeriods: {
            include: { payments: true },
            orderBy: { periodNo: "asc" },
          },
        },
      },
      workPackages: {
        include: {
          tasks: true,
        },
        orderBy: { code: "asc" },
      },
      drawings: {
        orderBy: { updatedAt: "desc" },
      },
      publications: {
        orderBy: { publishedAt: "desc" },
        take: 1,
      },
    },
  });

  if (!project) {
    return {
      project: {
        id: "",
        code: "—",
        name: "ยังไม่มีโครงการในระบบ",
        clientName: "—",
      },
      metrics: {
        qcProgress: 0,
        targetDate: "—",
        daysRemaining: null,
        lastPublishedDate: "—",
        pendingInvoiceAmount: "0 บาท",
        pendingInvoiceTitle: "ไม่มีงวดค้างชำระ",
        hasPendingInvoice: false,
      },
      progressByCategory: [],
      publishedDocuments: [],
      recentPhotos: [],
      billings: [],
    };
  }

  const workPackages = project.workPackages;
  const allTasks = workPackages.flatMap((wp) => wp.tasks);
  const qcPassedTotal = allTasks.filter((t) => t.status === "QC_PASSED").length;
  const qcProgress = allTasks.length > 0 ? Math.round((qcPassedTotal / allTasks.length) * 100) : 0;

  const progressByCategory = workPackages.map((wp) => {
    const pTasks = wp.tasks;
    const pQc = pTasks.filter((t) => t.status === "QC_PASSED" || t.status === "DONE").length;
    const percent = pTasks.length > 0 ? Math.round((pQc / pTasks.length) * 100) : 0;
    return {
      name: wp.name,
      percent,
    };
  });

  const publishedDocuments = project.drawings.map((d) => ({
    title: `แบบก่อสร้าง ${d.title}`,
    revision: `Rev.${d.revision}`,
    date: d.approvedAt ? d.approvedAt.toLocaleDateString("th-TH") : "ฉบับอนุมัติ",
    fileType: "PDF",
  }));

  const docsData = await getProjectDocuments(project.id, session?.user?.id);
  const photosData = await getProjectPhotos(project.id, docsData);
  const recentPhotos = photosData.photos.slice(0, 4).map((photo) => ({
    title: photo.title,
    date: photo.date
      ? new Date(photo.date).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })
      : "—",
    image: photo.src,
  }));

  const allPeriods = project.contracts.flatMap((c) => c.billingPeriods);
  const billings = allPeriods.map((bp) => {
    const netAmount = Number(bp.netAmount);
    const paidAmount = bp.payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const amountInMillion = (netAmount / 1_000_000).toLocaleString("th-TH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const dueDate = bp.dueDate
      ? bp.dueDate.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })
      : "—";

    let status = "ยังไม่ถึงกำหนด";
    let statusTone = "gray";
    if (bp.status === "PAID" || paidAmount >= netAmount) {
      status = "ชำระแล้ว";
      statusTone = "green";
    } else if (bp.status === "INVOICED" || bp.status === "PARTIALLY_PAID" || bp.status === "APPROVED" || bp.status === "SUBMITTED") {
      status = "รอชำระ";
      statusTone = "amber";
    }

    return {
      term: `งวด ${bp.periodNo} · ${amountInMillion} ล้านบาท`,
      status,
      statusTone,
      dueDate,
      remainingAmount: Math.max(0, netAmount - paidAmount),
      periodNo: bp.periodNo,
    };
  });

  const nextPending = billings.find((b) => b.status === "รอชำระ" && b.remainingAmount > 0);
  const pendingInvoiceAmount = nextPending
    ? `${(nextPending.remainingAmount / 1_000_000).toLocaleString("th-TH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} ลบ.`
    : "0.00 ลบ.";
  const pendingInvoiceTitle = nextPending
    ? `งวดที่ ${nextPending.periodNo} · ${nextPending.dueDate}`
    : "ไม่มีงวดค้างชำระ";

  const now = new Date();
  const daysRemaining = project.targetDate
    ? Math.ceil((project.targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const latestPubDate = project.publications[0]?.publishedAt || project.updatedAt;
  const lastPublishedDate = latestPubDate.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return {
    project: {
      id: project.id,
      code: project.code,
      name: project.name,
      clientName: project.clientName,
    },
    metrics: {
      qcProgress,
      targetDate: project.targetDate
        ? project.targetDate.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" })
        : "—",
      daysRemaining,
      lastPublishedDate,
      pendingInvoiceAmount,
      pendingInvoiceTitle,
      hasPendingInvoice: Boolean(nextPending),
    },
    progressByCategory,
    publishedDocuments,
    recentPhotos,
    billings: billings.map(({ term, status, statusTone, dueDate }) => ({
      term,
      status,
      statusTone,
      dueDate,
    })),
  };
}

// =============================================================================
// 5. Settings & Permissions (SVG 31)
// =============================================================================
export async function getSettingsData() {
  const rolePermissions = [
    {
      role: "PM",
      roleLabel: "ผู้จัดการโครงการ (Project Manager)",
      createPerms: "โครงการ / แผน / คำขอ",
      approvePerms: "แผนและคำขอตามอำนาจ",
      scope: "โครงการที่ได้รับสิทธิ์",
    },
    {
      role: "วิศวกร / QC",
      roleLabel: "วิศวกรสนาม & เจ้าหน้าที่ QC",
      createPerms: "ผลตรวจ / หลักฐาน",
      approvePerms: "Gate ตามอำนาจที่แต่งตั้ง",
      scope: "งานและพื้นที่ที่รับผิดชอบ",
    },
    {
      role: "ผู้ประสานวัสดุ / ขนส่ง",
      roleLabel: "เจ้าหน้าที่คลังและโลจิสติกส์",
      createPerms: "เอกสาร / สถานะ / ผลตอบกลับ",
      approvePerms: "ตามอำนาจงานที่กำหนด",
      scope: "วัสดุและขนส่งของโครงการ",
    },
    {
      role: "Cost Control / บัญชี",
      roleLabel: "ผู้ควบคุมต้นทุนและบัญชีการเงิน",
      createPerms: "ต้นทุน / จ่าย / เรียกเก็บ",
      approvePerms: "งบตามวงเงินและอำนาจ",
      scope: "ข้อมูลการเงินภายใน",
    },
    {
      role: "เจ้าของโครงการ",
      roleLabel: "ผู้ว่าจ้าง / Owner",
      createPerms: "ดู / ดาวน์โหลด",
      approvePerms: "รับมอบตามสิทธิ์ที่กำหนด",
      scope: "เฉพาะข้อมูลเผยแพร่ของตน",
    },
  ];

  return {
    rolePermissions,
    policyNotice: "Workflow มี Version และผู้รับรอง: การเปลี่ยนเกณฑ์ทางวิศวกรรมต้องผ่านผู้มีอำนาจ กำหนดวันที่มีผลและผลกระทบต่อชุดงานที่เปิดอยู่",
  };
}

// =============================================================================
// 6. Approval Tasks (SVG 32)
// =============================================================================
export async function getApprovalTasksData(tab: string = "WAITING_ME", targetProjectId?: string) {
  const projectFilter = targetProjectId ? { projectId: targetProjectId } : {};

  const [allProjects, tasks, waitingMe, sentByMe, returned, history] = await Promise.all([
    prisma.project.findMany({
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.approvalTask.findMany({
      where: {
        tabGroup: tab,
        ...projectFilter,
      },
      include: {
        project: true,
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.approvalTask.count({ where: { tabGroup: "WAITING_ME", ...projectFilter } }),
    prisma.approvalTask.count({ where: { tabGroup: "SENT_BY_ME", ...projectFilter } }),
    prisma.approvalTask.count({ where: { tabGroup: "RETURNED", ...projectFilter } }),
    prisma.approvalTask.count({ where: { tabGroup: "HISTORY", ...projectFilter } }),
  ]);

  const counts = {
    waitingMe,
    sentByMe,
    returned,
    history,
  };

  return {
    allProjects,
    tasks,
    counts,
    currentTab: tab,
  };
}

export async function processApprovalTaskAction(taskId: string, action: "APPROVE" | "REJECT", comment?: string) {
  const session = await auth();
  if (!session?.user) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการอนุมัติ");
  }

  const task = await prisma.approvalTask.findUnique({ where: { id: taskId } });
  if (!task) throw new Error("ไม่พบรายการอนุมัตินี้");

  // Segregation of Duties (GAP-01 / UAT-07): Do not allow self-approval when enforceSod is enabled
  const internalControls = await getInternalControlPolicy();
  if (
    internalControls.enforceSod &&
    task.requestedBy &&
    session.user.name &&
    task.requestedBy.trim() === session.user.name.trim()
  ) {
    await recordActivityLog({
      action: "SOD_VIOLATION_BLOCKED",
      module: "PERMISSION",
      actionKind: "SECURITY",
      status: "DENIED",
      severity: "SECURITY",
      projectId: task.projectId,
      entityType: "ApprovalTask",
      entityId: task.id,
      entityLabel: `${task.requestCode} · ${task.title}`,
      userId: session.user.id,
      actorName: session.user.name ?? null,
      actorEmail: session.user.email ?? null,
      actorRole: session.user.role ?? null,
      summary: `บล็อกการอนุมัติรายการตนเอง (SoD): ${task.requestCode}`,
      reason: "Segregation of Duties",
      data: { requestCode: task.requestCode, action },
    });
    throw new Error("ไม่อนุญาตให้อนุมัติรายการที่ตนเองเป็นผู้ยื่นขอ (Segregation of Duties)");
  }

  const actorName = session.user.name || session.user.email || "ผู้อนุมัติ";
  const updated = await auditedMutation({ projectId: task.projectId, action: action === "APPROVE" ? "APPROVE_TASK" : "REJECT_TASK", entityId: taskId, data: { title: task.title, reference: task.requestCode, before: { status: task.status }, after: { status: action === "APPROVE" ? "APPROVED" : "REJECTED", comment: comment || null } } }, async tx => {
  const updated = await tx.approvalTask.update({
    where: { id: taskId },
    data: {
      status: action === "APPROVE" ? "APPROVED" : "REJECTED",
      statusLabel: action === "APPROVE" ? "อนุมัติแล้ว" : "ส่งกลับแก้ไข",
      tabGroup: action === "APPROVE" ? "HISTORY" : "RETURNED",
      assignedTo: actorName,
    },
  });

  if (task.category === "MATERIAL") {
    await tx.materialRequest.updateMany({
      where: { projectId: task.projectId, requestNo: task.requestCode },
      data: { status: action === "APPROVE" ? RecordStatus.APPROVED : RecordStatus.REJECTED },
    });
  } else if (task.category === "QC") {
    const ins = await tx.qcInspection.findFirst({
      where: { projectId: task.projectId, inspectionNo: task.requestCode },
    });
    if (ins) {
      await tx.qcInspection.update({
        where: { id: ins.id },
        data: {
          status: action === "APPROVE" ? "APPROVED" : "RE_INSPECT",
          inspector: actorName,
          inspectedAt: new Date(),
          ...(comment ? { notes: comment } : {}),
        },
      });
      if (ins.taskId) {
        const linkedTask = await tx.task.findUnique({
          where: { id: ins.taskId },
          select: { id: true, code: true, gateCode: true },
        });
        if (linkedTask) {
          await tx.task.update({
            where: { id: linkedTask.id },
            data:
              action === "APPROVE"
                ? { status: TaskStatus.QC_PASSED, actualEnd: new Date() }
                : { status: TaskStatus.BLOCKED },
          });
          const gateCodes = [
            ...new Set([linkedTask.gateCode, linkedTask.code].filter((c): c is string => Boolean(c))),
          ];
          if (gateCodes.length > 0) {
            await tx.approvalGate.updateMany({
              where: { projectId: task.projectId, gateCode: { in: gateCodes } },
              data: {
                status: action === "APPROVE" ? "APPROVED" : "REJECTED",
                approver: actorName,
              },
            });
          }
        }
      }
      if (action === "APPROVE" && ins.packageId) {
        const logsToVerify = await tx.dailyLog.findMany({
          where: { projectId: task.projectId, packageId: ins.packageId, qcStatus: "NOT_VERIFIED" },
          select: { taskId: true },
        });
        await tx.dailyLog.updateMany({
          where: { projectId: task.projectId, packageId: ins.packageId, qcStatus: "NOT_VERIFIED" },
          data: { qcStatus: "VERIFIED" },
        });
        const donePromoted = await tx.task.updateMany({
          where: { projectId: task.projectId, packageId: ins.packageId, isGate: false, status: TaskStatus.DONE },
          data: { status: TaskStatus.QC_PASSED, actualEnd: new Date() },
        });
        if (donePromoted.count === 0) {
          const linkedTaskIds = [...new Set(logsToVerify.map((l) => l.taskId).filter((id): id is string => Boolean(id)))];
          if (linkedTaskIds.length > 0) {
            await tx.task.updateMany({
              where: { id: { in: linkedTaskIds }, projectId: task.projectId, packageId: ins.packageId, isGate: false, status: TaskStatus.IN_PROGRESS },
              data: { status: TaskStatus.QC_PASSED, actualEnd: new Date() },
            });
          }
        }
        const pkgTasks = await tx.task.findMany({
          where: { projectId: task.projectId, packageId: ins.packageId, isGate: false, status: { not: TaskStatus.SKIPPED } },
          select: { status: true },
        });
        const allQcPassed = pkgTasks.length > 0 && pkgTasks.every((t) => t.status === TaskStatus.QC_PASSED);
        await tx.workPackage.update({
          where: { id: ins.packageId },
          data: { status: allQcPassed ? WorkPackageStatus.COMPLETED : WorkPackageStatus.IN_PROGRESS },
        });
      }
    }
  } else if (task.category === "GATE") {
    const gate = await tx.approvalGate.findFirst({
      where: { projectId: task.projectId, gateCode: task.requestCode },
    });
    if (gate) {
      await tx.approvalGate.update({
        where: { id: gate.id },
        data: {
          status: action === "APPROVE" ? "APPROVED" : "REJECTED",
          approver: actorName,
          ...(comment ? { notes: comment } : {}),
        },
      });
      await tx.task.updateMany({
        where: {
          projectId: task.projectId,
          isGate: true,
          gateCode: task.requestCode,
          ...(gate.packageId ? { packageId: gate.packageId } : {}),
        },
        data: action === "APPROVE" ? { status: TaskStatus.QC_PASSED, actualEnd: new Date() } : { status: TaskStatus.BLOCKED },
      });
    }
  }

    return updated;
  });

  revalidatePath("/approvals");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${task.projectId}`);
  revalidatePath("/installation");
  revalidatePath("/materials");
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath("/m/qc/ncr");
  revalidatePath("/m/owner");
  return updated;
}
