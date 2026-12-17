import { prisma } from "@/lib/prisma";
import { documentAccess } from "@/lib/document-files";
import { summarizeInstallationTasks } from "@/lib/installation-data";
import {
  getProjectFinance,
  type ProjectFinanceData,
} from "@/lib/project-finance";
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

export interface Group6ExpenseReference {
  id: string;
  sourceType: "EQUIPMENT" | "TRANSPORT" | "PRODUCTION";
  sourceLabel: string;
  costCategory: string;
  docRef: string;
  description: string;
  qtyText: string;
  dateText: string;
  receivingText: string;
  matchStatus: string;
}

export interface Group6BudgetApprovalRow {
  id: string;
  requestCode: string;
  title: string;
  category: string;
  requestedBy: string;
  assignedRole: string;
  packageCode: string | null;
  bomRef: string | null;
  dueDateText: string;
  status: string;
  statusLabel: string;
  summary: string | null;
  warning: string | null;
  referenceDoc: string | null;
}

export interface Group6DerivedMilestone {
  periodNo: number;
  title: string;
  percent: number;
  amount: number;
  currency: string;
  statusText: string;
}

export interface Group6PaymentRow {
  id: string;
  periodId: string;
  periodNo: number;
  contractNo: string;
  currency: string;
  amount: number;
  paidAtText: string;
  paidAtShortText: string;
  reference: string;
  notes: string | null;
}

export interface Group6DocumentData {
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
    targetDateText: string;
    overallDonePct: number;
    overallQcPct: number;
  };
  orgSettings: OrganizationSettings;
  teamMatrix: Group1TeamMember[];
  finance: ProjectFinanceData;
  paymentTermsText: string;
  derivedMilestones: Group6DerivedMilestone[];
  payments: Group6PaymentRow[];
  expenseReferences: Group6ExpenseReference[];
  budgetApprovals: Group6BudgetApprovalRow[];
  selectedApprovalId: string | null;
  selectedPeriodId: string | null;
  selectedPaymentId: string | null;
  printedAtText: string;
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
    responsibility: "พิจารณาคำขอใช้จ่าย เงินทดรอง และตรวจรับรองงวดงานเรียกเก็บ",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ตรวจสอบปริมาณงาน (BOQ) และความสมเหตุสมผลทางวิศวกรรมของงานเพิ่ม-ลด",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "ขอเบิก/เคลียร์เงินทดรองหน้างาน และตรวจรับบริการ/เครื่องจักรหน้างาน",
  },
  {
    roleCode: "COST_CONTROLLER",
    roleTitle: "ผู้ควบคุมต้นทุนและงบประมาณ (Cost Control)",
    defaultDepartment: "ฝ่ายควบคุมต้นทุน",
    responsibility: "ทวนสอบกรอบงบประมาณ 3-Way Match และรายงานเปลี่ยนแปลงงบประมาณ",
  },
];

/**
 * Extracts only external-safe payment terms from Contract.notes so internal budget
 * phrases (e.g. "งบประมาณที่อนุมัติ") never leak into external billing PDFs.
 */
function extractSafePaymentTerms(notes: string | null | undefined): string {
  if (!notes) return "ตามเงื่อนไขการชำระเงินในสัญญาโครงการ";
  const match = /เงื่อนไขชำระเงิน\s*:\s*(.+)$/i.exec(notes);
  if (match?.[1]) {
    return match[1].trim();
  }
  const filteredSegments = notes
    .split("·")
    .map((s) => s.trim())
    .filter((s) => s && !/งบประมาณ|ต้นทุน|กำไร/i.test(s));
  return filteredSegments.length > 0
    ? filteredSegments.join(" · ")
    : "ตามเงื่อนไขการชำระเงินในสัญญาโครงการ";
}

