import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { documentAccess } from "@/lib/document-files";
import { getProjectFinance, type ProjectFinanceData } from "@/lib/project-finance";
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
import type { ProjectForm } from "@/lib/project-form";

export interface Group1TeamMember {
  roleCode: string;
  roleTitle: string;
  department: string;
  name: string;
  phone: string;
  email: string;
  responsibility: string;
}

export interface Group1WorkPackageRow {
  id: string;
  code: string;
  name: string;
  zone: string;
  scope: string;
  target: number;
  unit: string;
  weight: number;
  status: string;
  statusLabel: string;
  crew: string;
  siteStatus: string;
  taskCount: number;
  doneTaskCount: number;
  qcTaskCount: number;
  notes: string | null;
}

export interface Group1DrawingRow {
  id: string;
  code: string;
  title: string;
  revision: string;
  status: string;
  statusLabel: string;
  packageCode: string;
  packageName: string;
  approvedBy: string | null;
  approvedAtText: string;
  updatedAtText: string;
  notes: string | null;
  bomItems: {
    id: string;
    itemCode: string;
    name: string;
    quantity: number;
    additionalQty: number;
    totalQty: number;
    unit: string;
    spec: string | null;
    category: string;
    requiredDateText: string;
  }[];
}

export interface Group1TaskRow {
  id: string;
  packageId: string;
  packageCode: string;
  packageName: string;
  code: string;
  name: string;
  stepIndex: number;
  status: string;
  statusLabel: string;
  plannedStartText: string;
  plannedEndText: string;
  durationDays: number | null;
  isGate: boolean;
  gateCode: string | null;
  dependsOn: string[];
  responsible: string | null;
  cleanNotes: string | null;
  notes: string | null;
}

export interface Group1GateRow {
  gateCode: string;
  title: string;
  status: string;
  statusLabel: string;
  unlockedAction: string;
  standardRef: string | null;
  approver: string | null;
}

export interface Group1DocumentData {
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
    contractType: string;
    paymentTerms: string;
    siteAddress: string;
    stagingArea: string;
    accessRoute: string;
    readiness: string;
    startDateText: string;
    targetDateText: string;
    createdAtText: string;
    updatedAtText: string;
    notes: string | null;
    contractValue: number;
    fallbackBudget: number;
    isFormBudgetFallback: boolean;
  };
  orgSettings: OrganizationSettings;
  teamMatrix: Group1TeamMember[];
  workPackages: Group1WorkPackageRow[];
  drawings: Group1DrawingRow[];
  selectedDrawingId: string | null;
  tasks: Group1TaskRow[];
  gates: Group1GateRow[];
  finance: ProjectFinanceData;
  printedAtText: string;
  projectUrl: string;
  materialsUrl: string;
  projectQrSvg: string;
  materialsQrSvg: string;
}

const PROJECT_ROLE_METADATA: Array<{
  roleCode: string;
  roleTitle: string;
  defaultDepartment: string;
  responsibility: string;
}> = [
  {
    roleCode: "PM",
    roleTitle: "ผู้จัดการโครงการ (Project Manager)",
    defaultDepartment: "ฝ่ายบริหารโครงการ",
    responsibility: "คุมขอบเขต แผนงานหลัก การประสานลูกค้า และอนุมัติแผน/คำขอ",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ (Project Engineer)",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ควบคุมแบบก่อสร้าง Shop Drawing, BOM และเทคนิควิศวกรรม",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรควบคุมงานหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "วางผัง ควบคุมการติดตั้ง บันทึก Daily Log และเบิกวัสดุหน้างาน",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกรควบคุมคุณภาพ (QA/QC Inspector)",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "ตรวจรับวัสดุ ตรวจคุณภาพ IR จุด Hold Point และติดตามปิด NCR",
  },
  {
    roleCode: "WAREHOUSE",
    roleTitle: "ประสานงานวัสดุและคลัง (Material / Warehouse)",
    defaultDepartment: "ฝ่ายคลังสินค้าและจัดซื้อ",
    responsibility: "ตรวจสอบ BOM ประสานคลังภายนอก/โรงผลิต และปล่อยวัสดุ",
  },
  {
    roleCode: "COST_CONTROLLER",
    roleTitle: "ควบคุมต้นทุนและงบประมาณ (Cost Control)",
    defaultDepartment: "ฝ่ายควบคุมต้นทุน",
    responsibility: "ตรวจสอบงบประมาณฐาน ต้นทุนจริง ภาระผูกพัน และสรุปปิดงบ",
  },
];

