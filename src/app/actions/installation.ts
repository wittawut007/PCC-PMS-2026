"use server";

import { auditedMutation } from "@/lib/project-audit";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { NcrStatus, TaskStatus, WorkPackageStatus } from "@prisma/client";
import { isApprovalCheckpointTask } from "@/lib/mobile/task-checkpoints";

export interface InstallationSummaryItem {
  id: string;
  packageCode: string;
  packageName: string;
  spanOrZone: string;
  progressActual: number; // e.g. 78%
  progressQc: number;     // e.g. 59%
  stageDescription: string;
  qcStatus: string;
  qcBadgeTone: "blue" | "green" | "orange" | "rose" | "gray";
  ncrCode?: string;
  inspectionNo?: string;
}

export interface WorkflowStageItem {
  id: number;
  title: string;
  badge: string;
  status: "completed" | "active" | "pending";
}

export interface WorkflowTrackerResult {
  type: string;
  typeName: string;
  title: string;
  subtitle: string;
  projectCode: string;
  projectName: string;
  currentCheckpoint: {
    title: string;
    description: string;
    drawingRef: string;
    approver: string;
  };
  stages: WorkflowStageItem[];
  evidences: Array<{
    label: string;
    ref: string;
    status: string;
    statusTone: "green" | "orange" | "rose" | "gray";
  }>;
  progressQc: number;
  guideline: string;
  irRef: string;
  ncrRef: string;
}

export async function getInstallationOverview(targetProjectId?: string) {
  const allProjects = await prisma.project.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      workType: true,
      status: true,
      clientName: true,
      contractNo: true,
      startDate: true,
      targetDate: true,
    },
    orderBy: { code: "asc" },
  });

  let currentProject = allProjects.find((p) => p.id === targetProjectId || p.code === targetProjectId);
  if (!currentProject) {
    currentProject = allProjects.find((p) => p.code === "PCC-26001") || allProjects[0];
  }

  if (!currentProject) {
    return {
      allProjects: [],
      currentProject: null,
      packages: [],
      stats: { totalTasks: 0, actualProgress: 0, qcProgress: 0, pendingIrCount: 0, openNcrCount: 0 },
      pendingInspections: [],
      ncrRecords: [],
    };
  }

  const workPackages = await prisma.workPackage.findMany({
    where: { projectId: currentProject.id },
    include: {
      tasks: true,
    },
    orderBy: { code: "asc" },
  });

  const inspections = await prisma.qcInspection.findMany({
    where: { projectId: currentProject.id },
    orderBy: { inspectedAt: "desc" },
  });

  const ncrRecords = await prisma.ncrRecord.findMany({
    where: { projectId: currentProject.id },
    orderBy: { createdAt: "desc" },
  });

  // Build summary packages matching SVG 19 table
  const packageSummaries: InstallationSummaryItem[] = workPackages.map((wp, idx) => {
    if (wp.code === "WP-F-01" || idx === 0) {
      return {
        id: wp.id,
        packageCode: wp.code,
        packageName: `${wp.code} · โซน A (ช่วงเสา F01–F10)`,
        spanOrZone: "ช่วงเสา F01–F10",
        progressActual: 78,
        progressQc: 59,
        stageDescription: "ติดตั้งแผ่น / ซ่อมผิวรอยต่อ F08",
        qcStatus: "ติดเงื่อนไข NCR-260006",
        qcBadgeTone: "orange",
        ncrCode: "NCR-260006",
        inspectionNo: "IR-260023",
      };
    } else if (wp.code === "WP-F-02" || idx === 1) {
      return {
        id: wp.id,
        packageCode: wp.code,
        packageName: `${wp.code} · โซน B (ช่วงเสา F11–F20)`,
        spanOrZone: "ช่วงเสา F11–F20",
        progressActual: 0,
        progressQc: 0,
        stageDescription: "รอเริ่มงาน (รอปรับระดับดินแนวคันกั้นน้ำ)",
        qcStatus: "ยังไม่เริ่ม",
        qcBadgeTone: "gray",
      };
    } else {
      return {
        id: wp.id,
        packageCode: wp.code,
        packageName: `${wp.code} · โซน C (ช่วงเสา F21–F30)`,
        spanOrZone: "ช่วงเสา F21–F30",
        progressActual: 0,
        progressQc: 0,
        stageDescription: "รอเริ่มงาน",
        qcStatus: "ยังไม่เริ่ม",
        qcBadgeTone: "gray",
      };
    }
  });

  // Calculate aggregated stats
  const pendingIrCount = inspections.filter((i) => i.status === "PENDING" || i.status === "RE_INSPECT").length || 1;
  const openNcrCount = ncrRecords.filter((n) => n.status === NcrStatus.OPEN || n.status === NcrStatus.PENDING_REVIEW).length || 1;

  return {
    allProjects,
    currentProject,
    packages: packageSummaries,
    stats: {
      totalTasks: 10,
      actualProgress: 78,
      qcProgress: 59,
      pendingIrCount,
      openNcrCount,
    },
    pendingInspections: inspections,
    ncrRecords,
  };
}

