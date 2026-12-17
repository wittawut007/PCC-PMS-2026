import { prisma } from "@/lib/prisma";
import { documentAccess } from "@/lib/document-files";
import { getOrganizationSettings } from "@/lib/settings-store";
import type { OrganizationSettings } from "@/lib/settings-defaults";
import {
  getProjectMaterialOverview,
  type ProjectMaterialOverview,
} from "@/lib/project-materials";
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

export interface Group2MaterialRequestItemRow {
  id: string;
  bomItemId: string | null;
  itemCode: string;
  description: string;
  category: string;
  spec: string | null;
  bomBaseQty: number | null;
  bomAdditionalQty: number | null;
  quantity: number;
  unit: string;
  allocated: number;
  confirmed: number | null;
  shortage: number | null;
  notes: string | null;
}

export interface Group2MaterialRequestRow {
  id: string;
  requestNo: string;
  status: string;
  statusLabel: string;
  packageId: string;
  packageCode: string;
  packageName: string;
  packageZone: string;
  drawingId: string | null;
  drawingCode: string | null;
  drawingTitle: string | null;
  drawingRev: string | null;
  neededByText: string;
  createdAtText: string;
  updatedAtText: string;
  notes: string | null;
  externalRef: string | null;
  warehouseName: string | null;
  storageLocation: string | null;
  confirmedBy: string | null;
  confirmedAtText: string;
  responseFileUrl: string | null;
  warehouseNotes: string | null;
  items: Group2MaterialRequestItemRow[];
  linkedOrders: {
    id: string;
    orderNo: string;
    itemCode: string;
    itemName: string;
    quantity: number;
    unit: string;
    factory: string;
    readyDateText: string;
    status: string;
    statusLabel: string;
  }[];
}

export interface Group2ProductionHistoryItem {
  date: string;
  text: string;
}

export interface Group2ProductionOrderRow {
  id: string;
  orderNo: string;
  requestId: string | null;
  requestNo: string | null;
  bomItemId: string | null;
  itemCode: string;
  itemName: string;
  category: string;
  spec: string | null;
  quantity: number;
  unit: string;
  factory: string;
  readyDateText: string;
  readyDateFullText: string;
  priority: string;
  priorityLabel: string;
  status: string;
  statusLabel: string;
  latestUpdate: string | null;
  notes: string | null;
  createdAtText: string;
  updatedAtText: string;
  history: Group2ProductionHistoryItem[];
}

export interface Group2OverBomRow {
  id: string;
  source: "BOM_ADJUSTMENT" | "OVER_REQUEST" | "APPROVAL_TASK";
  itemCode: string;
  itemName: string;
  spec: string | null;
  drawingRef: string;
  baseQty: number;
  additionalQty: number;
  requestedQty: number;
  unit: string;
  reason: string;
  statusLabel: string;
}

export interface Group2EvidenceFileRow {
  id: string;
  title: string;
  filename: string;
  category: string;
  reference: string | null;
  revision: string | null;
  description: string | null;
  createdByName: string;
  createdAtText: string;
}

export interface Group2DocumentData {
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
  materialRequests: Group2MaterialRequestRow[];
  selectedRequestId: string | null;
  productionOrders: Group2ProductionOrderRow[];
  selectedOrderId: string | null;
  overBomRows: Group2OverBomRow[];
  bomBaselineCount: number;
  evidenceFiles: Group2EvidenceFileRow[];
  materialOverview: ProjectMaterialOverview;
  ptAp1Gate: {
    gateCode: string;
    title: string;
    status: string;
    statusLabel: string;
    approver: string | null;
  } | null;
  printedAtText: string;
}

const REQUEST_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ส่งพิจารณาแล้ว",
  UNDER_REVIEW: "รอคลังตรวจสอบ",
  APPROVED: "อนุมัติ / ยืนยันแล้ว",
  REJECTED: "ส่งกลับแก้ไข",
  CLOSED: "ปิดคำขอแล้ว",
};

const PRODUCTION_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอผลิต / รอยืนยันคิว",
  PRODUCING: "กำลังผลิต",
  READY: "ผลิตเสร็จพร้อมส่ง",
  CANCELLED: "ยกเลิก",
};