const PACKAGE_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอดำเนินการ",
  READY: "พร้อมติดตั้ง",
  IN_PROGRESS: "กำลังดำเนินการ",
  COMPLETED: "เสร็จสิ้น",
  BLOCKED: "ติดขัด / รอแก้ไข",
};

const TASK_STATUS_LABEL: Record<string, string> = {
  PENDING: "ยังไม่เริ่ม",
  BLOCKED: "ติดขัด",
  IN_PROGRESS: "กำลังทำ",
  DONE: "ทำเสร็จแล้ว",
  QC_PASSED: "ผ่าน QC แล้ว",
  SKIPPED: "ข้ามขั้น",
};

const RECORD_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ส่งพิจารณา",
  UNDER_REVIEW: "รอตรวจสอบ",
  APPROVED: "อนุมัติใช้งานแล้ว",
  REJECTED: "ส่งกลับแก้ไข",
  CLOSED: "ปิดใช้งาน",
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

async function generateQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 1,
    width: 180,
    color: {
      dark: "#0F172A",
      light: "#FFFFFF",
    },
  });
}

function diffDaysInclusive(start: Date | null, end: Date | null): number | null {
  if (!start || !end) return null;
  const ms = end.getTime() - start.getTime();
  if (!Number.isFinite(ms)) return null;
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)) + 1);
}

