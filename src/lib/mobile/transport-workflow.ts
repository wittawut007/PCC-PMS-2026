import type { TripStatus } from "@prisma/client";

export type TransportStepKey = "accepted" | "ready" | "in_transit" | "arrived" | "completed";

export interface TripTimelineEntry {
  id: string;
  type: "STEP" | "ISSUE";
  stepKey?: TransportStepKey;
  status?: string;
  title: string;
  at: string;
  recordedAt: string;
  by: string;
  note: string;
  photos: string[];
  odometer?: string;
  loadedQty?: number;
  recipient?: string;
  documentNo?: string;
  issueCategory?: string;
  delayMinutes?: number;
}

export const TRANSPORT_STEP_ORDER: TransportStepKey[] = [
  "accepted",
  "ready",
  "in_transit",
  "arrived",
  "completed",
];

/** Safely parses raw Prisma Json `timeline` into normalized TripTimelineEntry items. */
export function parseTripTimeline(raw: unknown): TripTimelineEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: TripTimelineEntry[] = [];

  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Record<string, unknown>;
    const type = obj.type === "ISSUE" ? "ISSUE" : "STEP";
    const stepKey =
      typeof obj.stepKey === "string" &&
      (TRANSPORT_STEP_ORDER as string[]).includes(obj.stepKey)
        ? (obj.stepKey as TransportStepKey)
        : undefined;

    const photos = Array.isArray(obj.photos)
      ? obj.photos.filter((p): p is string => typeof p === "string")
      : [];

    entries.push({
      id: typeof obj.id === "string" && obj.id ? obj.id : `tl-${idx}`,
      type,
      stepKey,
      status: typeof obj.status === "string" ? obj.status : undefined,
      title:
        typeof obj.title === "string" && obj.title
          ? obj.title
          : type === "ISSUE"
          ? "แจ้งปัญหาการขนส่ง"
          : "อัปเดตสถานะ",
      at: typeof obj.at === "string" ? obj.at : "",
      recordedAt: typeof obj.recordedAt === "string" ? obj.recordedAt : "",
      by: typeof obj.by === "string" ? obj.by : "พนักงานขนส่ง",
      note: typeof obj.note === "string" ? obj.note : "",
      photos,
      odometer: typeof obj.odometer === "string" ? obj.odometer : undefined,
      loadedQty: typeof obj.loadedQty === "number" ? obj.loadedQty : undefined,
      recipient: typeof obj.recipient === "string" ? obj.recipient : undefined,
      documentNo: typeof obj.documentNo === "string" ? obj.documentNo : undefined,
      issueCategory: typeof obj.issueCategory === "string" ? obj.issueCategory : undefined,
      delayMinutes: typeof obj.delayMinutes === "number" ? obj.delayMinutes : undefined,
    });
  });

  return entries;
}

/** Computes how many of the 5 sequential transport steps are completed (0..5). */
export function getCompletedTransportSteps(
  status: TripStatus | string,
  timeline: TripTimelineEntry[]
): number {
  if (status === "COMPLETED") return 5;
  if (status === "ARRIVED") return 4;
  if (status === "IN_TRANSIT") return 3;
  if (status === "LOADING") return 2;
  if (status === "CANCELLED") return 0;

  // SCHEDULED: step 1 ("accepted") is complete if recorded in timeline
  const hasAccepted = timeline.some(
    (ev) => ev.type === "STEP" && ev.stepKey === "accepted"
  );
  return hasAccepted ? 1 : 0;
}

/** Returns the next actionable step key, or null if completed/cancelled. */
export function getNextTransportStepKey(
  status: TripStatus | string,
  timeline: TripTimelineEntry[]
): TransportStepKey | null {
  if (status === "CANCELLED" || status === "COMPLETED") return null;
  const doneCount = getCompletedTransportSteps(status, timeline);
  return TRANSPORT_STEP_ORDER[doneCount] ?? null;
}

export interface TransportStepValidationInput {
  currentStatus: TripStatus | string;
  timeline: TripTimelineEntry[];
  requestedStepKey: TransportStepKey;
  eventAt: string;
  photos: string[];
  checks?: { documents?: boolean; cargo?: boolean; vehicle?: boolean };
  loadedQty?: number;
  recipient?: string;
  documentNo?: string;
}

export function validateTransportStepSubmission(
  input: TransportStepValidationInput
): { ok: true } | { ok: false; error: string } {
  const expectedNext = getNextTransportStepKey(input.currentStatus, input.timeline);
  if (!expectedNext) {
    return { ok: false, error: "เที่ยวขนส่งนี้เสร็จสิ้นหรือถูกยกเลิกแล้ว" };
  }
  if (input.requestedStepKey !== expectedNext) {
    return {
      ok: false,
      error: "กรุณาดำเนินการตามลำดับขั้นตอนที่กำหนด (ข้ามขั้นตอนไม่ได้)",
    };
  }
  if (!input.eventAt || Number.isNaN(Date.parse(input.eventAt))) {
    return { ok: false, error: "กรุณาระบุวันเวลาเหตุการณ์ให้ถูกต้อง" };
  }
  if (!input.photos || input.photos.length === 0) {
    return { ok: false, error: "กรุณาถ่ายหรือแนบภาพหลักฐานอย่างน้อย 1 ภาพ" };
  }

  if (input.requestedStepKey === "ready") {
    if (
      !input.checks?.documents ||
      !input.checks?.cargo ||
      !input.checks?.vehicle
    ) {
      return { ok: false, error: "กรุณาตรวจเช็กเอกสาร สินค้า และสภาพรถให้ครบทั้ง 3 ข้อ" };
    }
    if (!Number.isFinite(Number(input.loadedQty)) || Number(input.loadedQty) <= 0) {
      return { ok: false, error: "กรุณาระบุจำนวนสินค้าที่ตรวจรับขึ้นรถให้ถูกต้อง" };
    }
  }

  if (input.requestedStepKey === "completed") {
    if (!input.recipient?.trim()) {
      return { ok: false, error: "กรุณาระบุชื่อผู้รับสินค้าหน้างาน" };
    }
    if (!input.documentNo?.trim()) {
      return { ok: false, error: "กรุณาระบุเลขที่เอกสารส่งมอบ" };
    }
  }

  return { ok: true };
}
