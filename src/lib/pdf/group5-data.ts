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

export interface Group5ChecklistItem {
  item: string;
  ref: string;
  status: "passed" | "failed" | "pending";
  statusLabel: string;
}

export interface Group5InspectionRow {
  id: string;
  inspectionNo: string;
  packageId: string | null;
  packageCode: string;
  packageName: string;
  packageZone: string;
  taskCode: string | null;
  taskTitle: string | null;
  scope: string;
  drawingRef: string | null;
  status: string;
  statusLabel: string;
  inspector: string;
  inspectedAtText: string;
  inspectedAtShortText: string;
  createdAtText: string;
  checklist: Group5ChecklistItem[];
  notes: string | null;
  ncrCode: string | null;
  photos: PccPhotoEvidenceItem[];
}

export interface Group5GateRow {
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

export interface Group5NcrHistoryItem {
  title: string;
  at: string;
  by: string | null;
  note: string | null;
  done: boolean;
}

export interface Group5NcrRow {
  id: string;
  code: string;
  description: string;
  severity: string;
  severityLabel: string;
  status: string;
  statusLabel: string;
  location: string;
  referenceDoc: string | null;
  assignedTo: string;
  dueDateText: string;
  closedAtText: string;
  correctiveAction: string | null;
  verificationNotes: string | null;
  createdAtText: string;
  updatedAtText: string;
  history: Group5NcrHistoryItem[];
  photos: PccPhotoEvidenceItem[];
}

export interface Group5DrawingSummary {
  id: string;
  code: string;
  title: string;
  revision: string;
  status: string;
  approvedBy: string | null;
  bomCount: number;
}

export interface Group5WorkPackageSummary {
  id: string;
  code: string;
  name: string;
  zone: string;
  targetQty: number;
  unit: string;
}

export interface Group5DocumentData {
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
  inspections: Group5InspectionRow[];
  selectedInspectionId: string | null;
  gates: Group5GateRow[];
  selectedGateId: string | null;
  ncrs: Group5NcrRow[];
  selectedNcrId: string | null;
  drawings: Group5DrawingSummary[];
  workPackages: Group5WorkPackageSummary[];
  printedAtText: string;
}

const QC_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอตรวจคุณภาพ",
  APPROVED: "ผ่าน QC แล้ว",
  PASSED: "ผ่าน QC แล้ว",
  RE_INSPECT: "รอตรวจซ้ำ (Re-Inspect)",
  REJECTED: "ไม่ผ่านเกณฑ์ QC",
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

const NCR_STATUS_LABEL: Record<string, string> = {
  OPEN: "เปิดข้อบกพร่อง (รอแก้ไข)",
  IN_PROGRESS: "กำลังดำเนินการแก้ไข",
  PENDING_REVIEW: "แก้ไขแล้ว · รอตรวจซ้ำ",
  CLOSED: "ปิดข้อบกพร่อง (Closed)",
};

const NCR_SEVERITY_LABEL: Record<string, string> = {
  CRITICAL: "วิกฤต (Critical)",
  MAJOR: "สำคัญ (Major)",
  MINOR: "เล็กน้อย (Minor)",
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
    responsibility: "อนุมัติ Gate ขั้นวิกฤต ปลดล็อกงาน และรับรองการปิด NCR",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ / โครงสร้าง PT",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ตรวจสอบแนวลวด กำลังอัดคอนกรีต และการอนุญาตถอดค้ำยัน",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "ส่งคำขอตรวจ IR ตรวจความพร้อมก่อนเท และดำเนินการแก้ไข NCR",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกรควบคุมคุณภาพ (QA/QC)",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "ตรวจรับรองตาม Checklist, ออกใบ IR และทวนสอบปิด NCR",
  },
];

function isImageFilename(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name.trim());
}

function normalizeChecklist(raw: unknown): Group5ChecklistItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const obj = entry as Record<string, unknown>;
    if ("label" in obj) {
      const label =
        typeof obj.label === "string" ? obj.label.trim() : "รายการตรวจคุณภาพ";
      const checked = Boolean(obj.checked);
      return [
        {
          item: label,
          ref: "รายการตรวจภาคสนาม",
          status: checked ? "passed" : "pending",
          statusLabel: checked ? "ผ่าน" : "รอตรวจ / ไม่ผ่าน",
        },
      ];
    }
    const item =
      typeof obj.item === "string" ? obj.item.trim() : "รายการตรวจคุณภาพ";
    const ref = typeof obj.ref === "string" ? obj.ref.trim() : "—";
    const rawStatus =
      typeof obj.status === "string" ? obj.status.toLowerCase() : "";
    const rawLabel =
      typeof obj.statusLabel === "string" ? obj.statusLabel.trim() : "";
    const isPassed =
      rawStatus === "passed" ||
      rawStatus === "qc_passed" ||
      rawLabel === "ผ่าน" ||
      rawLabel === "ครบ";
    const isFailed = rawStatus === "failed" || rawLabel === "ไม่ผ่าน";
    const status: Group5ChecklistItem["status"] = isPassed
      ? "passed"
      : isFailed
        ? "failed"
        : "pending";
    const statusLabel =
      rawLabel ||
      (status === "passed" ? "ผ่าน" : status === "failed" ? "ไม่ผ่าน" : "รอตรวจ");
    return [{ item, ref: ref || "—", status, statusLabel }];
  });
}

