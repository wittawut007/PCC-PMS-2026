import { prisma } from "@/lib/prisma";
import { documentAccess } from "@/lib/document-files";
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

export interface Group3TimelineItem {
  title: string;
  at: string;
  by: string;
  done: boolean;
}

export interface Group3CargoLineItem {
  itemCode: string;
  description: string;
  spec: string | null;
  quantity: number;
  unit: string;
  deliveryNoteNo: string;
  packageRef: string;
}

export interface Group3ReceivingSummary {
  id: string;
  receivedAtText: string;
  receivedAtShortText: string;
  receivedBy: string;
  deliveredQty: number;
  actualQty: number;
  goodQty: number;
  badQty: number;
  missingQty: number;
  damageNotes: string | null;
  notes: string | null;
  status: string;
  statusLabel: string;
}

export interface Group3TripRow {
  id: string;
  tripNo: string;
  status: string;
  statusLabel: string;
  packageId: string | null;
  packageCode: string;
  packageName: string;
  packageZone: string;
  requestId: string | null;
  requestNo: string | null;
  warehouseRef: string | null;
  warehouseName: string | null;
  driverName: string;
  driverPhone: string | null;
  plateNo: string;
  origin: string;
  destination: string;
  deliveryNoteNo: string;
  cargoDescription: string;
  cargoQty: number;
  unit: string;
  scheduledAtText: string;
  scheduledShortText: string;
  departedAtText: string;
  arrivedAtText: string;
  deliveredAtText: string;
  notes: string | null;
  timeline: Group3TimelineItem[];
  cargoItems: Group3CargoLineItem[];
  receiving: Group3ReceivingSummary | null;
  attachments: PccPhotoEvidenceItem[];
}

export interface Group3LinkedProductionRow {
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
  notes: string | null;
}

export interface Group3LinkedNcrRow {
  id: string;
  code: string;
  description: string;
  severity: string;
  status: string;
  referenceDoc: string | null;
  location: string | null;
}

export interface Group3DocumentData {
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
  trips: Group3TripRow[];
  selectedTripId: string | null;
  linkedProductionOrders: Group3LinkedProductionRow[];
  linkedNcrs: Group3LinkedNcrRow[];
  printedAtText: string;
}

const TRIP_STATUS_LABEL: Record<string, string> = {
  SCHEDULED: "วางแผน / รอปล่อยรถ",
  LOADING: "กำลังโหลดสินค้า",
  IN_TRANSIT: "กำลังขนส่ง",
  ARRIVED: "ถึงหน้างาน (รอปิดรับ)",
  COMPLETED: "ส่งมอบและตรวจรับเสร็จ",
  CANCELLED: "ยกเลิกเที่ยวรถ",
};

const RECEIVING_STATUS_LABEL: Record<string, string> = {
  COMPLETE: "ตรวจรับครบสมบูรณ์",
  COMPLETED: "ตรวจรับครบสมบูรณ์",
  CONFIRMED: "ยืนยันผลตรวจรับแล้ว",
  PARTIAL: "รับบางส่วน / พบชำรุด-ขาด",
  PENDING: "รอตรวจรับปลายทาง",
};