/**
 * Extracts readable metadata (responsible person, plain text notes) from Task.notes,
 * filtering out raw JSON strings stored by project templates.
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

export async function getGroup1DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole: string,
  options?: {
    drawingId?: string;
    baseUrl?: string;
  }
): Promise<Group1DocumentData | null> {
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
      workPackages: {
        orderBy: { code: "asc" },
      },
      tasks: {
        orderBy: [{ stepIndex: "asc" }, { code: "asc" }],
        include: {
          workPackage: {
            select: { id: true, code: true, name: true },
          },
        },
      },
      drawings: {
        orderBy: [{ updatedAt: "desc" }, { code: "asc" }],
        include: {
          workPackage: {
            select: { code: true, name: true },
          },
          bomItems: {
            orderBy: [{ category: "asc" }, { itemCode: "asc" }],
          },
        },
      },
      approvalGates: {
        orderBy: { gateCode: "asc" },
      },
      contracts: {
        orderBy: { contractNo: "asc" },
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
    const fallbackUrl = options?.baseUrl || "";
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
        contractType: "—",
        paymentTerms: "—",
        siteAddress: project.siteAddress || "—",
        stagingArea: "—",
        accessRoute: "—",
        readiness: "—",
        startDateText: formatThaiFullDate(project.startDate),
        targetDateText: formatThaiFullDate(project.targetDate),
        createdAtText: formatThaiFullDateTime(project.createdAt),
        updatedAtText: formatThaiFullDateTime(project.updatedAt),
        notes: project.notes,
        contractValue: 0,
        fallbackBudget: 0,
        isFormBudgetFallback: false,
      },
      orgSettings,
      teamMatrix: [],
      workPackages: [],
      drawings: [],
      selectedDrawingId: null,
      tasks: [],
      gates: [],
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
      projectUrl: `${fallbackUrl}/projects/${project.id}`,
      materialsUrl: `${fallbackUrl}/projects/${project.id}?tab=materials`,
      projectQrSvg: "",
      materialsQrSvg: "",
    };
  }

  const [orgSettings, finance] = await Promise.all([
    getOrganizationSettings(),
    getProjectFinance(project.id),
  ]);

  const formExtra = (
    project.formDetails &&
    typeof project.formDetails === "object" &&
    !Array.isArray(project.formDetails)
      ? project.formDetails
      : {}
  ) as Partial<ProjectForm> & { contractValue?: number; readiness?: string };

  const formContractVal = Number(formExtra.value ?? formExtra.contractValue ?? 0);
  const contractValue =
    finance.summary.contract > 0
      ? finance.summary.contract
      : Number.isFinite(formContractVal)
        ? formContractVal
        : 0;

  const formBudgetRaw = Number(formExtra.budget ?? 0);
  const hasFinanceBudgets = finance.budgets.length > 0 && finance.summary.budget > 0;
  const fallbackBudget = hasFinanceBudgets
    ? finance.summary.budget
    : Number.isFinite(formBudgetRaw)
      ? formBudgetRaw
      : 0;

  // Build 6-role Team Matrix + any extra assigned project members
  const membersByRole = new Map(
    project.members.map((m) => [m.roleInProject as string, m])
  );
  const teamMatrix: Group1TeamMember[] = PROJECT_ROLE_METADATA.map((meta) => {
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
    if (!PROJECT_ROLE_METADATA.some((r) => r.roleCode === m.roleInProject)) {
      teamMatrix.push({
        roleCode: m.roleInProject,
        roleTitle: userRoleLabel[m.user.role] || m.roleInProject,
        department: m.user.department || "ผู้ร่วมโครงการ",
        name: m.user.name,
        phone: m.user.phone || "—",
        email: m.user.email,
        responsibility: m.user.jobTitle || "ผู้สังเกตการณ์ / ผู้ประสานงานเพิ่มเติม",
      });
    }
  }

  const workPackages: Group1WorkPackageRow[] = project.workPackages.map((wp) => {
    const pkgTasks = project.tasks.filter((t) => t.packageId === wp.id);
    const doneTaskCount = pkgTasks.filter(
      (t) => t.status === "DONE" || t.status === "QC_PASSED"
    ).length;
    const qcTaskCount = pkgTasks.filter((t) => t.status === "QC_PASSED").length;
    const wpExtra = (
      wp.formDetails && typeof wp.formDetails === "object" && !Array.isArray(wp.formDetails)
        ? wp.formDetails
        : {}
    ) as Record<string, unknown>;

    return {
      id: wp.id,
      code: wp.code,
      name: wp.name,
      zone: wp.zone || "พื้นที่หลัก",
      scope:
        typeof wpExtra.scope === "string" && wpExtra.scope.trim()
          ? wpExtra.scope.trim()
          : wp.notes || "ติดตั้งตามแบบก่อสร้างและมาตรฐาน PCC",
      target: Number(wp.target),
      unit: wp.unit,
      weight: Number(wp.weight),
      status: wp.status,
      statusLabel: PACKAGE_STATUS_LABEL[wp.status] || wp.status,
      crew:
        typeof wpExtra.crew === "string" && wpExtra.crew.trim()
          ? wpExtra.crew.trim()
          : "ยังไม่ระบุชุดช่าง",
      siteStatus:
        typeof wpExtra.siteStatus === "string" && wpExtra.siteStatus.trim()
          ? wpExtra.siteStatus.trim()
          : "ready",
      taskCount: pkgTasks.length,
      doneTaskCount,
      qcTaskCount,
      notes: wp.notes,
    };
  });

  const drawings: Group1DrawingRow[] = project.drawings.map((d) => ({
    id: d.id,
    code: d.code,
    title: d.title,
    revision: d.revision,
    status: d.status,
    statusLabel: RECORD_STATUS_LABEL[d.status] || d.status,
    packageCode: d.workPackage?.code || "ทุกชุดงาน",
    packageName: d.workPackage?.name || "ทั้งโครงการ",
    approvedBy: d.approvedBy,
    approvedAtText: formatThaiFullDate(d.approvedAt),
    updatedAtText: formatThaiFullDateTime(d.updatedAt),
    notes: d.notes,
    bomItems: d.bomItems.map((item) => {
      const qty = Number(item.quantity);
      const add = Number(item.additionalQty);
      return {
        id: item.id,
        itemCode: item.itemCode,
        name: item.name,
        quantity: qty,
        additionalQty: add,
        totalQty: qty + add,
        unit: item.unit,
        spec: item.spec,
        category: item.category?.trim() || "รายการวัสดุประกอบและติดตั้ง",
        requiredDateText: formatThaiFullDate(item.requiredDate),
      };
    }),
  }));

  const selectedDrawingId =
    options?.drawingId && drawings.some((d) => d.id === options.drawingId)
      ? options.drawingId
      : null;

  const tasks: Group1TaskRow[] = project.tasks.map((t) => {
    const parsedNote = parseTaskNotes(t.notes);
    return {
      id: t.id,
      packageId: t.packageId,
      packageCode: t.workPackage.code,
      packageName: t.workPackage.name,
      code: t.code,
      name: t.name,
      stepIndex: t.stepIndex,
      status: t.status,
      statusLabel: TASK_STATUS_LABEL[t.status] || t.status,
      plannedStartText: formatThaiShortDate(t.plannedStart),
      plannedEndText: formatThaiShortDate(t.plannedEnd),
      durationDays: diffDaysInclusive(t.plannedStart, t.plannedEnd),
      isGate: t.isGate,
      gateCode: t.gateCode,
      dependsOn: t.dependsOn,
      responsible: parsedNote.responsible,
      cleanNotes: parsedNote.cleanNotes,
      notes: t.notes,
    };
  });

  const gates: Group1GateRow[] = project.approvalGates.map((g) => ({
    gateCode: g.gateCode,
    title: g.title,
    status: g.status,
    statusLabel: GATE_STATUS_LABEL[g.status] || g.status,
    unlockedAction: g.unlockedAction,
    standardRef: g.standardRef,
    approver: g.approver,
  }));

  const base = options?.baseUrl?.replace(/\/$/, "") || "http://localhost:3002";
  const projectUrl = `${base}/projects/${project.id}`;
  const materialsUrl = `${base}/projects/${project.id}?tab=materials`;

  const [projectQrSvg, materialsQrSvg] = await Promise.all([
    generateQrSvg(projectUrl),
    generateQrSvg(materialsUrl),
  ]);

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
      contractType:
        typeof formExtra.contractType === "string" && formExtra.contractType.trim()
          ? formExtra.contractType.trim()
          : "รับเหมาติดตั้งตามสัญญา / PO",
      paymentTerms:
        typeof formExtra.paymentTerms === "string" && formExtra.paymentTerms.trim()
          ? formExtra.paymentTerms.trim()
          : "ตามงวดส่งมอบและผลตรวจ QC",
      siteAddress: project.siteAddress || "ยังไม่ระบุที่อยู่หน้างาน",
      stagingArea:
        typeof formExtra.stagingArea === "string" && formExtra.stagingArea.trim()
          ? formExtra.stagingArea.trim()
          : "กำหนดจุดลงวัสดุร่วมกับหน้างาน",
      accessRoute:
        typeof formExtra.accessRoute === "string" && formExtra.accessRoute.trim()
          ? formExtra.accessRoute.trim()
          : "เส้นทางขนส่งมาตรฐานเข้าไซต์งาน",
      readiness:
        typeof formExtra.readiness === "string" && formExtra.readiness.trim()
          ? formExtra.readiness.trim()
          : "พร้อมตรวจสอบความพร้อมหน้างานก่อนเปิดติดตั้ง",
      startDateText: formatThaiFullDate(project.startDate),
      targetDateText: formatThaiFullDate(project.targetDate),
      createdAtText: formatThaiFullDateTime(project.createdAt),
      updatedAtText: formatThaiFullDateTime(project.updatedAt),
      notes: project.notes,
      contractValue,
      fallbackBudget,
      isFormBudgetFallback: !hasFinanceBudgets && fallbackBudget > 0,
    },
    orgSettings,
    teamMatrix,
    workPackages,
    drawings,
    selectedDrawingId,
    tasks,
    gates,
    finance,
    printedAtText: formatThaiFullDateTime(new Date()),
    projectUrl,
    materialsUrl,
    projectQrSvg,
    materialsQrSvg,
  };
}