const GATE_STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "ยังไม่เริ่ม",
  WAITING_PREV: "รอจุดก่อนหน้า",
  WAITING: "รอตรวจอนุมัติ",
  PENDING: "รอพิจารณา",
  PASSED: "อนุมัติผ่านแล้ว",
  APPROVED: "อนุมัติผ่านแล้ว",
  REJECTED: "ไม่ผ่าน",
};

function parseOrderHistory(raw: unknown): Group2ProductionHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const obj = entry as Record<string, unknown>;
    const text =
      typeof obj.text === "string"
        ? obj.text.trim()
        : typeof obj.note === "string"
          ? obj.note.trim()
          : "";
    if (!text) return [];
    const date = typeof obj.date === "string" ? obj.date.trim() : "—";
    return [{ date, text }];
  });
}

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
    responsibility: "อนุมัติคำขอเบิกวัสดุ คำขอผลิต และคุมงบประมาณ",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ (Project Engineer)",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ตรวจแบบ Revision, BOM และการใช้วัสดุทดแทน",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "ขอเบิกวัสดุตามแผน โอนย้าย และส่งคืนวัสดุคงเหลือ",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกร QA/QC",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "รับรองผล QC โรงงาน และใบรับรองวัสดุต้นทาง (Mill Cert)",
  },
  {
    roleCode: "WAREHOUSE",
    roleTitle: "ผู้ประสานวัสดุ / คลังสินค้า",
    defaultDepartment: "ฝ่ายคลังสินค้าและจัดซื้อ",
    responsibility: "ตรวจ BOM ประสานคลังภายนอก และติดตามใบสั่งผลิต",
  },
  {
    roleCode: "COST_CONTROLLER",
    roleTitle: "ผู้ควบคุมต้นทุน (Cost Control)",
    defaultDepartment: "ฝ่ายควบคุมต้นทุน",
    responsibility: "ตรวจผลกระทบงบประมาณกรณีขอเบิกเกิน BOM",
  },
];