const PRODUCTION_STATUS_LABEL: Record<string, string> = {
  PENDING: "รอผลิต / รอยืนยันคิว",
  PRODUCING: "กำลังผลิต",
  READY: "ผลิตเสร็จพร้อมส่ง",
  CANCELLED: "ยกเลิก",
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
    responsibility: "อนุมัติแผนจัดส่ง ทบทวนผลเสียหาย และอนุมัติส่งทดแทน",
  },
  {
    roleCode: "ENGINEER",
    roleTitle: "วิศวกรโครงการ (Project Engineer)",
    defaultDepartment: "ฝ่ายวิศวกรรมและออกแบบ",
    responsibility: "ตรวจสอบสเปกวัสดุและความพร้อมลำดับติดตั้งหน้างาน",
  },
  {
    roleCode: "SITE_ENGINEER",
    roleTitle: "วิศวกรหน้างาน (Site Engineer)",
    defaultDepartment: "ฝ่ายปฏิบัติการหน้างาน",
    responsibility: "ประสานพื้นที่ลงของ ตรวจนับจำนวน และลงนามรับวัสดุ (MRR)",
  },
  {
    roleCode: "QC_INSPECTOR",
    roleTitle: "วิศวกร QA/QC",
    defaultDepartment: "ฝ่ายประกันคุณภาพ (QA/QC)",
    responsibility: "ตรวจสอบสภาพชิ้นส่วน กักกันวัสดุชำรุด และประเมินผลเคลม",
  },
  {
    roleCode: "WAREHOUSE",
    roleTitle: "ผู้ประสานวัสดุ / คลังสินค้า",
    defaultDepartment: "ฝ่ายคลังสินค้าและจัดซื้อ",
    responsibility: "เตรียมสินค้า ปล่อยรถ ออกใบส่งของ และประสานงานทดแทน",
  },
  {
    roleCode: "TRANSPORT",
    roleTitle: "เจ้าหน้าที่ขนส่ง (Transport / Driver)",
    defaultDepartment: "ฝ่ายขนส่งและโลจิสติกส์",
    responsibility: "ขับรถขนส่ง รักษาสภาพสินค้าระหว่างทาง และส่งมอบตาม DN",
  },
];

function parseTripTimeline(raw: unknown): Group3TimelineItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    if (!title) return [];
    const at = typeof obj.at === "string" ? obj.at.trim() : "—";
    const by = typeof obj.by === "string" ? obj.by.trim() : "ผู้รับผิดชอบ";
    const done = Boolean(obj.done);
    return [{ title, at, by, done }];
  });
}

function isImageFilename(name: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(name.trim());
}

function friendlyAttachmentTitle(filename: string, index: number): string {
  const lower = filename.toLowerCase();
  if (lower.includes("dn-") || lower.includes("delivery")) {
    return `สำเนาใบส่งของ (${filename})`;
  }
  if (lower.includes("damage") || lower.includes("ncr")) {
    return `ภาพถ่ายความเสียหาย / จุดกักกัน #${index + 1}`;
  }
  if (isImageFilename(filename)) {
    return `ภาพถ่ายประกอบการตรวจรับ (${filename})`;
  }
  return `เอกสารแนบ (${filename})`;
}

