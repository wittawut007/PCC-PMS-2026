import { prisma } from "@/lib/prisma";
import { realpath, stat } from "node:fs/promises";
import path from "node:path";

import { documentCategories, type DocumentFileTarget } from "@/lib/document-library-config";
export { documentCategories } from "@/lib/document-library-config";
import { documentAccess, managedDocumentExists } from "@/lib/document-files";
import { summarizeInstallationTasks } from "@/lib/installation-data";
import { canViewBudgetDocument } from "@/lib/pdf/document-config";
import { budgetBelongsToProject, financeMinorUnits } from "@/lib/project-finance";
import { projectStatusLabel, workTypeLabel } from "@/lib/utils";

export interface ProjectDocumentPrintLink {
  docCode: string;
  label: string;
  href: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  category: string;
  folder: string;
  title: string;
  reference: string;
  revision: string | null;
  date: string;
  by: string | null;
  status: string;
  kind: "record" | "file";
  filename: string | null;
  href: string | null;
  mimeType?: string | null;
  size: number | null;
  manage: DocumentFileTarget | null;
  description: string | null;
  fields: { label: string; value: string }[];
  printLinks?: ProjectDocumentPrintLink[];
}

const iso = (d: Date) => d.toISOString();
const amount = (n: { toString(): string } | number, currency = "บาท") =>
  `${Number(typeof n === "number" ? n : n.toString()).toLocaleString("th-TH", { maximumFractionDigits: 2 })} ${currency}`;

const workflowCategory: Record<string, string> = {
  DAILY_LOG: "installation",
  QC_REQUEST: "qc",
  QC_RESULT: "qc",
  APPROVAL_GATE: "qc",
  MATERIAL_REQUEST: "materials",
  TRANSPORT_TRIP: "transport",
  RECEIVING: "transport",
  PUBLICATION: "reports",
  HANDOVER: "reports",
};

const workflowNames: Record<string, string> = {
  DAILY_LOG: "บันทึกงานประจำวัน",
  QC_REQUEST: "คำขอตรวจคุณภาพ",
  QC_RESULT: "ผลตรวจคุณภาพ",
  APPROVAL_GATE: "จุดตรวจและอนุมัติ",
  MATERIAL_REQUEST: "คำขอวัสดุ",
  TRANSPORT_TRIP: "เที่ยวขนส่ง",
  RECEIVING: "ตรวจรับวัสดุ",
  PUBLICATION: "รายงานเผยแพร่",
  HANDOVER: "ส่งมอบงาน",
};

export function documentDataFields(value: unknown, prefix = ""): { label: string; value: string }[] {
  if (value === null || value === undefined) return [];
  if (typeof value !== "object") {
    return [
      {
        label: prefix || "รายละเอียด",
        value: typeof value === "boolean" ? (value ? "ใช่" : "ไม่ใช่") : String(value),
      },
    ];
  }
  const names: Record<string, string> = {
    title: "ชื่อรายการ",
    description: "รายละเอียด",
    notes: "หมายเหตุ",
    note: "หมายเหตุ",
    status: "สถานะ",
    progress: "ความก้าวหน้า",
    donePct: "ติดตั้งเสร็จ (%)",
    qcPct: "ผ่าน QC (%)",
    quantity: "จำนวน",
    unit: "หน่วย",
    location: "พื้นที่",
    date: "วันที่",
    activity: "กิจกรรม",
    amount: "จำนวนเงิน",
    scope: "ขอบเขต",
    reference: "อ้างอิง",
    inspector: "ผู้ตรวจ",
    projectName: "โครงการ",
    projectCode: "รหัสโครงการ",
    summary: "สรุป",
    workPackages: "ชุดงาน",
    items: "รายการ",
    name: "ชื่อ",
    code: "รหัส",
    actualProgress: "ความก้าวหน้างาน",
    qcProgress: "ความก้าวหน้า QC",
  };
  return Object.entries(value).flatMap(([key, item]) =>
    documentDataFields(
      item,
      [prefix, Array.isArray(value) ? `รายการที่ ${Number(key) + 1}` : names[key] || key]
        .filter(Boolean)
        .join(" / ")
    )
  );
}

