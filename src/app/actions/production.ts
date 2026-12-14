"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ProductionStatus } from "@prisma/client";
import { getInventoryProvider } from "@/lib/inventory/inventory-service";
import { recordActivityLog } from "@/lib/activity-log";

const DAY_MS = 86400000;

export interface ProductionHistoryEntry {
  date: string;
  text: string;
  actor?: string;
  status?: string;
}

export type ScheduleHealthStatus =
  | "on_track"
  | "at_risk"
  | "delayed"
  | "unscheduled";

export interface ProductionOrderRow {
  id: string;
  orderNo: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  workType: string;
  bomItemId: string | null;
  requestId: string | null;
  requestNo: string | null;
  drawingRef: string | null;
  packageName: string | null;
  itemCode: string;
  itemName: string;
  spec: string | null;
  quantity: number;
  unit: string;
  factory: string;
  priority: "normal" | "urgent";
  status: "PENDING" | "PRODUCING" | "READY" | "CANCELLED";
  readyDateIso: string | null;
  readyDateLabel: string;
  requiredDateIso: string | null;
  requiredDateLabel: string;
  requiredSourceLabel: string;
  leadTimeDays: number;
  scheduleStatus: ScheduleHealthStatus;
  scheduleDeltaLabel: string;
  linkedTripNo: string | null;
  linkedTripStatus: string | null;
  latestUpdate: string;
  notes: string | null;
  history: ProductionHistoryEntry[];
}

export interface ShortageQueueItem {
  key: string;
  bomItemId: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  workType: string;
  drawingRef: string;
  itemCode: string;
  itemName: string;
  spec: string | null;
  unit: string;
  neededQty: number;
  confirmedQty: number;
  activeProdQty: number;
  gapQty: number;
  onHandQty: number;
  availableStock: number;
  factoryName: string;
  leadTimeDays: number;
  requiredDateIso: string | null;
  requiredDateLabel: string;
  daysUntilRequired: number | null;
  urgency: ScheduleHealthStatus;
}

export interface ProductionBomOption {
  bomItemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  spec: string | null;
  factoryName: string;
  remainingGap: number;
  requiredDateIso: string | null;
}

export interface ProductionOverviewData {
  scope: "all" | string;
  todayStr: string;
  allProjects: Array<{
    id: string;
    code: string;
    name: string;
    clientName: string;
    workType: string;
    status: string;
  }>;
  bomOptionsByProject: Record<string, ProductionBomOption[]>;
  kpis: {
    shortageCount: number;
    shortageUnitsText: string;
    inProgressOrdersCount: number;
    pendingCount: number;
    producingCount: number;
    readyOrdersCount: number;
    readyAwaitingTripCount: number;
    riskDelayedCount: number;
    delayedCount: number;
    atRiskCount: number;
  };
  pipeline: {
    shortageItems: number;
    pendingOrders: number;
    producingOrders: number;
    readyOrders: number;
    linkedTrips: number;
  };
  supplyCoverage: {
    totalBomItems: number;
    coveredByWarehouse: number;
    coveredByProduction: number;
    stillShortage: number;
  };
  scheduleHealth: {
    onTrack: number;
    atRisk: number;
    delayed: number;
    unscheduled: number;
    criticalOrderId: string | null;
    criticalLabel: string | null;
  };
  orders: ProductionOrderRow[];
  shortages: ShortageQueueItem[];
}

function toBangkokIso(d?: Date | null): string | null {
  if (!d) return null;
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

function formatThaiShortDate(iso?: string | null): string {
  if (!iso) return "ยังไม่ระบุ";
  const d = new Date(`${iso}T00:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
}

function isoToMs(iso: string): number {
  return new Date(`${iso}T00:00:00+07:00`).getTime();
}

function formatThaiTimestampShort(d: Date): string {
  const datePart = d.toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
  });
  const timePart = d.toLocaleTimeString("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} ${timePart}`;
}

function parseHistory(raw: unknown): ProductionHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: ProductionHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const text = typeof obj.text === "string" ? obj.text.trim() : "";
    if (!text) continue;
    entries.push({
      date: typeof obj.date === "string" ? obj.date : "—",
      text,
      actor: typeof obj.actor === "string" ? obj.actor : undefined,
      status: typeof obj.status === "string" ? obj.status : undefined,
    });
  }
  return entries;
}

