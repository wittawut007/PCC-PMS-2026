import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/utils";
import { TripStatus, WorkType } from "@prisma/client";
import type { MobileModule } from "./role-routing";

export interface MobileHeaderProject {
  id: string;
  code: string;
  name: string;
  workTypeLabel?: string;
  contractRangeLabel?: string;
}

const WORK_TYPE_LABELS: Record<WorkType, string> = {
  F: "งานเสารั้ว แผ่นรั้ว ทับหลัง",
  RW: "งานกำแพงกันดิน",
  RWF: "งานกำแพงกันดินพร้อมเสารั้ว",
  PT: "งานพื้นโพสเทนชั่น",
};

function mapHeaderProject(p: {
  id: string;
  code: string;
  name: string;
  workType: WorkType;
  startDate: Date | null;
  targetDate: Date | null;
}): MobileHeaderProject {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    workTypeLabel: WORK_TYPE_LABELS[p.workType] || p.workType,
    contractRangeLabel: `${p.startDate ? formatThaiDate(p.startDate) : "ยังไม่ระบุ"} – ${p.targetDate ? formatThaiDate(p.targetDate) : "ยังไม่ระบุ"}`,
  };
}

export interface MobileHeaderNotification {
  id: string;
  title: string;
  message: string;
  timeLabel: string;
  tone: "blue" | "green" | "orange" | "rose" | "purple";
  href: string;
}

export interface MobileHeaderContext {
  projects: MobileHeaderProject[];
  selectedProjectId: string;
  allowAllProjects: boolean;
  notifications: MobileHeaderNotification[];
}

const SITE_MEMBER_SCOPED_ROLES = new Set(["SITE_ENGINEER", "QC_INSPECTOR"]);

