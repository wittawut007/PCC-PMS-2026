import { prisma } from "@/lib/prisma";
import { documentAccess, managedDocumentExists } from "@/lib/document-files";
import {
  attachmentReferences,
  documentFileLink,
} from "@/lib/project-documents";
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

export interface Group4DailyLogRow {
  id: string;
  logDateIso: string;
  logDateText: string;
  logDateShortText: string;
  packageId: string | null;
  packageCode: string;
  packageName: string;
  packageZone: string;
  taskCode: string | null;
  taskTitle: string | null;
  location: string;
  activity: string;
  quantity: number | null;
  unit: string;
  workers: number | null;
  workHours: number | null;
  equipment: string | null;
  description: string | null;
  issues: string | null;
  status: string;
  statusLabel: string;
  qcStatus: string;
  qcStatusLabel: string;
  createdByName: string | null;
  photos: PccPhotoEvidenceItem[];
}

export interface Group4TaskRow {
  id: string;
  code: string;
  name: string;
  stepIndex: number;
  status: string;
  statusLabel: string;
  isGate: boolean;
  gateCode: string | null;
  packageCode: string;
  packageName: string;
  packageZone: string;
  plannedRangeText: string;
  actualRangeText: string;
  responsible: string | null;
  cleanNotes: string | null;
}

export interface Group4GateRow {
  id: string;
  gateCode: string;
  title: string;
  unlockedAction: string;
  status: string;
  statusLabel: string;
  packageCode: string;
  packageName: string;
  pourZone: string;
  testResult: string | null;
  standardRef: string | null;
  approver: string | null;
  notes: string | null;
  updatedAtText: string;
  updatedShortText: string;
}

export interface Group4BomItemSummary {
  id: string;
  drawingCode: string;
  itemCode: string;
  name: string;
  quantity: number;
  additionalQty: number;
  totalQty: number;
  unit: string;
  spec: string | null;
  category: string | null;
}

export interface Group4DrawingSummary {
  id: string;
  code: string;
  title: string;
  revision: string;
  status: string;
  approvedBy: string | null;
  approvedAtText: string;
  bomCount: number;
  bomItems: Group4BomItemSummary[];
}

export interface Group4TraceabilityRow {
  itemCode: string;
  itemName: string;
  spec: string | null;
  unit: string;
  bomQty: number;
  productionRefs: string[];
  tripRefs: string[];
  receivedGoodQty: number;
  receivedBadQty: number;
  installedLocations: string[];
  qcRef: string | null;
  qcStatus: string | null;
  qcStatusLabel: string;
  ncrCode: string | null;
}

export interface Group4InspectionSummary {
  id: string;
  inspectionNo: string;
  packageCode: string;
  scope: string;
  drawingRef: string | null;
  status: string;
  statusLabel: string;
  inspector: string;
  inspectedAtShortText: string;
  ncrCode: string | null;
}

export interface Group4WorkPackageSummary {
  id: string;
  code: string;
  name: string;
  zone: string;
  targetQty: number;
  unit: string;
  status: string;
  statusLabel: string;
}

export interface Group4DocumentData {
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
    siteAddress: string;
    createdAtText: string;
  };
  orgSettings: OrganizationSettings;
  teamMatrix: Group1TeamMember[];
  dailyLogs: Group4DailyLogRow[];
  selectedLogId: string | null;
  projectSitePhotos: PccPhotoEvidenceItem[];
  workPackages: Group4WorkPackageSummary[];
  drawings: Group4DrawingSummary[];
  tasks: Group4TaskRow[];
  surveyTasks: Group4TaskRow[];
  gates: Group4GateRow[];
  inspections: Group4InspectionSummary[];
  traceabilityRows: Group4TraceabilityRow[];
  openNcrCount: number;
  printedAtText: string;
}

const TASK_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอดำเนินการ",
  BLOCKED: "ติดเงื่อนไข",
  IN_PROGRESS: "กำลังดำเนินการ",
  DONE: "ทำเสร็จแล้ว",
  QC_PASSED: "ผ่าน QC แล้ว",
  SKIPPED: "ข้ามขั้น",
};

