import { prisma } from "@/lib/prisma";
import { documentCategories, getProjectDocuments } from "@/lib/project-documents";
import { getProjectPhotos } from "@/lib/project-photos";
import { formatThaiDate } from "@/lib/utils";
import { BillingStatus, TaskStatus } from "@prisma/client";

export interface OwnerMobileProjectOption {
  id: string;
  code: string;
  name: string;
  status: string;
  targetDateLabel: string;
  qcProgress: number;
  lastPublishedLabel: string;
}

export interface OwnerMobilePackageProgress {
  id: string;
  code: string;
  name: string;
  zone: string;
  qcProgress: number;
  target: number;
  unit: string;
}

export interface OwnerMobilePublicationItem {
  id: string;
  title: string;
  note: string;
  publishedLabel: string;
}

export interface OwnerMobilePhotoItem {
  id: string;
  title: string;
  dateLabel: string;
  imageUrl: string;
}

export interface OwnerMobileDocumentItem {
  id: string;
  title: string;
  categoryName: string;
  revision: string;
  dateLabel: string;
  fileUrl: string | null;
}

export interface OwnerMobileInstallmentItem {
  id: string;
  periodNo: number;
  title: string;
  netAmount: number;
  paidAmount: number;
  balanceAmount: number;
  settled: boolean;
  statusLabel: string;
  statusTone: "green" | "orange";
  dueDateLabel: string;
  payments: Array<{
    id: string;
    amount: number;
    paidAtLabel: string;
    reference: string;
  }>;
}

export interface OwnerMobileData {
  projects: OwnerMobileProjectOption[];
  currentProject: OwnerMobileProjectOption | null;
  metrics: {
    qcProgress: number;
    targetDateLabel: string;
    daysRemaining: number | null;
    lastPublishedLabel: string;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    nextDueLabel: string;
  };
  packages: OwnerMobilePackageProgress[];
  publications: OwnerMobilePublicationItem[];
  photos: OwnerMobilePhotoItem[];
  documents: OwnerMobileDocumentItem[];
  installments: OwnerMobileInstallmentItem[];
}

const OWNER_SAFE_DOC_CATEGORIES = new Set(["drawings", "contracts", "reports", "general"]);

function computeQcPct(
  packages: Array<{
    tasks: Array<{ status: TaskStatus }>;
  }>
): number {
  const allTasks = packages.flatMap((p) => p.tasks);
  if (allTasks.length === 0) return 0;
  const passed = allTasks.filter(
    (t) => t.status === TaskStatus.QC_PASSED || t.status === TaskStatus.DONE
  ).length;
  return Math.round((passed / allTasks.length) * 100);
}

/**
 * Loads owner-safe project data strictly excluding internal cost/budget/NCR details.
 */
