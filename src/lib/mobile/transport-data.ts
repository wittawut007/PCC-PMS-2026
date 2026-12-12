import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import { TripStatus } from "@prisma/client";
import { parseTripGpsRoute, type TripGpsRoute } from "@/lib/maps/route-utils";
import {
  getCompletedTransportSteps,
  getNextTransportStepKey,
  parseTripTimeline,
  type TransportStepKey,
  type TripTimelineEntry,
} from "./transport-workflow";

export interface TransportStepItem {
  index: number;
  key: TransportStepKey;
  title: string;
  hint: string;
  state: "done" | "current" | "pending";
  timestampLabel: string | null;
  photos: string[];
  note: string;
  recipient?: string;
  documentNo?: string;
}

export interface TransportMobileTripItem {
  id: string;
  tripNo: string;
  projectId: string | null;
  projectCode: string;
  projectName: string;
  packageName: string;
  plateNo: string;
  driverName: string;
  origin: string;
  destination: string;
  deliveryNoteNo: string;
  cargoDescription: string;
  cargoQty: number;
  unit: string;
  status: TripStatus;
  statusLabel: string;
  statusTone: "blue" | "green" | "orange" | "purple" | "gray" | "rose";
  scheduledLabel: string;
  completedStepCount: number;
  nextStepKey: TransportStepKey | null;
  steps: TransportStepItem[];
  issues: TripTimelineEntry[];
  receivingSummary: {
    status: string;
    goodQty: number;
    badQty: number;
    missingQty: number;
    receivedLabel: string;
  } | null;
  gpsRoute: TripGpsRoute | null;
  notes: string;
}

export interface TransportTimelineEvent {
  id: string;
  tripId: string;
  tripNo: string;
  projectName: string;
  type: "STEP" | "ISSUE";
  statusLabel: string;
  atLabel: string;
  note: string;
  photos: string[];
  sortKey: number;
}

export interface TransportMobileData {
  activeTrips: TransportMobileTripItem[];
  completedTrips: TransportMobileTripItem[];
  allTrips: TransportMobileTripItem[];
  timelineEvents: TransportTimelineEvent[];
}

const TRIP_STATUS_META: Record<
  TripStatus,
  {
    label: string;
    tone: "blue" | "green" | "orange" | "purple" | "gray" | "rose";
  }
> = {
  SCHEDULED: { label: "รอยืนยัน / รอรับสินค้า", tone: "blue" },
  LOADING: { label: "เตรียมสินค้าแล้ว", tone: "orange" },
  IN_TRANSIT: { label: "กำลังขนส่ง", tone: "blue" },
  ARRIVED: { label: "ถึงหน้างานแล้ว", tone: "purple" },
  COMPLETED: { label: "ส่งมอบสำเร็จ", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "rose" },
};