const DAILY_LOG_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ส่งรายงานแล้ว",
  APPROVED: "รับทราบแล้ว",
  CLOSED: "ปิดรายการ",
};

const DAILY_QC_STATUS_LABEL: Record<string, string> = {
  NOT_VERIFIED: "ยังไม่ตรวจ QC",
  PENDING: "รอตรวจ QC",
  VERIFIED: "ผ่านตรวจ QC",
  QC_PASSED: "ผ่านตรวจ QC",
  APPROVED: "ผ่านตรวจ QC",
  REJECTED: "ไม่ผ่าน QC",
};

const GATE_STATUS_LABEL: Record<string, string> = {
  PASSED: "อนุมัติผ่านแล้ว",
  APPROVED: "อนุมัติผ่านแล้ว",
  UNDER_REVIEW: "รอพิจารณาอนุมัติ",
  WAITING: "รอพิจารณาอนุมัติ",
  PENDING: "รอพิจารณาอนุมัติ",
  WAITING_PREV: "รอด่านก่อนหน้า",
  NOT_STARTED: "ยังไม่เริ่มดำเนินการ",
  REJECTED: "ไม่ผ่าน / ให้แก้ไข",
};

const QC_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอตรวจ QC",
  APPROVED: "ผ่าน QC แล้ว",
  PASSED: "ผ่าน QC แล้ว",
  RE_INSPECT: "รอตรวจซ้ำ",
  REJECTED: "ไม่ผ่านเกณฑ์",
};

const PACKAGE_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอดำเนินการ",
  READY: "พร้อมติดตั้ง",
  IN_PROGRESS: "กำลังดำเนินการ",
  COMPLETED: "เสร็จสิ้น",
  BLOCKED: "ติดขัด",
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
    responsibility: "กำกับแผนงานหน้างาน รับทราบ Daily Log และอนุมัติจุดควบคุมหลัก",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ / โครงสร้าง PT",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ตรวจสอบแนววางผัง แบบก่อสร้าง และรับรองผลวิศวกรรม PT",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "บันทึกผลปฏิบัติงานประจำวัน วางผัง ติดตั้ง และควบคุมงานเท/ดึงลวด",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกรควบคุมคุณภาพ (QA/QC)",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "ตรวจรับรองคุณภาพหน้างาน ตรวจสอบ Slump/ทดสอบ และติดตามแก้ไข",
  },
];

function isImageFilename(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name.trim());
}

/**
 * Strips raw template JSON strings (`{"type":...}`) from Task.notes.
 */
function parseTaskNotes(raw: string | null): {
  responsible: string | null;
  cleanNotes: string | null;
} {
  if (!raw || !raw.trim()) {
    return { responsible: null, cleanNotes: null };
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const responsible =
        typeof parsed.responsible === "string" && parsed.responsible.trim()
          ? parsed.responsible.trim()
          : null;
      const textNote =
        typeof parsed.notes === "string" && parsed.notes.trim()
          ? parsed.notes.trim()
          : typeof parsed.criteria === "string" && parsed.criteria.trim()
            ? parsed.criteria.trim()
            : null;
      return { responsible, cleanNotes: textNote };
    } catch {
      return { responsible: null, cleanNotes: null };
    }
  }
  return { responsible: null, cleanNotes: trimmed };
}

function formatDateRange(start: Date | null, end: Date | null): string {
  if (!start && !end) return "—";
  if (start && end) {
    const s = formatThaiShortDate(start);
    const e = formatThaiShortDate(end);
    return s === e ? s : `${s} – ${e}`;
  }
  return formatThaiShortDate(start || end);
}

function gateOrderNumber(code: string): number {
  const m = /(\d+)/.exec(code);
  return m ? Number(m[1]) : 999;
}