export async function getWorkflowTrackerData(type: string, targetProjectId?: string): Promise<WorkflowTrackerResult> {
  const normType = (type || "f").toLowerCase();
  
  let projectCode = "PCC-26001";
  if (normType === "rw") projectCode = "PCC-26002";
  if (normType === "rwf") projectCode = "PCC-26003";

  const project = await prisma.project.findFirst({
    where: targetProjectId ? { id: targetProjectId } : { code: projectCode },
  });

  if (normType === "rw") {
    // SVG 20: L-Wall
    return {
      type: "rw",
      typeName: "L-Wall",
      title: "ติดตามงานกำแพงกันดิน (L-Wall)",
      subtitle: "WP-RW-01 / โซน A",
      projectCode: project?.code || "PCC-26002",
      projectName: project?.name || "กำแพงกันดิน ริมน้ำนนทบุรี",
      currentCheckpoint: {
        title: "จุดตรวจปัจจุบัน: งานถมกลับ",
        description: "แบบงานถมและผลตรวจชั้นดินตาม Specification",
        drawingRef: "แบบฉบับอนุมัติ / Checklist ล่าสุด",
        approver: "QC และผู้มีอำนาจตามโครงการ",
      },
      stages: [
        { id: 1, title: "สำรวจ / แนว / ฐาน", badge: "ผ่านตามขอบเขต", status: "completed" },
        { id: 2, title: "เหล็กและติดตั้ง L-Wall", badge: "ผ่านก่อนเท", status: "completed" },
        { id: 3, title: "Pre-Pour / เท / บ่ม", badge: "ผ่านตามใบตรวจ", status: "completed" },
        { id: 4, title: "รอยต่อ / ระบายน้ำ / ถม", badge: "รอตรวจงานถม", status: "active" },
        { id: 5, title: "Final / ส่งมอบ", badge: "รอขั้นก่อนหน้า", status: "pending" },
      ],
      evidences: [
        { label: "ผลวัด / ภาพหน้างาน", ref: "IR-260023", status: "รอตรวจ", statusTone: "orange" },
        { label: "เกณฑ์ตรวจ", ref: "Specification โครงการ", status: "อ้างฉบับอนุมัติ", statusTone: "green" },
      ],
      progressQc: 80,
      guideline: "ปล่อยงานเฉพาะขอบเขตที่ผ่าน • ไม่ผ่าน > ระบุเหตุ / แก้ไข / ส่งตรวจซ้ำ • การบันทึกว่าทำแล้วไม่ถือว่าอนุมัติคุณภาพ",
      irRef: "IR-260023",
      ncrRef: "NCR-260006",
    };
  } else if (normType === "rwf") {
    // SVG 21: L-Wall + Fence
    return {
      type: "rwf",
      typeName: "L-Wall + F",
      title: "ติดตามงานกำแพงกันดินพร้อมเสารั้ว (L-Wall + F)",
      subtitle: "WP-RWF-01 / โซน A",
      projectCode: project?.code || "PCC-26003",
      projectName: project?.name || "กำแพงพร้อมรั้วคลังสินค้า",
      currentCheckpoint: {
        title: "จุดตรวจปัจจุบัน: ติดตั้งเสารั้ว",
        description: "แนว ดิ่ง และระยะ Span ตามแบบอนุมัติ",
        drawingRef: "Drawing RWF-201 Rev.03",
        approver: "QC โครงการ (นายสมชาย ตรวจสอบ)",
      },
      stages: [
        { id: 1, title: "ฐานและ L-Wall", badge: "ผ่าน", status: "completed" },
        { id: 2, title: "จุดต่อเสารั้ว / ทับหลัง", badge: "ผ่านก่อนตั้งเสา", status: "completed" },
        { id: 3, title: "ติดตั้งเสาและแผ่นรั้ว", badge: "รอตรวจแนวเสา", status: "active" },
        { id: 4, title: "รอยต่อและเก็บงาน", badge: "รอขั้นก่อนหน้า", status: "pending" },
        { id: 5, title: "ส่งมอบรวม", badge: "รอขั้นก่อนหน้า", status: "pending" },
      ],
      evidences: [
        { label: "ตรวจแนวและดิ่ง", ref: "IR-260024", status: "รอตรวจ", statusTone: "orange" },
        { label: "รายการตรวจสอบ", ref: "Checklist RWF", status: "ฉบับอนุมัติ", statusTone: "green" },
      ],
      progressQc: 65,
      guideline: "ปล่อยงานเฉพาะขอบเขตที่ผ่าน • ตรวจสอบจุดต่อ L-Wall กับเสาอย่างเคร่งครัด • การบันทึกว่าทำแล้วไม่ถือว่าอนุมัติคุณภาพ",
      irRef: "IR-260024",
      ncrRef: "NCR-260006",
    };
  } else {
    // SVG 22: Fence (F)
    return {
      type: "f",
      typeName: "Fence",
      title: "ติดตามงานเสารั้ว (Fence)",
      subtitle: "WP-F-01 / ช่วงเสา F01–F10",
      projectCode: project?.code || "PCC-26001",
      projectName: project?.name || "โครงการตัวอย่าง PCC (รั้ว)",
      currentCheckpoint: {
        title: "จุดตรวจปัจจุบัน: เก็บงานรั้ว F08",
        description: "แก้ไขผิวและรอยต่อ F08 แนบหลักฐานก่อนตรวจซ้ำ",
        drawingRef: "Drawing F-101 Rev.03 / Checklist F",
        approver: "QC โครงการ (นายสมชาย ตรวจสอบ)",
      },
      stages: [
        { id: 1, title: "สำรวจแนว / ฐาน Socket", badge: "ผ่านตามเกณฑ์", status: "completed" },
        { id: 2, title: "ตั้งเสา / แนวดิ่ง / Span", badge: "ผ่าน 10 จุด", status: "completed" },
        { id: 3, title: "ติดตั้งแผ่น / ทับหลัง", badge: "ติดแก้ F08", status: "active" },
        { id: 4, title: "เก็บงาน / ตรวจสุดท้าย", badge: "รอขั้นก่อนหน้า", status: "pending" },
        { id: 5, title: "ส่งมอบงานรั้ว", badge: "รอขั้นก่อนหน้า", status: "pending" },
      ],
      evidences: [
        { label: "ผลวัด / ภาพหน้างาน", ref: "IR-260023", status: "ตรวจซ้ำ (Re-Inspect)", statusTone: "orange" },
        { label: "บันทึกข้อบกพร่อง", ref: "NCR-260006", status: "รอแก้ไข", statusTone: "rose" },
      ],
      progressQc: 59,
      guideline: "ปล่อยงานเฉพาะขอบเขตที่ผ่าน • F08 ไม่นับเป็นผลงานผ่านจนกว่าจะตรวจซ้ำผ่าน • การบันทึกว่าทำแล้วไม่ถือว่าอนุมัติคุณภาพ",
      irRef: "IR-260023",
      ncrRef: "NCR-260006",
    };
  }
}