export async function getGroup3DocumentData(
  projectIdOrCode: string,
  userId: string,
  userRole?: string | null,
  options?: { refId?: string }
): Promise<Group3DocumentData | null> {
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
        orderBy: { updatedAt: "desc" },
        include: {
          bomItems: {
            orderBy: { itemCode: "asc" },
            select: {
              itemCode: true,
              name: true,
              spec: true,
              unit: true,
            },
          },
        },
      },
      transportTrips: {
        orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
        include: {
          workPackage: {
            select: { id: true, code: true, name: true, zone: true },
          },
          request: {
            select: {
              id: true,
              requestNo: true,
              externalRef: true,
              warehouseName: true,
              items: {
                orderBy: { itemCode: "asc" },
                include: {
                  bomItem: { select: { spec: true } },
                },
              },
            },
          },
          receiving: true,
        },
      },
      productionOrders: {
        orderBy: [{ updatedAt: "desc" }, { orderNo: "asc" }],
      },
      ncrRecords: {
        orderBy: { updatedAt: "desc" },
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
      trips: [],
      selectedTripId: null,
      linkedProductionOrders: [],
      linkedNcrs: [],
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

  // Gather BOM items to enrich cargo codes/specs when trip has no linked request item
  const allBomItems = project.drawings.flatMap((d) => d.bomItems);

  // Filter transport-related evidence files
  const transportEvidenceFiles = project.evidenceFiles.filter(
    (f) =>
      f.category === "transport" ||
      f.record?.kind === "TRANSPORT_TRIP" ||
      f.record?.kind === "RECEIVING"
  );

  const evidenceLinkByFilename = new Map<string, string | null>();
  await Promise.all(
    transportEvidenceFiles.map(async (f) => {
      const link = await documentFileLink(f.storagePath);
      evidenceLinkByFilename.set(f.filename, link);
    })
  );

  const trips: Group3TripRow[] = await Promise.all(
    project.transportTrips.map(async (t) => {
      const cargoQty = Number(t.cargoQty ?? 0);
      const unit = t.unit || "หน่วย";
      const dnNo = t.deliveryNoteNo || t.tripNo;
      const pkgRef = t.workPackage
        ? `${t.workPackage.code} · ${t.workPackage.zone}`
        : t.destination || "หน้างาน";
      const descText = (t.cargoDescription || "").trim();

      // Match single cargo item accurately without inflating with unrelated MR items
      const requestItems = t.request?.items ?? [];
      let matchedReqItem =
        requestItems.find(
          (item) =>
            descText.includes(item.itemCode) ||
            descText.includes(item.description.split(" ")[0] || "")
        ) ?? null;
      if (!matchedReqItem && requestItems.length === 1) {
        matchedReqItem = requestItems[0];
      }
      if (!matchedReqItem && cargoQty > 0) {
        matchedReqItem =
          requestItems.find((item) => Number(item.quantity) === cargoQty) ?? null;
      }

      const matchedBom =
        !matchedReqItem && descText
          ? allBomItems.find(
              (b) =>
                descText.includes(b.itemCode) ||
                descText.includes(b.name.split(" ")[0] || "")
            ) ?? null
          : null;

      const cargoItems: Group3CargoLineItem[] = [
        {
          itemCode:
            matchedReqItem?.itemCode ||
            matchedBom?.itemCode ||
            t.deliveryNoteNo ||
            t.tripNo,
          description:
            descText ||
            matchedReqItem?.description ||
            matchedBom?.name ||
            "รายการจัดส่งวัสดุตามเที่ยวรถ",
          spec: matchedReqItem?.bomItem?.spec || matchedBom?.spec || null,
          quantity: cargoQty,
          unit: matchedReqItem?.unit || unit,
          deliveryNoteNo: dnNo,
          packageRef: pkgRef,
        },
      ];

      // Build photo & file attachments for this trip
      const attachments: PccPhotoEvidenceItem[] = [];
      const seenNames = new Set<string>();

      if (t.receiving) {
        const refs = attachmentReferences(t.receiving.attachedFiles);
        for (let i = 0; i < refs.length; i++) {
          const ref = refs[i];
          const fname = ref.name || ref.source.split("/").pop() || ref.source;
          if (!fname || seenNames.has(fname)) continue;
          seenNames.add(fname);
          const resolvedUrl =
            (await documentFileLink(ref.source)) ??
            evidenceLinkByFilename.get(fname) ??
            null;
          attachments.push({
            id: `${t.id}-att-${i}`,
            title: friendlyAttachmentTitle(fname, i),
            filename: fname,
            url: resolvedUrl,
            isImage: Boolean(resolvedUrl && isImageFilename(fname)),
            caption: t.receiving.receivedBy || "ผู้ตรวจรับหน้างาน",
            meta: formatThaiShortDate(t.receiving.receivedAt),
          });
        }
      }

      for (const ef of transportEvidenceFiles) {
        const refMatch =
          !ef.reference ||
          ef.reference.includes(t.tripNo) ||
          (t.deliveryNoteNo && ef.reference.includes(t.deliveryNoteNo)) ||
          (t.receiving && ef.reference.includes(t.receiving.id));
        if (!refMatch || seenNames.has(ef.filename)) continue;
        seenNames.add(ef.filename);
        const resolvedUrl = evidenceLinkByFilename.get(ef.filename) ?? null;
        attachments.push({
          id: ef.id,
          title: ef.title || ef.filename,
          filename: ef.filename,
          url: resolvedUrl,
          isImage: Boolean(
            resolvedUrl &&
              (ef.mimeType.startsWith("image/") || isImageFilename(ef.filename))
          ),
          caption: ef.createdBy.name,
          meta: formatThaiShortDate(ef.createdAt),
        });
      }

      const timeline = parseTripTimeline(t.timeline);

      return {
        id: t.id,
        tripNo: t.tripNo,
        status: t.status,
        statusLabel: TRIP_STATUS_LABEL[t.status] || t.status,
        packageId: t.packageId,
        packageCode: t.workPackage?.code || "WP-GEN",
        packageName: t.workPackage?.name || "ชุดงานหลักโครงการ",
        packageZone: t.workPackage?.zone || t.destination || "หน้างาน",
        requestId: t.requestId,
        requestNo: t.request?.requestNo || null,
        warehouseRef: t.request?.externalRef || null,
        warehouseName: t.request?.warehouseName || t.origin || "คลังภายนอก",
        driverName: t.driverName || "รอยืนยันพนักงานขับรถ",
        driverPhone: t.driverPhone,
        plateNo: t.plateNo || "รอยืนยันทะเบียนรถ",
        origin: t.origin || "คลังภายนอก",
        destination: t.destination || "หน้างานโครงการ",
        deliveryNoteNo: dnNo,
        cargoDescription: descText || "วัสดุ/ชิ้นส่วนตามใบส่งของ",
        cargoQty,
        unit,
        scheduledAtText: formatThaiFullDateTime(t.scheduledAt),
        scheduledShortText: formatThaiShortDate(t.scheduledAt),
        departedAtText: t.departedAt ? formatThaiFullDateTime(t.departedAt) : "—",
        arrivedAtText: t.arrivedAt ? formatThaiFullDateTime(t.arrivedAt) : "—",
        deliveredAtText: t.deliveredAt ? formatThaiFullDateTime(t.deliveredAt) : "—",
        notes: t.notes,
        timeline,
        cargoItems,
        receiving: t.receiving
          ? {
              id: t.receiving.id,
              receivedAtText: formatThaiFullDateTime(t.receiving.receivedAt),
              receivedAtShortText: formatThaiShortDate(t.receiving.receivedAt),
              receivedBy: t.receiving.receivedBy || "วิศวกรหน้างาน",
              deliveredQty: Number(t.receiving.deliveredQty || cargoQty),
              actualQty: Number(t.receiving.actualQty || 0),
              goodQty: Number(t.receiving.goodQty || 0),
              badQty: Number(t.receiving.badQty || 0),
              missingQty: Number(t.receiving.missingQty || 0),
              damageNotes: t.receiving.damageNotes,
              notes: t.receiving.notes,
              status: t.receiving.status,
              statusLabel:
                RECEIVING_STATUS_LABEL[t.receiving.status] ||
                t.receiving.status,
            }
          : null,
        attachments,
      };
    })
  );

  const ref = options?.refId?.trim();
  const matchedTrip = ref
    ? trips.find(
        (t) =>
          t.id === ref ||
          t.tripNo === ref ||
          t.deliveryNoteNo === ref ||
          t.receiving?.id === ref
      ) ?? null
    : null;

  const linkedProductionOrders: Group3LinkedProductionRow[] =
    project.productionOrders.map((o) => ({
      id: o.id,
      orderNo: o.orderNo,
      itemCode: o.itemCode,
      itemName: o.itemName,
      quantity: Number(o.quantity),
      unit: o.unit,
      factory: o.factory || "โรงงานพรีคาสท์ PCC",
      readyDateText: formatThaiShortDate(o.readyDate),
      status: o.status,
      statusLabel: PRODUCTION_STATUS_LABEL[o.status] || o.status,
      notes: o.notes,
    }));

  const linkedNcrs: Group3LinkedNcrRow[] = project.ncrRecords.map((n) => ({
    id: n.id,
    code: n.code,
    description: n.description,
    severity: n.severity,
    status: n.status,
    referenceDoc: n.referenceDoc,
    location: n.location,
  }));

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
    trips,
    selectedTripId: matchedTrip?.id ?? null,
    linkedProductionOrders,
    linkedNcrs,
    printedAtText: formatThaiFullDateTime(new Date()),
  };
}
