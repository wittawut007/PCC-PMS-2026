"use server";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
  Prisma,
  WorkType,
  ProjectStatus,
  ProjectMemberRole,
  WorkPackageStatus,
  TaskStatus,
} from "@prisma/client";
import { getTemplateForWorkType, defaultPlan } from "@/lib/templates";
import { isApprovalCheckpointTask } from "@/lib/mobile/task-checkpoints";
import {
  canManageProjects,
  type WorkPackagePlanItem,
  type WorkPackageQuantity,
} from "@/lib/project-form";
import { validPoint } from "@/lib/maps/route-utils";
import { getProjectWizardDefaults } from "@/lib/settings-phase2-store";
import {
  getActiveHandoverTemplate,
  getActiveWbsTemplate,
  getNumberingSettings,
} from "@/lib/settings-phase34-store";

export interface CreateProjectPackageInput {
  id?: string;
  name: string;
  zone: string;
  target: number;
  unit: string;
  weight: number;
  siteStatus?: string;
  scope?: string;
  readyDate?: string;
  readinessDetail?: string;
  constraints?: string;
  quantities?: WorkPackageQuantity[];
  plan?: WorkPackagePlanItem[];
  crew?: string;
  crewContact?: string;
  crewUserId?: string;
}

export interface CreateProjectInput {
  name: string;
  type: "F" | "RW" | "RWF" | "PT";
  client: string;
  location: string;
  siteLat?: string | number | null;
  siteLng?: string | number | null;
  contract?: string;
  contractType?: string;
  paymentTerms?: string;
  value: number;
  budget: number;
  start: string;
  end: string;
  stagingArea?: string;
  accessRoute?: string;
  readiness?: string;
  packages: CreateProjectPackageInput[];
  personnel: {
    pm?: string;
    engineer?: string;
    site?: string;
    qc?: string;
    logistics?: string;
    cost?: string;
  };
}

const roleMapping: Record<string, ProjectMemberRole> = {
  pm: ProjectMemberRole.PM,
  engineer: ProjectMemberRole.ENGINEER,
  site: ProjectMemberRole.SITE_ENGINEER,
  qc: ProjectMemberRole.QC_INSPECTOR,
  logistics: ProjectMemberRole.WAREHOUSE,
  cost: ProjectMemberRole.COST_CONTROLLER,
};

function mapWorkType(type: CreateProjectInput["type"]): WorkType {
  if (type === "RW") return WorkType.RW;
  if (type === "RWF") return WorkType.RWF;
  if (type === "PT") return WorkType.PT;
  return WorkType.F;
}

function buildProjectFormDetails(input: CreateProjectInput): Prisma.InputJsonValue {
  const latRaw =
    typeof input.siteLat === "number"
      ? input.siteLat
      : typeof input.siteLat === "string" && input.siteLat.trim()
        ? Number(input.siteLat.trim())
        : NaN;
  const lngRaw =
    typeof input.siteLng === "number"
      ? input.siteLng
      : typeof input.siteLng === "string" && input.siteLng.trim()
        ? Number(input.siteLng.trim())
        : NaN;
  const coords = { lat: latRaw, lng: lngRaw };
  const hasSiteCoords = validPoint(coords);

  return {
    contractType: input.contractType || "",
    paymentTerms: input.paymentTerms || "",
    budget: Number(input.budget || 0),
    stagingArea: input.stagingArea || "",
    accessRoute: input.accessRoute || "",
    ...(hasSiteCoords ? { siteCoords: coords } : {}),
  };
}

function buildPackageFormDetails(pkg: CreateProjectPackageInput): Prisma.InputJsonValue {
  return {
    siteStatus: pkg.siteStatus || "ready",
    scope: pkg.scope || "",
    readyDate: pkg.readyDate || "",
    readinessDetail: pkg.readinessDetail || "",
    constraints: pkg.constraints || "",
    quantities: (pkg.quantities ?? []) as unknown as Prisma.InputJsonValue,
    crew: pkg.crew || "",
    crewContact: pkg.crewContact || "",
    crewUserId: pkg.crewUserId || "",
  };
}