export async function documentFileLink(source: string): Promise<string | null> {
  try {
    if (/^https?:\/\//i.test(source)) return new URL(source).href;
    if (source.startsWith("//") || source.includes("\\") || /^[a-z][a-z0-9+.-]*:/i.test(source)) return null;
    const publicRoot = await realpath(path.join(process.cwd(), "public"));
    const decoded = decodeURIComponent(source.split(/[?#]/)[0]);
    const candidate = await realpath(/* turbopackIgnore: true */ path.resolve(publicRoot, decoded.replace(/^\/+/, "")));
    if (!candidate.startsWith(publicRoot + path.sep) || !(await stat(/* turbopackIgnore: true */ candidate)).isFile()) {
      return null;
    }
    return "/" + path.relative(publicRoot, candidate).split(path.sep).map(encodeURIComponent).join("/");
  } catch {
    return null;
  }
}

export function attachmentReferences(value: unknown): { source: string; name: string | null }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [{ source: item.trim(), name: null }];
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const entry = item as Record<string, unknown>;
    const source = [entry.url, entry.storagePath, entry.path, entry.filename, entry.name].find(
      (v) => typeof v === "string" && v.trim()
    );
    return typeof source === "string"
      ? [
          {
            source: source.trim(),
            name:
              typeof entry.filename === "string"
                ? entry.filename
                : typeof entry.name === "string"
                  ? entry.name
                  : null,
          },
        ]
      : [];
  });
}

function standardAttachmentTitle(
  filename: string,
  mimeType: string | null | undefined,
  category: string,
  folder: string,
  targetType?: string | null,
  recordKind?: string | null
): string {
  const isImage =
    /\.(?:png|jpe?g|webp|gif)$/i.test(filename) || /^image\//i.test(mimeType || "");

  if (targetType === "material-response") {
    return "ใบสรุปยืนยันการจัดสรรสินค้าจากคลังภายนอก";
  }
  if (targetType === "daily-photo") {
    return isImage ? "ภาพถ่ายบันทึกการทำงานประจำวัน" : "เอกสารแนบบันทึกการทำงานประจำวัน";
  }
  if (targetType === "qc-photo") {
    return isImage ? "ภาพถ่ายหลักฐานตรวจคุณภาพ" : "เอกสารแนบใบตรวจคุณภาพ (IR)";
  }
  if (targetType === "receiving-file") {
    return isImage ? "ภาพถ่ายหลักฐานตรวจรับวัสดุหน้างาน" : "ใบส่งของ / หลักฐานแนบตรวจรับ";
  }

  if (isImage) {
    if (category === "qc" || recordKind === "qc") return "ภาพถ่ายหลักฐานตรวจคุณภาพ";
    if (category === "installation" || recordKind === "daily" || folder.includes("ประจำวัน")) {
      return "ภาพถ่ายบันทึกการทำงานประจำวัน";
    }
    if (category === "ncr") return "ภาพถ่ายหลักฐานข้อบกพร่อง (NCR)";
    if (category === "transport") return "ภาพถ่ายหลักฐานขนส่ง / ตรวจรับ";
    return "ภาพถ่ายหลักฐานประกอบเอกสาร";
  }

  switch (category) {
    case "drawings":
      return "ไฟล์แบบก่อสร้าง / รายการถอดวัสดุ";
    case "contracts":
      return "เอกสารแนบสัญญา / การเงิน";
    case "materials":
      return "เอกสารแนบคำขอวัสดุ / ยืนยันคลัง";
    case "transport":
      return "ใบส่งของ / หลักฐานแนบตรวจรับ";
    case "installation":
      return "เอกสารแนบบันทึกการทำงานประจำวัน";
    case "qc":
      return "เอกสารแนบใบตรวจคุณภาพ (IR)";
    case "ncr":
      return "เอกสารแนบรายงานข้อบกพร่อง (NCR)";
    case "reports":
      return "ไฟล์รายงานโครงการ";
    default:
      return "เอกสารแนบประกอบรายการ";
  }
}

function resolveAttachmentPrintLinks(
  sourceName: string,
  parent: ProjectDocument,
  encodedProjectId: string
): ProjectDocumentPrintLink[] | undefined {
  const lower = sourceName.toLowerCase();
  if (lower.includes("confirmation") && parent.id.startsWith("material-")) {
    const reqId = parent.id.slice("material-".length);
    return [
      {
        docCode: "DOC-MAT-03",
        label: "ใบยืนยันคลังภายนอก",
        href: `/projects/${encodedProjectId}/documents/print/warehouse-confirm?refId=${encodeURIComponent(reqId)}`,
      },
    ];
  }
  if (lower.startsWith("dn-") && parent.id.startsWith("receiving-")) {
    const dnMatch = parent.printLinks?.find((l) => l.href.includes("/receiving-mrr"));
    return dnMatch ? [dnMatch, ...(parent.printLinks?.filter((l) => l !== dnMatch) ?? [])] : parent.printLinks;
  }
  if (lower.includes("damage") && parent.id.startsWith("receiving-")) {
    const dmg = parent.printLinks?.find((l) => l.href.includes("/transport-damage"));
    return dmg ? [dmg, ...(parent.printLinks?.filter((l) => l !== dmg) ?? [])] : parent.printLinks;
  }
  return parent.printLinks;
}

export async function getProjectDocuments(projectId: string, viewerId?: string) {
  const where = { projectId };
  const encPid = encodeURIComponent(projectId);
  const printHref = (slug: string, query = "") =>
    `/projects/${encPid}/documents/print/${slug}${query}`;

  let canViewBudget = false;
  let canManage = false;
  if (viewerId) {
    const [access, viewer, member] = await Promise.all([
      documentAccess(projectId, viewerId),
      prisma.user.findUnique({ where: { id: viewerId }, select: { role: true } }),
      prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: viewerId } },
        select: { roleInProject: true },
      }),
    ]);
    canManage = access.write;
    canViewBudget = access.read && canViewBudgetDocument(viewer?.role, member?.roleInProject);
  }

  const [
    project,
    drawings,
    contracts,
    requests,
    orders,
    trips,
    logs,
    inspections,
    gates,
    ncrs,
    reports,
    workflows,
    files,
    budgetsRaw,
    handoverItems,
    budgetApprovals,
  ] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      include: {
        members: { include: { user: { select: { name: true } } } },
        workPackages: {
          orderBy: { code: "asc" },
          include: { tasks: { select: { status: true, isGate: true } } },
        },
      },
    }),
    prisma.drawing.findMany({ where, include: { bomItems: true } }),
    prisma.contract.findMany({ where, include: { billingPeriods: { include: { payments: true } } } }),
    prisma.materialRequest.findMany({ where, include: { items: true } }),
    prisma.productionOrder.findMany({ where }),
    prisma.transportTrip.findMany({ where, include: { receiving: true } }),
    prisma.dailyLog.findMany({ where, include: { createdBy: { select: { name: true } } } }),
    prisma.qcInspection.findMany({ where }),
    prisma.approvalGate.findMany({ where }),
    prisma.ncrRecord.findMany({ where }),
    prisma.publication.findMany({ where }),
    prisma.workflowRecord.findMany({ where, include: { createdBy: { select: { name: true } } } }),
    prisma.evidenceFile.findMany({
      where,
      include: {
        createdBy: { select: { name: true } },
        record: { select: { kind: true, projectId: true, status: true } },
        dailyLog: { select: { projectId: true } },
      },
    }),
    prisma.budgetItem.findMany({
      where,
      include: {
        project: { select: { code: true, workType: true } },
        workPackage: { select: { projectId: true } },
      },
    }),
    prisma.handoverItem.findMany({ where, orderBy: { sortOrder: "asc" } }),
    prisma.approvalTask.findMany({
      where: { projectId, category: { in: ["BUDGET", "FINANCE", "EXPENSE"] } },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const documents: ProjectDocument[] = [];
  type RecordInput = Omit<
    ProjectDocument,
    "projectId" | "kind" | "filename" | "href" | "mimeType" | "size" | "revision" | "by" | "description" | "fields" | "manage" | "printLinks"
  > &
    Partial<Pick<ProjectDocument, "revision" | "by" | "description" | "fields" | "printLinks">>;

  const add = (d: RecordInput) => {
    const row: ProjectDocument = {
      projectId,
      kind: "record",
      filename: null,
      href: null,
      mimeType: null,
      size: null,
      revision: null,
      by: null,
      description: null,
      fields: [],
      manage: null,
      ...d,
    };
    documents.push(row);
    return row;
  };

  const attachments: {
    parent: ProjectDocument;
    source: string;
    name: string | null;
    size?: number;
    id?: string;
    mimeType?: string | null;
    target: DocumentFileTarget;
  }[] = [];

  const attach = (parent: ProjectDocument, values: unknown, target: Pick<DocumentFileTarget, "type" | "id">) =>
    attachmentReferences(values).forEach((file) =>
      attachments.push({ parent, ...file, target: { ...target, source: file.source } })
    );

  // Project Charter, Baseline Plan, Progress Reports, Handover & Finance live system docs
  if (project) {
    const pmMember = project.members.find((m) => m.roleInProject === "PM") ?? project.members[0] ?? null;
    let totalWeight = 0;
    let weightedDone = 0;
    let weightedQc = 0;
    let totalTasks = 0;
    let doneTasks = 0;
    let qcTasks = 0;
    for (const wp of project.workPackages) {
      const w = Math.max(0, Number(wp.weight)) || 1;
      const sum = summarizeInstallationTasks(wp.tasks);
      totalWeight += w;
      weightedDone += sum.donePct * w;
      weightedQc += sum.qcPct * w;
      totalTasks += sum.total;
      doneTasks += sum.done;
      qcTasks += sum.qc;
    }
    const overallDonePct = totalWeight > 0 ? Math.round(weightedDone / totalWeight) : 0;
    const overallQcPct = totalWeight > 0 ? Math.round(weightedQc / totalWeight) : 0;

    add({
      id: "sys-charter",
      category: "general",
      folder: "เอกสารเปิดโครงการ",
      title: "ใบสรุปเปิดโครงการและแต่งตั้งทีมงาน",
      reference: project.code,
      date: iso(project.updatedAt),
      by: pmMember?.user.name ?? null,
      status: project.status === "ACTIVE" || project.status === "COMPLETED" ? "APPROVED" : project.status,
      description: `${project.name} (${workTypeLabel[project.workType] || project.workType})`,
      fields: [
        { label: "ผู้ว่าจ้าง", value: project.clientName },
        { label: "เลขที่สัญญา / PO", value: project.contractNo || contracts[0]?.contractNo || "ยังไม่ระบุ" },
        { label: "สถานะโครงการ", value: projectStatusLabel[project.status] || project.status },
        { label: "ชุดงาน / สมาชิกทีม", value: `${project.workPackages.length} ชุดงาน · ${project.members.length} คน` },
      ],
      printLinks: [
        { docCode: "DOC-PRJ-01", label: "ใบสรุปเปิดโครงการและทีมงาน", href: printHref("charter") },
      ],
    });

    if (totalTasks > 0) {
      add({
        id: "sys-baseline-plan",
        category: "general",
        folder: "แผนงานหลักโครงการ",
        title: "แผนงานติดตั้งหลักและตารางน้ำหนักความก้าวหน้า",
        reference: project.code,
        date: iso(project.updatedAt),
        by: pmMember?.user.name ?? null,
        status: "APPROVED",
        description: `แผนงาน WBS ${project.workPackages.length} ชุดงาน · ${totalTasks} ขั้นตอนติดตั้ง`,
        fields: [
          { label: "จำนวนชุดงาน", value: `${project.workPackages.length} ชุดงาน` },
          { label: "ขั้นตอนติดตั้งทั้งหมด", value: `${totalTasks} ขั้นตอน` },
          { label: "ดำเนินการแล้ว / ผ่าน QC", value: `${doneTasks} / ${qcTasks} ขั้นตอน` },
        ],
        printLinks: [
          { docCode: "DOC-PLN-01", label: "แผนงานติดตั้งหลัก (Baseline)", href: printHref("baseline-plan") },
        ],
      });
    }

    add({
      id: "sys-owner-progress",
      category: "reports",
      folder: "รายงานความก้าวหน้าโครงการ",
      title: "รายงานความก้าวหน้าเผยแพร่ลูกค้า",
      reference: `RPT-OWN-${project.code}`,
      date: iso(project.updatedAt),
      by: pmMember?.user.name ?? null,
      status: "PUBLISHED",
      description: "สรุปผลงานเฉพาะส่วนที่ผ่านการตรวจรับรองคุณภาพ (QC Verified) และภาพถ่ายหน้างาน",
      fields: [
        { label: "ความก้าวหน้าผ่าน QC", value: `${overallQcPct}%` },
        { label: "ชุดงานที่ติดตาม", value: `${project.workPackages.length} ชุดงาน` },
      ],
      printLinks: [
        { docCode: "DOC-RPT-02", label: "รายงานความก้าวหน้าลูกค้า", href: printHref("owner-progress") },
      ],
    });

    if (canViewBudget) {
      add({
        id: "sys-internal-progress",
        category: "reports",
        folder: "รายงานผู้บริหารภายใน",
        title: "รายงานสรุปความก้าวหน้าโครงการ (ฉบับภายใน)",
        reference: `RPT-INT-${project.code}`,
        date: iso(project.updatedAt),
        by: pmMember?.user.name ?? null,
        status: "RECORDED",
        description: "สรุป % ทำแล้วเทียบ % ผ่าน QC สถานะงบประมาณ ต้นทุน และข้อบกพร่อง NCR (ลับเฉพาะภายใน)",
        fields: [
          { label: "ทำแล้ว (Done) / ผ่าน QC", value: `${overallDonePct}% / ${overallQcPct}%` },
          { label: "NCR ค้างปิด", value: `${ncrs.filter((n) => n.status !== "CLOSED").length} รายการ` },
        ],
        printLinks: [
          { docCode: "DOC-RPT-01", label: "รายงานความก้าวหน้า (ฉบับภายใน)", href: printHref("internal-progress") },
        ],
      });
    }

    if (handoverItems.length > 0) {
      const passedHandover = handoverItems.filter((h) => h.status === "PASSED" || h.status === "COMPLETED").length;
      const handoverLinks: ProjectDocumentPrintLink[] = [
        { docCode: "DOC-HND-01", label: "ใบตรวจงานสุดท้าย / Punch List", href: printHref("final-punch-list") },
        { docCode: "DOC-HND-03", label: "ใบส่งมอบและตรวจรับงาน", href: printHref("handover-certificate") },
        { docCode: "DOC-HND-02", label: "สารบัญแฟ้ม Dossier", href: printHref("handover-dossier") },
      ];
      if (canViewBudget) {
        handoverLinks.push({
          docCode: "DOC-CLS-01",
          label: "สรุปปิดโครงการ (ภายใน)",
          href: printHref("project-closeout"),
        });
      }
      add({
        id: "sys-handover",
        category: "reports",
        folder: "เอกสารส่งมอบและปิดโครงการ",
        title: "ชุดเอกสารส่งมอบงานและรายการเก็บงาน (Punch List)",
        reference: `HND-${project.code}`,
        date: iso(handoverItems[0].updatedAt),
        by: pmMember?.user.name ?? null,
        status: passedHandover === handoverItems.length ? "COMPLETED" : "IN_PROGRESS",
        description: `รายการตรวจความพร้อมส่งมอบ ${handoverItems.length} หัวข้อ (ผ่านแล้ว ${passedHandover} หัวข้อ)`,
        fields: handoverItems.slice(0, 4).map((h) => ({ label: h.title, value: h.statusLabel })),
        printLinks: handoverLinks,
      });
    }

    const scopedBudgets = budgetsRaw.filter((b) => budgetBelongsToProject(b));
    if (canViewBudget && scopedBudgets.length > 0) {
      const totalBudgetThb = scopedBudgets.reduce((s, b) => s + financeMinorUnits(b.budgetAmount, 1_000_000), 0) / 100;
      const totalActualThb = scopedBudgets.reduce((s, b) => s + financeMinorUnits(b.actualCost, 1_000_000), 0) / 100;
      add({
        id: "sys-baseline-budget",
        category: "contracts",
        folder: "งบประมาณและต้นทุนโครงการ",
        title: "ใบขออนุมัติงบประมาณฐานโครงการ",
        reference: `BUD-${project.code}`,
        date: iso(scopedBudgets[0].updatedAt),
        by: pmMember?.user.name ?? null,
        status: "APPROVED",
        description: `งบประมาณฐาน ${scopedBudgets.length} หมวดงาน (ลับเฉพาะภายในองค์กร)`,
        fields: [
          { label: "งบประมาณฐานรวม", value: amount(totalBudgetThb) },
          { label: "ต้นทุนเกิดจริงสะสม", value: amount(totalActualThb) },
        ],
        printLinks: [
          { docCode: "DOC-FIN-01", label: "งบประมาณฐานโครงการ", href: printHref("baseline-budget") },
          { docCode: "DOC-FIN-02", label: "ขออนุมัติค่าใช้จ่าย", href: printHref("expense-approval") },
        ],
      });
    }

    if (canViewBudget) {
      for (const task of budgetApprovals) {
        const details =
          task.details && typeof task.details === "object" && !Array.isArray(task.details)
            ? (task.details as Record<string, unknown>)
            : {};
        add({
          id: `approval-budget-${task.id}`,
          category: "contracts",
          folder: "คำขอปรับงบ / VO",
          title: "คำขอปรับงบประมาณ / งานเพิ่ม-ลด (VO)",
          reference: task.requestCode,
          date: iso(task.updatedAt),
          by: task.requestedBy,
          status: task.status,
          description: typeof details.summary === "string" ? details.summary : task.title,
          fields: [
            { label: "ชุดงาน / อ้างอิง", value: task.packageCode || task.bomRef || "—" },
            { label: "ผู้พิจารณา", value: task.assignedRole },
          ],
          printLinks: [
            {
              docCode: "DOC-FIN-05",
              label: "ใบขอเปลี่ยนแปลงงบ / VO",
              href: printHref("budget-variation", `?refId=${encodeURIComponent(task.id)}`),
            },
          ],
        });
      }
    }
  }

  for (const d of drawings) {
    add({
      id: `drawing-${d.id}`,
      category: "drawings",
      folder: "แบบก่อสร้างและรายการ BOM",
      title: "แบบก่อสร้างและรายการถอดวัสดุ (BOM)",
      reference: d.title ? `${d.code} · ${d.title}` : d.code,
      revision: d.revision,
      date: iso(d.updatedAt),
      by: d.approvedBy,
      status: d.status,
      description: d.notes,
      fields: d.bomItems.map((b) => ({
        label: `${b.itemCode} · ${b.name}`,
        value: `${Number(b.quantity)} ${b.unit}${b.spec ? ` · ${b.spec}` : ""}`,
      })),
      printLinks: [
        {
          docCode: "DOC-ENG-01",
          label: "ใบนำส่งแบบและ BOM",
          href: printHref("drawing-bom", `?drawingId=${encodeURIComponent(d.id)}`),
        },
      ],
    });
  }

  for (const c of contracts) {
    add({
      id: `contract-${c.id}`,
      category: "contracts",
      folder: "สัญญาโครงการ",
      title: "สัญญาจ้างและมูลค่าโครงการ",
      reference: c.contractNo,
      revision: String(c.revision),
      date: iso(c.updatedAt),
      status: "RECORDED",
      description: c.notes,
      fields: [
        { label: "มูลค่าสัญญา", value: amount(c.baseValue, c.currency) },
        { label: "งานเพิ่ม / ลด", value: amount(c.variationTotal, c.currency) },
        { label: "วันที่ลงนาม", value: c.signedDate ? c.signedDate.toLocaleDateString("th-TH") : "ยังไม่ระบุ" },
      ],
      printLinks: [
        { docCode: "DOC-BIL-01", label: "ใบสรุปงวดตามสัญญา", href: printHref("progress-billing") },
        { docCode: "DOC-BIL-02", label: "หลักฐานรับชำระเงิน", href: printHref("payment-confirmation") },
      ],
    });
    for (const p of c.billingPeriods) {
      add({
        id: `billing-${p.id}`,
        category: "contracts",
        folder: "งวดเรียกเก็บลูกค้า",
        title: "ใบแจ้งหนี้ / คำขอวางบิลตามงวดงาน",
        reference: `งวดที่ ${p.periodNo} · ${c.contractNo}`,
        date: iso(p.updatedAt),
        status: p.status,
        fields: [
          { label: "ยอดสุทธิ", value: amount(p.netAmount, c.currency) },
          { label: "ครบกำหนดชำระ", value: p.dueDate?.toLocaleDateString("th-TH") || "ยังไม่ระบุ" },
        ],
        printLinks: [
          {
            docCode: "DOC-BIL-01",
            label: "ใบแจ้งหนี้งวดงาน",
            href: printHref("progress-billing", `?refId=${encodeURIComponent(p.id)}`),
          },
        ],
      });
      for (const pay of p.payments) {
        add({
          id: `payment-${pay.id}`,
          category: "contracts",
          folder: "หลักฐานรับชำระ",
          title: "หลักฐานการรับชำระเงินและใบเสร็จ",
          reference: `งวดที่ ${p.periodNo} · ${pay.reference || c.contractNo}`,
          date: iso(pay.paidAt),
          status: "RECORDED",
          description: pay.notes,
          fields: [{ label: "ยอดรับชำระ", value: amount(pay.amount, c.currency) }],
          printLinks: [
            {
              docCode: "DOC-BIL-02",
              label: "หลักฐานรับชำระเงิน",
              href: printHref("payment-confirmation", `?refId=${encodeURIComponent(pay.id)}`),
            },
          ],
        });
      }
    }
  }

  for (const r of requests) {
    const row = add({
      id: `material-${r.id}`,
      category: "materials",
      folder: "คำขอวัสดุและยืนยันคลัง",
      title: "ใบขอเบิกวัสดุหน้างาน / ยืนยันคลัง",
      reference: r.requestNo,
      revision: r.drawingRev,
      date: iso(r.updatedAt),
      by: r.confirmedBy,
      status: r.status,
      description: r.notes,
      fields: r.items.map((i) => ({
        label: `${i.itemCode} · ${i.description}`,
        value: `${Number(i.quantity)} ${i.unit}`,
      })),
      printLinks: [
        {
          docCode: "DOC-MAT-01",
          label: "ใบขอเบิกวัสดุ (MR)",
          href: printHref("material-request", `?refId=${encodeURIComponent(r.id)}`),
        },
        {
          docCode: "DOC-MAT-03",
          label: "ใบยืนยันคลังภายนอก",
          href: printHref("warehouse-confirm", `?refId=${encodeURIComponent(r.id)}`),
        },
      ],
    });
    if (r.responseFileUrl) attach(row, [r.responseFileUrl], { type: "material-response", id: r.id });
  }

  for (const o of orders) {
    add({
      id: `production-${o.id}`,
      category: "materials",
      folder: "ใบสั่งผลิต",
      title: "ใบสั่งผลิต / จัดเตรียมวัสดุ",
      reference: o.orderNo,
      date: iso(o.updatedAt),
      status: o.status,
      description: o.notes,
      fields: [{ label: "รายการผลิต", value: `${o.itemName} · ${Number(o.quantity)} ${o.unit}` }],
      printLinks: [
        {
          docCode: "DOC-PRD-01",
          label: "ใบสั่งผลิต (PRD)",
          href: printHref("production-order", `?refId=${encodeURIComponent(o.id)}`),
        },
        {
          docCode: "DOC-PRD-02",
          label: "ทะเบียน QC โรงงาน / Mill Cert",
          href: printHref("factory-qc-cert"),
        },
      ],
    });
  }

  for (const t of trips) {
    add({
      id: `transport-${t.id}`,
      category: "transport",
      folder: "เที่ยวขนส่งและใบส่งของ",
      title: "ใบส่งของและบันทึกการขนส่ง",
      reference: [t.deliveryNoteNo || t.tripNo, t.cargoDescription].filter(Boolean).join(" · "),
      date: iso(t.updatedAt),
      by: t.driverName,
      status: t.status,
      fields: [
        { label: "เที่ยวรถ", value: t.tripNo },
        { label: "รายการขนส่ง", value: `${Number(t.cargoQty || 0)} ${t.unit || ""}` },
        { label: "ปลายทาง", value: t.destination || "ยังไม่ระบุ" },
      ],
      printLinks: [
        {
          docCode: "DOC-TRN-02",
          label: "ใบส่งของ (DN)",
          href: printHref("delivery-note", `?refId=${encodeURIComponent(t.id)}`),
        },
        {
          docCode: "DOC-TRN-01",
          label: "ใบสั่งงานเที่ยวรถ",
          href: printHref("trip-dispatch", `?refId=${encodeURIComponent(t.id)}`),
        },
      ],
    });
    if (t.receiving) {
      const r = t.receiving;
      const row = add({
        id: `receiving-${r.id}`,
        category: "transport",
        folder: "ใบตรวจรับปลายทาง",
        title: "ใบตรวจรับวัสดุปลายทางหน้างาน",
        reference: t.tripNo,
        date: iso(r.receivedAt),
        by: r.receivedBy,
        status: r.status,
        description: r.damageNotes || r.notes,
        fields: [
          { label: "รับดี", value: `${Number(r.goodQty)} ${t.unit || ""}` },
          { label: "เสียหาย / ขาด", value: `${Number(r.badQty)} / ${Number(r.missingQty)}` },
        ],
        printLinks: [
          {
            docCode: "DOC-TRN-03",
            label: "ใบตรวจรับหน้างาน (MRR)",
            href: printHref("receiving-mrr", `?refId=${encodeURIComponent(t.id)}`),
          },
          {
            docCode: "DOC-TRN-04",
            label: "รายงานเสียหาย / ขาดส่ง",
            href: printHref("transport-damage", `?refId=${encodeURIComponent(t.id)}`),
          },
        ],
      });
      attach(row, r.attachedFiles, { type: "receiving-file", id: r.id });
    }
  }

  for (const l of logs) {
    const row = add({
      id: `daily-${l.id}`,
      category: "installation",
      folder: "บันทึกงานประจำวัน",
      title: "บันทึกการทำงานประจำวัน",
      reference: [l.activity, l.location].filter(Boolean).join(" · ") || "บันทึกประจำวัน",
      date: iso(l.logDate),
      by: l.createdBy?.name,
      status: l.status,
      description: l.description,
      fields: [
        { label: "ปริมาณงาน", value: l.quantity === null ? "ยังไม่ระบุ" : `${Number(l.quantity)} ${l.unit || ""}` },
        { label: "สิ่งที่ต้องติดตาม", value: l.issues || "ไม่มีบันทึก" },
      ],
      printLinks: [
        {
          docCode: "DOC-OPS-01",
          label: "บันทึกการทำงานประจำวัน",
          href: printHref("daily-site-log", `?refId=${encodeURIComponent(l.id)}`),
        },
      ],
    });
    attach(row, l.photos, { type: "daily-photo", id: l.id });
  }

  for (const i of inspections) {
    const row = add({
      id: `qc-${i.id}`,
      category: "qc",
      folder: "ใบตรวจคุณภาพ IR",
      title: "ใบขอเข้าตรวจงานและเช็กลิสต์คุณภาพ (IR)",
      reference: [i.inspectionNo, i.scope].filter(Boolean).join(" · "),
      date: iso(i.updatedAt),
      by: i.inspector,
      status: i.status,
      description: i.notes,
      fields: [
        { label: "แบบอ้างอิง", value: i.drawingRef || "ยังไม่ระบุ" },
        { label: "NCR อ้างอิง", value: i.ncrCode || "ไม่มีบันทึก" },
      ],
      printLinks: [
        {
          docCode: "DOC-QC-01",
          label: "ใบตรวจคุณภาพ (IR)",
          href: printHref("qc-inspection", `?refId=${encodeURIComponent(i.id)}`),
        },
      ],
    });
    attach(row, i.photos, { type: "qc-photo", id: i.id });
  }

  for (const g of gates) {
    add({
      id: `gate-${g.id}`,
      category: "qc",
      folder: "บันทึกจุดอนุมัติ AP",
      title: "บันทึกการอนุมัติจุดตรวจสอบสำคัญ (Hold Point)",
      reference: g.title ? `${g.gateCode} · ${g.title}` : g.gateCode,
      date: iso(g.updatedAt),
      by: g.approver,
      status: g.status,
      description: g.notes,
      fields: [
        { label: "ดำเนินการต่อเมื่ออนุมัติ", value: g.unlockedAction },
        { label: "ผลทดสอบ", value: g.testResult || "ยังไม่ระบุ" },
      ],
      printLinks: [
        {
          docCode: "DOC-QC-02",
          label: "ใบรับรองจุดอนุมัติ (AP)",
          href: printHref("approval-gate", `?refId=${encodeURIComponent(g.id)}`),
        },
      ],
    });
  }

  for (const n of ncrs) {
    add({
      id: `ncr-${n.id}`,
      category: "ncr",
      folder: "รายการข้อบกพร่อง",
      title: "รายงานสิ่งไม่เป็นไปตามข้อกำหนด (NCR)",
      reference: n.description ? `${n.code} · ${n.description}` : n.code,
      date: iso(n.updatedAt),
      by: n.assignedTo,
      status: n.status,
      fields: [
        { label: "แนวทางแก้ไข", value: n.correctiveAction || "ยังไม่ระบุ" },
        { label: "ผลตรวจการแก้ไข", value: n.verificationNotes || "ยังไม่ระบุ" },
      ],
      printLinks: [
        {
          docCode: "DOC-NCR-01",
          label: "รายงานข้อบกพร่อง (NCR)",
          href: printHref("ncr-report", `?refId=${encodeURIComponent(n.id)}`),
        },
      ],
    });
  }

  for (const r of reports) {
    const links: ProjectDocumentPrintLink[] = [
      { docCode: "DOC-RPT-02", label: "รายงานความก้าวหน้าลูกค้า", href: printHref("owner-progress") },
    ];
    if (canViewBudget) {
      links.push({
        docCode: "DOC-RPT-01",
        label: "รายงานความก้าวหน้า (ภายใน)",
        href: printHref("internal-progress"),
      });
    }
    add({
      id: `report-${r.id}`,
      category: "reports",
      folder: "รายงานเผยแพร่",
      title: r.title,
      reference: "รายงานเผยแพร่",
      date: iso(r.publishedAt),
      by: r.publishedBy,
      status: "PUBLISHED",
      fields: documentDataFields(r.snapshot),
      printLinks: links,
    });
  }

  for (const w of workflows) {
    add({
      id: `workflow-${w.id}`,
      category: workflowCategory[w.kind] || "general",
      folder: "เอกสารขั้นตอนงาน",
      title: w.notes || `บันทึก${documentCategories.find((c) => c.id === workflowCategory[w.kind])?.name || "ขั้นตอนงาน"}`,
      reference: workflowNames[w.kind] || "เอกสารขั้นตอนงาน",
      date: iso(w.updatedAt),
      by: w.createdBy.name,
      status: w.status,
      description: w.notes,
      fields: documentDataFields(w.data),
    });
  }

  for (const f of files) {
    if ((f.record && f.record.projectId !== projectId) || (f.dailyLog && f.dailyLog.projectId !== projectId)) {
      continue;
    }
    const category =
      f.title !== null
        ? f.category
        : f.record
          ? workflowCategory[f.record.kind] || "general"
          : f.dailyLogId
            ? "installation"
            : "general";
    const folder = f.title !== null ? f.folder : "ไฟล์แนบโครงการ";
    const hasCustomTitle = Boolean(
      f.title && f.title.trim() && f.title.trim() !== f.filename.trim()
    );
    const parent: ProjectDocument = {
      id: `evidence-${f.id}`,
      projectId,
      category,
      folder,
      title: hasCustomTitle
        ? f.title!.trim()
        : standardAttachmentTitle(
            f.filename,
            f.mimeType,
            category,
            folder,
            null,
            f.record?.kind || (f.dailyLogId ? "daily" : null)
          ),
      reference:
        f.reference && f.reference.trim() && f.reference.trim() !== f.filename.trim()
          ? `${f.reference.trim()} · ${f.filename}`
          : f.filename,
      revision: f.revision,
      date: iso(f.title !== null ? f.updatedAt : f.createdAt),
      by: f.createdBy.name,
      status: f.record?.status || "RECORDED",
      kind: "file",
      filename: f.filename,
      href: null,
      mimeType: f.mimeType,
      size: f.sizeBytes,
      manage: null,
      description: f.description,
      fields: [],
    };
    attachments.unshift({
      parent,
      source: f.storagePath,
      name: f.filename,
      size: f.sizeBytes,
      id: parent.id,
      mimeType: f.mimeType,
      target: { type: "evidence", id: f.id, source: f.storagePath, version: iso(f.updatedAt) },
    });
  }

  const evidenceIds = new Set(files.map((f) => f.id));
  const seen = new Set<string>();
  for (const [index, a] of attachments.entries()) {
    const apiMatch = /^\/api\/projects\/[^/]+\/documents\/([^/?#]+)/.exec(a.source);
    if (apiMatch && evidenceIds.has(decodeURIComponent(apiMatch[1]))) {
      continue;
    }
    const key = `${a.parent.id}:${a.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const filename = a.name || a.source.split(/[?#]/)[0].split("/").pop() || "ไฟล์แนบ";
    const resolvedHref = a.source.startsWith("managed:")
      ? (await managedDocumentExists(a.source))
        ? `/api/projects/${encPid}/documents/${encodeURIComponent(a.target.id)}`
        : null
      : await documentFileLink(a.source);

    const inheritedPrintLinks =
      !a.id && !resolvedHref ? resolveAttachmentPrintLinks(filename, a.parent, encPid) : a.parent.printLinks;

    documents.push({
      ...a.parent,
      id: a.id || `attachment-${a.parent.id}-${index}`,
      kind: "file",
      title: a.id
        ? a.parent.title
        : standardAttachmentTitle(
            filename,
            a.mimeType ?? a.parent.mimeType ?? null,
            a.parent.category,
            a.parent.folder,
            a.target?.type || null
          ),
      filename,
      mimeType: a.mimeType ?? a.parent.mimeType ?? null,
      manage: a.target,
      href: resolvedHref,
      size: a.size ?? null,
      reference: a.id
        ? a.parent.reference
        : [a.parent.reference, filename].filter(Boolean).join(" · "),
      fields: [{ label: "เอกสารอ้างอิง", value: a.parent.title }],
      description: a.id ? a.parent.description : null,
      printLinks: inheritedPrintLinks,
    });
  }

  return {
    canManage,
    canViewBudget,
    projectId,
    categories: documentCategories,
    documents: documents.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)),
  };
}

export type ProjectDocumentsData = Awaited<ReturnType<typeof getProjectDocuments>>;
