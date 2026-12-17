import { prisma } from "@/lib/prisma";
import { documentAccess, managedDocumentExists } from "@/lib/document-files";
import {
  attachmentReferences,
  documentFileLink,
} from "@/lib/project-documents";
import { getProjectFinance, type ProjectFinanceData } from "@/lib/project-finance";
import {
  getProjectMaterialOverview,
  type ProjectMaterialOverview,
} from "@/lib/project-materials";
import { summarizeInstallationTasks } from "@/lib/installation-data";
import { getOrganizationSettings } from "@/lib/settings-store";
import type { OrganizationSettings } from "@/lib/settings-defaults";
import {
  canViewBudgetDocument,
  formatThaiFullDate,
  formatThaiFullDateTime,
  formatThaiShortDate,
} from "@/lib/pdf/document-config";
import {
  projectStatusLabel,
  userRoleLabel,
  workTypeLabel,
} from "@/lib/utils";
import type { Group1TeamMember } from "@/lib/pdf/group1-data";
import type { PccPhotoEvidenceItem } from "@/components/pdf/PccDocumentLayout";
import type { ProjectForm } from "@/lib/project-form";

export interface Group7WorkPackageProgress {
  id: string;
  code: string;
  name: string;
  zone: string;
  target: number;
  unit: string;
  weight: number;
  status: string;
  statusLabel: string;
  totalTasks: number;
  doneTasks: number;
  qcTasks: number;
  donePct: number;
  qcPct: number;
  plannedEndText: string;
}

export interface Group7HandoverRow {
  id: string;
  sortOrder: number;
  title: string;
  ownerRole: string;
  status: string;
  statusLabel: string;
  statusTone: string;
  notes: string | null;
  updatedAtText: string;
}

export interface Group7NcrSummaryRow {
  id: string;
  code: string;
  description: string;
  severity: string;
  status: string;
  statusLabel: string;
  location: string;
  assignedTo: string;
  dueDateText: string;
}

export interface Group7IrSummaryRow {
  id: string;
  inspectionNo: string;
  scope: string;
  status: string;
  statusLabel: string;
  inspector: string;
  ncrCode: string | null;
  updatedAtText: string;
}

export interface Group7GateSummaryRow {
  id: string;
  gateCode: string;
  title: string;
  status: string;
  statusLabel: string;
  pourZone: string;
  testResult: string | null;
  approver: string | null;
}

export interface Group7DrawingSummaryRow {
  id: string;
  code: string;
  title: string;
  revision: string;
  status: string;
  approvedBy: string | null;
  bomCount: number;
}

export interface Group7DocumentData {
  access: {
    read: boolean;
    write: boolean;
    canViewBudget: boolean;
    viewerRole: string;
    viewerMemberRole: string | null;
  };
  project: {
    id: string;
    code: string;
    name: string;
    workType: string;
    workTypeLabel: string;
    status: string;
    statusLabel: string;
    clientName: string;
    contractNo: string | null;
    contractValue: number;
    fallbackBudget: number;
    siteAddress: string;
    createdAtText: string;
    targetEndDateText: string;
  };
  orgSettings: OrganizationSettings;
  teamMatrix: Group1TeamMember[];
  overallDonePct: number;
  overallQcPct: number;
  totalInstallTasks: number;
  totalDoneTasks: number;
  totalQcTasks: number;
  workPackages: Group7WorkPackageProgress[];
  drawings: Group7DrawingSummaryRow[];
  inspections: Group7IrSummaryRow[];
  gates: Group7GateSummaryRow[];
  ncrs: Group7NcrSummaryRow[];
  handoverItems: Group7HandoverRow[];
  latestPublication: {
    id: string;
    title: string;
    publishedBy: string;
    publishedAtText: string;
  } | null;
  progressPhotos: PccPhotoEvidenceItem[];
  materialOverview: ProjectMaterialOverview;
  finance: ProjectFinanceData;
  printedAtText: string;
}

const WP_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอดำเนินการ",
  IN_PROGRESS: "กำลังติดตั้ง",
  DONE: "ติดตั้งครบ",
  QC_PASSED: "ผ่าน QC แล้ว",
  COMPLETED: "เสร็จสมบูรณ์",
};