export async function createProjectAction(input: CreateProjectInput) {
  const session = await auth();
  if (!session?.user) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  if (!canManageProjects(session.user.role)) {
    throw new Error("คุณไม่มีสิทธิ์สร้างโครงการ");
  }

  // Generate project code using configured prefix + max existing numeric suffix + 1
  const numbering = await getNumberingSettings();
  const projRule = numbering.rules.find((r) => r.docType === "PROJECT");
  const contractRule = numbering.rules.find((r) => r.docType === "CONTRACT");
  const projectPrefix = projRule?.prefix?.trim() || "PCC";
  const contractPrefix = contractRule?.prefix?.trim() || "CTR";
  const escapedPrefix = projectPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const existingCodes = await prisma.project.findMany({
    where: { code: { startsWith: `${projectPrefix}-` } },
    select: { code: true },
  });
  let maxNum = 26000;
  for (const row of existingCodes) {
    const match = new RegExp(`^${escapedPrefix}-(\\d+)$`).exec(row.code);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n >= 26001 && n < 100000 && n > maxNum) {
        maxNum = n;
      }
    }
  }
  const projectCode = `${projectPrefix}-${maxNum + 1}`;

  // Validate weight sum
  const totalWeight = input.packages.reduce((sum, p) => sum + Number(p.weight || 0), 0);
  if (Math.abs(totalWeight - 100) > 0.01) {
    throw new Error("น้ำหนักของชุดงานทั้งหมดต้องรวมกันได้ 100%");
  }

  const workTypeEnum = mapWorkType(input.type);

  // Transaction to create Project, Contract, WorkPackages, and ProjectMembers
  const newProject = await prisma.$transaction(async (tx) => {
    // 1. Create Project
    const project = await tx.project.create({
      data: {
        code: projectCode,
        name: input.name,
        workType: workTypeEnum,
        status: ProjectStatus.ACTIVE,
        clientName: input.client,
        contractNo: input.contract || null,
        siteAddress: input.location,
        startDate: input.start ? new Date(input.start) : null,
        targetDate: input.end ? new Date(input.end) : null,
        notes: input.readiness || `${input.contractType || "Turnkey"} · ${input.paymentTerms || ""}`,
        formDetails: buildProjectFormDetails(input),
      },
    });

    // 2. Create Contract
    const contractNo = input.contract || `${contractPrefix}-${projectCode}`;
    await tx.contract.create({
      data: {
        projectId: project.id,
        contractNo: contractNo,
        baseValue: input.value || 0,
        signedDate: input.start ? new Date(input.start) : null,
        notes: `งบประมาณที่อนุมัติ: ${input.budget?.toLocaleString() || 0} บาท · เงื่อนไขชำระเงิน: ${input.paymentTerms || "ตามรอบผลงาน"}`,
      },
    });

    // 3. Create Work Packages, Tasks, Approval Gates, and Budget Items
    const template = await getActiveWbsTemplate(input.type);
    const startStr = input.start || new Date().toISOString().slice(0, 10);
    const seenGateCodes = new Set<string>();
    const totalProjectBudget = Number(input.budget || 0);

    for (let i = 0; i < input.packages.length; i++) {
      const pkg = input.packages[i];
      const pkgCode = `WP-${input.type}-${String(i + 1).padStart(2, "0")}`;
      const createdPkg = await tx.workPackage.create({
        data: {
          projectId: project.id,
          code: pkgCode,
          name: pkg.name,
          zone: pkg.zone || `Zone ${String.fromCharCode(65 + i)}`,
          target: pkg.target || 100,
          unit: pkg.unit || "เมตร",
          weight: pkg.weight || 100,
          status: pkg.siteStatus === "ready" ? WorkPackageStatus.IN_PROGRESS : WorkPackageStatus.PENDING,
          notes: pkg.crew ? `ทีมช่าง: ${pkg.crew} (${pkg.crewContact || "—"})` : null,
          formDetails: buildPackageFormDetails(pkg),
        },
      });

      const planItems =
        pkg.plan && pkg.plan.length > 0
          ? pkg.plan.map((item) => {
              const checkpoint = isApprovalCheckpointTask({
                code: item.code,
                name: item.title,
                type: item.type,
              });
              return {
                code: item.code,
                title: item.title,
                type: item.type,
                responsible: item.responsible,
                duration: item.duration,
                start: item.start,
                end: item.end,
                predecessor: item.predecessor,
                isGate: checkpoint,
                gateCode: checkpoint ? item.code : null,
              };
            })
          : defaultPlan(template, startStr);

      for (let idx = 0; idx < planItems.length; idx++) {
        const item = planItems[idx];
        await tx.task.create({
          data: {
            projectId: project.id,
            packageId: createdPkg.id,
            code: item.code,
            name: item.title,
            stepIndex: idx + 1,
            status: TaskStatus.PENDING,
            plannedStart: item.start ? new Date(item.start) : null,
            plannedEnd: item.end ? new Date(item.end) : null,
            dependsOn: item.predecessor ? [item.predecessor] : [],
            isGate: item.isGate,
            gateCode: item.gateCode,
            notes: JSON.stringify({
              type: item.type,
              responsible: item.responsible,
              duration: item.duration,
            }),
          },
        });

        if (item.isGate) {
          const gateCode = item.gateCode || item.code;
          if (gateCode && !seenGateCodes.has(gateCode)) {
            seenGateCodes.add(gateCode);
            const nextStep = planItems[idx + 1];
            await tx.approvalGate.create({
              data: {
                projectId: project.id,
                packageId: input.packages.length === 1 ? createdPkg.id : null,
                gateCode,
                title: `${gateCode} · ${item.title}`,
                unlockedAction: nextStep
                  ? `${nextStep.code} · ${nextStep.title}`
                  : "ดำเนินขั้นตอนติดตั้งถัดไปหลังผ่านจุดตรวจ",
                status: "WAITING",
                pourZone: pkg.zone || null,
                notes: "สร้างอัตโนมัติตามแผนงานโครงการ",
              },
            });
          }
        }
      }

      if (totalProjectBudget > 0) {
        const pkgBudgetMillion = Number(
          ((totalProjectBudget * (Number(pkg.weight || 0) / 100)) / 1_000_000).toFixed(2)
        );
        await tx.budgetItem.create({
          data: {
            projectId: project.id,
            packageId: createdPkg.id,
            packageTitle: `${pkgCode} · ${pkg.name}`,
            budgetAmount: pkgBudgetMillion,
            actualCost: 0,
            committedCost: 0,
            forecastTotal: pkgBudgetMillion,
            paidAmount: 0,
            variance: 0,
            notes: `งบประมาณตามสัดส่วนน้ำหนัก ${Number(pkg.weight || 0)}%`,
          },
        });
      }
    }

    // 3b. Create default Handover Checklist Items (respecting Wizard Defaults & Handover Template)
    const [wizardDefaults, handoverTemplate] = await Promise.all([
      getProjectWizardDefaults(),
      getActiveHandoverTemplate(),
    ]);
    const defaultHandoverItems =
      wizardDefaults.autoCreateHandoverChecklist !== false
        ? handoverTemplate
        : [];
    for (const h of defaultHandoverItems) {
      await tx.handoverItem.create({
        data: {
          projectId: project.id,
          title: h.title,
          ownerRole: h.ownerRole,
          status: "PENDING",
          statusLabel: "รอดำเนินการ",
          statusTone: "gray",
          sortOrder: h.sortOrder,
          notes: h.notes,
        },
      });
    }

    // 4. Create Project Members (deduplicate userId due to @@unique([projectId, userId]))
    const seenUsers = new Set<string>();
    for (const [key, userId] of Object.entries(input.personnel)) {
      if (userId && roleMapping[key] && !seenUsers.has(userId)) {
        seenUsers.add(userId);
        await tx.projectMember.create({
          data: {
            projectId: project.id,
            userId: userId,
            roleInProject: roleMapping[key],
          },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        userId: session.user.id,
        projectId: project.id,
        entityId: project.id,
        action: "PROJECT_CREATED",
        data: {
          title: project.name,
          reference: project.code,
          packageCount: input.packages.length,
          contractNo,
        },
      },
    });
    return project;
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath("/planning");
  revalidatePath("/installation");
  revalidatePath("/costs");
  revalidatePath("/budget");
  revalidatePath("/handover");
  revalidatePath("/reports");
  revalidatePath("/owner");
  revalidatePath("/m/site");
  revalidatePath("/m/qc");

  return { success: true, projectId: newProject.id, projectCode: newProject.code };
}

export async function updateProjectAction(
  projectId: string,
  version: string,
  input: CreateProjectInput
) {
  const session = await auth();
  if (!session?.user) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  if (!canManageProjects(session.user.role)) {
    throw new Error("คุณไม่มีสิทธิ์แก้ไขโครงการ");
  }

  const totalWeight = input.packages.reduce((sum, p) => sum + Number(p.weight || 0), 0);
  if (Math.abs(totalWeight - 100) > 0.01) {
    throw new Error("น้ำหนักของชุดงานทั้งหมดต้องรวมกันได้ 100%");
  }

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      contracts: { orderBy: { createdAt: "asc" } },
      workPackages: {
        include: {
          _count: { select: { materialRequests: true } },
          tasks: { orderBy: { stepIndex: "asc" } },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("ไม่พบข้อมูลโครงการที่ต้องการแก้ไข");
  }

  if (version && existing.updatedAt.toISOString() !== version) {
    throw new Error("ข้อมูลโครงการมีการเปลี่ยนแปลงจากผู้ใช้อื่น กรุณารีเฟรชหน้าก่อนบันทึกใหม่");
  }

  const keepIds = new Set(input.packages.map((p) => p.id).filter(Boolean) as string[]);
  const removedWithMaterials = existing.workPackages.filter(
    (wp) => !keepIds.has(wp.id) && wp._count.materialRequests > 0
  );
  if (removedWithMaterials.length > 0) {
    throw new Error(
      `ไม่สามารถลบชุดงานที่มีคำขอเบิกวัสดุผูกอยู่ได้ (${removedWithMaterials.map((w) => w.name).join(", ")})`
    );
  }

  const workTypeEnum = mapWorkType(input.type);
  const template = getTemplateForWorkType(input.type);
  const startStr = input.start || new Date().toISOString().slice(0, 10);

  const updated = await prisma.$transaction(async (tx) => {
    const project = await tx.project.update({
      where: { id: projectId },
      data: {
        name: input.name,
        workType: workTypeEnum,
        clientName: input.client,
        contractNo: input.contract || null,
        siteAddress: input.location,
        startDate: input.start ? new Date(input.start) : null,
        targetDate: input.end ? new Date(input.end) : null,
        notes: input.readiness || `${input.contractType || "Turnkey"} · ${input.paymentTerms || ""}`,
        formDetails: buildProjectFormDetails(input),
      },
    });

    // Update or create primary contract
    const contractNo = input.contract || existing.contractNo || `CTR-${existing.code}`;
    const primaryContract =
      existing.contracts.find((c) => c.contractNo === existing.contractNo) ?? existing.contracts[0];

    if (primaryContract) {
      await tx.contract.update({
        where: { id: primaryContract.id },
        data: {
          contractNo,
          baseValue: input.value || 0,
          signedDate: input.start ? new Date(input.start) : null,
          notes: `งบประมาณที่อนุมัติ: ${input.budget?.toLocaleString() || 0} บาท · เงื่อนไขชำระเงิน: ${input.paymentTerms || "ตามรอบผลงาน"}`,
        },
      });
    } else {
      await tx.contract.create({
        data: {
          projectId,
          contractNo,
          baseValue: input.value || 0,
          signedDate: input.start ? new Date(input.start) : null,
          notes: `งบประมาณที่อนุมัติ: ${input.budget?.toLocaleString() || 0} บาท · เงื่อนไขชำระเงิน: ${input.paymentTerms || "ตามรอบผลงาน"}`,
        },
      });
    }

    // Delete removed work packages (that have no material requests)
    const idsToDelete = existing.workPackages
      .filter((wp) => !keepIds.has(wp.id))
      .map((wp) => wp.id);
    if (idsToDelete.length > 0) {
      await tx.workPackage.deleteMany({
        where: { id: { in: idsToDelete }, projectId },
      });
    }

    // Update existing or create new work packages
    const existingById = new Map(existing.workPackages.map((wp) => [wp.id, wp]));
    for (let i = 0; i < input.packages.length; i++) {
      const pkg = input.packages[i];
      const pkgCode = `WP-${input.type}-${String(i + 1).padStart(2, "0")}`;
      const existingPkg = pkg.id ? existingById.get(pkg.id) : undefined;

      if (existingPkg) {
        await tx.workPackage.update({
          where: { id: existingPkg.id },
          data: {
            code: pkgCode,
            name: pkg.name,
            zone: pkg.zone || `Zone ${String.fromCharCode(65 + i)}`,
            target: pkg.target || 100,
            unit: pkg.unit || "เมตร",
            weight: pkg.weight || 100,
            status:
              existingPkg.status === WorkPackageStatus.COMPLETED
                ? WorkPackageStatus.COMPLETED
                : pkg.siteStatus === "ready"
                ? WorkPackageStatus.IN_PROGRESS
                : WorkPackageStatus.PENDING,
            notes: pkg.crew ? `ทีมช่าง: ${pkg.crew} (${pkg.crewContact || "—"})` : null,
            formDetails: buildPackageFormDetails(pkg),
          },
        });

        if (pkg.plan && pkg.plan.length > 0) {
          const existingTaskByCode = new Map(existingPkg.tasks.map((t) => [t.code, t]));
          for (let idx = 0; idx < pkg.plan.length; idx++) {
            const item = pkg.plan[idx];
            const foundTask = existingTaskByCode.get(item.code);
            if (foundTask) {
              await tx.task.update({
                where: { id: foundTask.id },
                data: {
                  name: item.title,
                  stepIndex: idx + 1,
                  plannedStart: item.start ? new Date(item.start) : null,
                  plannedEnd: item.end ? new Date(item.end) : null,
                  dependsOn: item.predecessor ? [item.predecessor] : [],
                  isGate: isApprovalCheckpointTask({
                    code: item.code,
                    name: item.title,
                    type: item.type,
                  }),
                  gateCode: isApprovalCheckpointTask({
                    code: item.code,
                    name: item.title,
                    type: item.type,
                  })
                    ? item.code
                    : null,
                  notes: JSON.stringify({
                    type: item.type,
                    responsible: item.responsible,
                    duration: item.duration,
                  }),
                },
              });
            }
          }
        }
      } else {
        const createdPkg = await tx.workPackage.create({
          data: {
            projectId,
            code: pkgCode,
            name: pkg.name,
            zone: pkg.zone || `Zone ${String.fromCharCode(65 + i)}`,
            target: pkg.target || 100,
            unit: pkg.unit || "เมตร",
            weight: pkg.weight || 100,
            status: pkg.siteStatus === "ready" ? WorkPackageStatus.IN_PROGRESS : WorkPackageStatus.PENDING,
            notes: pkg.crew ? `ทีมช่าง: ${pkg.crew} (${pkg.crewContact || "—"})` : null,
            formDetails: buildPackageFormDetails(pkg),
          },
        });

        const planItems =
          pkg.plan && pkg.plan.length > 0
            ? pkg.plan.map((item) => {
                const checkpoint = isApprovalCheckpointTask({
                  code: item.code,
                  name: item.title,
                  type: item.type,
                });
                return {
                  code: item.code,
                  title: item.title,
                  type: item.type,
                  responsible: item.responsible,
                  duration: item.duration,
                  start: item.start,
                  end: item.end,
                  predecessor: item.predecessor,
                  isGate: checkpoint,
                  gateCode: checkpoint ? item.code : null,
                };
              })
            : defaultPlan(template, startStr);

        for (let idx = 0; idx < planItems.length; idx++) {
          const item = planItems[idx];
          await tx.task.create({
            data: {
              projectId,
              packageId: createdPkg.id,
              code: item.code,
              name: item.title,
              stepIndex: idx + 1,
              status: TaskStatus.PENDING,
              plannedStart: item.start ? new Date(item.start) : null,
              plannedEnd: item.end ? new Date(item.end) : null,
              dependsOn: item.predecessor ? [item.predecessor] : [],
              isGate: item.isGate,
              gateCode: item.gateCode,
              notes: JSON.stringify({
                type: item.type,
                responsible: item.responsible,
                duration: item.duration,
              }),
            },
          });
        }
      }
    }

    // Replace managed project members cleanly
    const managedRoles = Object.values(roleMapping);
    await tx.projectMember.deleteMany({
      where: { projectId, roleInProject: { in: managedRoles } },
    });

    const seenUsers = new Set<string>();
    for (const [key, userId] of Object.entries(input.personnel)) {
      if (userId && roleMapping[key] && !seenUsers.has(userId)) {
        seenUsers.add(userId);
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId } },
          update: { roleInProject: roleMapping[key] },
          create: {
            projectId,
            userId,
            roleInProject: roleMapping[key],
          },
        });
      }
    }

    await tx.auditLog.create({
      data: {
        userId: session.user.id,
        projectId,
        entityId: projectId,
        action: "PROJECT_UPDATED",
        data: {
          title: project.name,
          reference: project.code,
          packageCount: input.packages.length,
          contractNo,
        },
      },
    });

    return project;
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/edit`);
  revalidatePath("/dashboard");
  revalidatePath("/planning");

  return { success: true, projectId: updated.id, projectCode: updated.code };
}

export async function deleteProjectAction(projectId: string) {
  const session = await auth();
  if (!session?.user) {
    throw new Error("กรุณาเข้าสู่ระบบก่อนทำรายการ");
  }
  if (!canManageProjects(session.user.role)) {
    throw new Error("คุณไม่มีสิทธิ์ลบโครงการ");
  }

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, code: true, name: true },
  });
  if (!existing) {
    throw new Error("ไม่พบข้อมูลโครงการที่ต้องการลบ");
  }

  await prisma.$transaction(async (tx) => {
    const contracts = await tx.contract.findMany({
      where: { projectId },
      select: { id: true },
    });
    const contractIds = contracts.map((c) => c.id);
    if (contractIds.length > 0) {
      const periods = await tx.billingPeriod.findMany({
        where: { contractId: { in: contractIds } },
        select: { id: true },
      });
      const periodIds = periods.map((p) => p.id);
      if (periodIds.length > 0) {
        await tx.payment.deleteMany({ where: { periodId: { in: periodIds } } });
      }
      await tx.billingPeriod.deleteMany({ where: { contractId: { in: contractIds } } });
      await tx.contract.deleteMany({ where: { id: { in: contractIds } } });
    }

    await tx.auditLog.updateMany({
      where: { projectId },
      data: { projectId: null, projectCode: existing.code },
    });
    await tx.evidenceFile.deleteMany({ where: { projectId } });
    await tx.dailyLog.deleteMany({ where: { projectId } });
    await tx.ncrRecord.deleteMany({ where: { projectId } });
    await tx.workflowRecord.deleteMany({ where: { projectId } });
    await tx.productionOrder.deleteMany({ where: { projectId } });
    await tx.transportTrip.deleteMany({ where: { projectId } });
    await tx.materialRequest.deleteMany({ where: { projectId } });
    await tx.drawing.deleteMany({ where: { projectId } });
    await tx.task.deleteMany({ where: { projectId } });
    await tx.publication.deleteMany({ where: { projectId } });
    await tx.project.delete({ where: { id: projectId } });

    await tx.auditLog.create({
      data: {
        userId: session.user.id,
        actorName: session.user.name || null,
        actorEmail: session.user.email || null,
        actorRole: session.user.role || null,
        projectId: null,
        projectCode: existing.code,
        entityType: "Project",
        entityId: projectId,
        entityLabel: `${existing.code} · ${existing.name}`,
        module: "PROJECT",
        action: "PROJECT_DELETED",
        actionKind: "DELETE",
        summary: `ลบโครงการ ${existing.code} (${existing.name})`,
        severity: "CRITICAL",
        status: "SUCCESS",
        data: {
          title: existing.name,
          reference: existing.code,
        },
      },
    });
  });

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath("/planning");
  revalidatePath("/costs");
  revalidatePath("/reports");
  revalidatePath("/approvals");

  return { success: true, deletedId: projectId, deletedCode: existing.code };
}