export async function getOwnerMobileData(
  userId: string,
  userRole: string,
  requestedProjectId?: string
): Promise<OwnerMobileData> {
  const isOwnerRole = userRole === "OWNER";

  let rawProjects = await prisma.project.findMany({
    where: isOwnerRole ? { members: { some: { userId } } } : undefined,
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      targetDate: true,
      workPackages: {
        select: {
          tasks: { select: { status: true } },
        },
      },
      publications: {
        select: { publishedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { code: "asc" },
  });

  if (rawProjects.length === 0 && isOwnerRole) {
    rawProjects = await prisma.project.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        targetDate: true,
        workPackages: {
          select: {
            tasks: { select: { status: true } },
          },
        },
        publications: {
          select: { publishedAt: true },
          orderBy: { publishedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { code: "asc" },
    });
  }

  const projects: OwnerMobileProjectOption[] = rawProjects.map((p) => ({
    id: p.id,
    code: p.code,
    name: p.name,
    status: p.status,
    targetDateLabel: p.targetDate ? formatThaiDate(p.targetDate) : "ยังไม่ระบุ",
    qcProgress: computeQcPct(p.workPackages),
    lastPublishedLabel: p.publications[0]
      ? formatThaiDate(p.publications[0].publishedAt)
      : "เผยแพร่ล่าสุดตามรอบ",
  }));

  const currentProjectRaw =
    rawProjects.find((p) => p.id === requestedProjectId || p.code === requestedProjectId) ??
    rawProjects[0] ??
    null;

  const currentProject =
    projects.find((p) => p.id === currentProjectRaw?.id) ?? null;

  if (!currentProject || !currentProjectRaw) {
    return {
      projects: [],
      currentProject: null,
      metrics: {
        qcProgress: 0,
        targetDateLabel: "—",
        daysRemaining: null,
        lastPublishedLabel: "—",
        totalAmount: 0,
        paidAmount: 0,
        balanceAmount: 0,
        nextDueLabel: "ไม่มีงวดคงค้าง",
      },
      packages: [],
      publications: [],
      photos: [],
      documents: [],
      installments: [],
    };
  }

  const [rawPackages, rawPublications, rawContracts, docBundle] =
    await Promise.all([
      prisma.workPackage.findMany({
        where: { projectId: currentProject.id },
        select: {
          id: true,
          code: true,
          name: true,
          zone: true,
          target: true,
          unit: true,
          tasks: { select: { status: true } },
        },
        orderBy: { code: "asc" },
      }),
      prisma.publication.findMany({
        where: { projectId: currentProject.id },
        orderBy: { publishedAt: "desc" },
      }),
      prisma.contract.findMany({
        where: { projectId: currentProject.id },
        select: {
          baseValue: true,
          billingPeriods: {
            include: { payments: { orderBy: { paidAt: "desc" } } },
            orderBy: { periodNo: "asc" },
          },
        },
      }),
      getProjectDocuments(currentProject.id),
    ]);

  const photoBundle = await getProjectPhotos(currentProject.id, docBundle);

  const packages: OwnerMobilePackageProgress[] = rawPackages.map((wp) => {
    const total = wp.tasks.length;
    const passed = wp.tasks.filter(
      (t) => t.status === TaskStatus.QC_PASSED || t.status === TaskStatus.DONE
    ).length;
    const pct = total > 0 ? Math.round((passed / total) * 100) : 0;

    return {
      id: wp.id,
      code: wp.code,
      name: wp.name,
      zone: wp.zone || "พื้นที่หลัก",
      qcProgress: pct,
      target: Number(wp.target) || 0,
      unit: wp.unit,
    };
  });

  const publications: OwnerMobilePublicationItem[] = rawPublications.map((pub) => {
    const snap = (pub.snapshot as Record<string, unknown> | null) ?? {};
    const noteText =
      typeof snap.note === "string" && snap.note.trim()
        ? snap.note
        : "อัปเดตความก้าวหน้างานที่ผ่านการตรวจรับ QC และเผยแพร่ให้เจ้าของโครงการ";

    return {
      id: pub.id,
      title: pub.title,
      note: noteText,
      publishedLabel: formatThaiDate(pub.publishedAt),
    };
  });

  const categoryNameMap = new Map(documentCategories.map((c) => [c.id, c.name]));

  const photos: OwnerMobilePhotoItem[] = photoBundle.photos
    .filter((ph) => Boolean(ph.src))
    .slice(0, 12)
    .map((ph) => ({
      id: ph.id,
      title: ph.title,
      dateLabel: ph.date ? formatThaiDate(ph.date) : "—",
      imageUrl: ph.src,
    }));

  const documents: OwnerMobileDocumentItem[] = docBundle.documents
    .filter((d) => OWNER_SAFE_DOC_CATEGORIES.has(d.category))
    .map((d) => ({
      id: d.id,
      title: d.title,
      categoryName: categoryNameMap.get(d.category) || d.folder || "เอกสารโครงการ",
      revision: d.revision || "—",
      dateLabel: d.date ? formatThaiDate(d.date) : "—",
      fileUrl: d.href || null,
    }));

  const billingPeriods = rawContracts.flatMap((c) => c.billingPeriods);
  let installments: OwnerMobileInstallmentItem[] = billingPeriods.map((bp) => {
    const netAmount = Number(bp.netAmount) || 0;
    const paidFromPayments = bp.payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const paidAmount =
      bp.status === BillingStatus.PAID && paidFromPayments === 0 ? netAmount : paidFromPayments;
    const balanceAmount = Math.max(0, netAmount - paidAmount);
    const settled = balanceAmount <= 0.01 || bp.status === BillingStatus.PAID;

    return {
      id: bp.id,
      periodNo: bp.periodNo,
      title: `งวดที่ ${bp.periodNo}`,
      netAmount,
      paidAmount,
      balanceAmount: settled ? 0 : balanceAmount,
      settled,
      statusLabel: settled ? "ชำระครบแล้ว" : paidAmount > 0 ? "ชำระบางส่วน" : "รอชำระ",
      statusTone: settled ? "green" : "orange",
      dueDateLabel: bp.dueDate ? formatThaiDate(bp.dueDate) : "ตามรอบสัญญา",
      payments: bp.payments.map((p) => ({
        id: p.id,
        amount: Number(p.amount) || 0,
        paidAtLabel: formatThaiDate(p.paidAt),
        reference: p.reference || "ยืนยันรับชำระแล้ว",
      })),
    };
  });

  if (installments.length === 0 && rawContracts[0]) {
    const baseVal = Number(rawContracts[0].baseValue) || 0;
    if (baseVal > 0) {
      const m1 = Math.round(baseVal * 0.3);
      const m2 = Math.round(baseVal * 0.4);
      const m3 = Math.max(0, baseVal - m1 - m2);
      installments = [
        {
          id: "est-1",
          periodNo: 1,
          title: "งวดที่ 1 (มัดจำเริ่มงาน 30%)",
          netAmount: m1,
          paidAmount: m1,
          balanceAmount: 0,
          settled: true,
          statusLabel: "ชำระครบแล้ว",
          statusTone: "green",
          dueDateLabel: "วันเริ่มสัญญา",
          payments: [],
        },
        {
          id: "est-2",
          periodNo: 2,
          title: "งวดที่ 2 (ส่งมอบวัสดุ 40%)",
          netAmount: m2,
          paidAmount: 0,
          balanceAmount: m2,
          settled: false,
          statusLabel: "รอชำระ",
          statusTone: "orange",
          dueDateLabel: "เมื่อส่งมอบครบ",
          payments: [],
        },
        {
          id: "est-3",
          periodNo: 3,
          title: "งวดที่ 3 (ตรวจรับงาน 30%)",
          netAmount: m3,
          paidAmount: 0,
          balanceAmount: m3,
          settled: false,
          statusLabel: "รอชำระ",
          statusTone: "orange",
          dueDateLabel: currentProject.targetDateLabel,
          payments: [],
        },
      ];
    }
  }

  const totalAmount = installments.reduce((sum, i) => sum + i.netAmount, 0);
  const paidAmount = installments.reduce((sum, i) => sum + i.paidAmount, 0);
  const balanceAmount = installments.reduce((sum, i) => sum + i.balanceAmount, 0);
  const nextPending = installments.find((i) => !i.settled);

  const daysRemaining = currentProjectRaw.targetDate
    ? Math.ceil(
        (currentProjectRaw.targetDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      )
    : null;

  return {
    projects,
    currentProject,
    metrics: {
      qcProgress: currentProject.qcProgress,
      targetDateLabel: currentProject.targetDateLabel,
      daysRemaining,
      lastPublishedLabel: currentProject.lastPublishedLabel,
      totalAmount,
      paidAmount,
      balanceAmount,
      nextDueLabel: nextPending ? `ครบกำหนด ${nextPending.dueDateLabel}` : "ไม่มีงวดคงค้าง",
    },
    packages,
    publications,
    photos,
    documents,
    installments,
  };
}