const NCR_STATUS_LABEL: Record<string, string> = {
  OPEN: "เปิดข้อบกพร่อง",
  IN_PROGRESS: "กำลังแก้ไข",
  PENDING_REVIEW: "รอตรวจซ้ำ",
  CLOSED: "ปิดแล้ว",
};

const QC_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอตรวจ QC",
  APPROVED: "ผ่าน QC แล้ว",
  PASSED: "ผ่าน QC แล้ว",
  RE_INSPECT: "รอตรวจซ้ำ",
  REJECTED: "ไม่ผ่าน QC",
};

const GATE_STATUS_LABEL: Record<string, string> = {
  PASSED: "อนุมัติผ่านแล้ว",
  APPROVED: "อนุมัติผ่านแล้ว",
  UNDER_REVIEW: "รอพิจารณา",
  WAITING: "รอพิจารณา",
  PENDING: "รอพิจารณา",
  WAITING_PREV: "รอด่านก่อนหน้า",
  NOT_STARTED: "ยังไม่เริ่ม",
  REJECTED: "ไม่ผ่าน",
};

const ROLE_ORDER_META: Array<{
  roleCode: string;
  roleTitle: string;
  defaultDepartment: string;
  responsibility: string;
}> = [
  {
    roleCode: "PM",
    roleTitle: "ผู้จัดการโครงการ (Project Manager)",
    defaultDepartment: "ฝ่ายบริหารโครงการ",
    responsibility: "ควบคุมภาพรวม ส่งมอบงาน และอนุมัติปิดโครงการ",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ (Project Engineer)",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "จัดทำ As-Built Drawing และรับรองเอกสารเทคนิค",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "เก็บงาน Punch List และคืนวัสดุ/อุปกรณ์คงเหลือ",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกรควบคุมคุณภาพ (QA/QC)",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "รวบรวม Dossier คุณภาพ ตรวจงานสุดท้าย และปิด NCR",
  },
  {
    roleCode: "COST_CONTROLLER",
    roleTitle: "ผู้ควบคุมต้นทุน (Cost Control)",
    defaultDepartment: "ฝ่ายควบคุมต้นทุน",
    responsibility: "กระทบยอดต้นทุนจริง ปิดบัญชี และสรุปกำไรขั้นต้น",
  },
];

function isImageFilename(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name.trim());
}