export async function getMobileHeaderContext(
  module: MobileModule,
  requestedProjectId?: string
): Promise<MobileHeaderContext> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      projects: [],
      selectedProjectId: "",
      allowAllProjects: false,
      notifications: [],
    };
  }

  const userId = session.user.id;
  const userRole = session.user.role;

  let projects: MobileHeaderProject[] = [];
  let selectedProjectId = "";
  const allowAllProjects = module === "transport";

  if (module === "transport") {
    const tripProjects = await prisma.transportTrip.findMany({
      where: { projectId: { not: null } },
      select: {
        project: {
          select: {
            id: true,
            code: true,
            name: true,
            workType: true,
            startDate: true,
            targetDate: true,
          },
        },
      },
      distinct: ["projectId"],
    });
    const map = new Map<string, MobileHeaderProject>();
    for (const row of tripProjects) {
      if (row.project) {
        map.set(row.project.id, mapHeaderProject(row.project));
      }
    }
    projects = Array.from(map.values()).sort((a, b) =>
      a.code.localeCompare(b.code, "en", { numeric: true })
    );
    const matched = requestedProjectId
      ? projects.find((p) => p.id === requestedProjectId || p.code === requestedProjectId)
      : undefined;
    selectedProjectId = matched?.id ?? "";
  } else if (module === "owner") {
    const isOwnerRole = userRole === "OWNER";
    let rawProjects = await prisma.project.findMany({
      where: isOwnerRole ? { members: { some: { userId } } } : undefined,
      select: {
        id: true,
        code: true,
        name: true,
        workType: true,
        startDate: true,
        targetDate: true,
      },
      orderBy: { code: "asc" },
    });
    if (rawProjects.length === 0 && isOwnerRole) {
      rawProjects = await prisma.project.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          workType: true,
          startDate: true,
          targetDate: true,
        },
        orderBy: { code: "asc" },
      });
    }
    projects = rawProjects.map(mapHeaderProject);
    selectedProjectId =
      projects.find((p) => p.id === requestedProjectId || p.code === requestedProjectId)?.id ??
      projects[0]?.id ??
      "";
  } else {
    const isMemberScoped = SITE_MEMBER_SCOPED_ROLES.has(userRole);
    let rawProjects = await prisma.project.findMany({
      where: isMemberScoped ? { members: { some: { userId } } } : undefined,
      select: {
        id: true,
        code: true,
        name: true,
        workType: true,
        startDate: true,
        targetDate: true,
      },
      orderBy: { code: "asc" },
    });
    if (rawProjects.length === 0 && isMemberScoped) {
      rawProjects = await prisma.project.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          workType: true,
          startDate: true,
          targetDate: true,
        },
        orderBy: { code: "asc" },
      });
    }
    projects = rawProjects.map(mapHeaderProject);
    selectedProjectId =
      projects.find((p) => p.id === requestedProjectId || p.code === requestedProjectId)?.id ??
      projects[0]?.id ??
      "";
  }

  const notifications: MobileHeaderNotification[] = [];

  if (module === "site" && selectedProjectId) {
    const [ncrs, inspections, trips] = await Promise.all([
      prisma.ncrRecord.findMany({
        where: { projectId: selectedProjectId, status: { not: "CLOSED" } },
        select: { id: true, code: true, description: true, status: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 4,
      }),
      prisma.qcInspection.findMany({
        where: {
          projectId: selectedProjectId,
          status: { in: ["RE_INSPECT", "REJECTED"] },
        },
        select: { id: true, inspectionNo: true, scope: true, status: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 3,
      }),
      prisma.transportTrip.findMany({
        where: {
          projectId: selectedProjectId,
          status: { in: [TripStatus.IN_TRANSIT, TripStatus.ARRIVED] },
        },
        select: { id: true, tripNo: true, cargoDescription: true, status: true, scheduledAt: true },
        orderBy: { scheduledAt: "desc" },
        take: 3,
      }),
    ]);

    for (const n of ncrs) {
      notifications.push({
        id: `site-ncr-${n.id}`,
        title:
          n.status === "PENDING_REVIEW"
            ? `${n.code} · ส่งตรวจซ้ำแล้ว (รอ QC)`
            : `${n.code} · ต้องดำเนินการแก้ไข`,
        message: n.description,
        timeLabel: formatThaiDate(n.updatedAt),
        tone: "rose",
        href: `/m/site/ncr/${encodeURIComponent(n.id)}`,
      });
    }
    for (const ins of inspections) {
      notifications.push({
        id: `site-ir-${ins.id}`,
        title: `${ins.inspectionNo} · ${ins.status === "RE_INSPECT" ? "ส่งตรวจซ้ำ" : "ไม่ผ่าน QC"}`,
        message: ins.scope || "ตรวจสอบรายละเอียดและแก้ไขตามความเห็น QC",
        timeLabel: formatThaiDate(ins.updatedAt),
        tone: "orange",
        href: `/m/site/qc/${encodeURIComponent(ins.id)}`,
      });
    }
    for (const t of trips) {
      notifications.push({
        id: `site-trip-${t.id}`,
        title: `${t.tripNo} · ${t.status === TripStatus.ARRIVED ? "ถึงหน้างานแล้ว" : "กำลังเดินทางเข้าไซต์"}`,
        message: t.cargoDescription || "เตรียมพร้อมตรวจรับวัสดุหน้างาน",
        timeLabel: t.scheduledAt ? formatThaiDate(t.scheduledAt) : "วันนี้",
        tone: "blue",
        href: `/m/site/receiving/${encodeURIComponent(t.id)}`,
      });
    }
  } else if (module === "qc" && selectedProjectId) {
    const [inspections, ncrs, gates, trips] = await Promise.all([
      prisma.qcInspection.findMany({
        where: {
          projectId: selectedProjectId,
          status: { in: ["PENDING", "RE_INSPECT"] },
        },
        select: { id: true, inspectionNo: true, scope: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 4,
      }),
      prisma.ncrRecord.findMany({
        where: { projectId: selectedProjectId, status: "PENDING_REVIEW" },
        select: { id: true, code: true, description: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 3,
      }),
      prisma.approvalGate.findMany({
        where: {
          projectId: selectedProjectId,
          status: { in: ["PENDING_APPROVAL", "WAITING"] },
        },
        select: { id: true, gateCode: true, title: true, updatedAt: true },
        orderBy: { gateCode: "asc" },
        take: 3,
      }),
      prisma.transportTrip.findMany({
        where: {
          projectId: selectedProjectId,
          OR: [{ receiving: null }, { receiving: { status: { not: "COMPLETE" } } }],
        },
        select: { id: true, tripNo: true, cargoDescription: true, scheduledAt: true },
        orderBy: { scheduledAt: "desc" },
        take: 2,
      }),
    ]);

    for (const ins of inspections) {
      notifications.push({
        id: `qc-ir-${ins.id}`,
        title: `${ins.inspectionNo} · ${ins.status === "RE_INSPECT" ? "รอตรวจซ้ำ" : "คำขอตรวจใหม่"}`,
        message: ins.scope || "รอเจ้าหน้าที่ QC ตรวจรับและลงผล",
        timeLabel: formatThaiDate(ins.createdAt),
        tone: ins.status === "RE_INSPECT" ? "orange" : "blue",
        href: `/m/qc/inspections/${encodeURIComponent(ins.id)}`,
      });
    }
    for (const n of ncrs) {
      notifications.push({
        id: `qc-ncr-${n.id}`,
        title: `${n.code} · หน้างานส่งแก้ไขแล้วรอปิด`,
        message: n.description,
        timeLabel: formatThaiDate(n.updatedAt),
        tone: "rose",
        href: `/m/qc/ncr/${encodeURIComponent(n.id)}`,
      });
    }
    for (const g of gates) {
      notifications.push({
        id: `qc-gate-${g.id}`,
        title: `${g.gateCode} · รอพิจารณาอนุมัติ Gate`,
        message: g.title,
        timeLabel: formatThaiDate(g.updatedAt),
        tone: "green",
        href: `/m/qc/gates/${encodeURIComponent(g.id)}`,
      });
    }
    for (const t of trips) {
      notifications.push({
        id: `qc-trip-${t.id}`,
        title: `${t.tripNo} · รอตรวจรับวัสดุร่วม`,
        message: t.cargoDescription || "ตรวจสอบสภาพสินค้าและจำนวนที่จัดส่ง",
        timeLabel: t.scheduledAt ? formatThaiDate(t.scheduledAt) : "ตามแผน",
        tone: "blue",
        href: `/m/qc/receiving/${encodeURIComponent(t.id)}`,
      });
    }
  } else if (module === "transport") {
    const activeTrips = await prisma.transportTrip.findMany({
      where: {
        status: {
          in: [
            TripStatus.SCHEDULED,
            TripStatus.LOADING,
            TripStatus.IN_TRANSIT,
            TripStatus.ARRIVED,
          ],
        },
        ...(selectedProjectId ? { projectId: selectedProjectId } : {}),
      },
      select: {
        id: true,
        tripNo: true,
        cargoDescription: true,
        destination: true,
        status: true,
        scheduledAt: true,
      },
      orderBy: [{ scheduledAt: "asc" }],
      take: 6,
    });

    const statusText: Record<string, string> = {
      SCHEDULED: "รอยืนยัน / รอรับสินค้า",
      LOADING: "เตรียมสินค้าแล้ว",
      IN_TRANSIT: "กำลังขนส่ง",
      ARRIVED: "ถึงหน้างานแล้ว",
    };

    for (const t of activeTrips) {
      notifications.push({
        id: `tr-trip-${t.id}`,
        title: `${t.tripNo} · ${statusText[t.status] || t.status}`,
        message: `${t.cargoDescription || "วัสดุก่อสร้าง"} → ${t.destination || "หน้างาน"}`,
        timeLabel: t.scheduledAt ? formatThaiDate(t.scheduledAt) : "ตามแผน",
        tone: "orange",
        href: `/m/transport/${encodeURIComponent(t.id)}`,
      });
    }
  } else if (module === "owner" && selectedProjectId) {
    const [publications, contracts] = await Promise.all([
      prisma.publication.findMany({
        where: { projectId: selectedProjectId },
        select: { id: true, title: true, publishedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 4,
      }),
      prisma.contract.findMany({
        where: { projectId: selectedProjectId },
        include: {
          billingPeriods: {
            where: {
              status: { in: ["INVOICED", "PARTIALLY_PAID", "APPROVED", "SUBMITTED"] },
            },
            orderBy: { periodNo: "asc" },
          },
        },
      }),
    ]);

    for (const pub of publications) {
      notifications.push({
        id: `own-pub-${pub.id}`,
        title: "รายงานอัปเดตโครงการใหม่",
        message: pub.title,
        timeLabel: formatThaiDate(pub.publishedAt),
        tone: "purple",
        href: `/m/owner/updates?projectId=${encodeURIComponent(selectedProjectId)}`,
      });
    }
    for (const c of contracts) {
      for (const bp of c.billingPeriods.slice(0, 3)) {
        notifications.push({
          id: `own-bill-${bp.id}`,
          title: `งวดที่ ${bp.periodNo} · รอตรวจสอบ / ชำระ`,
          message: `ยอดสุทธิ ${Number(bp.netAmount).toLocaleString("th-TH")} บาท`,
          timeLabel: bp.dueDate ? `ครบกำหนด ${formatThaiDate(bp.dueDate)}` : "ตามสัญญา",
          tone: "orange",
          href: `/m/owner/billing?projectId=${encodeURIComponent(selectedProjectId)}`,
        });
      }
    }
  }

  return {
    projects,
    selectedProjectId,
    allowAllProjects,
    notifications: notifications.slice(0, 8),
  };
}
