"use server";

import { revalidatePath } from "next/cache";
import { TripStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  parseTripTimeline,
  validateTransportStepSubmission,
  type TransportStepKey,
  type TripTimelineEntry,
} from "@/lib/mobile/transport-workflow";

const TRANSPORT_ACTOR_ROLES = ["TRANSPORT", "PM", "SYSTEM_ADMIN", "WAREHOUSE"] as const;

async function requireTransportActor() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, isActive: true },
  });
  if (!user || !user.isActive) {
    throw new Error("บัญชีผู้ใช้งานถูกระงับหรือไม่พบในระบบ");
  }
  if (!(TRANSPORT_ACTOR_ROLES as readonly string[]).includes(user.role)) {
    throw new Error("คุณไม่มีสิทธิ์อัปเดตสถานะเที่ยวขนส่ง");
  }
  return user;
}

const STEP_LABELS: Record<TransportStepKey, string> = {
  accepted: "ยืนยันรับเที่ยวงาน",
  ready: "ตรวจสินค้าก่อนออก",
  in_transit: "ออกเดินทางจากต้นทาง",
  arrived: "ถึงหน้างานปลายทาง",
  completed: "ส่งมอบสินค้าสำเร็จ",
};

export async function advanceMobileTripStepAction(input: {
  tripId: string;
  stepKey: TransportStepKey;
  eventAt: string;
  note?: string;
  photos: string[];
  checks?: { documents?: boolean; cargo?: boolean; vehicle?: boolean };
  loadedQty?: number;
  odometer?: string;
  recipient?: string;
  documentNo?: string;
}) {
  const user = await requireTransportActor();

  const trip = await prisma.transportTrip.findUnique({
    where: { id: input.tripId },
  });
  if (!trip) {
    throw new Error("ไม่พบข้อมูลเที่ยวขนส่งที่ระบุ");
  }

  const timeline = parseTripTimeline(trip.timeline);
  const check = validateTransportStepSubmission({
    currentStatus: trip.status,
    timeline,
    requestedStepKey: input.stepKey,
    eventAt: input.eventAt,
    photos: input.photos,
    checks: input.checks,
    loadedQty: input.loadedQty,
    recipient: input.recipient,
    documentNo: input.documentNo,
  });

  if (!check.ok) {
    throw new Error(check.error);
  }

  const eventDate = new Date(input.eventAt);
  const newEntry: TripTimelineEntry = {
    id: `${input.stepKey}-${Date.now()}`,
    type: "STEP",
    stepKey: input.stepKey,
    title: STEP_LABELS[input.stepKey],
    at: eventDate.toISOString(),
    recordedAt: new Date().toISOString(),
    by: user.name,
    note: [
      input.odometer?.trim() ? `เลขไมล์: ${input.odometer.trim()} กม.` : "",
      input.recipient?.trim() ? `ผู้รับ: ${input.recipient.trim()}` : "",
      input.documentNo?.trim() ? `เอกสารส่งมอบ: ${input.documentNo.trim()}` : "",
      input.note?.trim() || "",
    ]
      .filter(Boolean)
      .join(" · "),
    photos: input.photos,
    odometer: input.odometer?.trim() || undefined,
    loadedQty: input.loadedQty,
    recipient: input.recipient?.trim() || undefined,
    documentNo: input.documentNo?.trim() || undefined,
  };

  let nextStatus: TripStatus = trip.status;
  const dateUpdates: {
    departedAt?: Date;
    arrivedAt?: Date;
    deliveredAt?: Date;
  } = {};

  if (input.stepKey === "ready") {
    nextStatus = TripStatus.LOADING;
  } else if (input.stepKey === "in_transit") {
    nextStatus = TripStatus.IN_TRANSIT;
    dateUpdates.departedAt = eventDate;
  } else if (input.stepKey === "arrived") {
    nextStatus = TripStatus.ARRIVED;
    dateUpdates.arrivedAt = eventDate;
  } else if (input.stepKey === "completed") {
    nextStatus = TripStatus.COMPLETED;
    dateUpdates.deliveredAt = eventDate;
  }

  const nextTimeline = [...timeline, newEntry];

  await prisma.$transaction(async (tx) => {
    await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: nextStatus,
        ...dateUpdates,
        timeline: JSON.parse(JSON.stringify(nextTimeline)),
        ...(input.note?.trim() ? { notes: input.note.trim() } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: trip.projectId,
        userId: user.id,
        action: "MOBILE_TRIP_STEP_UPDATED",
        entityId: trip.id,
        data: {
          tripNo: trip.tripNo,
          stepKey: input.stepKey,
          nextStatus,
          photoCount: input.photos.length,
        },
      },
    });
  });

  revalidatePath("/m/transport");
  revalidatePath(`/m/transport/${trip.id}`);
  revalidatePath("/m/transport/history");
  revalidatePath("/transport");
  revalidatePath(`/transport/${trip.tripNo}`);
  revalidatePath("/m/site");
  revalidatePath("/m/site/receiving");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/receiving");

  return { success: true, status: nextStatus, stepKey: input.stepKey };
}

export async function reportMobileTripIssueAction(input: {
  tripId: string;
  issueCategory: string;
  delayMinutes?: number;
  note: string;
  eventAt: string;
  photos: string[];
}) {
  const user = await requireTransportActor();

  const trip = await prisma.transportTrip.findUnique({
    where: { id: input.tripId },
  });
  if (!trip) {
    throw new Error("ไม่พบข้อมูลเที่ยวขนส่งที่ระบุ");
  }
  if (!input.note.trim()) {
    throw new Error("กรุณาระบุรายละเอียดเหตุการณ์หรือปัญหาที่พบ");
  }

  const timeline = parseTripTimeline(trip.timeline);
  const eventDate = input.eventAt && !Number.isNaN(Date.parse(input.eventAt))
    ? new Date(input.eventAt)
    : new Date();

  const issueEntry: TripTimelineEntry = {
    id: `issue-${Date.now()}`,
    type: "ISSUE",
    title: `แจ้งปัญหา: ${input.issueCategory.trim() || "อื่นๆ"}`,
    issueCategory: input.issueCategory.trim() || "อื่นๆ",
    delayMinutes:
      input.delayMinutes && Number.isFinite(Number(input.delayMinutes))
        ? Math.max(0, Math.round(Number(input.delayMinutes)))
        : undefined,
    at: eventDate.toISOString(),
    recordedAt: new Date().toISOString(),
    by: user.name,
    note: [
      input.delayMinutes ? `คาดว่าล่าช้า ${input.delayMinutes} นาที` : "",
      input.note.trim(),
    ]
      .filter(Boolean)
      .join(" · "),
    photos: input.photos,
  };

  const nextTimeline = [...timeline, issueEntry];

  await prisma.$transaction(async (tx) => {
    await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        timeline: JSON.parse(JSON.stringify(nextTimeline)),
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: trip.projectId,
        userId: user.id,
        action: "MOBILE_TRIP_ISSUE_REPORTED",
        entityId: trip.id,
        data: {
          tripNo: trip.tripNo,
          issueCategory: issueEntry.issueCategory,
          delayMinutes: issueEntry.delayMinutes,
          photoCount: input.photos.length,
        },
      },
    });
  });

  revalidatePath(`/m/transport/${trip.id}`);
  revalidatePath("/m/transport/history");
  revalidatePath("/transport");

  return { success: true };
}