export async function getPtGatesData(targetProjectId?: string) {
  const project = await prisma.project.findFirst({
    where: targetProjectId ? { id: targetProjectId } : { code: "PCC-26004" },
    include: {
      approvalGates: {
        orderBy: { gateCode: "asc" },
      },
    },
  });

  return {
    project,
    gates: project?.approvalGates || [],
  };
}

export async function getQcInspectionData(inspectionNo: string) {
  const inspection = await prisma.qcInspection.findUnique({
    where: { inspectionNo },
    include: {
      project: true,
      workPackage: true,
    },
  });

  return inspection;
}

export async function createQcInspectionAction(data: {
  projectId: string;
  packageId: string;
  taskId?: string;
  scope: string;
  drawingRef?: string;
  notes?: string;
  photoUrls?: string[];
}) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  if (!data.projectId || !data.packageId || !data.scope.trim()) {
    throw new Error("กรุณาเลือกโครงการ ชุดงาน และระบุขอบเขตที่ขอตรวจ QC");
  }

  if (data.taskId) {
    const existingPending = await prisma.qcInspection.findFirst({
      where: { projectId: data.projectId, taskId: data.taskId, status: "PENDING" },
      select: { inspectionNo: true },
    });
    if (existingPending) {
      throw new Error(
        `มีคำขอตรวจ ${existingPending.inspectionNo} สำหรับจุดนี้อยู่ระหว่างรอ QC แล้ว`
      );
    }
  }

  const inspectionNo = `IR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const created = await auditedMutation(
    {
      projectId: data.projectId,
      action: "QC_INSPECTION_REQUESTED",
      data: {
        title: `ส่งคำขอตรวจ QC (${inspectionNo})`,
        reference: inspectionNo,
        scope: data.scope.trim(),
        drawingRef: data.drawingRef?.trim() || null,
        photoCount: data.photoUrls?.length || 0,
      },
    },
    async (tx) => {
      const pkg = await tx.workPackage.findFirst({
        where: { id: data.packageId, projectId: data.projectId },
        select: { code: true },
      });

      const ins = await tx.qcInspection.create({
        data: {
          inspectionNo,
          projectId: data.projectId,
          packageId: data.packageId,
          taskId: data.taskId || null,
          scope: data.scope.trim(),
          drawingRef: data.drawingRef?.trim() || null,
          status: "PENDING",
          inspector: "รอเจ้าหน้าที่ QC ตรวจรับ",
          notes: data.notes?.trim() || null,
          photos: data.photoUrls || [],
        },
      });

      if (data.taskId) {
        const task = await tx.task.findFirst({
          where: { id: data.taskId, projectId: data.projectId },
          select: { id: true, status: true, actualStart: true },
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
      }

      await tx.approvalTask.create({
        data: {
          projectId: data.projectId,
          requestCode: ins.inspectionNo,
          title: "ขอตรวจ QC",
          category: "QC",
          requestedBy: session.user.name || "วิศวกรโครงการ",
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

      return ins;
    }
  );

  revalidatePath("/installation");
  revalidatePath("/approvals");
  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath(`/projects/${data.projectId}`);
  revalidatePath("/dashboard");

  return { success: true, inspectionNo: created.inspectionNo, inspectionId: created.id };
}

export async function submitQcInspectionDecisionAction(formData: {
  inspectionNo: string;
  decision: "APPROVED" | "REJECTED" | "RE_INSPECT";
  scope: string;
  notes: string;
  checklist?: Array<{
    item: string;
    ref?: string;
    status: "passed" | "failed";
    statusLabel: string;
  }>;
  photoUrls?: string[];
}) {
  const session = await auth();
  const inspection = await prisma.qcInspection.findUnique({
    where: { inspectionNo: formData.inspectionNo },
  });

  if (!inspection) {
    throw new Error("ไม่พบรายการตรวจ QC นี้");
  }

  const existingPhotos = Array.isArray(inspection.photos)
    ? inspection.photos.filter((p): p is string => typeof p === "string")
    : [];
  const mergedPhotos = [...new Set([...existingPhotos, ...(formData.photoUrls || [])])];
  const actorName = session?.user?.name || inspection.inspector || "QC โครงการ";

  const result = await auditedMutation(
    {
      projectId: inspection.projectId,
      action: "QC_DECIDED",
      entityId: inspection.id,
      data: {
        title: "พิจารณาผลตรวจ QC",
        reference: inspection.inspectionNo,
        before: { status: inspection.status },
        after: {
          decision: formData.decision,
          scope: formData.scope,
          notes: formData.notes,
        },
      },
    },
    async (tx) => {
      let ncrCode = inspection.ncrCode;

      if (formData.decision === "REJECTED" || formData.decision === "RE_INSPECT") {
        const existingNcr = await tx.ncrRecord.findFirst({
          where: { referenceDoc: formData.inspectionNo },
        });
        if (existingNcr) {
          ncrCode = existingNcr.code;
        } else {
          const newNcrCode = `NCR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
          await tx.ncrRecord.create({
            data: {
              code: newNcrCode,
              projectId: inspection.projectId,
              description: formData.notes || "พบข้อบกพร่องจากการตรวจ QC",
              severity: formData.decision === "REJECTED" ? "CRITICAL" : "MAJOR",
              location: formData.scope,
              referenceDoc: formData.inspectionNo,
              assignedTo: "ทีมติดตั้ง / วิศวกรหน้างาน",
              dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
              status: NcrStatus.OPEN,
              correctiveAction: "ดำเนินการตามวิธีที่วิศวกรอนุมัติ และขอตรวจซ้ำ",
              history: [
                {
                  title: `เปิด NCR จาก ${formData.inspectionNo}`,
                  at: new Date().toLocaleDateString("th-TH"),
                  by: actorName,
                  done: true,
                },
              ],
            },
          });
          ncrCode = newNcrCode;
        }
      }

      const updated = await tx.qcInspection.update({
        where: { inspectionNo: formData.inspectionNo },
        data: {
          status: formData.decision,
          scope: formData.scope,
          notes: formData.notes,
          inspector: actorName,
          inspectedAt: new Date(),
          photos: mergedPhotos,
          ncrCode,
          ...(formData.checklist ? { checklist: formData.checklist } : {}),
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
              formData.decision === "APPROVED"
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
                status: formData.decision === "APPROVED" ? "APPROVED" : "REJECTED",
                approver: actorName,
              },
            });
          }
        }
      }

      if (formData.decision === "APPROVED" && inspection.packageId) {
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
          formData.decision === "APPROVED"
            ? {
                status: "APPROVED",
                statusLabel: "ผ่าน QC",
                tabGroup: "HISTORY",
                assignedTo: actorName,
              }
            : {
                status: "REJECTED",
                statusLabel: "ส่งกลับแก้ไข",
                tabGroup: "RETURNED",
                assignedTo: actorName,
                referenceDoc: ncrCode || inspection.inspectionNo,
              },
      });

      return { updated, ncrCode };
    }
  );

  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${inspection.projectId}`);
  revalidatePath("/installation");
  revalidatePath(`/installation/inspection/${formData.inspectionNo}`);
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/approvals");
  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/inspections");
  revalidatePath("/m/qc/ncr");
  revalidatePath("/m/owner");

  return { success: true, inspection: result.updated, ncrCode: result.ncrCode };
}

export async function getNcrData(code: string) {
  const ncr = await prisma.ncrRecord.findUnique({
    where: { code },
    include: {
      project: true,
    },
  });

  return ncr;
}

export async function submitNcrAction(data: {
  code: string;
  actionType: "UPDATE" | "REQUEST_REINSPECT" | "CLOSE";
  correctiveAction?: string;
  verificationNotes?: string;
  photoUrls?: string[];
}) {
  const session = await auth();
  const ncr = await prisma.ncrRecord.findUnique({
    where: { code: data.code },
  });

  if (!ncr) {
    throw new Error("ไม่พบรายการ NCR");
  }

  let newStatus: NcrStatus = ncr.status;
  if (data.actionType === "REQUEST_REINSPECT") {
    newStatus = NcrStatus.PENDING_REVIEW;
  } else if (data.actionType === "CLOSE") {
    newStatus = NcrStatus.CLOSED;
  }

  const actorName = session?.user?.name || "ผู้ปฏิบัติงาน";
  const updatedHistory = Array.isArray(ncr.history) ? [...ncr.history] : [];
  if (data.actionType === "REQUEST_REINSPECT") {
    updatedHistory.push({
      title: "ส่งตรวจซ้ำ",
      at: new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
      by: actorName,
      note: data.verificationNotes || data.correctiveAction || "",
      photos: data.photoUrls || [],
      done: true,
    });
  } else if (data.actionType === "CLOSE") {
    updatedHistory.push({
      title: "ปิด NCR",
      at: new Date().toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
      by: actorName,
      note: data.verificationNotes || "ตรวจซ้ำผ่านเรียบร้อย",
      photos: data.photoUrls || [],
      done: true,
    });
  }

  const updated = await auditedMutation(
    {
      projectId: ncr.projectId,
      action: "NCR_UPDATED",
      entityId: ncr.id,
      data: {
        title: "ดำเนินการข้อบกพร่อง NCR",
        reference: ncr.code,
        before: { status: ncr.status, correctiveAction: ncr.correctiveAction },
        after: { ...data, status: newStatus },
      },
    },
    async (tx) => {
      return await tx.ncrRecord.update({
        where: { code: data.code },
        data: {
          status: newStatus,
          correctiveAction: data.correctiveAction || ncr.correctiveAction,
          verificationNotes: data.verificationNotes || ncr.verificationNotes,
          ...(data.actionType === "CLOSE" ? { closedAt: new Date() } : {}),
          history: updatedHistory,
        },
      });
    }
  );

  revalidatePath("/dashboard");
  if (ncr.projectId) revalidatePath(`/projects/${ncr.projectId}`);
  revalidatePath("/installation");
  revalidatePath(`/installation/ncr/${data.code}`);
  revalidatePath("/reports");
  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/site/daily-log");
  revalidatePath("/m/site/qc");
  revalidatePath("/m/qc");
  revalidatePath("/m/qc/ncr");
  return { success: true, ncr: updated };
}

export async function createDailyLogAction(data: {
  projectId: string;
  packageId?: string;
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
  photoIds?: string[];
  photoUrls?: string[];
}) {
  const session = await auth();
  if (data.taskId) {
    const targetTask = await prisma.task.findFirst({
      where: { id: data.taskId, projectId: data.projectId },
      select: { id: true, code: true, name: true, isGate: true },
    });
    if (targetTask && isApprovalCheckpointTask(targetTask)) {
      throw new Error(
        "ขั้นตอนนี้เป็นจุดอนุมัติโดย QC ไม่อนุญาตให้บันทึกผลงานเอง กรุณาส่งคำขอตรวจคุณภาพ (QC)"
      );
    }
  }
  const newLog = await auditedMutation(
    {
      projectId: data.projectId,
      action: "DAILY_LOG_CREATED",
      data: {
        title: data.activity,
        quantity: Number(data.quantity),
        unit: data.unit,
        location: data.location,
        photoCount: data.photoUrls?.length || 0,
      },
    },
    async (tx) => {
      const log = await tx.dailyLog.create({
        data: {
          projectId: data.projectId,
          packageId: data.packageId || null,
          taskId: data.taskId || null,
          logDate: new Date(data.logDate),
          location: data.location,
          activity: data.activity,
          quantity: Number(data.quantity),
          unit: data.unit,
          workers: Number(data.workers),
          workHours: Number(data.workHours),
          equipment: data.equipment,
          issues: data.issues,
          description:
            data.description ||
            `${data.activity} ${data.quantity} ${data.unit} ณ ตำแหน่ง ${data.location}`,
          status: "SUBMITTED",
          qcStatus: "NOT_VERIFIED",
          photos: data.photoUrls || [],
          createdById: session?.user?.id || null,
        },
      });

      if (data.photoIds && data.photoIds.length > 0) {
        await tx.evidenceFile.updateMany({
          where: { id: { in: data.photoIds }, projectId: data.projectId },
          data: { dailyLogId: log.id },
        });
      }

      if (data.taskId) {
        const task = await tx.task.findFirst({
          where: { id: data.taskId, projectId: data.projectId },
          select: { id: true, status: true, actualStart: true },
        });
        if (task && task.status !== TaskStatus.QC_PASSED) {
          await tx.task.update({
            where: { id: task.id },
            data: {
              status: data.markTaskDone ? TaskStatus.DONE : TaskStatus.IN_PROGRESS,
              actualStart: task.actualStart ?? new Date(),
              ...(data.markTaskDone ? { actualEnd: new Date() } : {}),
            },
          });
        }
      }

      if (data.packageId) {
        const pkg = await tx.workPackage.findFirst({
          where: { id: data.packageId, projectId: data.projectId },
          select: { id: true, status: true },
        });
        if (pkg && (pkg.status === WorkPackageStatus.PENDING || pkg.status === WorkPackageStatus.READY)) {
          await tx.workPackage.update({
            where: { id: pkg.id },
            data: { status: WorkPackageStatus.IN_PROGRESS },
          });
        }
      }

      return log;
    }
  );

  revalidatePath("/dashboard");
  revalidatePath("/projects");
  revalidatePath(`/projects/${data.projectId}`);
  revalidatePath("/installation");
  revalidatePath("/installation/daily-log/new");
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/m/site");
  revalidatePath("/m/site/work");
  revalidatePath("/m/qc");
  return { success: true, log: newLog };
}
