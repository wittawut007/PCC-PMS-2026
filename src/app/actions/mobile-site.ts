"use server";

import { revalidatePath } from "next/cache";
import { NcrStatus, TaskStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { validateReceivingQuantities } from "@/lib/mobile/site-validation";

async function requireSiteActor(allowedRoles: readonly string[]) {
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
  if (!allowedRoles.includes(user.role)) {
    throw new Error("คุณไม่มีสิทธิ์ดำเนินการในขั้นตอนนี้");
  }
  return user;
}

const DAILY_LOG_ROLES = ["SITE_ENGINEER", "PM", "SYSTEM_ADMIN", "ENGINEER"] as const;
const QC_REQUEST_ROLES = ["SITE_ENGINEER", "PM", "SYSTEM_ADMIN", "ENGINEER"] as const;
const QC_DECISION_ROLES = ["QC_INSPECTOR", "PM", "SYSTEM_ADMIN"] as const;
const NCR_FIX_ROLES = ["SITE_ENGINEER", "PM", "SYSTEM_ADMIN", "ENGINEER"] as const;
const NCR_CLOSE_ROLES = ["QC_INSPECTOR", "PM", "SYSTEM_ADMIN"] as const;
const GATE_REQUEST_ROLES = ["SITE_ENGINEER", "PM", "SYSTEM_ADMIN", "ENGINEER"] as const;
const GATE_DECIDE_ROLES = ["QC_INSPECTOR", "ENGINEER", "PM", "SYSTEM_ADMIN"] as const;
const RECEIVING_ROLES = ["SITE_ENGINEER", "QC_INSPECTOR", "WAREHOUSE", "PM", "SYSTEM_ADMIN"] as const;

export async function createMobileDailyLogAction(input: {
  projectId: string;
  packageId: string;
  taskId?: string;
  logDate: string;
  location: string;
  activity: string;
  quantity: number;
  unit: string;
  workers: number;
  workHours: number;
  equipment?: string;
  issues?: string;
  description?: string;
  markTaskDone?: boolean;
  photoIds: string[];
  photoUrls: string[];
}) {
  const user = await requireSiteActor(DAILY_LOG_ROLES);

  if (!input.projectId || !input.packageId) {
    throw new Error("กรุณาเลือกโครงการและชุดงาน");
  }
  if (!input.activity.trim()) {
    throw new Error("กรุณาระบุกิจกรรมหรืองานที่ดำเนินการ");
  }
  if (!input.location.trim()) {
    throw new Error("กรุณาระบุตำแหน่งหรือโซนที่ติดตั้ง");
  }
  const qty = Number(input.quantity);
  if (!Number.isFinite(qty) || qty < 0) {
    throw new Error("ปริมาณงานต้องเป็นตัวเลขที่ไม่ติดลบ");
  }

  const created = await prisma.$transaction(async (tx) => {
    const log = await tx.dailyLog.create({
      data: {
        projectId: input.projectId,
        packageId: input.packageId,
        taskId: input.taskId || null,
        logDate: input.logDate ? new Date(input.logDate) : new Date(),
        location: input.location.trim(),
        activity: input.activity.trim(),
        quantity: qty,
        unit: input.unit.trim() || "หน่วย",
        workers: Math.max(1, Math.round(Number(input.workers) || 1)),
        workHours: Math.max(0.5, Number(input.workHours) || 8),
        equipment: input.equipment?.trim() || null,
        issues: input.issues?.trim() || null,
        description:
          input.description?.trim() ||
          `${input.activity.trim()} ${qty} ${input.unit.trim()} ณ ${input.location.trim()}`,
        status: "SUBMITTED",
        qcStatus: "NOT_VERIFIED",
        photos: input.photoUrls,
        createdById: user.id,
      },
    });

    if (input.photoIds.length > 0) {
      await tx.evidenceFile.updateMany({
        where: { id: { in: input.photoIds }, projectId: input.projectId },
        data: { dailyLogId: log.id },
      });
    }

    if (input.taskId) {
      const task = await tx.task.findFirst({
        where: { id: input.taskId, projectId: input.projectId },
        select: { id: true, status: true, actualStart: true },
      });
      if (task && task.status !== TaskStatus.QC_PASSED) {
        await tx.task.update({
          where: { id: task.id },
          data: {
            status: input.markTaskDone ? TaskStatus.DONE : TaskStatus.IN_PROGRESS,
            actualStart: task.actualStart ?? new Date(),
            ...(input.markTaskDone ? { actualEnd: new Date() } : {}),
          },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        projectId: input.projectId,
        userId: user.id,
        action: "MOBILE_DAILY_LOG_SUBMITTED",
        entityId: log.id,
        data: {
          title: log.activity,
          quantity: qty,
          unit: log.unit,
          location: log.location,
          photoCount: input.photoUrls.length,
        },
      },
    });

    return log;
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/qc");
  revalidatePath("/installation");
  revalidatePath(`/projects/${input.projectId}`);

  return { success: true, logId: created.id };
}

export async function requestMobileQcInspectionAction(input: {
  projectId: string;
  packageId: string;
  scope: string;
  drawingRef?: string;
  notes?: string;
  photoUrls: string[];
}) {
  const user = await requireSiteActor(QC_REQUEST_ROLES);

  if (!input.projectId || !input.packageId || !input.scope.trim()) {
    throw new Error("กรุณาระบุชุดงานและขอบเขตงานที่ขอตรวจ QC");
  }

  const inspectionNo = `IR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const created = await prisma.$transaction(async (tx) => {
    const ins = await tx.qcInspection.create({
      data: {
        inspectionNo,
        projectId: input.projectId,
        packageId: input.packageId,
        scope: input.scope.trim(),
        drawingRef: input.drawingRef?.trim() || null,
        status: "PENDING",
        inspector: "รอเจ้าหน้าที่ QC ตรวจรับ",
        notes: input.notes?.trim() || null,
        photos: input.photoUrls,
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: input.projectId,
        userId: user.id,
        action: "MOBILE_QC_REQUESTED",
        entityId: ins.id,
        data: {
          inspectionNo: ins.inspectionNo,
          scope: ins.scope,
          photoCount: input.photoUrls.length,
        },
      },
    });

    return ins;
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/qc");
  revalidatePath("/installation");

  return { success: true, inspectionId: created.id, inspectionNo: created.inspectionNo };
}

export async function decideMobileQcInspectionAction(input: {
  inspectionId: string;
  decision: "APPROVED" | "RE_INSPECT" | "REJECTED";
  notes: string;
  checklist: Array<{ label: string; checked: boolean }>;
  photoUrls: string[];
}) {
  const user = await requireSiteActor(QC_DECISION_ROLES);

  const inspection = await prisma.qcInspection.findUnique({
    where: { id: input.inspectionId },
  });
  if (!inspection) {
    throw new Error("ไม่พบใบคำขอตรวจ QC นี้");
  }

  if (input.decision !== "APPROVED" && !input.notes.trim()) {
    throw new Error("กรุณาระบุหมายเหตุหรือจุดที่ต้องแก้ไขเมื่อไม่อนุมัติ/ส่งตรวจซ้ำ");
  }

  const existingPhotos = Array.isArray(inspection.photos)
    ? inspection.photos.filter((p): p is string => typeof p === "string")
    : [];
  const mergedPhotos = [...new Set([...existingPhotos, ...input.photoUrls])];

  const updated = await prisma.$transaction(async (tx) => {
    let ncrCode = inspection.ncrCode;

    if (input.decision === "REJECTED" || input.decision === "RE_INSPECT") {
      const existingNcr = await tx.ncrRecord.findFirst({
        where: { referenceDoc: inspection.inspectionNo },
      });
      if (existingNcr) {
        ncrCode = existingNcr.code;
      } else {
        const newNcrCode = `NCR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await tx.ncrRecord.create({
          data: {
            code: newNcrCode,
            projectId: inspection.projectId,
            description: input.notes.trim() || `พบข้อบกพร่องจากการตรวจ ${inspection.inspectionNo}`,
            severity: input.decision === "REJECTED" ? "CRITICAL" : "MAJOR",
            location: inspection.scope || "หน้างาน",
            referenceDoc: inspection.inspectionNo,
            assignedTo: "วิศวกรหน้างาน",
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            status: NcrStatus.OPEN,
            correctiveAction: "ดำเนินการแก้ไขตามความเห็น QC และแนบหลักฐานขอตรวจซ้ำ",
            history: [
              {
                title: `เปิด NCR จาก ${inspection.inspectionNo}`,
                at: new Date().toLocaleDateString("th-TH"),
                by: user.name,
                done: true,
              },
            ],
          },
        });
        ncrCode = newNcrCode;
      }
    }

    const row = await tx.qcInspection.update({
      where: { id: inspection.id },
      data: {
        status: input.decision,
        inspector: user.name,
        inspectedAt: new Date(),
        checklist: input.checklist,
        notes: input.notes.trim() || inspection.notes,
        photos: mergedPhotos,
        ncrCode,
      },
    });

    if (input.decision === "APPROVED" && inspection.packageId) {
      await tx.dailyLog.updateMany({
        where: {
          projectId: inspection.projectId,
          packageId: inspection.packageId,
          qcStatus: "NOT_VERIFIED",
        },
        data: { qcStatus: "VERIFIED" },
      });
    }

    await tx.auditLog.create({
      data: {
        projectId: inspection.projectId,
        userId: user.id,
        action: "MOBILE_QC_DECIDED",
        entityId: row.id,
        data: {
          inspectionNo: row.inspectionNo,
          decision: input.decision,
          ncrCode,
        },
      },
    });

    return row;
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/qc");
  revalidatePath(`/m/site/qc/${inspection.id}`);
  revalidatePath("/m/owner");
  revalidatePath("/installation");

  return { success: true, status: updated.status, ncrCode: updated.ncrCode };
}

export async function submitMobileNcrAction(input: {
  ncrId: string;
  actionType: "SUBMIT_CORRECTION" | "CLOSE";
  notes: string;
  photoUrls: string[];
}) {
  const user = await requireSiteActor(
    input.actionType === "CLOSE" ? NCR_CLOSE_ROLES : NCR_FIX_ROLES
  );

  const ncr = await prisma.ncrRecord.findUnique({ where: { id: input.ncrId } });
  if (!ncr) {
    throw new Error("ไม่พบรายการ NCR นี้");
  }
  if (!input.notes.trim()) {
    throw new Error("กรุณากรอกรายละเอียดการดำเนินการ");
  }

  const nextStatus =
    input.actionType === "CLOSE" ? NcrStatus.CLOSED : NcrStatus.PENDING_REVIEW;
  const existingHistory = Array.isArray(ncr.history) ? [...ncr.history] : [];
  existingHistory.push({
    title: input.actionType === "CLOSE" ? "ปิดรายการ NCR" : "บันทึกแก้ไขและส่งตรวจซ้ำ",
    at: new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
    by: user.name,
    note: input.notes.trim(),
    photos: input.photoUrls,
    done: true,
  });

  await prisma.$transaction(async (tx) => {
    await tx.ncrRecord.update({
      where: { id: ncr.id },
      data: {
        status: nextStatus,
        ...(input.actionType === "SUBMIT_CORRECTION"
          ? { correctiveAction: input.notes.trim() }
          : { verificationNotes: input.notes.trim(), closedAt: new Date() }),
        history: existingHistory,
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: ncr.projectId,
        userId: user.id,
        action: "MOBILE_NCR_UPDATED",
        entityId: ncr.id,
        data: {
          code: ncr.code,
          actionType: input.actionType,
          nextStatus,
        },
      },
    });
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/qc");
  revalidatePath(`/m/site/ncr/${ncr.id}`);
  revalidatePath("/installation");

  return { success: true, status: nextStatus };
}

export async function updateMobileApprovalGateAction(input: {
  gateId: string;
  actionType: "REQUEST" | "APPROVE" | "REJECT";
  testResult?: string;
  standardRef?: string;
  notes?: string;
}) {
  const user = await requireSiteActor(
    input.actionType === "REQUEST" ? GATE_REQUEST_ROLES : GATE_DECIDE_ROLES
  );

  const gate = await prisma.approvalGate.findUnique({ where: { id: input.gateId } });
  if (!gate) {
    throw new Error("ไม่พบข้อมูลประตูอนุมัติ (Approval Gate)");
  }

  const nextStatus =
    input.actionType === "APPROVE"
      ? "APPROVED"
      : input.actionType === "REJECT"
      ? "REJECTED"
      : "PENDING_APPROVAL";

  await prisma.$transaction(async (tx) => {
    await tx.approvalGate.update({
      where: { id: gate.id },
      data: {
        status: nextStatus,
        testResult: input.testResult?.trim() || gate.testResult,
        standardRef: input.standardRef?.trim() || gate.standardRef,
        notes: input.notes?.trim() || gate.notes,
        ...(input.actionType !== "REQUEST" ? { approver: user.name } : {}),
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: gate.projectId,
        userId: user.id,
        action: "MOBILE_GATE_UPDATED",
        entityId: gate.id,
        data: {
          gateCode: gate.gateCode,
          actionType: input.actionType,
          nextStatus,
        },
      },
    });
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/qc");
  revalidatePath(`/m/site/gates/${gate.id}`);
  revalidatePath("/installation/gates/pt");

  return { success: true, status: nextStatus };
}

export async function submitMobileReceivingAction(input: {
  tripId: string;
  goodQty: number;
  badQty: number;
  missingQty: number;
  damageNotes: string;
  photoUrls: string[];
}) {
  const user = await requireSiteActor(RECEIVING_ROLES);

  const check = validateReceivingQuantities({
    goodQty: input.goodQty,
    badQty: input.badQty,
    missingQty: input.missingQty,
    damageNotes: input.damageNotes,
  });
  if (!check.ok) {
    throw new Error(check.error);
  }

  const trip = await prisma.transportTrip.findUnique({
    where: { id: input.tripId },
    select: { id: true, tripNo: true, projectId: true, cargoQty: true },
  });
  if (!trip) {
    throw new Error("ไม่พบเที่ยวรถขนส่งที่ระบุ");
  }

  const actualQty = Number(input.goodQty) + Number(input.badQty);

  await prisma.$transaction(async (tx) => {
    await tx.receivingRecord.upsert({
      where: { tripId: trip.id },
      update: {
        receivedAt: new Date(),
        receivedBy: user.name,
        actualQty,
        goodQty: Number(input.goodQty),
        badQty: Number(input.badQty),
        missingQty: Number(input.missingQty),
        damageNotes: input.damageNotes.trim() || null,
        attachedFiles: input.photoUrls,
        status: check.status,
        notes: `ตรวจรับหน้างาน: ดี ${input.goodQty} / เสียหาย ${input.badQty} / ขาดส่ง ${input.missingQty}`,
      },
      create: {
        tripId: trip.id,
        receivedAt: new Date(),
        receivedBy: user.name,
        deliveredQty: trip.cargoQty || check.total,
        actualQty,
        goodQty: Number(input.goodQty),
        badQty: Number(input.badQty),
        missingQty: Number(input.missingQty),
        damageNotes: input.damageNotes.trim() || null,
        attachedFiles: input.photoUrls,
        status: check.status,
        notes: `ตรวจรับหน้างาน: ดี ${input.goodQty} / เสียหาย ${input.badQty} / ขาดส่ง ${input.missingQty}`,
      },
    });

    await tx.auditLog.create({
      data: {
        projectId: trip.projectId,
        userId: user.id,
        action: "MOBILE_RECEIVING_RECORDED",
        entityId: trip.id,
        data: {
          tripNo: trip.tripNo,
          status: check.status,
          goodQty: input.goodQty,
          badQty: input.badQty,
          missingQty: input.missingQty,
          photoCount: input.photoUrls.length,
        },
      },
    });
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/receiving");
  revalidatePath(`/m/site/receiving/${trip.id}`);
  revalidatePath("/m/transport");
  revalidatePath(`/m/transport/${trip.id}`);
  revalidatePath("/transport");

  return { success: true, status: check.status };
}