function buildDerivedMilestones(
  paymentTerms: string,
  totalValue: number,
  currency: string
): Group6DerivedMilestone[] {
  const segments = paymentTerms
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  const parsed: Group6DerivedMilestone[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const pctMatch = /(\d+(?:\.\d+)?)\s*%/.exec(seg);
    if (!pctMatch) continue;
    const percent = Number(pctMatch[1]);
    if (!Number.isFinite(percent) || percent <= 0) continue;
    parsed.push({
      periodNo: parsed.length + 1,
      title: seg,
      percent,
      amount: Math.round(totalValue * (percent / 100) * 100) / 100,
      currency,
      statusText: "ตามเงื่อนไขสัญญา (รอบันทึกงวด)",
    });
  }

  if (parsed.length > 0) return parsed;

  if (totalValue > 0) {
    return [
      {
        periodNo: 1,
        title: "งวดตามความก้าวหน้าและส่งมอบงานโครงการ",
        percent: 100,
        amount: totalValue,
        currency,
        statusText: "ตามเงื่อนไขสัญญา (รอบันทึกงวด)",
      },
    ];
  }

  return [];
}

export async function getGroup6DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole?: string | null,
  options?: { refId?: string }
): Promise<Group6DocumentData | null> {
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
        include: {
          tasks: {
            select: { status: true, isGate: true },
          },
        },
      },
      dailyLogs: {
        orderBy: { logDate: "desc" },
        take: 10,
        select: {
          id: true,
          logDate: true,
          location: true,
          activity: true,
          equipment: true,
          workPackage: { select: { code: true } },
        },
      },
      transportTrips: {
        orderBy: { scheduledAt: "desc" },
        take: 10,
        include: {
          receiving: true,
        },
      },
      productionOrders: {
        orderBy: { updatedAt: "desc" },
        take: 10,
      },
      approvalTasks: {
        where: {
          category: { in: ["BUDGET", "FINANCE", "EXPENSE"] },
        },
        orderBy: { updatedAt: "desc" },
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

  const [orgSettings, finance] = await Promise.all([
    getOrganizationSettings(),
    getProjectFinance(project.id),
  ]);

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
        targetDateText: formatThaiFullDate(project.targetDate),
        overallDonePct: 0,
        overallQcPct: 0,
      },
      orgSettings,
      teamMatrix: [],
      finance,
      paymentTermsText: "",
      derivedMilestones: [],
      payments: [],
      expenseReferences: [],
      budgetApprovals: [],
      selectedApprovalId: null,
      selectedPeriodId: null,
      selectedPaymentId: null,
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

  // Weighted progress (matching Owner Portal / Group 7)
  let totalWeight = 0;
  let weightedDone = 0;
  let weightedQc = 0;
  for (const wp of project.workPackages) {
    const w = Math.max(0, Number(wp.weight)) || 1;
    const summary = summarizeInstallationTasks(wp.tasks);
    totalWeight += w;
    weightedDone += summary.donePct * w;
    weightedQc += summary.qcPct * w;
  }
  const overallDonePct =
    totalWeight > 0 ? Math.round(weightedDone / totalWeight) : 0;
  const overallQcPct =
    totalWeight > 0 ? Math.round(weightedQc / totalWeight) : 0;

  const firstContract = finance.contracts[0] ?? null;
  const paymentTermsText = extractSafePaymentTerms(firstContract?.notes);
  const derivedMilestones = buildDerivedMilestones(
    paymentTermsText,
    firstContract?.total ?? finance.summary.contract,
    firstContract?.currency || "THB"
  );

  const payments: Group6PaymentRow[] = finance.periods
    .flatMap((p) =>
      p.payments.map((pay) => ({
        id: pay.id,
        periodId: p.id,
        periodNo: p.periodNo,
        contractNo: p.contractNo,
        currency: p.currency,
        amount: pay.amount,
        paidAtText: formatThaiFullDate(pay.date),
        paidAtShortText: formatThaiShortDate(pay.date),
        reference: pay.reference || "—",
        notes: pay.notes,
      }))
    )
    .sort((a, b) => a.periodNo - b.periodNo);

  const expenseReferences: Group6ExpenseReference[] = [];
  for (const log of project.dailyLogs) {
    if (!log.equipment || !log.equipment.trim()) continue;
    expenseReferences.push({
      id: `eq-${log.id}`,
      sourceType: "EQUIPMENT",
      sourceLabel: "เครื่องจักรหน้างาน",
      costCategory: "ค่าเครื่องจักร / ค่าขนย้าย",
      docRef: `DL-${formatThaiShortDate(log.logDate)}`,
      description: `${log.equipment} (${log.activity || log.location || ""})`,
      qtyText: log.workPackage?.code || "หน้างาน",
      dateText: formatThaiShortDate(log.logDate),
      receivingText: "บันทึกใช้งานหน้างานแล้ว",
      matchStatus: "รอบิล / แจ้งหนี้",
    });
  }

  for (const trip of project.transportTrips) {
    const rec = trip.receiving;
    expenseReferences.push({
      id: `tr-${trip.id}`,
      sourceType: "TRANSPORT",
      sourceLabel: "ค่าบริการขนส่ง",
      costCategory: "ค่าขนส่งและโลจิสติกส์",
      docRef: trip.deliveryNoteNo || trip.tripNo,
      description: `${trip.tripNo} · ${trip.cargoDescription || "ขนส่งวัสดุ"} (${trip.origin || "คลัง"} → ${trip.destination || "ไซต์"})`,
      qtyText:
        trip.cargoQty !== null
          ? `${Number(trip.cargoQty)} ${trip.unit || ""}`
          : "1 เที่ยว",
      dateText: formatThaiShortDate(
        rec?.receivedAt || trip.deliveredAt || trip.scheduledAt
      ),
      receivingText: rec
        ? `MRR รับดี ${Number(rec.goodQty)}${Number(rec.badQty) > 0 ? ` / เสีย ${Number(rec.badQty)}` : ""}`
        : "รอตรวจรับปลายทาง",
      matchStatus: rec
        ? Number(rec.badQty) > 0 || Number(rec.missingQty) > 0
          ? "มีส่วนต่าง"
          : "ตรวจรับตรง"
        : "รอเอกสาร MRR",
    });
  }

  for (const po of project.productionOrders) {
    expenseReferences.push({
      id: `prd-${po.id}`,
      sourceType: "PRODUCTION",
      sourceLabel: "สั่งผลิตชิ้นส่วน",
      costCategory: "ค่าผลิตชิ้นส่วนส่วนขาด",
      docRef: po.orderNo,
      description: `${po.itemCode} · ${po.itemName} (${po.factory || "โรงผลิต PCC"})`,
      qtyText: `${Number(po.quantity)} ${po.unit}`,
      dateText: formatThaiShortDate(po.readyDate || po.updatedAt),
      receivingText:
        po.status === "READY"
          ? "ผลิตพร้อมส่ง (Factory QC)"
          : "อยู่ระหว่างดำเนินการผลิต",
      matchStatus:
        po.status === "READY" ? "พร้อมเทียบยอด" : "รอผลิตเสร็จ",
    });
  }

  const budgetApprovals: Group6BudgetApprovalRow[] = project.approvalTasks.map(
    (t) => {
      const details =
        t.details && typeof t.details === "object" && !Array.isArray(t.details)
          ? (t.details as Record<string, unknown>)
          : {};
      return {
        id: t.id,
        requestCode: t.requestCode,
        title: t.title,
        category: t.category,
        requestedBy: t.requestedBy,
        assignedRole: t.assignedRole,
        packageCode: t.packageCode,
        bomRef: t.bomRef,
        dueDateText: formatThaiShortDate(t.dueDate || t.requiredDate),
        status: t.status,
        statusLabel: t.statusLabel,
        summary: typeof details.summary === "string" ? details.summary : null,
        warning: typeof details.warning === "string" ? details.warning : null,
        referenceDoc: t.referenceDoc,
      };
    }
  );

  const ref = options?.refId?.trim();
  const matchedApproval = ref
    ? budgetApprovals.find((a) => a.id === ref || a.requestCode === ref) ??
      null
    : null;
  const matchedPeriod = ref
    ? finance.periods.find((p) => p.id === ref) ?? null
    : null;
  const matchedPayment = ref
    ? payments.find((p) => p.id === ref || p.periodId === ref) ?? null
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
      contractNo:
        project.contractNo || firstContract?.number || null,
      siteAddress: project.siteAddress || "ยังไม่ระบุที่อยู่หน้างาน",
      createdAtText: formatThaiFullDateTime(project.createdAt),
      targetDateText: formatThaiFullDate(project.targetDate),
      overallDonePct,
      overallQcPct,
    },
    orgSettings,
    teamMatrix,
    finance,
    paymentTermsText,
    derivedMilestones,
    payments,
    expenseReferences,
    budgetApprovals,
    selectedApprovalId: matchedApproval?.id ?? null,
    selectedPeriodId: matchedPeriod?.id ?? null,
    selectedPaymentId: matchedPayment?.id ?? null,
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