export async function getGroup7DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole?: string | null
): Promise<Group7DocumentData | null> {
  const project = await prisma.project.findFirst({
    where: {
      OR: [{ id: projectIdOrCode }, { code: projectIdOrCode }],
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              department: true,
              jobTitle: true,
              role: true,
            },
          },
        },
      },
      contracts: {
        orderBy: { contractNo: "asc" },
        select: { contractNo: true },
      },
      workPackages: {
        orderBy: { code: "asc" },
        include: {
          tasks: {
            orderBy: [{ stepIndex: "asc" }, { code: "asc" }],
            select: {
              id: true,
              status: true,
              isGate: true,
              plannedEnd: true,
            },
          },
        },
      },
      drawings: {
        orderBy: [{ updatedAt: "desc" }, { code: "asc" }],
        include: {
          _count: { select: { bomItems: true } },
        },
      },
      qcInspections: {
        orderBy: [{ updatedAt: "desc" }, { inspectionNo: "desc" }],
      },
      approvalGates: {
        orderBy: { gateCode: "asc" },
      },
      ncrRecords: {
        orderBy: [{ updatedAt: "desc" }, { code: "desc" }],
      },
      handoverItems: {
        orderBy: { sortOrder: "asc" },
      },
      publications: {
        orderBy: { publishedAt: "desc" },
        take: 1,
      },
      dailyLogs: {
        orderBy: { logDate: "desc" },
        take: 10,
      },
      evidenceFiles: {
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { name: true } },
        },
      },
    },
  });

  if (!project) return null;

  const access = await documentAccess(project.id, userId);
  const viewerMember = project.members.find((m) => m.userId === userId) ?? null;
  const canViewBudget =
    access.read &&
    canViewBudgetDocument(userRole ?? undefined, viewerMember?.roleInProject ?? null);

  const orgSettings = await getOrganizationSettings();

  if (!access.read) {
    return {
      access: {
        read: false,
        write: false,
        canViewBudget: false,
        viewerRole: userRole || "STAFF",
        viewerMemberRole: viewerMember?.roleInProject ?? null,
      },
      project: {
        id: project.id,
        code: project.code,
        name: project.name,
        workType: project.workType,
        workTypeLabel: workTypeLabel[project.workType] || project.workType,
        status: project.status,
        statusLabel: projectStatusLabel[project.status] || project.status,
        clientName: project.clientName,
        contractNo: project.contractNo,
        contractValue: 0,
        fallbackBudget: 0,
        siteAddress: project.siteAddress || "—",
        createdAtText: formatThaiFullDateTime(project.createdAt),
        targetEndDateText: "—",
      },
      orgSettings,
      teamMatrix: [],
      overallDonePct: 0,
      overallQcPct: 0,
      totalInstallTasks: 0,
      totalDoneTasks: 0,
      totalQcTasks: 0,
      workPackages: [],
      drawings: [],
      inspections: [],
      gates: [],
      ncrs: [],
      handoverItems: [],
      latestPublication: null,
      progressPhotos: [],
      materialOverview: { rows: [], unresolved: [] },
      finance: {
        asOf: "",
        contracts: [],
        budgets: [],
        periods: [],
        foreignCurrencies: [],
        summary: {
          contract: 0,
          budget: 0,
          actual: 0,
          remainingBudget: 0,
          committed: 0,
          forecast: 0,
          paidCost: 0,
          actualUnpaid: 0,
          paidBeyondActual: 0,
          plannedBilling: 0,
          billed: 0,
          notInvoiced: 0,
          received: 0,
          receivable: 0,
          overdue: 0,
          excessReceived: 0,
          cashBalance: 0,
        },
      },
      printedAtText: formatThaiFullDateTime(new Date()),
    };
  }

  const [materialOverview, finance] = await Promise.all([
    getProjectMaterialOverview(project.id),
    getProjectFinance(project.id),
  ]);

  const formExtra = (
    project.formDetails &&
    typeof project.formDetails === "object" &&
    !Array.isArray(project.formDetails)
      ? project.formDetails
      : {}
  ) as Partial<ProjectForm> & { contractValue?: number };

  const formContractVal = Number(formExtra.value ?? formExtra.contractValue ?? 0);
  const contractValue =
    finance.summary.contract > 0
      ? finance.summary.contract
      : Number.isFinite(formContractVal)
        ? formContractVal
        : 0;

  const formBudgetRaw = Number(formExtra.budget ?? 0);
  const fallbackBudget =
    finance.budgets.length > 0 && finance.summary.budget > 0
      ? finance.summary.budget
      : Number.isFinite(formBudgetRaw)
        ? formBudgetRaw
        : 0;

  const membersByRole = new Map(
    project.members.map((m) => [m.roleInProject as string, m])
  );
  const teamMatrix: Group1TeamMember[] = ROLE_ORDER_META.map((meta) => {
    const member = membersByRole.get(meta.roleCode);
    return {
      roleCode: meta.roleCode,
      roleTitle: meta.roleTitle,
      department: member?.user.department || meta.defaultDepartment,
      name: member?.user.name || "ยังไม่แต่งตั้ง",
      phone: member?.user.phone || "—",
      email: member?.user.email || "—",
      responsibility: meta.responsibility,
    };
  });

  for (const m of project.members) {
    if (!ROLE_ORDER_META.some((r) => r.roleCode === m.roleInProject)) {
      teamMatrix.push({
        roleCode: m.roleInProject,
        roleTitle: userRoleLabel[m.user.role] || m.roleInProject,
        department: m.user.department || "ผู้ร่วมโครงการ",
        name: m.user.name,
        phone: m.user.phone || "—",
        email: m.user.email,
        responsibility: m.user.jobTitle || "ผู้ประสานงานโครงการ",
      });
    }
  }

  // Package & overall weighted progress
  const workPackages: Group7WorkPackageProgress[] = project.workPackages.map(
    (wp) => {
      const summary = summarizeInstallationTasks(wp.tasks);
      const lastPlanned = wp.tasks
        .map((t) => t.plannedEnd)
        .filter((d): d is Date => Boolean(d))
        .sort((a, b) => b.getTime() - a.getTime())[0];

      return {
        id: wp.id,
        code: wp.code,
        name: wp.name,
        zone: wp.zone || "โซนหลัก",
        target: Number(wp.target),
        unit: wp.unit,
        weight: Number(wp.weight),
        status: wp.status,
        statusLabel: WP_STATUS_LABEL[wp.status] || wp.status,
        totalTasks: summary.total,
        doneTasks: summary.done,
        qcTasks: summary.qc,
        donePct: summary.donePct,
        qcPct: summary.qcPct,
        plannedEndText: lastPlanned ? formatThaiShortDate(lastPlanned) : "ตามแผนงาน",
      };
    }
  );

  const totalWeight = workPackages.reduce((s, w) => s + w.weight, 0);
  const overallDonePct =
    totalWeight > 0
      ? Math.round(
          workPackages.reduce((s, w) => s + w.donePct * w.weight, 0) / totalWeight
        )
      : 0;
  const overallQcPct =
    totalWeight > 0
      ? Math.round(
          workPackages.reduce((s, w) => s + w.qcPct * w.weight, 0) / totalWeight
        )
      : 0;

  const totalInstallTasks = workPackages.reduce((s, w) => s + w.totalTasks, 0);
  const totalDoneTasks = workPackages.reduce((s, w) => s + w.doneTasks, 0);
  const totalQcTasks = workPackages.reduce((s, w) => s + w.qcTasks, 0);

  const latestTargetDate = project.workPackages
    .flatMap((wp) => wp.tasks.map((t) => t.plannedEnd))
    .filter((d): d is Date => Boolean(d))
    .sort((a, b) => b.getTime() - a.getTime())[0];

  // Progress photos for Owner Report (safe URL resolution, max 6 items)
  const evidenceById = new Map(project.evidenceFiles.map((f) => [f.id, f]));
  const evidenceUrlMap = new Map<string, string | null>();
  await Promise.all(
    project.evidenceFiles.map(async (f) => {
      if (f.storagePath.startsWith("managed:")) {
        const exists = await managedDocumentExists(f.storagePath);
        evidenceUrlMap.set(
          f.id,
          exists
            ? `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(f.id)}?inline=1`
            : null
        );
      } else {
        evidenceUrlMap.set(f.id, await documentFileLink(f.storagePath));
      }
    })
  );

  const progressPhotos: PccPhotoEvidenceItem[] = [];
  const seenPhotoNames = new Set<string>();

  async function pushSafePhoto(
    source: string,
    id: string,
    title: string,
    caption: string | null,
    meta: string | null
  ) {
    if (progressPhotos.length >= 6) return;
    const apiMatch = /^\/api\/projects\/[^/]+\/documents\/([^/?#]+)/.exec(source);
    if (apiMatch) {
      const fileId = decodeURIComponent(apiMatch[1]);
      const ef = evidenceById.get(fileId);
      const url = ef ? evidenceUrlMap.get(ef.id) ?? null : null;
      const fname = ef?.filename || `${fileId}.file`;
      if (seenPhotoNames.has(fname)) return;
      seenPhotoNames.add(fname);
      progressPhotos.push({
        id,
        title: ef?.title || title || fname,
        filename: fname,
        url,
        isImage: Boolean(
          url && (ef?.mimeType.startsWith("image/") || isImageFilename(fname))
        ),
        caption: ef?.createdBy.name || caption,
        meta: ef ? formatThaiShortDate(ef.createdAt) : meta,
      });
      return;
    }

    const fname = source.split(/[?#]/)[0].split("/").pop() || source;
    if (!fname || seenPhotoNames.has(fname)) return;
    seenPhotoNames.add(fname);
    const resolved = await documentFileLink(source);
    progressPhotos.push({
      id,
      title: title || fname,
      filename: fname,
      url: resolved,
      isImage: Boolean(resolved && isImageFilename(fname)),
      caption,
      meta,
    });
  }

  for (const ef of project.evidenceFiles) {
    if (["installation", "qc", "general"].includes(ef.category)) {
      await pushSafePhoto(
        `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(ef.id)}?inline=1`,
        ef.id,
        ef.title || ef.filename,
        ef.createdBy.name,
        formatThaiShortDate(ef.createdAt)
      );
    }
  }
  for (const ins of project.qcInspections) {
    for (const [idx, ref] of attachmentReferences(ins.photos).entries()) {
      await pushSafePhoto(
        ref.source,
        `${ins.id}-${idx}`,
        ref.name || `ภาพตรวจคุณภาพ ${ins.inspectionNo}`,
        ins.inspector || "QC โครงการ",
        formatThaiShortDate(ins.inspectedAt || ins.updatedAt)
      );
    }
  }
  for (const log of project.dailyLogs) {
    for (const [idx, ref] of attachmentReferences(log.photos).entries()) {
      await pushSafePhoto(
        ref.source,
        `${log.id}-${idx}`,
        ref.name || log.activity || "ภาพงานติดตั้งหน้างาน",
        log.location || "หน้างาน",
        formatThaiShortDate(log.logDate)
      );
    }
  }

  const latestPub = project.publications[0] ?? null;

  return {
    access: {
      read: true,
      write: access.write,
      canViewBudget,
      viewerRole: userRole || "STAFF",
      viewerMemberRole: viewerMember?.roleInProject ?? null,
    },
    project: {
      id: project.id,
      code: project.code,
      name: project.name,
      workType: project.workType,
      workTypeLabel: workTypeLabel[project.workType] || project.workType,
      status: project.status,
      statusLabel: projectStatusLabel[project.status] || project.status,
      clientName: project.clientName,
      contractNo: project.contractNo || project.contracts[0]?.contractNo || null,
      contractValue,
      fallbackBudget,
      siteAddress: project.siteAddress || "ยังไม่ระบุที่อยู่หน้างาน",
      createdAtText: formatThaiFullDateTime(project.createdAt),
      targetEndDateText: latestTargetDate
        ? formatThaiFullDate(latestTargetDate)
        : "ตามแผนสัญญาโครงการ",
    },
    orgSettings,
    teamMatrix,
    overallDonePct,
    overallQcPct,
    totalInstallTasks,
    totalDoneTasks,
    totalQcTasks,
    workPackages,
    drawings: project.drawings.map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      revision: d.revision,
      status: d.status,
      approvedBy: d.approvedBy,
      bomCount: d._count.bomItems,
    })),
    inspections: project.qcInspections.map((i) => ({
      id: i.id,
      inspectionNo: i.inspectionNo,
      scope: i.scope || "ตรวจคุณภาพงานติดตั้ง",
      status: i.status,
      statusLabel: QC_STATUS_LABEL[i.status] || i.status,
      inspector: i.inspector || "QC โครงการ",
      ncrCode: i.ncrCode,
      updatedAtText: formatThaiShortDate(i.inspectedAt || i.updatedAt),
    })),
    gates: project.approvalGates.map((g) => ({
      id: g.id,
      gateCode: g.gateCode,
      title: g.title,
      status: g.status,
      statusLabel: GATE_STATUS_LABEL[g.status] || g.status,
      pourZone: g.pourZone || "โซนหลัก",
      testResult: g.testResult,
      approver: g.approver,
    })),
    ncrs: project.ncrRecords.map((n) => ({
      id: n.id,
      code: n.code,
      description: n.description,
      severity: n.severity,
      status: n.status,
      statusLabel: NCR_STATUS_LABEL[n.status] || n.status,
      location: n.location || "หน้างาน",
      assignedTo: n.assignedTo || "วิศวกรหน้างาน",
      dueDateText: n.dueDate ? formatThaiShortDate(n.dueDate) : "—",
    })),
    handoverItems: project.handoverItems.map((h) => ({
      id: h.id,
      sortOrder: h.sortOrder,
      title: h.title,
      ownerRole: h.ownerRole,
      status: h.status,
      statusLabel: h.statusLabel,
      statusTone: h.statusTone,
      notes: h.notes,
      updatedAtText: formatThaiShortDate(h.updatedAt),
    })),
    latestPublication: latestPub
      ? {
          id: latestPub.id,
          title: latestPub.title,
          publishedBy: latestPub.publishedBy,
          publishedAtText: formatThaiFullDateTime(latestPub.publishedAt),
        }
      : null,
    progressPhotos,
    materialOverview,
    finance,
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