export async function getGroup2DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole: string,
  options?: { refId?: string }
): Promise<Group2DocumentData | null> {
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
      drawings: {
        orderBy: [{ updatedAt: "desc" }, { code: "asc" }],
        include: {
          bomItems: {
            orderBy: [{ category: "asc" }, { itemCode: "asc" }],
          },
        },
      },
      materialRequests: {
        orderBy: [{ updatedAt: "desc" }, { requestNo: "asc" }],
        include: {
          workPackage: { select: { code: true, name: true, zone: true } },
          drawing: { select: { code: true, title: true, revision: true } },
          items: {
            orderBy: { itemCode: "asc" },
            include: {
              bomItem: {
                select: {
                  quantity: true,
                  additionalQty: true,
                  spec: true,
                  category: true,
                },
              },
            },
          },
          productionOrders: {
            orderBy: { orderNo: "asc" },
          },
        },
      },
      productionOrders: {
        orderBy: [{ updatedAt: "desc" }, { orderNo: "asc" }],
        include: {
          request: { select: { requestNo: true } },
          bomItem: { select: { spec: true, category: true } },
        },
      },
      approvalGates: {
        orderBy: { gateCode: "asc" },
      },
      approvalTasks: {
        where: {
          category: { in: ["MATERIAL", "BOM", "OVER_BOM"] },
        },
        orderBy: { updatedAt: "desc" },
      },
      evidenceFiles: {
        where: {
          category: { in: ["materials", "qc"] },
        },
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
    canViewBudgetDocument(userRole, viewerMember?.roleInProject ?? null);

  if (!access.read) {
    const orgSettings = await getOrganizationSettings();
    return {
      access: {
        read: false,
        write: false,
        canViewBudget: false,
        viewerRole: userRole,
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
      materialRequests: [],
      selectedRequestId: null,
      productionOrders: [],
      selectedOrderId: null,
      overBomRows: [],
      bomBaselineCount: 0,
      evidenceFiles: [],
      materialOverview: { rows: [], unresolved: [] },
      ptAp1Gate: null,
      printedAtText: formatThaiFullDateTime(new Date()),
    };
  }

  const [orgSettings, materialOverview] = await Promise.all([
    getOrganizationSettings(),
    getProjectMaterialOverview(project.id),
  ]);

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

  const materialRequests: Group2MaterialRequestRow[] = project.materialRequests.map(
    (r) => ({
      id: r.id,
      requestNo: r.requestNo,
      status: r.status,
      statusLabel: REQUEST_STATUS_LABEL[r.status] || r.status,
      packageId: r.packageId,
      packageCode: r.workPackage.code,
      packageName: r.workPackage.name,
      packageZone: r.workPackage.zone || "พื้นที่หลัก",
      drawingId: r.drawingId,
      drawingCode: r.drawing?.code || null,
      drawingTitle: r.drawing?.title || null,
      drawingRev: r.drawingRev || (r.drawing ? `Rev.${r.drawing.revision}` : null),
      neededByText: formatThaiFullDate(r.neededBy),
      createdAtText: formatThaiFullDateTime(r.createdAt),
      updatedAtText: formatThaiFullDateTime(r.updatedAt),
      notes: r.notes,
      externalRef: r.externalRef,
      warehouseName: r.warehouseName,
      storageLocation: r.storageLocation,
      confirmedBy: r.confirmedBy,
      confirmedAtText: formatThaiFullDateTime(r.confirmedAt),
      responseFileUrl: r.responseFileUrl,
      warehouseNotes: r.warehouseNotes,
      items: r.items.map((item) => ({
        id: item.id,
        bomItemId: item.bomItemId,
        itemCode: item.itemCode,
        description: item.description,
        category: item.bomItem?.category?.trim() || "รายการวัสดุเบิกจ่าย",
        spec: item.bomItem?.spec || null,
        bomBaseQty: item.bomItem ? Number(item.bomItem.quantity) : null,
        bomAdditionalQty: item.bomItem
          ? Number(item.bomItem.additionalQty)
          : null,
        quantity: Number(item.quantity),
        unit: item.unit,
        allocated: Number(item.allocated),
        confirmed: item.confirmed === null ? null : Number(item.confirmed),
        shortage: item.shortage === null ? null : Number(item.shortage),
        notes: item.notes,
      })),
      linkedOrders: r.productionOrders.map((o) => ({
        id: o.id,
        orderNo: o.orderNo,
        itemCode: o.itemCode,
        itemName: o.itemName,
        quantity: Number(o.quantity),
        unit: o.unit,
        factory: o.factory || "ฝ่ายผลิต / โรงงานพรีคาสท์ PCC",
        readyDateText: formatThaiShortDate(o.readyDate),
        status: o.status,
        statusLabel: PRODUCTION_STATUS_LABEL[o.status] || o.status,
      })),
    })
  );

  const productionOrders: Group2ProductionOrderRow[] =
    project.productionOrders.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      requestId: o.requestId,
      requestNo: o.request?.requestNo || null,
      bomItemId: o.bomItemId,
      itemCode: o.itemCode,
      itemName: o.itemName,
      category: o.bomItem?.category?.trim() || "ชิ้นส่วนคอนกรีตสำเร็จรูป",
      spec: o.spec || o.bomItem?.spec || null,
      quantity: Number(o.quantity),
      unit: o.unit,
      factory: o.factory || "ฝ่ายผลิต / โรงงานพรีคาสท์ PCC",
      readyDateText: formatThaiShortDate(o.readyDate),
      readyDateFullText: formatThaiFullDate(o.readyDate),
      priority: o.priority,
      priorityLabel: o.priority === "urgent" ? "เร่งด่วน (Urgent)" : "รอบปกติ",
      status: o.status,
      statusLabel: PRODUCTION_STATUS_LABEL[o.status] || o.status,
      latestUpdate: o.latestUpdate,
      notes: o.notes,
      createdAtText: formatThaiFullDateTime(o.createdAt),
      updatedAtText: formatThaiFullDateTime(o.updatedAt),
      history: parseOrderHistory(o.history),
    }));

  // Resolve refId matching id, requestNo, externalRef, or orderNo
  const ref = options?.refId?.trim();
  const matchedRequest = ref
    ? materialRequests.find(
        (r) => r.id === ref || r.requestNo === ref || r.externalRef === ref
      ) ?? null
    : materialRequests[0] ?? null;

  const matchedOrder = ref
    ? productionOrders.find((o) => o.id === ref || o.orderNo === ref) ?? null
    : null;

  // Build Over-BOM & Substitution list
  const overBomRows: Group2OverBomRow[] = [];
  let bomBaselineCount = 0;

  for (const d of project.drawings) {
    for (const b of d.bomItems) {
      bomBaselineCount += 1;
      const addQty = Number(b.additionalQty);
      if (addQty > 0) {
        const base = Number(b.quantity);
        overBomRows.push({
          id: `bom-adj-${b.id}`,
          source: "BOM_ADJUSTMENT",
          itemCode: b.itemCode,
          itemName: b.name,
          spec: b.spec,
          drawingRef: `${d.code} (Rev.${d.revision})`,
          baseQty: base,
          additionalQty: addQty,
          requestedQty: base + addQty,
          unit: b.unit,
          reason: "ปรับเพิ่มปริมาณจากฐาน BOM ตามแบบก่อสร้าง",
          statusLabel: "บันทึกปรับเพิ่มใน BOM",
        });
      }
    }
  }

  for (const row of materialOverview.rows) {
    if (row.required !== null && row.requested > row.required) {
      overBomRows.push({
        id: `over-req-${row.id}`,
        source: "OVER_REQUEST",
        itemCode: row.code,
        itemName: row.name,
        spec: row.spec || null,
        drawingRef: row.reference,
        baseQty: row.required,
        additionalQty: row.requested - row.required,
        requestedQty: row.requested,
        unit: row.unit,
        reason: `ยอดขอเบิกรวม (${row.requests.join(", ")}) เกินฐาน BOM`,
        statusLabel: "รอพิจารณาอนุมัติส่วนเกิน",
      });
    }
  }

  // Check if any approval tasks carry extra over-BOM/substitution context
  for (const task of project.approvalTasks) {
    const details =
      task.details && typeof task.details === "object" && !Array.isArray(task.details)
        ? (task.details as Record<string, unknown>)
        : {};
    const summaryText =
      typeof details.summary === "string" ? details.summary : task.title;
    if (/เกิน|ทดแทน|เพิ่มเติม/i.test(`${task.title} ${summaryText}`)) {
      overBomRows.push({
        id: `task-${task.id}`,
        source: "APPROVAL_TASK",
        itemCode: task.requestCode,
        itemName: task.title,
        spec: task.bomRef || null,
        drawingRef: task.packageCode || "โครงการ",
        baseQty: 0,
        additionalQty: 0,
        requestedQty: 0,
        unit: "รายการ",
        reason: summaryText,
        statusLabel: task.statusLabel,
      });
    }
  }

  const evidenceFiles: Group2EvidenceFileRow[] = project.evidenceFiles.map(
    (f) => ({
      id: f.id,
      title: f.title || f.filename,
      filename: f.filename,
      category: f.category,
      reference: f.reference,
      revision: f.revision,
      description: f.description,
      createdByName: f.createdBy.name,
      createdAtText: formatThaiShortDate(f.createdAt),
    })
  );

  const ap1 =
    project.approvalGates.find((g) =>
      ["AP1", "PT-AP1"].includes(g.gateCode.toUpperCase())
    ) ?? null;

  return {
    access: {
      read: true,
      write: access.write,
      canViewBudget,
      viewerRole: userRole,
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
    materialRequests,
    selectedRequestId: matchedRequest?.id ?? null,
    productionOrders,
    selectedOrderId: matchedOrder?.id ?? null,
    overBomRows,
    bomBaselineCount,
    evidenceFiles,
    materialOverview,
    ptAp1Gate: ap1
      ? {
          gateCode: ap1.gateCode,
          title: ap1.title,
          status: ap1.status,
          statusLabel: GATE_STATUS_LABEL[ap1.status] || ap1.status,
          approver: ap1.approver,
        }
      : null,
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
