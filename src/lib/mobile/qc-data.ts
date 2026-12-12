import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import {
  getSiteMobileData,
  type SiteMobileData,
  type SiteMobileInspectionItem,
  type SiteMobileNcrItem,
  type SiteMobileGateItem,
} from "./site-data";

export interface QcRecentDailyLogItem {
  id: string;
  packageId: string | null;
  packageCode: string;
  packageName: string;
  activity: string;
  location: string;
  quantity: number;
  unit: string;
  logDateLabel: string;
  qcStatus: string;
  by: string;
  photoCount: number;
}

export interface QcMobileData extends SiteMobileData {
  recentDailyLogs: QcRecentDailyLogItem[];
  qcSummary: {
    pendingInspectionsCount: number;
    reInspectCount: number;
    approvedInspectionsCount: number;
    pendingReviewNcrCount: number;
    openNcrCount: number;
    pendingGatesCount: number;
    pendingReceivingCount: number;
  };
}

function inspectionRank(status: string): number {
  if (status === "PENDING") return 0;
  if (status === "RE_INSPECT") return 1;
  if (status === "REJECTED" || status === "FAILED") return 2;
  return 3;
}

function ncrRank(status: string): number {
  if (status === "PENDING_REVIEW") return 0;
  if (status === "OPEN" || status === "IN_PROGRESS") return 1;
  return 2;
}

function gateRank(status: string): number {
  if (status === "PENDING_APPROVAL") return 0;
  if (status === "WAITING") return 1;
  if (status === "REJECTED") return 2;
  if (status === "APPROVED" || status === "PASSED") return 4;
  return 3;
}

export async function getQcMobileData(
  userId: string,
  userRole: string,
  requestedProjectId?: string
): Promise<QcMobileData> {
  const base = await getSiteMobileData(userId, userRole, requestedProjectId);
  const current = base.currentProject;

  if (!current) {
    return {
      ...base,
      recentDailyLogs: [],
      qcSummary: {
        pendingInspectionsCount: 0,
        reInspectCount: 0,
        approvedInspectionsCount: 0,
        pendingReviewNcrCount: 0,
        openNcrCount: 0,
        pendingGatesCount: 0,
        pendingReceivingCount: 0,
      },
    };
  }

  const rawLogs = await prisma.dailyLog.findMany({
    where: { projectId: current.id },
    include: {
      workPackage: { select: { code: true, name: true } },
      createdBy: { select: { name: true } },
    },
    orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
    take: 10,
  });

  const recentDailyLogs: QcRecentDailyLogItem[] = rawLogs.map((l) => {
    const photos = Array.isArray(l.photos) ? l.photos : [];
    return {
      id: l.id,
      packageId: l.packageId,
      packageCode: l.workPackage?.code || "—",
      packageName: l.workPackage?.name || "ไม่ระบุชุดงาน",
      activity: l.activity || "บันทึกงานหน้างาน",
      location: l.location || "หน้างาน",
      quantity: Number(l.quantity) || 0,
      unit: l.unit || "หน่วย",
      logDateLabel: formatThaiDate(l.logDate),
      qcStatus: l.qcStatus,
      by: l.createdBy?.name || "วิศวกรหน้างาน",
      photoCount: photos.length,
    };
  });

  const sortedInspections: SiteMobileInspectionItem[] = [...base.inspections].sort(
    (a, b) => inspectionRank(a.status) - inspectionRank(b.status)
  );
  const sortedNcrs: SiteMobileNcrItem[] = [...base.ncrs].sort(
    (a, b) => ncrRank(a.status) - ncrRank(b.status)
  );
  const sortedGates: SiteMobileGateItem[] = [...base.gates].sort(
    (a, b) => gateRank(a.status) - gateRank(b.status)
  );

  const pendingInspectionsCount = sortedInspections.filter(
    (i) => i.status === "PENDING"
  ).length;
  const reInspectCount = sortedInspections.filter(
    (i) => i.status === "RE_INSPECT"
  ).length;
  const approvedInspectionsCount = sortedInspections.filter(
    (i) => i.status === "APPROVED" || i.status === "PASSED"
  ).length;
  const pendingReviewNcrCount = sortedNcrs.filter(
    (n) => n.status === "PENDING_REVIEW"
  ).length;
  const openNcrCount = sortedNcrs.filter((n) => n.status !== "CLOSED").length;
  const pendingGatesCount = sortedGates.filter((g) => g.status !== "APPROVED").length;
  const pendingReceivingCount = base.trips.filter(
    (t) => !t.receivingStatus || t.receivingStatus !== "COMPLETE"
  ).length;

  return {
    ...base,
    inspections: sortedInspections,
    ncrs: sortedNcrs,
    gates: sortedGates,
    recentDailyLogs,
    qcSummary: {
      pendingInspectionsCount,
      reInspectCount,
      approvedInspectionsCount,
      pendingReviewNcrCount,
      openNcrCount,
      pendingGatesCount,
      pendingReceivingCount,
    },
  };
}
