"use server";

import { revalidatePath } from "next/cache";
import { NcrStatus, TaskStatus, WorkPackageStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { validateReceivingQuantities } from "@/lib/mobile/site-validation";
import { isApprovalCheckpointTask } from "@/lib/mobile/task-checkpoints";

async function validateCameraEvidence(projectId: string, photoIds: string[]) {
  if (photoIds.length === 0) return;
  const evidence = await prisma.evidenceFile.findMany({
    where: { id: { in: photoIds }, projectId },
    select: { id: true, captureSource: true, latitude: true, longitude: true, capturedAt: true },
  });
  const allowedSources =
    process.env.NODE_ENV === "development"
      ? new Set(["camera", "dev_test"])
      : new Set(["camera"]);
  if (
    evidence.length !== photoIds.length ||
    evidence.some(
      (e) =>
        !e.captureSource ||
        !allowedSources.has(e.captureSource) ||
        e.latitude === null ||
        e.longitude === null ||
        e.capturedAt === null
    )
  ) {
    throw new Error("ภาพหลักฐานต้องถ่ายจากกล้องพร้อมวันเวลาและพิกัดตำแหน่งเท่านั้น");
  }
}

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
  if (input.photoIds.length === 0) {
    throw new Error("กรุณาถ่ายภาพหน้างานอย่างน้อย 1 ภาพ");
  }
  await validateCameraEvidence(input.projectId, input.photoIds);

  if (input.taskId) {
    const targetTask = await prisma.task.findFirst({
      where: { id: input.taskId, projectId: input.projectId },
      select: { id: true, code: true, name: true, isGate: true },
    });
    if (targetTask && isApprovalCheckpointTask(targetTask)) {
      throw new Error(
        "ขั้นตอนนี้เป็นจุดอนุมัติโดย QC ไม่อนุญาตให้บันทึกผลงานเอง กรุณาส่งคำขอตรวจคุณภาพ (QC)"
      );
    }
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

    if (input.packageId) {
      const pkg = await tx.workPackage.findFirst({
        where: { id: input.packageId, projectId: input.projectId },
        select: { id: true, status: true },
      });
      if (pkg && (pkg.status === WorkPackageStatus.PENDING || pkg.status === WorkPackageStatus.READY)) {
        await tx.workPackage.update({
          where: { id: pkg.id },
          data: { status: WorkPackageStatus.IN_PROGRESS },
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
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath("/installation");
  revalidatePath(`/projects/${input.projectId}`);
  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/m/owner");

  return { success: true, logId: created.id };
}

export async function requestMobileQcInspectionAction(input: {
  projectId: string;
  packageId: string;
  taskId?: string;
  scope: string;
  drawingRef?: string;
  notes?: string;
  photoIds?: string[];
  photoUrls: string[];
}) {
  const user = await requireSiteActor(QC_REQUEST_ROLES);

  if (!input.projectId || !input.packageId || !input.scope.trim()) {
    throw new Error("กรุณาระบุชุดงานและขอบเขตงานที่ขอตรวจ QC");
  }

  if (input.photoIds && input.photoIds.length > 0) {
    await validateCameraEvidence(input.projectId, input.photoIds);
  }

  if (input.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: input.taskId, projectId: input.projectId, packageId: input.packageId },
      select: { id: true },
    });
    if (!task) {
      throw new Error("ไม่พบขั้นตอนที่ต้องการส่งตรวจในชุดงานนี้");
    }
    const existingPending = await prisma.qcInspection.findFirst({
      where: {
        projectId: input.projectId,
        taskId: input.taskId,
        status: "PENDING",
      },
      select: { inspectionNo: true },
    });
    if (existingPending) {
      throw new Error(
        `มีคำขอตรวจ ${existingPending.inspectionNo} สำหรับจุดนี้อยู่ระหว่างรอ QC แล้ว`
      );
    }
  }

  const inspectionNo = `IR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const created = await prisma.$transaction(async (tx) => {
    const pkg = await tx.workPackage.findFirst({
      where: { id: input.packageId, projectId: input.projectId },
      select: { code: true },
    });

    const ins = await tx.qcInspection.create({
      data: {
        inspectionNo,
        projectId: input.projectId,
        packageId: input.packageId,
        taskId: input.taskId || null,
        scope: input.scope.trim(),
        drawingRef: input.drawingRef?.trim() || null,
        status: "PENDING",
        inspector: "รอเจ้าหน้าที่ QC ตรวจรับ",
        notes: input.notes?.trim() || null,
        photos: input.photoUrls,
      },
    });

    if (input.taskId) {
      const task = await tx.task.findFirst({
        where: { id: input.taskId, projectId: input.projectId },
        select: { id: true, code: true, gateCode: true, status: true, actualStart: true },
      });
      if (task && task.status !== TaskStatus.QC_PASSED) {
        await tx.task.update({
          where: { id: task.id },
          data: {
            status: TaskStatus.IN_PROGRESS,
            actualStart: task.actualStart ?? new Date(),
          },
        });
      }
      if (task) {
        const codes = [...new Set([task.gateCode, task.code].filter((c): c is string => Boolean(c)))];
        if (codes.length > 0) {
          await tx.approvalGate.updateMany({
            where: {
              projectId: input.projectId,
              gateCode: { in: codes },
              status: { in: ["WAITING", "REJECTED"] },
            },
            data: { status: "PENDING_APPROVAL" },
          });
        }
      }
    }

    await tx.approvalTask.create({
      data: {
        projectId: input.projectId,
        requestCode: ins.inspectionNo,
        title: "ขอตรวจ QC",
        category: "QC",
        requestedBy: user.name,
        assignedRole: "QC",
        packageCode: pkg?.code ?? null,
        bomRef: ins.drawingRef || "Checklist QC",
        requiredDate: new Date(),
        dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        status: "PENDING",
        statusLabel: "รอ QC",
        tabGroup: "WAITING_ME",
        details: {
          summary: ins.scope || "",
          notes: ins.notes || "",
        },
        referenceDoc: ins.inspectionNo,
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
          taskId: input.taskId || null,
          photoCount: input.photoUrls.length,
        },
      },
    });

    return ins;
  });

  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath("/installation");
  revalidatePath("/approvals");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${input.projectId}`);
  revalidatePath("/reports");
  revalidatePath("/owner");

  return { success: true, inspectionId: created.id, inspectionNo: created.inspectionNo };
}

export async function decideMobileQcInspectionAction(input: {
  inspectionId: string;
  decision: "APPROVED" | "RE_INSPECT" | "REJECTED";
  notes: string;
  checklist: Array<{ label: string; checked: boolean }>;
  photoIds?: string[];
  photoUrls: string[];
}) {
  const user = await requireSiteActor(QC_DECISION_ROLES);

  const inspection = await prisma.qcInspection.findUnique({
    where: { id: input.inspectionId },
  });
  if (!inspection) {
    throw new Error("ไม่พบใบคำขอตรวจ QC นี้");
  }

  if (input.photoIds && input.photoIds.length > 0) {
    await validateCameraEvidence(inspection.projectId, input.photoIds);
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

    if (inspection.taskId) {
      const linkedTask = await tx.task.findUnique({
        where: { id: inspection.taskId },
        select: { id: true, code: true, gateCode: true },
      });
      if (linkedTask) {
        await tx.task.update({
          where: { id: linkedTask.id },
          data:
            input.decision === "APPROVED"
              ? { status: TaskStatus.QC_PASSED, actualEnd: new Date() }
              : { status: TaskStatus.BLOCKED },
        });
        const gateCodes = [
          ...new Set([linkedTask.gateCode, linkedTask.code].filter((c): c is string => Boolean(c))),
        ];
        if (gateCodes.length > 0) {
          await tx.approvalGate.updateMany({
            where: {
              projectId: inspection.projectId,
              gateCode: { in: gateCodes },
            },
            data: {
              status: input.decision === "APPROVED" ? "APPROVED" : "REJECTED",
              approver: user.name,
            },
          });
        }
      }
    }

    if (input.decision === "APPROVED" && inspection.packageId) {
      const logsToVerify = await tx.dailyLog.findMany({
        where: {
          projectId: inspection.projectId,
          packageId: inspection.packageId,
          qcStatus: "NOT_VERIFIED",
        },
        select: { id: true, taskId: true },
      });

      await tx.dailyLog.updateMany({
        where: {
          projectId: inspection.projectId,
          packageId: inspection.packageId,
          qcStatus: "NOT_VERIFIED",
        },
        data: { qcStatus: "VERIFIED" },
      });

      const donePromoted = await tx.task.updateMany({
        where: {
          projectId: inspection.projectId,
          packageId: inspection.packageId,
          isGate: false,
          status: TaskStatus.DONE,
        },
        data: {
          status: TaskStatus.QC_PASSED,
          actualEnd: new Date(),
        },
      });

      if (donePromoted.count === 0) {
        const linkedTaskIds = [...new Set(logsToVerify.map((l) => l.taskId).filter((id): id is string => Boolean(id)))];
        if (linkedTaskIds.length > 0) {
          await tx.task.updateMany({
            where: {
              id: { in: linkedTaskIds },
              projectId: inspection.projectId,
              packageId: inspection.packageId,
              isGate: false,
              status: TaskStatus.IN_PROGRESS,
            },
            data: {
              status: TaskStatus.QC_PASSED,
              actualEnd: new Date(),
            },
          });
        }
      }

      const pkgTasks = await tx.task.findMany({
        where: {
          projectId: inspection.projectId,
          packageId: inspection.packageId,
          isGate: false,
          status: { not: TaskStatus.SKIPPED },
        },
        select: { status: true },
      });
      const allQcPassed = pkgTasks.length > 0 && pkgTasks.every((t) => t.status === TaskStatus.QC_PASSED);
      await tx.workPackage.update({
        where: { id: inspection.packageId },
        data: {
          status: allQcPassed ? WorkPackageStatus.COMPLETED : WorkPackageStatus.IN_PROGRESS,
        },
      });
    }

    await tx.approvalTask.updateMany({
      where: {
        projectId: inspection.projectId,
        requestCode: inspection.inspectionNo,
      },
      data:
        input.decision === "APPROVED"
          ? {
              status: "APPROVED",
              statusLabel: "ผ่าน QC",
              tabGroup: "HISTORY",
              assignedTo: user.name,
            }
          : {
              status: "REJECTED",
              statusLabel: "ส่งกลับแก้ไข",
              tabGroup: "RETURNED",
              assignedTo: user.name,
              referenceDoc: ncrCode || inspection.inspectionNo,
            },
    });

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
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath(`/m/site/qc/${inspection.id}`);
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath(`/m/qc/inspections/${inspection.id}`);
  revalidatePath("/m/qc/ncr");
  revalidatePath("/m/owner");
  revalidatePath("/installation");
  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${inspection.projectId}`);
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/approvals");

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
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/ncr");
  revalidatePath(`/m/qc/ncr/${ncr.id}`);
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

    if (input.actionType === "REQUEST") {
      const existingApproval = await tx.approvalTask.findFirst({
        where: {
          projectId: gate.projectId,
          requestCode: gate.gateCode,
          status: "PENDING",
        },
      });
      if (!existingApproval) {
        await tx.approvalTask.create({
          data: {
            projectId: gate.projectId,
            requestCode: gate.gateCode,
            title: gate.title,
            category: "GATE",
            requestedBy: user.name,
            assignedRole: "วิศวกร / QC",
            bomRef: input.standardRef?.trim() || gate.standardRef || "Approval Gate",
            requiredDate: new Date(),
            dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            status: "PENDING",
            statusLabel: "รออนุมัติ Gate",
            tabGroup: "WAITING_ME",
            details: {
              summary: gate.unlockedAction,
              notes: input.notes?.trim() || gate.notes || "",
            },
            referenceDoc: gate.gateCode,
          },
        });
      }
    } else if (input.actionType === "APPROVE") {
      await tx.task.updateMany({
        where: {
          projectId: gate.projectId,
          isGate: true,
          gateCode: gate.gateCode,
          ...(gate.packageId ? { packageId: gate.packageId } : {}),
        },
        data: {
          status: TaskStatus.QC_PASSED,
          actualEnd: new Date(),
        },
      });
      await tx.approvalTask.updateMany({
        where: { projectId: gate.projectId, requestCode: gate.gateCode },
        data: {
          status: "APPROVED",
          statusLabel: "อนุมัติแล้ว",
          tabGroup: "HISTORY",
          assignedTo: user.name,
        },
      });
    } else if (input.actionType === "REJECT") {
      await tx.task.updateMany({
        where: {
          projectId: gate.projectId,
          isGate: true,
          gateCode: gate.gateCode,
          ...(gate.packageId ? { packageId: gate.packageId } : {}),
        },
        data: {
          status: TaskStatus.BLOCKED,
        },
      });
      await tx.approvalTask.updateMany({
        where: { projectId: gate.projectId, requestCode: gate.gateCode },
        data: {
          status: "REJECTED",
          statusLabel: "ไม่ผ่าน Gate",
          tabGroup: "RETURNED",
          assignedTo: user.name,
        },
      });
    }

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
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/ncr");
  revalidatePath(`/m/qc/gates/${gate.id}`);
  revalidatePath("/installation/gates/pt");
  revalidatePath("/installation");
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${gate.projectId}`);
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/approvals");
  revalidatePath("/m/owner");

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
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/receiving");
  revalidatePath(`/m/qc/receiving/${trip.id}`);
  revalidatePath("/m/transport");
  revalidatePath(`/m/transport/${trip.id}`);
  revalidatePath("/transport");

  return { success: true, status: check.status };
}