function formatDateTimeTh(date?: Date | string | null): string {
  if (!date) return "ยังไม่ระบุเวลา";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "ยังไม่ระบุเวลา";
  const datePart = formatThaiDate(d);
  const timePart = d.toLocaleTimeString("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  });
  return `${datePart} · ${timePart} น.`;
}

function buildTripSteps(
  trip: {
    status: TripStatus;
    scheduledAt: Date | null;
    departedAt: Date | null;
    arrivedAt: Date | null;
    deliveredAt: Date | null;
  },
  timeline: TripTimelineEntry[]
): TransportStepItem[] {
  const doneCount = getCompletedTransportSteps(trip.status, timeline);
  const byStep = new Map<TransportStepKey, TripTimelineEntry>();
  for (const ev of timeline) {
    if (ev.type === "STEP" && ev.stepKey) {
      byStep.set(ev.stepKey, ev);
    }
  }

  const defs: Array<{
    index: number;
    key: TransportStepKey;
    title: string;
    hint: string;
    fallbackAt: Date | null;
  }> = [
    {
      index: 1,
      key: "accepted",
      title: "ยืนยันรับเที่ยวงาน",
      hint: "ตรวจสอบรายละเอียดเที่ยว รถ และถ่ายภาพยืนยันรับงาน",
      fallbackAt: doneCount >= 1 ? trip.scheduledAt : null,
    },
    {
      index: 2,
      key: "ready",
      title: "ตรวจสินค้าก่อนออก",
      hint: "ตรวจเอกสารส่งสินค้า จำนวน และสภาพการยึดสินค้าบนรถพร้อมภาพ",
      fallbackAt: doneCount >= 2 ? trip.scheduledAt : null,
    },
    {
      index: 3,
      key: "in_transit",
      title: "ออกเดินทางจากต้นทาง",
      hint: "บันทึกเวลาออก เลขไมล์ (ถ้ามี) และภาพก่อนออกรถ",
      fallbackAt: trip.departedAt,
    },
    {
      index: 4,
      key: "arrived",
      title: "ถึงหน้างานปลายทาง",
      hint: "บันทึกเวลาถึงจุดลงของหน้างานพร้อมภาพถ่าย",
      fallbackAt: trip.arrivedAt,
    },
    {
      index: 5,
      key: "completed",
      title: "ส่งมอบสินค้าสำเร็จ",
      hint: "บันทึกชื่อผู้รับ เลขเอกสารส่งมอบ และภาพหลักฐาน",
      fallbackAt: trip.deliveredAt,
    },
  ];

  return defs.map((d, idx) => {
    const saved = byStep.get(d.key);
    const state: TransportStepItem["state"] =
      trip.status === TripStatus.CANCELLED
        ? "pending"
        : idx < doneCount
        ? "done"
        : idx === doneCount
        ? "current"
        : "pending";
    const timeSource = saved?.at || d.fallbackAt;
    return {
      index: d.index,
      key: d.key,
      title: d.title,
      hint: d.hint,
      state,
      timestampLabel: timeSource ? formatDateTimeTh(timeSource) : null,
      photos: saved?.photos ?? [],
      note: saved?.note ?? "",
      recipient: saved?.recipient,
      documentNo: saved?.documentNo,
    };
  });
}

function serializeTrip(t: {
  id: string;
  tripNo: string;
  projectId: string | null;
  driverName: string | null;
  plateNo: string | null;
  origin: string | null;
  destination: string | null;
  deliveryNoteNo: string | null;
  cargoDescription: string | null;
  cargoQty: unknown;
  unit: string | null;
  status: TripStatus;
  scheduledAt: Date | null;
  departedAt: Date | null;
  arrivedAt: Date | null;
  deliveredAt: Date | null;
  timeline: unknown;
  gpsRoute?: unknown;
  notes: string | null;
  project: { id: string; code: string; name: string; siteAddress: string | null } | null;
  workPackage: { name: string; zone: string | null } | null;
  request: { requestNo: string; warehouseName: string | null; storageLocation: string | null } | null;
  receiving: {
    status: string;
    goodQty: unknown;
    badQty: unknown;
    missingQty: unknown;
    receivedAt: Date;
  } | null;
}): TransportMobileTripItem {
  const timeline = parseTripTimeline(t.timeline);
  const completedStepCount = getCompletedTransportSteps(t.status, timeline);
  const nextStepKey = getNextTransportStepKey(t.status, timeline);
  const steps = buildTripSteps(t, timeline);
  const issues = timeline.filter((ev) => ev.type === "ISSUE");

  const meta =
    t.status === TripStatus.SCHEDULED && completedStepCount >= 1
      ? { label: "รับเที่ยวแล้ว · รอตรวจสินค้า", tone: "blue" as const }
      : TRIP_STATUS_META[t.status] || TRIP_STATUS_META.SCHEDULED;

  const originText =
    t.origin ||
    [t.request?.warehouseName, t.request?.storageLocation].filter(Boolean).join(" · ") ||
    "โรงงาน / คลัง PCC";
  const destinationText =
    t.destination || t.project?.siteAddress || "หน้างานโครงการ";

  return {
    id: t.id,
    tripNo: t.tripNo,
    projectId: t.projectId,
    projectCode: t.project?.code || "—",
    projectName: t.project?.name || "ไม่ระบุโครงการ",
    packageName: t.workPackage
      ? `${t.workPackage.name}${t.workPackage.zone ? ` · ${t.workPackage.zone}` : ""}`
      : "ส่งมอบหน้างาน",
    plateNo: t.plateNo || "ยังไม่ระบุทะเบียนรถ",
    driverName: t.driverName || "พนักงานขนส่ง",
    origin: originText,
    destination: destinationText,
    deliveryNoteNo: t.deliveryNoteNo || t.request?.requestNo || t.tripNo,
    cargoDescription: t.cargoDescription || "ชิ้นส่วนคอนกรีตสำเร็จรูป",
    cargoQty: Number(t.cargoQty) || 0,
    unit: t.unit || "ชิ้น",
    status: t.status,
    statusLabel: meta.label,
    statusTone: meta.tone,
    scheduledLabel: formatDateTimeTh(t.scheduledAt),
    completedStepCount,
    nextStepKey,
    steps,
    issues,
    receivingSummary: t.receiving
      ? {
          status: t.receiving.status,
          goodQty: Number(t.receiving.goodQty) || 0,
          badQty: Number(t.receiving.badQty) || 0,
          missingQty: Number(t.receiving.missingQty) || 0,
          receivedLabel: formatDateTimeTh(t.receiving.receivedAt),
        }
      : null,
    gpsRoute: parseTripGpsRoute(t.gpsRoute),
    notes: t.notes || "",
  };
}

/**
 * Loads transport trips scoped strictly without internal financial/pricing fields.
 */
export async function getTransportMobileData(
  _userId: string,
  _userRole: string,
  requestedProjectId?: string
): Promise<TransportMobileData> {
  const rawTrips = await prisma.transportTrip.findMany({
    where: requestedProjectId
      ? {
          OR: [
            { projectId: requestedProjectId },
            { project: { code: requestedProjectId } },
          ],
        }
      : undefined,
    select: {
      id: true,
      tripNo: true,
      projectId: true,
      driverName: true,
      plateNo: true,
      origin: true,
      destination: true,
      deliveryNoteNo: true,
      cargoDescription: true,
      cargoQty: true,
      unit: true,
      status: true,
      scheduledAt: true,
      departedAt: true,
      arrivedAt: true,
      deliveredAt: true,
      timeline: true,
      gpsRoute: true,
      notes: true,
      createdAt: true,
      project: {
        select: { id: true, code: true, name: true, siteAddress: true },
      },
      workPackage: {
        select: { name: true, zone: true },
      },
      request: {
        select: { requestNo: true, warehouseName: true, storageLocation: true },
      },
      receiving: {
        select: {
          status: true,
          goodQty: true,
          badQty: true,
          missingQty: true,
          receivedAt: true,
        },
      },
    },
    orderBy: [{ scheduledAt: "desc" }, { createdAt: "desc" }],
  });

  const allTrips = rawTrips.map(serializeTrip);
  const activeTrips = allTrips.filter(
    (t) => t.status !== TripStatus.COMPLETED && t.status !== TripStatus.CANCELLED
  );
  const completedTrips = allTrips.filter((t) => t.status === TripStatus.COMPLETED);

  const timelineEvents: TransportTimelineEvent[] = [];
  for (const raw of rawTrips) {
    const projectName = raw.project?.name || "ไม่ระบุโครงการ";
    const parsedTimeline = parseTripTimeline(raw.timeline);

    if (parsedTimeline.length > 0) {
      for (const entry of parsedTimeline) {
        const ts = Date.parse(entry.at || entry.recordedAt) || raw.createdAt.getTime();
        timelineEvents.push({
          id: `${raw.id}-${entry.id}`,
          tripId: raw.id,
          tripNo: raw.tripNo,
          projectName,
          type: entry.type,
          statusLabel: entry.title,
          atLabel: formatDateTimeTh(entry.at || entry.recordedAt),
          note: entry.note,
          photos: entry.photos,
          sortKey: ts,
        });
      }
      continue;
    }

    if (raw.deliveredAt) {
      timelineEvents.push({
        id: `${raw.id}-delivered`,
        tripId: raw.id,
        tripNo: raw.tripNo,
        projectName,
        type: "STEP",
        statusLabel: "ส่งมอบสินค้าสำเร็จ",
        atLabel: formatDateTimeTh(raw.deliveredAt),
        note: raw.notes || "ส่งมอบถึงปลายทางเรียบร้อย",
        photos: [],
        sortKey: raw.deliveredAt.getTime(),
      });
    }
    if (raw.arrivedAt) {
      timelineEvents.push({
        id: `${raw.id}-arrived`,
        tripId: raw.id,
        tripNo: raw.tripNo,
        projectName,
        type: "STEP",
        statusLabel: "ถึงหน้างานปลายทาง",
        atLabel: formatDateTimeTh(raw.arrivedAt),
        note: raw.destination || raw.project?.siteAddress || "",
        photos: [],
        sortKey: raw.arrivedAt.getTime(),
      });
    }
    if (raw.departedAt) {
      timelineEvents.push({
        id: `${raw.id}-departed`,
        tripId: raw.id,
        tripNo: raw.tripNo,
        projectName,
        type: "STEP",
        statusLabel: "ออกเดินทางจากต้นทาง",
        atLabel: formatDateTimeTh(raw.departedAt),
        note: raw.origin || "ออกจากคลังต้นทาง",
        photos: [],
        sortKey: raw.departedAt.getTime(),
      });
    }
    if (raw.scheduledAt) {
      timelineEvents.push({
        id: `${raw.id}-scheduled`,
        tripId: raw.id,
        tripNo: raw.tripNo,
        projectName,
        type: "STEP",
        statusLabel: "กำหนดเที่ยวขนส่ง",
        atLabel: formatDateTimeTh(raw.scheduledAt),
        note: `${raw.cargoDescription || "สินค้า"} (${Number(raw.cargoQty) || 0} ${raw.unit || "ชิ้น"})`,
        photos: [],
        sortKey: raw.scheduledAt.getTime(),
      });
    }
  }

  timelineEvents.sort((a, b) => b.sortKey - a.sortKey);

  return {
    activeTrips,
    completedTrips,
    allTrips,
    timelineEvents: timelineEvents.slice(0, 40),
  };
}

export async function getTransportMobileTripDetail(
  tripIdOrNo: string
): Promise<TransportMobileTripItem | null> {
  const decoded = decodeURIComponent(tripIdOrNo);
  const raw = await prisma.transportTrip.findFirst({
    where: {
      OR: [{ id: decoded }, { tripNo: decoded }],
    },
    select: {
      id: true,
      tripNo: true,
      projectId: true,
      driverName: true,
      plateNo: true,
      origin: true,
      destination: true,
      deliveryNoteNo: true,
      cargoDescription: true,
      cargoQty: true,
      unit: true,
      status: true,
      scheduledAt: true,
      departedAt: true,
      arrivedAt: true,
      deliveredAt: true,
      timeline: true,
      gpsRoute: true,
      notes: true,
      project: {
        select: { id: true, code: true, name: true, siteAddress: true },
      },
      workPackage: {
        select: { name: true, zone: true },
      },
      request: {
        select: { requestNo: true, warehouseName: true, storageLocation: true },
      },
      receiving: {
        select: {
          status: true,
          goodQty: true,
          badQty: true,
          missingQty: true,
          receivedAt: true,
        },
      },
    },
  });

  if (!raw) return null;
  return serializeTrip(raw);
}