const SURVEY_TASK_RE =
  /สำรวจ|วางผัง|แนว|กึ่งกลาง|center\s*line|เสาเข็ม|ฐานราก|เบ้า|ขุด|แบบหล่อ|นั่งร้าน|layout|survey|pile|socket|excavat|foundation|ap1|ap2/i;

export async function getGroup4DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole?: string | null,
  options?: { refId?: string }
): Promise<Group4DocumentData | null> {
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
        select: {
          id: true,
          code: true,
          name: true,
          zone: true,
          target: true,
          unit: true,
          status: true,
        },
      },
      tasks: {
        orderBy: [{ stepIndex: "asc" }, { code: "asc" }],
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
        },
      },
      drawings: {
        orderBy: [{ updatedAt: "desc" }, { code: "asc" }],
        include: {
          bomItems: {
            orderBy: { itemCode: "asc" },
          },
        },
      },
      dailyLogs: {
        orderBy: [{ logDate: "desc" }, { createdAt: "desc" }],
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
          task: {
            select: { code: true, name: true },
          },
          createdBy: {
            select: { name: true },
          },
          evidenceFiles: {
            orderBy: { createdAt: "desc" },
            include: {
              createdBy: { select: { name: true } },
            },
          },
        },
      },
      approvalGates: {
        orderBy: { gateCode: "asc" },
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
        },
      },
      qcInspections: {
        orderBy: [{ updatedAt: "desc" }, { inspectionNo: "desc" }],
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
        },
      },
      ncrRecords: {
        orderBy: [{ updatedAt: "desc" }, { code: "desc" }],
      },
      productionOrders: {
        orderBy: [{ updatedAt: "desc" }, { orderNo: "desc" }],
      },
      transportTrips: {
        orderBy: [{ scheduledAt: "desc" }, { tripNo: "desc" }],
        include: {
          receiving: true,
        },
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
    canViewBudgetDocument(
      userRole ?? undefined,
      viewerMember?.roleInProject ?? null
    );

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
        siteAddress: project.siteAddress || "—",
        createdAtText: formatThaiFullDateTime(project.createdAt),
      },
      orgSettings,
      teamMatrix: [],
      dailyLogs: [],
      selectedLogId: null,
      projectSitePhotos: [],
      workPackages: [],
      drawings: [],
      tasks: [],
      surveyTasks: [],
      gates: [],
      inspections: [],
      traceabilityRows: [],
      openNcrCount: 0,
      printedAtText: formatThaiFullDateTime(new Date()),
    };
  }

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

  // Index EvidenceFiles by id and verify managed/storage files
  const evidenceById = new Map(project.evidenceFiles.map((f) => [f.id, f]));
  const evidenceResolvedUrl = new Map<string, string | null>();
  await Promise.all(
    project.evidenceFiles.map(async (f) => {
      if (f.storagePath.startsWith("managed:")) {
        const exists = await managedDocumentExists(f.storagePath);
        evidenceResolvedUrl.set(
          f.id,
          exists
            ? `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(f.id)}?inline=1`
            : null
        );
      } else {
        evidenceResolvedUrl.set(f.id, await documentFileLink(f.storagePath));
      }
    })
  );

  async function resolvePhotoItem(
    source: string,
    id: string,
    fallbackTitle: string,
    caption: string | null,
    meta: string | null
  ): Promise<PccPhotoEvidenceItem> {
    const apiMatch = /^\/api\/projects\/[^/]+\/documents\/([^/?#]+)/.exec(
      source
    );
    if (apiMatch) {
      const fileId = decodeURIComponent(apiMatch[1]);
      const ef = evidenceById.get(fileId);
      const resolved = ef ? evidenceResolvedUrl.get(ef.id) ?? null : null;
      const fname = ef?.filename || `${fileId}.jpg`;
      return {
        id,
        title: ef?.title || fallbackTitle || fname,
        filename: fname,
        url: resolved,
        isImage: Boolean(
          resolved &&
            (ef?.mimeType.startsWith("image/") || isImageFilename(fname))
        ),
        caption: ef?.createdBy.name || caption,
        meta: ef ? formatThaiShortDate(ef.createdAt) : meta,
      };
    }

    const fname = source.split(/[?#]/)[0].split("/").pop() || source;
    const directUrl = await documentFileLink(source);
    return {
      id,
      title: fallbackTitle || fname,
      filename: fname,
      url: directUrl,
      isImage: Boolean(directUrl && isImageFilename(fname)),
      caption,
      meta,
    };
  }

  const dailyLogs: Group4DailyLogRow[] = await Promise.all(
    project.dailyLogs.map(async (log) => {
      const photos: PccPhotoEvidenceItem[] = [];
      const seen = new Set<string>();

      for (const ef of log.evidenceFiles) {
        const url = evidenceResolvedUrl.get(ef.id) ?? null;
        if (!url) continue;
        const key = `${url}|${ef.filename}`;
        if (seen.has(key)) continue;
        seen.add(key);
        seen.add(url);
        photos.push({
          id: ef.id,
          title: ef.title || log.activity || ef.filename,
          filename: ef.filename,
          url,
          isImage: ef.mimeType.startsWith("image/") || isImageFilename(ef.filename),
          caption: ef.createdBy.name || log.createdBy?.name || null,
          meta: formatThaiShortDate(ef.createdAt),
        });
      }

      const refs = attachmentReferences(log.photos);
      for (let i = 0; i < refs.length; i++) {
        const ref = refs[i];
        if (seen.has(ref.source)) continue;
        seen.add(ref.source);
        const item = await resolvePhotoItem(
          ref.source,
          `${log.id}-ph-${i}`,
          ref.name || log.activity || `ภาพหน้างาน #${photos.length + 1}`,
          log.createdBy?.name || null,
          formatThaiShortDate(log.logDate)
        );
        if (item.url && seen.has(item.url)) continue;
        if (item.url) seen.add(item.url);
        photos.push(item);
      }

      return {
        id: log.id,
        logDateIso: log.logDate.toISOString(),
        logDateText: formatThaiFullDate(log.logDate),
        logDateShortText: formatThaiShortDate(log.logDate),
        packageId: log.packageId,
        packageCode: log.workPackage?.code || "WP-GEN",
        packageName: log.workPackage?.name || "ชุดงานหลัก",
        packageZone: log.workPackage?.zone || log.location || "หน้างาน",
        taskCode: log.task?.code || null,
        taskTitle: log.task?.name || null,
        location: log.location || log.workPackage?.zone || "พื้นที่หลัก",
        activity: log.activity || "ปฏิบัติงานติดตั้งหน้างาน",
        quantity: log.quantity !== null ? Number(log.quantity) : null,
        unit: log.unit || "หน่วย",
        workers: log.workers,
        workHours: log.workHours !== null ? Number(log.workHours) : null,
        equipment: log.equipment,
        description: log.description,
        issues: log.issues,
        status: log.status,
        statusLabel: DAILY_LOG_STATUS_LABEL[log.status] || log.status,
        qcStatus: log.qcStatus,
        qcStatusLabel: DAILY_QC_STATUS_LABEL[log.qcStatus] || log.qcStatus,
        createdByName: log.createdBy?.name || null,
        photos: photos.slice(0, 6),
      };
    })
  );

  // Collect verified site photos (from dailyLogs first, then installation evidence files)
  const sitePhotos: PccPhotoEvidenceItem[] = [];
  const sitePhotoUrls = new Set<string>();
  for (const log of dailyLogs) {
    for (const ph of log.photos) {
      if (!ph.isImage || !ph.url) continue;
      if (sitePhotoUrls.has(ph.url)) continue;
      sitePhotoUrls.add(ph.url);
      sitePhotos.push(ph);
      if (sitePhotos.length >= 6) break;
    }
    if (sitePhotos.length >= 6) break;
  }
  if (sitePhotos.length < 6) {
    for (const ef of project.evidenceFiles) {
      if (ef.category !== "installation" && ef.category !== "daily_log") continue;
      const url = evidenceResolvedUrl.get(ef.id) ?? null;
      const isImg = Boolean(
        url && (ef.mimeType.startsWith("image/") || isImageFilename(ef.filename))
      );
      if (!isImg || !url || sitePhotoUrls.has(url)) continue;
      sitePhotoUrls.add(url);
      sitePhotos.push({
        id: ef.id,
        title: ef.title || ef.reference || ef.filename,
        filename: ef.filename,
        url,
        isImage: true,
        caption: ef.createdBy.name,
        meta: formatThaiShortDate(ef.createdAt),
      });
      if (sitePhotos.length >= 6) break;
    }
  }

  const tasks: Group4TaskRow[] = project.tasks.map((t) => {
    const parsed = parseTaskNotes(t.notes);
    return {
      id: t.id,
      code: t.code,
      name: t.name,
      stepIndex: t.stepIndex,
      status: t.status,
      statusLabel: TASK_STATUS_LABEL[t.status] || t.status,
      isGate: t.isGate,
      gateCode: t.gateCode,
      packageCode: t.workPackage.code,
      packageName: t.workPackage.name,
      packageZone: t.workPackage.zone || "โซนหลัก",
      plannedRangeText: formatDateRange(t.plannedStart, t.plannedEnd),
      actualRangeText:
        t.actualStart || t.actualEnd
          ? formatDateRange(t.actualStart, t.actualEnd)
          : "รอบันทึกจริง",
      responsible: parsed.responsible,
      cleanNotes: parsed.cleanNotes,
    };
  });

  const matchedSurvey = tasks.filter(
    (t) =>
      SURVEY_TASK_RE.test(t.code) ||
      SURVEY_TASK_RE.test(t.name) ||
      t.gateCode === "AP1" ||
      t.gateCode === "AP2"
  );
  const surveyTasks =
    matchedSurvey.length > 0 ? matchedSurvey.slice(0, 10) : tasks.slice(0, 6);

  const gates: Group4GateRow[] = [...project.approvalGates]
    .sort((a, b) => gateOrderNumber(a.gateCode) - gateOrderNumber(b.gateCode))
    .map((g) => ({
      id: g.id,
      gateCode: g.gateCode,
      title: g.title,
      unlockedAction: g.unlockedAction,
      status: g.status,
      statusLabel: GATE_STATUS_LABEL[g.status] || g.status,
      packageCode: g.workPackage?.code || project.workPackages[0]?.code || "WP-01",
      packageName: g.workPackage?.name || project.workPackages[0]?.name || "ชุดงานหลัก",
      pourZone: g.pourZone || g.workPackage?.zone || "โซนหลัก",
      testResult: g.testResult,
      standardRef: g.standardRef,
      approver: g.approver,
      notes: g.notes,
      updatedAtText: formatThaiFullDateTime(g.updatedAt),
      updatedShortText: formatThaiShortDate(g.updatedAt),
    }));

  const drawings: Group4DrawingSummary[] = project.drawings.map((d) => ({
    id: d.id,
    code: d.code,
    title: d.title,
    revision: d.revision,
    status: d.status,
    approvedBy: d.approvedBy,
    approvedAtText: d.approvedAt ? formatThaiShortDate(d.approvedAt) : "—",
    bomCount: d.bomItems.length,
    bomItems: d.bomItems.map((b) => ({
      id: b.id,
      drawingCode: d.code,
      itemCode: b.itemCode,
      name: b.name,
      quantity: Number(b.quantity),
      additionalQty: Number(b.additionalQty),
      totalQty: Number(b.quantity) + Number(b.additionalQty),
      unit: b.unit,
      spec: b.spec,
      category: b.category,
    })),
  }));

  const inspections: Group4InspectionSummary[] = project.qcInspections.map(
    (ins) => ({
      id: ins.id,
      inspectionNo: ins.inspectionNo,
      packageCode: ins.workPackage?.code || "WP-GEN",
      scope: ins.scope || "ตรวจคุณภาพงานติดตั้ง",
      drawingRef: ins.drawingRef,
      status: ins.status,
      statusLabel: QC_STATUS_LABEL[ins.status] || ins.status,
      inspector: ins.inspector || "QC โครงการ",
      inspectedAtShortText: ins.inspectedAt
        ? formatThaiShortDate(ins.inspectedAt)
        : "รอตรวจ",
      ncrCode: ins.ncrCode,
    })
  );

  // Join BOM items -> ProductionOrders -> TransportTrips/Receiving -> DailyLogs -> QC/NCR
  const allBomItems = drawings.flatMap((d) => d.bomItems);
  const traceabilityRows: Group4TraceabilityRow[] = allBomItems.map((bom) => {
    const shortName = bom.name
      .replace(bom.itemCode, "")
      .trim()
      .toLowerCase();
    const matchedProd = project.productionOrders.filter(
      (p) => p.bomItemId === bom.id || p.itemCode === bom.itemCode
    );
    const matchedTrips = project.transportTrips.filter((t) => {
      const desc = `${t.cargoDescription || ""} ${t.notes || ""}`.toLowerCase();
      return (
        desc.includes(bom.itemCode.toLowerCase()) ||
        desc.includes(bom.name.toLowerCase()) ||
        (shortName.length >= 3 && desc.includes(shortName))
      );
    });
    const receivedGoodQty = matchedTrips.reduce(
      (acc, t) => acc + (t.receiving ? Number(t.receiving.goodQty) : 0),
      0
    );
    const receivedBadQty = matchedTrips.reduce(
      (acc, t) => acc + (t.receiving ? Number(t.receiving.badQty) : 0),
      0
    );

    const matchedLogs = dailyLogs.filter((l) => {
      const text = `${l.activity} ${l.description || ""}`.toLowerCase();
      return (
        text.includes(bom.itemCode.toLowerCase()) ||
        (shortName.length >= 3 && text.includes(shortName))
      );
    });

    const relatedNcr =
      project.ncrRecords.find((n) =>
        `${n.description} ${n.location || ""}`
          .toLowerCase()
          .includes(bom.itemCode.toLowerCase())
      ) ?? null;

    const latestIr = inspections[0] ?? null;

    return {
      itemCode: bom.itemCode,
      itemName: bom.name,
      spec: bom.spec,
      unit: bom.unit,
      bomQty: bom.totalQty,
      productionRefs: matchedProd.map(
        (p) => `${p.orderNo} (${Number(p.quantity)} ${p.unit})`
      ),
      tripRefs: matchedTrips.map(
        (t) => t.deliveryNoteNo || t.tripNo
      ),
      receivedGoodQty,
      receivedBadQty,
      installedLocations: Array.from(
        new Set(matchedLogs.map((l) => l.location).filter(Boolean))
      ),
      qcRef: latestIr?.inspectionNo || null,
      qcStatus: latestIr?.status || null,
      qcStatusLabel: latestIr?.statusLabel || "รอตรวจ QC",
      ncrCode: relatedNcr?.code || null,
    };
  });

  const ref = options?.refId?.trim();
  const matchedLog = ref
    ? dailyLogs.find((l) => l.id === ref) ?? null
    : null;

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
      siteAddress: project.siteAddress || "ยังไม่ระบุที่อยู่หน้างาน",
      createdAtText: formatThaiFullDateTime(project.createdAt),
    },
    orgSettings,
    teamMatrix,
    dailyLogs,
    selectedLogId: matchedLog?.id ?? null,
    projectSitePhotos: sitePhotos,
    workPackages: project.workPackages.map((wp) => ({
      id: wp.id,
      code: wp.code,
      name: wp.name,
      zone: wp.zone || "โซนหลัก",
      targetQty: Number(wp.target),
      unit: wp.unit,
      status: wp.status,
      statusLabel: PACKAGE_STATUS_LABEL[wp.status] || wp.status,
    })),
    drawings,
    tasks,
    surveyTasks,
    gates,
    inspections,
    traceabilityRows,
    openNcrCount: project.ncrRecords.filter((n) => n.status !== "CLOSED").length,
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