function parseNcrHistory(raw: unknown): Group5NcrHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    if (!title) return [];
    return [
      {
        title,
        at: typeof obj.at === "string" ? obj.at.trim() : "—",
        by: typeof obj.by === "string" ? obj.by.trim() : null,
        note: typeof obj.note === "string" ? obj.note.trim() : null,
        done: Boolean(obj.done),
      },
    ];
  });
}

function gateOrderNumber(code: string): number {
  const m = /(\d+)/.exec(code);
  return m ? Number(m[1]) : 999;
}

export async function getGroup5DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole?: string | null,
  options?: { refId?: string }
): Promise<Group5DocumentData | null> {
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
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
          task: {
            select: { code: true, name: true },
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
      ncrRecords: {
        orderBy: [{ updatedAt: "desc" }, { code: "desc" }],
      },
      evidenceFiles: {
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { name: true } },
          record: { select: { kind: true } },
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
        siteAddress: project.siteAddress || "—",
        createdAtText: formatThaiFullDateTime(project.createdAt),
      },
      orgSettings,
      teamMatrix: [],
      inspections: [],
      selectedInspectionId: null,
      gates: [],
      selectedGateId: null,
      ncrs: [],
      selectedNcrId: null,
      drawings: [],
      workPackages: [],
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

  // Index EvidenceFiles by id and filename so we can verify real image URLs safely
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
      const url = ef ? evidenceResolvedUrl.get(ef.id) ?? null : null;
      const fname = ef?.filename || `${fileId}.file`;
      return {
        id,
        title: ef?.title || fallbackTitle || fname,
        filename: fname,
        url,
        isImage: Boolean(
          url && (ef?.mimeType.startsWith("image/") || isImageFilename(fname))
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

  const inspections: Group5InspectionRow[] = await Promise.all(
    project.qcInspections.map(async (ins) => {
      const refs = attachmentReferences(ins.photos);
      const photos: PccPhotoEvidenceItem[] = [];
      const seen = new Set<string>();

      for (let i = 0; i < refs.length; i++) {
        const ref = refs[i];
        if (seen.has(ref.source)) continue;
        seen.add(ref.source);
        photos.push(
          await resolvePhotoItem(
            ref.source,
            `${ins.id}-ph-${i}`,
            ref.name || `ภาพถ่ายตรวจคุณภาพ #${i + 1}`,
            ins.inspector || "QC โครงการ",
            ins.inspectedAt
              ? formatThaiShortDate(ins.inspectedAt)
              : formatThaiShortDate(ins.createdAt)
          )
        );
      }

      for (const ef of project.evidenceFiles) {
        if (
          ef.category !== "qc" &&
          ef.record?.kind !== "QC_REQUEST" &&
          ef.record?.kind !== "QC_RESULT"
        ) {
          continue;
        }
        const matches =
          ef.reference === ins.inspectionNo ||
          (ins.task?.code && ef.reference === ins.task.code);
        if (!matches) continue;
        const apiUrl = `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(ef.id)}?inline=1`;
        if (seen.has(apiUrl) || seen.has(ef.filename)) continue;
        seen.add(ef.filename);
        photos.push(
          await resolvePhotoItem(
            apiUrl,
            ef.id,
            ef.title || ef.filename,
            ef.createdBy.name,
            formatThaiShortDate(ef.createdAt)
          )
        );
      }

      return {
        id: ins.id,
        inspectionNo: ins.inspectionNo,
        packageId: ins.packageId,
        packageCode: ins.workPackage?.code || "WP-GEN",
        packageName: ins.workPackage?.name || "ชุดงานหลักโครงการ",
        packageZone: ins.workPackage?.zone || "โซนหลัก",
        taskCode: ins.task?.code || null,
        taskTitle: ins.task?.name || null,
        scope: ins.scope || "ตรวจสอบคุณภาพงานติดตั้ง",
        drawingRef: ins.drawingRef,
        status: ins.status,
        statusLabel: QC_STATUS_LABEL[ins.status] || ins.status,
        inspector: ins.inspector || "รอเจ้าหน้าที่ QC ตรวจรับ",
        inspectedAtText: ins.inspectedAt
          ? formatThaiFullDateTime(ins.inspectedAt)
          : "รอลงบันทึกผลตรวจ",
        inspectedAtShortText: ins.inspectedAt
          ? formatThaiShortDate(ins.inspectedAt)
          : "—",
        createdAtText: formatThaiFullDateTime(ins.createdAt),
        checklist: normalizeChecklist(ins.checklist),
        notes: ins.notes,
        ncrCode: ins.ncrCode,
        photos,
      };
    })
  );

  const gates: Group5GateRow[] = [...project.approvalGates]
    .sort((a, b) => gateOrderNumber(a.gateCode) - gateOrderNumber(b.gateCode))
    .map((g) => ({
      id: g.id,
      gateCode: g.gateCode,
      title: g.title,
      unlockedAction: g.unlockedAction,
      status: g.status,
      statusLabel: GATE_STATUS_LABEL[g.status] || g.status,
      packageCode: g.workPackage?.code || "WP-PT-01",
      packageName: g.workPackage?.name || "ชุดงานโครงการ",
      pourZone: g.pourZone || g.workPackage?.zone || "โซนหลัก",
      testResult: g.testResult,
      standardRef: g.standardRef,
      approver: g.approver,
      notes: g.notes,
      updatedAtText: formatThaiFullDateTime(g.updatedAt),
      updatedShortText: formatThaiShortDate(g.updatedAt),
    }));

  const ncrs: Group5NcrRow[] = await Promise.all(
    project.ncrRecords.map(async (n) => {
      const photos: PccPhotoEvidenceItem[] = [];
      const seen = new Set<string>();

      // Pull photos from history entries
      if (Array.isArray(n.history)) {
        for (let hi = 0; hi < n.history.length; hi++) {
          const entry = n.history[hi];
          if (!entry || typeof entry !== "object") continue;
          const refs = attachmentReferences(
            (entry as Record<string, unknown>).photos
          );
          for (let pi = 0; pi < refs.length; pi++) {
            const ref = refs[pi];
            if (seen.has(ref.source)) continue;
            seen.add(ref.source);
            photos.push(
              await resolvePhotoItem(
                ref.source,
                `${n.id}-hist-${hi}-${pi}`,
                ref.name || `หลักฐานแก้ไข NCR #${photos.length + 1}`,
                n.assignedTo || "ผู้แก้ไข",
                formatThaiShortDate(n.updatedAt)
              )
            );
          }
        }
      }

      // Link evidence files tagged ncr or referencing ncr.code / referenceDoc
      for (const ef of project.evidenceFiles) {
        const matchesCode =
          ef.reference === n.code ||
          (n.referenceDoc && ef.reference === n.referenceDoc);
        if (!matchesCode && ef.category !== "ncr") continue;
        const apiUrl = `/api/projects/${encodeURIComponent(project.id)}/documents/${encodeURIComponent(ef.id)}?inline=1`;
        if (seen.has(apiUrl) || seen.has(ef.filename)) continue;
        seen.add(ef.filename);
        photos.push(
          await resolvePhotoItem(
            apiUrl,
            ef.id,
            ef.title || ef.filename,
            ef.createdBy.name,
            formatThaiShortDate(ef.createdAt)
          )
        );
      }

      // Also include linked QC inspection photos if referenceDoc matches an IR
      const linkedIr = n.referenceDoc
        ? inspections.find((i) => i.inspectionNo === n.referenceDoc) ?? null
        : null;
      if (linkedIr) {
        for (const p of linkedIr.photos) {
          if (seen.has(p.filename)) continue;
          seen.add(p.filename);
          photos.push({
            ...p,
            id: `${n.id}-ir-${p.id}`,
            caption: `${linkedIr.inspectionNo} · ${p.caption || "QC"}`,
          });
        }
      }

      return {
        id: n.id,
        code: n.code,
        description: n.description,
        severity: n.severity,
        severityLabel: NCR_SEVERITY_LABEL[n.severity] || n.severity,
        status: n.status,
        statusLabel: NCR_STATUS_LABEL[n.status] || n.status,
        location: n.location || "หน้างานโครงการ",
        referenceDoc: n.referenceDoc,
        assignedTo: n.assignedTo || "ทีมติดตั้ง / วิศวกรหน้างาน",
        dueDateText: n.dueDate ? formatThaiFullDate(n.dueDate) : "ตามกำหนดแก้ไข",
        closedAtText: n.closedAt ? formatThaiFullDateTime(n.closedAt) : "—",
        correctiveAction: n.correctiveAction,
        verificationNotes: n.verificationNotes,
        createdAtText: formatThaiFullDateTime(n.createdAt),
        updatedAtText: formatThaiFullDateTime(n.updatedAt),
        history: parseNcrHistory(n.history),
        photos,
      };
    })
  );

  const ref = options?.refId?.trim();
  const matchedInspection = ref
    ? inspections.find((i) => i.id === ref || i.inspectionNo === ref) ?? null
    : null;
  const matchedGate = ref
    ? gates.find((g) => g.id === ref || g.gateCode === ref) ?? null
    : null;
  const matchedNcr = ref
    ? ncrs.find((n) => n.id === ref || n.code === ref) ?? null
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
    inspections,
    selectedInspectionId: matchedInspection?.id ?? null,
    gates,
    selectedGateId: matchedGate?.id ?? null,
    ncrs,
    selectedNcrId: matchedNcr?.id ?? null,
    drawings: project.drawings.map((d) => ({
      id: d.id,
      code: d.code,
      title: d.title,
      revision: d.revision,
      status: d.status,
      approvedBy: d.approvedBy,
      bomCount: d._count.bomItems,
    })),
    workPackages: project.workPackages.map((wp) => ({
      id: wp.id,
      code: wp.code,
      name: wp.name,
      zone: wp.zone || "โซนหลัก",
      targetQty: Number(wp.target),
      unit: wp.unit,
    })),
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