const STATUS_THAI: Record<string, string> = {
  PENDING: "รอยืนยัน",
  PRODUCING: "กำลังผลิต",
  READY: "พร้อมส่ง",
  CANCELLED: "ยกเลิก",
};

export async function getProductionOverviewData(
  targetProjectId?: string
): Promise<ProductionOverviewData> {
  const todayStr = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Bangkok",
  });
  const todayMs = isoToMs(todayStr);

  const [allProjects, stocks] = await Promise.all([
    prisma.project.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        clientName: true,
        workType: true,
        status: true,
      },
      orderBy: { code: "asc" },
    }),
    getInventoryProvider().getWarehouseStocks(),
  ]);

  const stockByCode = new Map(stocks.map((s) => [s.itemCode, s]));

  let scope: "all" | string = "all";
  if (targetProjectId && targetProjectId !== "all") {
    const matched = allProjects.find(
      (p) => p.id === targetProjectId || p.code === targetProjectId
    );
    if (matched) scope = matched.id;
  }

  const scopedProjects = await prisma.project.findMany({
    where: scope === "all" ? undefined : { id: scope },
    include: {
      drawings: {
        include: {
          workPackage: { select: { id: true, code: true, name: true } },
          bomItems: {
            include: {
              requestItems: true,
              productionOrders: true,
            },
            orderBy: { itemCode: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      materialRequests: {
        include: {
          items: true,
          trips: {
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      productionOrders: {
        include: {
          bomItem: {
            include: {
              drawing: {
                include: {
                  workPackage: { select: { id: true, code: true, name: true } },
                },
              },
            },
          },
          request: {
            include: {
              trips: {
                orderBy: { createdAt: "desc" },
              },
            },
          },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      },
      tasks: {
        where: {
          status: { in: ["PENDING", "IN_PROGRESS", "BLOCKED"] },
          plannedStart: { not: null },
        },
        orderBy: { plannedStart: "asc" },
      },
      transportTrips: {
        orderBy: { scheduledAt: "desc" },
      },
    },
    orderBy: { code: "asc" },
  });

  const orders: ProductionOrderRow[] = [];
  const shortages: ShortageQueueItem[] = [];
  const bomOptionsByProject: Record<string, ProductionBomOption[]> = {};

  let coveredByWarehouse = 0;
  let coveredByProduction = 0;
  let stillShortage = 0;

  for (const project of scopedProjects) {
    const earliestTaskIso = toBangkokIso(project.tasks[0]?.plannedStart);
    const projectTargetIso = toBangkokIso(project.targetDate);
    const bomById = new Map<
      string,
      (typeof project.drawings)[number]["bomItems"][number] & {
        drawingCode: string;
        drawingRev: string;
        packageName: string | null;
      }
    >();
    const bomByCode = new Map<
      string,
      (typeof project.drawings)[number]["bomItems"][number] & {
        drawingCode: string;
        drawingRev: string;
        packageName: string | null;
      }
    >();

    for (const drw of project.drawings) {
      const pkgLabel = drw.workPackage
        ? `${drw.workPackage.code} · ${drw.workPackage.name}`
        : null;
      for (const b of drw.bomItems) {
        const enriched = {
          ...b,
          drawingCode: drw.code,
          drawingRev: drw.revision,
          packageName: pkgLabel,
        };
        bomById.set(b.id, enriched);
        if (!bomByCode.has(b.itemCode)) bomByCode.set(b.itemCode, enriched);
      }
    }

    // 1. Map Production Orders
    for (const po of project.productionOrders) {
      const linkedBom =
        (po.bomItemId ? bomById.get(po.bomItemId) : undefined) ||
        bomByCode.get(po.itemCode);
      const stockInfo = stockByCode.get(po.itemCode);
      const leadTimeDays = stockInfo?.leadTimeDays ?? 3;

      const bomReqIso = toBangkokIso(po.bomItem?.requiredDate ?? linkedBom?.requiredDate);
      const reqNeededByIso = toBangkokIso(po.request?.neededBy);
      let requiredDateIso: string | null = null;
      let requiredSourceLabel = "ยังไม่ระบุแผน";

      if (bomReqIso) {
        requiredDateIso = bomReqIso;
        requiredSourceLabel = "ตาม BOM";
      } else if (reqNeededByIso) {
        requiredDateIso = reqNeededByIso;
        requiredSourceLabel = "วันขอเบิกวัสดุ";
      } else if (earliestTaskIso) {
        requiredDateIso = earliestTaskIso;
        requiredSourceLabel = "วันเริ่มติดตั้ง";
      } else if (projectTargetIso) {
        requiredDateIso = projectTargetIso;
        requiredSourceLabel = "กำหนดส่งโครงการ";
      }

      const readyDateIso = toBangkokIso(po.readyDate);
      let scheduleStatus: ScheduleHealthStatus = "unscheduled";
      let scheduleDeltaLabel = "ยังไม่ระบุวันแผน";

      if (po.status === ProductionStatus.READY) {
        scheduleStatus = "on_track";
        scheduleDeltaLabel = "พร้อมส่งจากโรงงาน";
      } else if (po.status === ProductionStatus.CANCELLED) {
        scheduleStatus = "unscheduled";
        scheduleDeltaLabel = "ยกเลิกแล้ว";
      } else if (requiredDateIso && readyDateIso) {
        const diffDays = Math.round(
          (isoToMs(requiredDateIso) - isoToMs(readyDateIso)) / DAY_MS
        );
        if (diffDays < 0) {
          scheduleStatus = "delayed";
          scheduleDeltaLabel = `ช้ากว่าแผน ${Math.abs(diffDays)} วัน`;
        } else if (diffDays <= 2) {
          scheduleStatus = "at_risk";
          scheduleDeltaLabel =
            diffDays === 0 ? "ตรงวันต้องใช้พอดี" : `กระชั้นชิด (+${diffDays} วัน)`;
        } else {
          scheduleStatus = "on_track";
          scheduleDeltaLabel = `ทันแผน (+${diffDays} วัน)`;
        }
      } else if (requiredDateIso) {
        const daysLeft = Math.round((isoToMs(requiredDateIso) - todayMs) / DAY_MS);
        if (daysLeft < 0) {
          scheduleStatus = "delayed";
          scheduleDeltaLabel = `เลยวันต้องใช้ ${Math.abs(daysLeft)} วัน`;
        } else if (daysLeft <= leadTimeDays + 1) {
          scheduleStatus = "at_risk";
          scheduleDeltaLabel = `รอยืนยัน (เหลือ ${daysLeft} วัน)`;
        } else {
          scheduleStatus = "at_risk";
          scheduleDeltaLabel = "รอยืนยันกำหนดพร้อม";
        }
      }

      // Link trip from request or matching project trip
      const directTrip = po.request?.trips?.[0] ?? null;
      const fallbackTrip =
        directTrip ||
        project.transportTrips.find((t) => {
          const desc = (t.cargoDescription || "").toLowerCase();
          return (
            desc.includes(po.orderNo.toLowerCase()) ||
            desc.includes(po.itemCode.toLowerCase()) ||
            desc.includes(po.itemName.toLowerCase())
          );
        }) ||
        null;

      const packageName =
        po.bomItem?.drawing?.workPackage
          ? `${po.bomItem.drawing.workPackage.code} · ${po.bomItem.drawing.workPackage.name}`
          : linkedBom?.packageName ?? null;

      const drawingRef = po.bomItem?.drawing
        ? `${po.bomItem.drawing.code} Rev.${po.bomItem.drawing.revision}`
        : linkedBom
          ? `${linkedBom.drawingCode} Rev.${linkedBom.drawingRev}`
          : null;

      orders.push({
        id: po.id,
        orderNo: po.orderNo,
        projectId: project.id,
        projectCode: project.code,
        projectName: project.name,
        clientName: project.clientName || "—",
        workType: project.workType,
        bomItemId: po.bomItemId,
        requestId: po.requestId,
        requestNo: po.request?.requestNo ?? null,
        drawingRef,
        packageName,
        itemCode: po.itemCode,
        itemName: po.itemName,
        spec: po.spec ?? linkedBom?.spec ?? stockInfo?.spec ?? null,
        quantity: Number(po.quantity),
        unit: po.unit,
        factory:
          po.factory ||
          stockInfo?.factoryName ||
          "ฝ่ายผลิต / โรงงานพรีคาสท์ PCC",
        priority: po.priority === "urgent" ? "urgent" : "normal",
        status: po.status,
        readyDateIso,
        readyDateLabel: readyDateIso ? formatThaiShortDate(readyDateIso) : "รอยืนยัน",
        requiredDateIso,
        requiredDateLabel: requiredDateIso
          ? formatThaiShortDate(requiredDateIso)
          : "ยังไม่ระบุ",
        requiredSourceLabel,
        leadTimeDays,
        scheduleStatus,
        scheduleDeltaLabel,
        linkedTripNo: fallbackTrip?.tripNo ?? null,
        linkedTripStatus: fallbackTrip?.status ?? null,
        latestUpdate: po.latestUpdate || "ฝ่ายผลิต",
        notes: po.notes,
        history: parseHistory(po.history),
      });
    }

    // 2. Build BOM Shortages & Supply Coverage for this project
    const projectBomOptions: ProductionBomOption[] = [];

    for (const drw of project.drawings) {
      for (const b of drw.bomItems) {
        const neededQty = Number(b.quantity) + Number(b.additionalQty || 0);
        const confirmedQty = b.requestItems.reduce(
          (sum, ri) => sum + Number(ri.confirmed ?? ri.allocated ?? 0),
          0
        );

        // Deduplicate active ProductionOrders linked by bomItemId OR matching itemCode (when bomItemId is null)
        const seenOrderIds = new Set<string>();
        let activeProdQty = 0;

        for (const linkedPo of b.productionOrders) {
          if (linkedPo.status === ProductionStatus.CANCELLED) continue;
          seenOrderIds.add(linkedPo.id);
          activeProdQty += Number(linkedPo.quantity);
        }
        for (const projectPo of project.productionOrders) {
          if (seenOrderIds.has(projectPo.id)) continue;
          if (projectPo.status === ProductionStatus.CANCELLED) continue;
          if (!projectPo.bomItemId && projectPo.itemCode === b.itemCode) {
            seenOrderIds.add(projectPo.id);
            activeProdQty += Number(projectPo.quantity);
          }
        }

        const gapQty = Math.max(
          0,
          Math.round((neededQty - confirmedQty - activeProdQty) * 100) / 100
        );

        const stockInfo = stockByCode.get(b.itemCode);
        const onHandQty = stockInfo?.onHandQty ?? 0;
        const availableStock = Math.max(
          0,
          (stockInfo?.onHandQty ?? 0) - (stockInfo?.reservedQty ?? 0)
        );
        const factoryName =
          stockInfo?.factoryName || "โรงงานพรีคาสท์ PCC";
        const leadTimeDays = stockInfo?.leadTimeDays ?? 3;
        const requiredDateIso =
          toBangkokIso(b.requiredDate) || earliestTaskIso || projectTargetIso;

        projectBomOptions.push({
          bomItemId: b.id,
          itemCode: b.itemCode,
          itemName: b.name,
          unit: b.unit,
          spec: b.spec ?? stockInfo?.spec ?? null,
          factoryName,
          remainingGap: gapQty,
          requiredDateIso,
        });

        if (neededQty > 0) {
          if (confirmedQty >= neededQty) {
            coveredByWarehouse++;
          } else if (gapQty <= 0) {
            coveredByProduction++;
          } else {
            stillShortage++;
          }
        }

        if (gapQty > 0) {
          const daysUntilRequired = requiredDateIso
            ? Math.round((isoToMs(requiredDateIso) - todayMs) / DAY_MS)
            : null;

          let urgency: ScheduleHealthStatus = "on_track";
          if (daysUntilRequired === null) {
            urgency = "unscheduled";
          } else if (daysUntilRequired < leadTimeDays) {
            urgency = "delayed";
          } else if (daysUntilRequired <= leadTimeDays + 3) {
            urgency = "at_risk";
          }

          shortages.push({
            key: `${project.id}-${b.id}`,
            bomItemId: b.id,
            projectId: project.id,
            projectCode: project.code,
            projectName: project.name,
            workType: project.workType,
            drawingRef: `${drw.code} Rev.${drw.revision}`,
            itemCode: b.itemCode,
            itemName: b.name,
            spec: b.spec ?? stockInfo?.spec ?? null,
            unit: b.unit,
            neededQty: Math.round(neededQty * 100) / 100,
            confirmedQty: Math.round(confirmedQty * 100) / 100,
            activeProdQty: Math.round(activeProdQty * 100) / 100,
            gapQty,
            onHandQty,
            availableStock,
            factoryName,
            leadTimeDays,
            requiredDateIso,
            requiredDateLabel: formatThaiShortDate(requiredDateIso),
            daysUntilRequired,
            urgency,
          });
        }
      }
    }

    bomOptionsByProject[project.id] = projectBomOptions;
  }

  // Sort orders: urgent/delayed first, then active, then ready
  const statusRank: Record<string, number> = {
    PENDING: 1,
    PRODUCING: 2,
    READY: 3,
    CANCELLED: 4,
  };
  const schedRank: Record<ScheduleHealthStatus, number> = {
    delayed: 0,
    at_risk: 1,
    unscheduled: 2,
    on_track: 3,
  };
  orders.sort((a, b) => {
    if (a.status !== "READY" && b.status === "READY") return -1;
    if (a.status === "READY" && b.status !== "READY") return 1;
    const schedDiff = schedRank[a.scheduleStatus] - schedRank[b.scheduleStatus];
    if (schedDiff !== 0) return schedDiff;
    return (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
  });

  // Sort shortages by urgency then daysUntilRequired
  shortages.sort((a, b) => {
    const uDiff = schedRank[a.urgency] - schedRank[b.urgency];
    if (uDiff !== 0) return uDiff;
    return (a.daysUntilRequired ?? 999) - (b.daysUntilRequired ?? 999);
  });

  // Aggregates
  const pendingCount = orders.filter((o) => o.status === "PENDING").length;
  const producingCount = orders.filter((o) => o.status === "PRODUCING").length;
  const readyOrders = orders.filter((o) => o.status === "READY");
  const readyAwaitingTripCount = readyOrders.filter((o) => !o.linkedTripNo).length;

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const onTrackCount = activeOrders.filter(
    (o) => o.scheduleStatus === "on_track"
  ).length;
  const atRiskCount = activeOrders.filter(
    (o) => o.scheduleStatus === "at_risk"
  ).length;
  const delayedCount = activeOrders.filter(
    (o) => o.scheduleStatus === "delayed"
  ).length;
  const unscheduledCount = activeOrders.filter(
    (o) => o.scheduleStatus === "unscheduled"
  ).length;

  const criticalOrder =
    activeOrders.find((o) => o.scheduleStatus === "delayed") ||
    activeOrders.find((o) => o.scheduleStatus === "at_risk") ||
    null;

  const totalGapQty = shortages.reduce((s, sh) => s + sh.gapQty, 0);
  const firstUnit = shortages[0]?.unit || "ชิ้น";
  const allSameUnit =
    shortages.length > 0 && shortages.every((s) => s.unit === firstUnit);

  const linkedTripsCount = activeOrders.filter((o) => Boolean(o.linkedTripNo)).length;

  return {
    scope,
    todayStr,
    allProjects,
    bomOptionsByProject,
    kpis: {
      shortageCount: shortages.length,
      shortageUnitsText:
        shortages.length > 0
          ? allSameUnit
            ? `ขาดรวม ${totalGapQty.toLocaleString("th-TH")} ${firstUnit}`
            : `กระจายใน ${new Set(shortages.map((s) => s.projectId)).size} โครงการ`
          : "ครบตาม BOM ทุกโครงการ",
      inProgressOrdersCount: pendingCount + producingCount,
      pendingCount,
      producingCount,
      readyOrdersCount: readyOrders.length,
      readyAwaitingTripCount,
      riskDelayedCount: delayedCount + atRiskCount,
      delayedCount,
      atRiskCount,
    },
    pipeline: {
      shortageItems: shortages.length,
      pendingOrders: pendingCount,
      producingOrders: producingCount,
      readyOrders: readyOrders.length,
      linkedTrips: linkedTripsCount,
    },
    supplyCoverage: {
      totalBomItems: coveredByWarehouse + coveredByProduction + stillShortage,
      coveredByWarehouse,
      coveredByProduction,
      stillShortage,
    },
    scheduleHealth: {
      onTrack: onTrackCount,
      atRisk: atRiskCount,
      delayed: delayedCount,
      unscheduled: unscheduledCount,
      criticalOrderId: criticalOrder?.id ?? null,
      criticalLabel: criticalOrder
        ? `${criticalOrder.orderNo} · ${criticalOrder.itemName} (${criticalOrder.scheduleDeltaLabel})`
        : null,
    },
    orders,
    shortages,
  };
}

export async function createProductionOrderAction(input: {
  projectId: string;
  bomItemId?: string | null;
  itemCode: string;
  itemName: string;
  spec?: string | null;
  quantity: number;
  unit: string;
  factory?: string;
  priority?: "normal" | "urgent";
  readyDate?: string | null;
  notes?: string | null;
}): Promise<{ success: boolean; orderId?: string; orderNo?: string; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ" };
    }

    if (!input.projectId || !input.itemName.trim() || !(Number(input.quantity) > 0)) {
      return { success: false, error: "กรุณากรอกข้อมูลโครงการ รายการ และจำนวนให้ครบถ้วน" };
    }

    const yy = String(new Date().getFullYear()).slice(-2);
    const prefix = `PRD-${yy}`;
    const existingNos = await prisma.productionOrder.findMany({
      where: { orderNo: { startsWith: prefix } },
      select: { orderNo: true },
    });

    let maxSeq = 0;
    for (const row of existingNos) {
      const suffix = Number(row.orderNo.slice(prefix.length));
      if (Number.isFinite(suffix) && suffix > maxSeq) maxSeq = suffix;
    }
    const orderNo = `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;

    const actorName = session.user.name || "ผู้ประสานงาน";
    const now = new Date();
    const stamp = formatThaiTimestampShort(now);
    const shortDate = now.toLocaleDateString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
    });

    const initialHistory: ProductionHistoryEntry[] = [
      {
        date: stamp,
        actor: actorName,
        status: "PENDING",
        text:
          input.notes?.trim() ||
          `เปิดคำขอผลิต ${Number(input.quantity).toLocaleString("th-TH")} ${input.unit}`,
      },
    ];

    const readyDateObj =
      input.readyDate && input.readyDate.trim()
        ? new Date(`${input.readyDate.trim()}T09:00:00+07:00`)
        : null;

    const created = await prisma.productionOrder.create({
      data: {
        orderNo,
        projectId: input.projectId,
        bomItemId: input.bomItemId || null,
        itemCode: input.itemCode.trim() || "CUSTOM",
        itemName: input.itemName.trim(),
        spec: input.spec?.trim() || null,
        quantity: Number(input.quantity),
        unit: input.unit.trim() || "ชิ้น",
        factory: input.factory?.trim() || "ฝ่ายผลิต / โรงงานพรีคาสท์ PCC",
        priority: input.priority === "urgent" ? "urgent" : "normal",
        readyDate: readyDateObj,
        status: ProductionStatus.PENDING,
        latestUpdate: `${shortDate} / ${actorName}`,
        history: initialHistory as unknown as object[],
        notes: input.notes?.trim() || null,
      },
    });

    await recordActivityLog({
      action: "PRODUCTION_ORDER_CREATED",
      userId: session.user.id,
      projectId: input.projectId,
      module: "production",
      actionKind: "CREATE",
      entityType: "ProductionOrder",
      entityId: created.id,
      entityLabel: orderNo,
      data: {
        title: `เปิดคำขอผลิต ${orderNo} · ${input.itemName.trim()} (${input.quantity} ${input.unit})`,
      },
    });

    revalidatePath("/production");
    revalidatePath("/materials");
    revalidatePath("/dashboard");
    revalidatePath(`/projects/${input.projectId}`);

    return { success: true, orderId: created.id, orderNo };
  } catch (err: unknown) {
    console.error("createProductionOrderAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการสร้างคำขอผลิต",
    };
  }
}

export async function updateProductionOrderStatusAction(input: {
  orderId: string;
  status: "PENDING" | "PRODUCING" | "READY" | "CANCELLED";
  readyDate?: string | null;
  priority?: "normal" | "urgent";
  factory?: string;
  note?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: "กรุณาเข้าสู่ระบบก่อนดำเนินการ" };
    }

    const existing = await prisma.productionOrder.findUnique({
      where: { id: input.orderId },
    });
    if (!existing) {
      return { success: false, error: "ไม่พบคำขอผลิตที่ต้องการอัปเดต" };
    }

    const actorName = session.user.name || "ผู้ประสานงาน";
    const now = new Date();
    const stamp = formatThaiTimestampShort(now);
    const shortDate = now.toLocaleDateString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
    });

    const prevHistory = parseHistory(existing.history);
    const nextReadyIso = input.readyDate?.trim() || null;
    const readyDateObj = nextReadyIso
      ? new Date(`${nextReadyIso}T09:00:00+07:00`)
      : null;

    const statusLabel = STATUS_THAI[input.status] || input.status;
    const readyChangeText = nextReadyIso
      ? ` · กำหนดพร้อม ${formatThaiShortDate(nextReadyIso)}`
      : "";
    const entryText = input.note?.trim()
      ? `${statusLabel}${readyChangeText} — ${input.note.trim()}`
      : `อัปเดตสถานะเป็น "${statusLabel}"${readyChangeText}`;

    const nextHistory: ProductionHistoryEntry[] = [
      ...prevHistory,
      {
        date: stamp,
        actor: actorName,
        status: input.status,
        text: entryText,
      },
    ];

    await prisma.productionOrder.update({
      where: { id: existing.id },
      data: {
        status: input.status as ProductionStatus,
        readyDate: readyDateObj,
        priority: input.priority === "urgent" ? "urgent" : "normal",
        factory: input.factory?.trim() || existing.factory,
        notes: input.note?.trim() ? input.note.trim() : existing.notes,
        latestUpdate: `${shortDate} / ${actorName}`,
        history: nextHistory as unknown as object[],
      },
    });

    await recordActivityLog({
      action: "PRODUCTION_ORDER_UPDATED",
      userId: session.user.id,
      projectId: existing.projectId,
      module: "production",
      actionKind: "UPDATE",
      entityType: "ProductionOrder",
      entityId: existing.id,
      entityLabel: existing.orderNo,
      data: {
        title: `อัปเดตคำขอผลิต ${existing.orderNo} → ${statusLabel}`,
      },
    });

    revalidatePath("/production");
    revalidatePath("/materials");
    revalidatePath("/dashboard");
    revalidatePath(`/projects/${existing.projectId}`);

    return { success: true };
  } catch (err: unknown) {
    console.error("updateProductionOrderStatusAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการบันทึกสถานะ",
    };
  }
}
