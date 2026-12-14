import { PrismaClient, UserRole, WorkType, ProjectStatus, ProjectMemberRole, WorkPackageStatus, TaskStatus, RecordStatus, ProductionStatus, TripStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { getTemplateForWorkType, defaultPlan } from "../src/lib/templates";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding PCC PMS database...");

  // Create default users (realistic Thai full names; roles live in `role`/`jobTitle`)
  const users = [
    { id: "admin-001", name: "ธนพล วัฒนากูล", email: "admin@pcc.co.th", role: UserRole.SYSTEM_ADMIN, password: "PccAdmin2026!", department: "ฝ่ายเทคโนโลยีสารสนเทศ", jobTitle: "ผู้ดูแลระบบสารสนเทศ", phone: "081-412-8801" },
    { id: "exec-001", name: "สุรชัย พิพัฒน์พงศ์", email: "exec@pcc.co.th", role: UserRole.EXECUTIVE, password: "PccDemo2026!", department: "คณะผู้บริหาร", jobTitle: "กรรมการผู้จัดการฝ่ายโครงการ", phone: "081-805-9902" },
    { id: "pm-001", name: "สมชาย กิตติเจริญ", email: "pm@pcc.co.th", role: UserRole.PM, password: "PccDemo2026!", department: "ฝ่ายบริหารโครงการ", jobTitle: "ผู้จัดการโครงการอาวุโส", phone: "089-614-2203" },
    { id: "eng-001", name: "ณัฐวุฒิ ศรีสุวรรณ", email: "engineer@pcc.co.th", role: UserRole.ENGINEER, password: "PccDemo2026!", department: "ฝ่ายวิศวกรรมและออกแบบ", jobTitle: "วิศวกรโครงการ", phone: "086-723-4504" },
    { id: "site-001", name: "ปิยะพงษ์ จันทร์เพ็ญ", email: "site@pcc.co.th", role: UserRole.SITE_ENGINEER, password: "PccDemo2026!", department: "ฝ่ายปฏิบัติการหน้างาน", jobTitle: "วิศวกรควบคุมงานหน้างาน", phone: "085-931-6705" },
    { id: "qc-001", name: "วรรณภา สุขสวัสดิ์", email: "qc@pcc.co.th", role: UserRole.QC_INSPECTOR, password: "PccDemo2026!", department: "ฝ่ายประกันคุณภาพ (QA/QC)", jobTitle: "วิศวกรควบคุมคุณภาพ", phone: "084-518-3306" },
    { id: "wh-001", name: "ประเสริฐ ทองคำดี", email: "warehouse@pcc.co.th", role: UserRole.WAREHOUSE, password: "PccDemo2026!", department: "ฝ่ายคลังสินค้าและจัดซื้อ", jobTitle: "หัวหน้าคลังและประสานงานวัสดุ", phone: "087-249-7107" },
    { id: "tr-001", name: "สมศักดิ์ ชัยมงคล", email: "transport@pcc.co.th", role: UserRole.TRANSPORT, password: "PccDemo2026!", department: "ฝ่ายขนส่งและโลจิสติกส์", jobTitle: "เจ้าหน้าที่ควบคุมการขนส่ง", phone: "082-365-8908" },
    { id: "own-002", name: "กิตติศักดิ์ วงศ์วรากุล", email: "owner@pcc.co.th", role: UserRole.OWNER, password: "PccDemo2026!", department: "ผู้แทนเจ้าของโครงการ", jobTitle: "ผู้อำนวยการฝ่ายพัฒนาโครงการ", phone: "081-940-5509" },
    { id: "own-001", name: "อรุณี รัตนไพศาล", email: "owner@client.co.th", role: UserRole.OWNER, password: "PccDemo2026!", department: "ผู้แทนบริษัทผู้ว่าจ้าง", jobTitle: "ผู้จัดการฝ่ายบริหารทรัพย์สิน", phone: "089-472-6110" },
  ];

  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 12);
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        role: u.role,
        department: u.department,
        jobTitle: u.jobTitle,
        phone: u.phone,
        passwordHash: hash,
      },
      create: {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: u.department,
        jobTitle: u.jobTitle,
        phone: u.phone,
        passwordHash: hash,
        isActive: true,
      },
    });
    console.log(`  ✅ User: ${u.email} (${u.role})`);
  }

  // Projects data matching demo & SVG 01 / 02
  const projects = [
    {
      id: "proj-001",
      code: "PCC-26001",
      name: "โครงการตัวอย่าง PCC (รั้ว)",
      workType: WorkType.F,
      status: ProjectStatus.ACTIVE,
      clientName: "บริษัทลูกค้าตัวอย่าง จำกัด",
      contractNo: "PO-2026-08892",
      siteAddress: "นิคมอุตสาหกรรมบางปะอิน จ.พระนครศรีอยุธยา",
      startDate: new Date("2026-10-01"),
      targetDate: new Date("2026-11-30"),
      notes: "แผนและทีมพร้อม · มีงานรอ QC",
      contract: {
        contractNo: "PO-2026-08892",
        baseValue: 4850000,
        signedDate: new Date("2026-09-15"),
      },
      packages: [
        { code: "WP-F-01", name: "ชุดงานเสารั้ว โซน A", zone: "โซน A", target: 120, unit: "ต้น", weight: 60, status: WorkPackageStatus.IN_PROGRESS },
        { code: "WP-F-02", name: "ชุดงานเสารั้ว โซน B", zone: "โซน B", target: 80, unit: "ต้น", weight: 40, status: WorkPackageStatus.PENDING },
      ],
      members: [
        { userId: "pm-001", role: ProjectMemberRole.PM },
        { userId: "eng-001", role: ProjectMemberRole.ENGINEER },
        { userId: "site-001", role: ProjectMemberRole.SITE_ENGINEER },
        { userId: "qc-001", role: ProjectMemberRole.QC_INSPECTOR },
      ]
    },
    {
      id: "proj-002",
      code: "PCC-26002",
      name: "กำแพงกันดิน ริมน้ำนนทบุรี (RW)",
      workType: WorkType.RW,
      status: ProjectStatus.ACTIVE,
      clientName: "บริษัท เจ้าพระยาพัฒนา จำกัด",
      contractNo: "PO-2026-09112",
      siteAddress: "ริมแม่น้ำเจ้าพระยา อ.เมือง จ.นนทบุรี",
      startDate: new Date("2026-09-01"),
      targetDate: new Date("2026-11-20"),
      notes: "งาน L-Wall หล่อสำเร็จ เข้าติดตั้งตามแผน",
      contract: {
        contractNo: "PO-2026-09112",
        baseValue: 6200000,
        signedDate: new Date("2026-08-20"),
      },
      packages: [
        { code: "WP-RW-01", name: "กำแพงกันดินแนวริมน้ำ", zone: "Zone River", target: 250, unit: "เมตร", weight: 100, status: WorkPackageStatus.IN_PROGRESS },
      ],
      members: [
        { userId: "pm-001", role: ProjectMemberRole.PM },
        { userId: "eng-001", role: ProjectMemberRole.ENGINEER },
        { userId: "site-001", role: ProjectMemberRole.SITE_ENGINEER },
      ]
    },
    {
      id: "proj-003",
      code: "PCC-26003",
      name: "กำแพงพร้อมรั้วคลังสินค้า (RWF)",
      workType: WorkType.RWF,
      status: ProjectStatus.ACTIVE,
      clientName: "บริษัท โลจิสติกส์ พลัส จำกัด",
      contractNo: "PO-2026-09405",
      siteAddress: "ถ.กาญจนาภิเษก อ.บางใหญ่ จ.นนทบุรี",
      startDate: new Date("2026-08-15"),
      targetDate: new Date("2026-12-15"),
      notes: "รอยืนยันพื้นที่และ Baseline ส่วนบน",
      contract: {
        contractNo: "PO-2026-09405",
        baseValue: 8500000,
        signedDate: new Date("2026-08-01"),
      },
      packages: [
        { code: "WP-RWF-01", name: "กำแพงกันดินเชื่อมเสารั้ว", zone: "Zone Warehouse", target: 380, unit: "เมตร", weight: 100, status: WorkPackageStatus.IN_PROGRESS },
      ],
      members: [
        { userId: "pm-001", role: ProjectMemberRole.PM },
        { userId: "eng-001", role: ProjectMemberRole.ENGINEER },
        { userId: "site-001", role: ProjectMemberRole.SITE_ENGINEER },
      ]
    },
    {
      id: "proj-004",
      code: "PCC-26004",
      name: "งานพื้นโพสเทนชั่น PCC Tower (PT)",
      workType: WorkType.PT,
      status: ProjectStatus.ACTIVE,
      clientName: "บริษัท สาทร ทาวเวอร์ ดีเวลลอปเมนท์ จำกัด",
      contractNo: "PO-2026-09820",
      siteAddress: "ถ.สาทรใต้ แขวงยานนาวา เขตสาทร กรุงเทพฯ",
      startDate: new Date("2026-09-15"),
      targetDate: new Date("2027-01-31"),
      notes: "ดึงลวดอัดแรง AP1–AP7 ชั้น 1-5",
      contract: {
        contractNo: "PO-2026-09820",
        baseValue: 12800000,
        signedDate: new Date("2026-09-01"),
      },
      packages: [
        { code: "WP-PT-01", name: "พื้นโพสเทนชั่น Tower A", zone: "Tower A", target: 4500, unit: "ตร.ม.", weight: 50, status: WorkPackageStatus.IN_PROGRESS },
        { code: "WP-PT-02", name: "พื้นโพสเทนชั่น Podium", zone: "Podium", target: 4500, unit: "ตร.ม.", weight: 50, status: WorkPackageStatus.PENDING },
      ],
      members: [
        { userId: "pm-001", role: ProjectMemberRole.PM },
        { userId: "eng-001", role: ProjectMemberRole.ENGINEER },
        { userId: "site-001", role: ProjectMemberRole.SITE_ENGINEER },
      ]
    },
  ];

  for (const p of projects) {
    const project = await prisma.project.upsert({
      where: { code: p.code },
      update: {
        name: p.name,
        workType: p.workType,
        status: p.status,
        clientName: p.clientName,
        contractNo: p.contractNo,
        siteAddress: p.siteAddress,
        startDate: p.startDate,
        targetDate: p.targetDate,
        notes: p.notes,
      },
      create: {
        id: p.id,
        code: p.code,
        name: p.name,
        workType: p.workType,
        status: p.status,
        clientName: p.clientName,
        contractNo: p.contractNo,
        siteAddress: p.siteAddress,
        startDate: p.startDate,
        targetDate: p.targetDate,
        notes: p.notes,
      },
    });

    // Contract
    await prisma.contract.upsert({
      where: { contractNo: p.contract.contractNo },
      update: {
        baseValue: p.contract.baseValue,
        signedDate: p.contract.signedDate,
      },
      create: {
        projectId: project.id,
        contractNo: p.contract.contractNo,
        baseValue: p.contract.baseValue,
        signedDate: p.contract.signedDate,
      },
    });

    // Packages and Tasks
    for (const pkg of p.packages) {
      const existingPkg = await prisma.workPackage.findFirst({
        where: { projectId: project.id, code: pkg.code }
      });
      let packageRecord;
      if (existingPkg) {
        packageRecord = await prisma.workPackage.update({
          where: { id: existingPkg.id },
          data: {
            name: pkg.name,
            zone: pkg.zone,
            target: pkg.target,
            unit: pkg.unit,
            weight: pkg.weight,
            status: pkg.status,
          }
        });
      } else {
        packageRecord = await prisma.workPackage.create({
          data: {
            projectId: project.id,
            code: pkg.code,
            name: pkg.name,
            zone: pkg.zone,
            target: pkg.target,
            unit: pkg.unit,
            weight: pkg.weight,
            status: pkg.status,
          }
        });
      }

      // Generate WBS Tasks for Package from WorkType Template
      const template = getTemplateForWorkType(p.workType);
      const startDateStr = p.startDate.toISOString().slice(0, 10);
      const planItems = defaultPlan(template, startDateStr);

      for (let idx = 0; idx < planItems.length; idx++) {
        const item = planItems[idx];

        // Status logic for demo: first 35% done, next in_progress, rest pending
        let status: TaskStatus = TaskStatus.PENDING;
        if (p.status === ProjectStatus.ACTIVE) {
          if (idx < Math.floor(planItems.length * 0.35)) {
            status = TaskStatus.DONE;
          } else if (idx === Math.floor(planItems.length * 0.35)) {
            status = TaskStatus.IN_PROGRESS;
          }
        }

        const existingTask = await prisma.task.findFirst({
          where: { packageId: packageRecord.id, code: item.code }
        });

        if (existingTask) {
          await prisma.task.update({
            where: { id: existingTask.id },
            data: {
              name: item.title,
              stepIndex: idx + 1,
              status,
              plannedStart: new Date(item.start),
              plannedEnd: new Date(item.end),
              dependsOn: item.predecessor ? [item.predecessor] : [],
              isGate: item.isGate,
              gateCode: item.gateCode,
              notes: JSON.stringify({ type: item.type, responsible: item.responsible, duration: item.duration }),
            }
          });
        } else {
          await prisma.task.create({
            data: {
              projectId: project.id,
              packageId: packageRecord.id,
              code: item.code,
              name: item.title,
              stepIndex: idx + 1,
              status,
              plannedStart: new Date(item.start),
              plannedEnd: new Date(item.end),
              dependsOn: item.predecessor ? [item.predecessor] : [],
              isGate: item.isGate,
              gateCode: item.gateCode,
              notes: JSON.stringify({ type: item.type, responsible: item.responsible, duration: item.duration }),
            }
          });
        }
      }
    }

    // Members
    for (const m of p.members) {
      const existingMember = await prisma.projectMember.findFirst({
        where: { projectId: project.id, userId: m.userId, roleInProject: m.role }
      });
      if (!existingMember) {
        await prisma.projectMember.create({
          data: {
            projectId: project.id,
            userId: m.userId,
            roleInProject: m.role,
          }
        });
      }
    }

    // -------------------------------------------------------------------------
    // Seed Drawings, BOM Items, Material Requests & Production Orders (Module 2)
    // -------------------------------------------------------------------------
    if (project.code === "PCC-26001") {
      const pkgA = await prisma.workPackage.findFirst({
        where: { projectId: project.id, code: "WP-F-01" }
      });

      const drawing = await prisma.drawing.upsert({
        where: { id: "dwg-f-101" },
        update: {
          code: "Drawing F-101",
          title: "แบบติดตั้งงานเสารั้ว (F)",
          revision: "03",
          status: RecordStatus.APPROVED,
          packageId: pkgA?.id,
          approvedBy: "นายวิชาญ วิศวกรรม",
          approvedAt: new Date("2026-09-09T09:00:00Z"),
          notes: "ควบคุมประวัติ Rev.01–03",
        },
        create: {
          id: "dwg-f-101",
          projectId: project.id,
          packageId: pkgA?.id,
          code: "Drawing F-101",
          title: "แบบติดตั้งงานเสารั้ว (F)",
          revision: "03",
          status: RecordStatus.APPROVED,
          approvedBy: "นายวิชาญ วิศวกรรม",
          approvedAt: new Date("2026-09-09T09:00:00Z"),
          notes: "ควบคุมประวัติ Rev.01–03",
        }
      });

      const bomData = [
        { id: "bom-f-01", itemCode: "F-PANEL-01", name: "แผ่นรั้ว F-PANEL-01", quantity: 100, additionalQty: 0, unit: "แผ่น", spec: "Precast Concrete Panel 0.50x2.50m", category: "ชิ้นส่วนคอนกรีตสำเร็จรูป" },
        { id: "bom-f-02", itemCode: "F-POST-01", name: "เสารั้ว F-POST-01", quantity: 11, additionalQty: 0, unit: "ต้น", spec: "Precast Concrete Post 0.15x0.15x3.00m", category: "ชิ้นส่วนคอนกรีตสำเร็จรูป" },
        { id: "bom-f-03", itemCode: "F-BEAM-01", name: "คานทับหลัง F-BEAM-01", quantity: 10, additionalQty: 0, unit: "ชิ้น", spec: "Capping Beam 0.15x0.10x2.50m", category: "ชิ้นส่วนคอนกรีตสำเร็จรูป" },
        { id: "bom-f-04", itemCode: "JT-01", name: "วัสดุเก็บรอยต่อ JT-01", quantity: 10, additionalQty: 0, unit: "ชุด", spec: "Joint Mortar + Sealant", category: "วัสดุเก็บรอยต่อ" },
      ];

      for (const item of bomData) {
        await prisma.bomItem.upsert({
          where: { id: item.id },
          update: {
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            additionalQty: item.additionalQty,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          },
          create: {
            id: item.id,
            drawingId: drawing.id,
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            additionalQty: item.additionalQty,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          }
        });
      }

      if (pkgA) {
        const mr = await prisma.materialRequest.upsert({
          where: { requestNo: "REQ-260012" },
          update: {
            packageId: pkgA.id,
            drawingId: drawing.id,
            drawingRev: "Rev.03",
            neededBy: new Date("2026-09-14"),
            status: RecordStatus.APPROVED,
            notes: "ส่งโซน A · ติดต่อผู้รับเหมาหน้างานก่อนเข้าพื้นที่",
            externalRef: "WH-260045",
            warehouseName: "คลังหลักบางปะอิน",
            storageLocation: "Zone B-04 / Lot 12",
            confirmedBy: "เจ้าหน้าที่คลัง",
            confirmedAt: new Date("2026-09-11T16:30:00Z"),
            responseFileUrl: "WH-260045-confirmation.pdf",
            warehouseNotes: "มีแผ่นรั้วในสต็อกพร้อมส่ง 70 แผ่น ส่วนขาด 30 แผ่นต้องรอผลิตเพิ่ม เสาและคานมีครบ",
          },
          create: {
            requestNo: "REQ-260012",
            projectId: project.id,
            packageId: pkgA.id,
            drawingId: drawing.id,
            drawingRev: "Rev.03",
            neededBy: new Date("2026-09-14"),
            status: RecordStatus.APPROVED,
            notes: "ส่งโซน A · ติดต่อผู้รับเหมาหน้างานก่อนเข้าพื้นที่",
            externalRef: "WH-260045",
            warehouseName: "คลังหลักบางปะอิน",
            storageLocation: "Zone B-04 / Lot 12",
            confirmedBy: "เจ้าหน้าที่คลัง",
            confirmedAt: new Date("2026-09-11T16:30:00Z"),
            responseFileUrl: "WH-260045-confirmation.pdf",
            warehouseNotes: "มีแผ่นรั้วในสต็อกพร้อมส่ง 70 แผ่น ส่วนขาด 30 แผ่นต้องรอผลิตเพิ่ม เสาและคานมีครบ",
          }
        });

        const mrItems = [
          { itemCode: "F-PANEL-01", description: "แผ่นรั้ว F-PANEL-01", quantity: 100, unit: "แผ่น", allocated: 70, confirmed: 70, shortage: 30, bomItemId: "bom-f-01" },
          { itemCode: "F-POST-01", description: "เสารั้ว F-POST-01", quantity: 11, unit: "ต้น", allocated: 11, confirmed: 11, shortage: 0, bomItemId: "bom-f-02" },
          { itemCode: "F-BEAM-01", description: "คานทับหลัง F-BEAM-01", quantity: 10, unit: "ชิ้น", allocated: 10, confirmed: 10, shortage: 0, bomItemId: "bom-f-03" },
        ];

        for (const mri of mrItems) {
          const existingItem = await prisma.materialRequestItem.findFirst({
            where: { requestId: mr.id, itemCode: mri.itemCode }
          });
          if (existingItem) {
            await prisma.materialRequestItem.update({
              where: { id: existingItem.id },
              data: {
                quantity: mri.quantity,
                unit: mri.unit,
                allocated: mri.allocated,
                confirmed: mri.confirmed,
                shortage: mri.shortage,
                bomItemId: mri.bomItemId,
              }
            });
          } else {
            await prisma.materialRequestItem.create({
              data: {
                requestId: mr.id,
                itemCode: mri.itemCode,
                description: mri.description,
                quantity: mri.quantity,
                unit: mri.unit,
                allocated: mri.allocated,
                confirmed: mri.confirmed,
                shortage: mri.shortage,
                bomItemId: mri.bomItemId,
              }
            });
          }
        }

        await prisma.productionOrder.upsert({
          where: { orderNo: "PRD-260008" },
          update: {
            projectId: project.id,
            requestId: mr.id,
            bomItemId: "bom-f-01",
            itemCode: "F-PANEL-01",
            itemName: "แผ่นรั้ว",
            quantity: 20,
            unit: "แผ่น",
            readyDate: new Date("2026-09-14"),
            status: ProductionStatus.PRODUCING,
            latestUpdate: "11 ก.ย. / ฝ่ายผลิต",
            history: [
              { date: "11 ก.ย. 10:00", text: "ฝ่ายผลิตยืนยันรับคำสั่งผลิต 20 แผ่น เข้าไลน์หล่อแบบ" }
            ],
            notes: "ผลิตเสริมรอบปกติ",
          },
          create: {
            orderNo: "PRD-260008",
            projectId: project.id,
            requestId: mr.id,
            bomItemId: "bom-f-01",
            itemCode: "F-PANEL-01",
            itemName: "แผ่นรั้ว",
            quantity: 20,
            unit: "แผ่น",
            readyDate: new Date("2026-09-14"),
            status: ProductionStatus.PRODUCING,
            latestUpdate: "11 ก.ย. / ฝ่ายผลิต",
            history: [
              { date: "11 ก.ย. 10:00", text: "ฝ่ายผลิตยืนยันรับคำสั่งผลิต 20 แผ่น เข้าไลน์หล่อแบบ" }
            ],
            notes: "ผลิตเสริมรอบปกติ",
          }
        });

        await prisma.productionOrder.upsert({
          where: { orderNo: "PRD-260009" },
          update: {
            projectId: project.id,
            requestId: mr.id,
            bomItemId: "bom-f-01",
            itemCode: "F-PANEL-01",
            itemName: "แผ่นรั้ว",
            quantity: 10,
            unit: "แผ่น",
            readyDate: null,
            status: ProductionStatus.PENDING,
            latestUpdate: "12 ก.ย. / ผู้ประสาน",
            history: [
              { date: "12 ก.ย. 09:00", text: "ส่งคำขอเพิ่ม 10 แผ่นจากยอดขาด" },
              { date: "12 ก.ย. 11:00", text: "ผู้ประสานติดตามกำหนดพร้อมส่ง" }
            ],
            notes: "ขอผลิตเพิ่ม 10 แผ่นจากส่วนขาดยืนยัน",
          },
          create: {
            orderNo: "PRD-260009",
            projectId: project.id,
            requestId: mr.id,
            bomItemId: "bom-f-01",
            itemCode: "F-PANEL-01",
            itemName: "แผ่นรั้ว",
            quantity: 10,
            unit: "แผ่น",
            readyDate: null,
            status: ProductionStatus.PENDING,
            latestUpdate: "12 ก.ย. / ผู้ประสาน",
            history: [
              { date: "12 ก.ย. 09:00", text: "ส่งคำขอเพิ่ม 10 แผ่นจากยอดขาด" },
              { date: "12 ก.ย. 11:00", text: "ผู้ประสานติดตามกำหนดพร้อมส่ง" }
            ],
            notes: "ขอผลิตเพิ่ม 10 แผ่นจากส่วนขาดยืนยัน",
          }
        });

        // ---------------------------------------------------------------------
        // Seed Transport Trips & Receiving Records (SVG 16, 17, 18)
        // ---------------------------------------------------------------------
        // Trip 1: TRN-260018 (ถึงไซต์แล้ว / รับบางส่วน ค้าง 2)
        const trip18 = await prisma.transportTrip.upsert({
          where: { tripNo: "TRN-260018" },
          update: {
            projectId: project.id,
            packageId: pkgA.id,
            requestId: mr.id,
            origin: "คลังภายนอก",
            destination: "โซน A",
            deliveryNoteNo: "DN-260045",
            cargoDescription: "แผ่นรั้ว 100 แผ่น (รับดี 98 / เสีย 2)",
            cargoQty: 100,
            unit: "แผ่น",
            status: TripStatus.ARRIVED,
            scheduledAt: new Date("2026-09-12T09:00:00Z"),
            departedAt: new Date("2026-09-12T07:30:00Z"),
            arrivedAt: new Date("2026-09-12T09:15:00Z"),
            driverName: "สมเกียรติ มั่นคง (เจ้าหน้าที่ขนส่ง)",
            driverPhone: "081-234-5678",
            plateNo: "70-8899 พระนครศรีอยุธยา",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "11 ก.ย. 15:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ออกจากคลัง", at: "12 ก.ย. 07:30", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ถึงไซต์", at: "12 ก.ย. 09:15", by: "ผู้รับหน้างาน", done: true },
              { title: "รอตรวจรับ", at: "ต้องยืนยันจำนวนและสภาพจริง", by: "วิศวกรหน้างาน", done: false },
            ],
            notes: "ขนส่งแผ่นรั้วงวดแรก 100 แผ่น พร้อมเอกสาร DN-260045",
          },
          create: {
            tripNo: "TRN-260018",
            projectId: project.id,
            packageId: pkgA.id,
            requestId: mr.id,
            origin: "คลังภายนอก",
            destination: "โซน A",
            deliveryNoteNo: "DN-260045",
            cargoDescription: "แผ่นรั้ว 100 แผ่น (รับดี 98 / เสีย 2)",
            cargoQty: 100,
            unit: "แผ่น",
            status: TripStatus.ARRIVED,
            scheduledAt: new Date("2026-09-12T09:00:00Z"),
            departedAt: new Date("2026-09-12T07:30:00Z"),
            arrivedAt: new Date("2026-09-12T09:15:00Z"),
            driverName: "สมเกียรติ มั่นคง (เจ้าหน้าที่ขนส่ง)",
            driverPhone: "081-234-5678",
            plateNo: "70-8899 พระนครศรีอยุธยา",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "11 ก.ย. 15:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ออกจากคลัง", at: "12 ก.ย. 07:30", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ถึงไซต์", at: "12 ก.ย. 09:15", by: "ผู้รับหน้างาน", done: true },
              { title: "รอตรวจรับ", at: "ต้องยืนยันจำนวนและสภาพจริง", by: "วิศวกรหน้างาน", done: false },
            ],
            notes: "ขนส่งแผ่นรั้วงวดแรก 100 แผ่น พร้อมเอกสาร DN-260045",
          },
        });

        await prisma.receivingRecord.upsert({
          where: { tripId: trip18.id },
          update: {
            receivedAt: new Date("2026-09-12T10:00:00Z"),
            receivedBy: "วิศวกรหน้างาน",
            deliveredQty: 100,
            actualQty: 100,
            goodQty: 98,
            badQty: 2,
            missingQty: 0,
            status: "PARTIAL",
            damageNotes: "แผ่นรั้ว 2 แผ่นบิ่นบริเวณขอบ · แยกไว้พื้นที่กักกัน",
            attachedFiles: ["DN-260045.pdf", "damage-01.jpg", "damage-02.jpg"],
            notes: "รับจริง 100 = ดี 98 + เสีย 2 • ขาด 0 • แยก 2 แผ่นไว้รอการจัดการ",
          },
          create: {
            tripId: trip18.id,
            receivedAt: new Date("2026-09-12T10:00:00Z"),
            receivedBy: "วิศวกรหน้างาน",
            deliveredQty: 100,
            actualQty: 100,
            goodQty: 98,
            badQty: 2,
            missingQty: 0,
            status: "PARTIAL",
            damageNotes: "แผ่นรั้ว 2 แผ่นบิ่นบริเวณขอบ · แยกไว้พื้นที่กักกัน",
            attachedFiles: ["DN-260045.pdf", "damage-01.jpg", "damage-02.jpg"],
            notes: "รับจริง 100 = ดี 98 + เสีย 2 • ขาด 0 • แยก 2 แผ่นไว้รอการจัดการ",
          },
        });

        // Trip 2: TRN-260017 (ส่งเสร็จ / รับครบ)
        const trip17 = await prisma.transportTrip.upsert({
          where: { tripNo: "TRN-260017" },
          update: {
            projectId: project.id,
            packageId: pkgA.id,
            origin: "คลังภายนอก",
            destination: "โซน A (ช่วง F01–F10)",
            deliveryNoteNo: "DN-260040",
            cargoDescription: "เสารั้ว 11 ต้น (ช่วง F01–F10)",
            cargoQty: 11,
            unit: "ต้น",
            status: TripStatus.COMPLETED,
            scheduledAt: new Date("2026-09-11T14:00:00Z"),
            departedAt: new Date("2026-09-11T11:30:00Z"),
            arrivedAt: new Date("2026-09-11T13:45:00Z"),
            deliveredAt: new Date("2026-09-11T15:00:00Z"),
            driverName: "วันชัย ส่งดี",
            plateNo: "70-5544 พระนครศรีอยุธยา",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "10 ก.ย. 14:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ออกจากคลัง", at: "11 ก.ย. 11:30", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ถึงไซต์", at: "11 ก.ย. 13:45", by: "ผู้รับหน้างาน", done: true },
              { title: "ตรวจรับครบ", at: "11 ก.ย. 15:00", by: "วิศวกรหน้างาน", done: true },
            ],
            notes: "ส่งเสารั้ว 11 ต้นครบถ้วน",
          },
          create: {
            tripNo: "TRN-260017",
            projectId: project.id,
            packageId: pkgA.id,
            origin: "คลังภายนอก",
            destination: "โซน A (ช่วง F01–F10)",
            deliveryNoteNo: "DN-260040",
            cargoDescription: "เสารั้ว 11 ต้น (ช่วง F01–F10)",
            cargoQty: 11,
            unit: "ต้น",
            status: TripStatus.COMPLETED,
            scheduledAt: new Date("2026-09-11T14:00:00Z"),
            departedAt: new Date("2026-09-11T11:30:00Z"),
            arrivedAt: new Date("2026-09-11T13:45:00Z"),
            deliveredAt: new Date("2026-09-11T15:00:00Z"),
            driverName: "วันชัย ส่งดี",
            plateNo: "70-5544 พระนครศรีอยุธยา",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "10 ก.ย. 14:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ออกจากคลัง", at: "11 ก.ย. 11:30", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "ถึงไซต์", at: "11 ก.ย. 13:45", by: "ผู้รับหน้างาน", done: true },
              { title: "ตรวจรับครบ", at: "11 ก.ย. 15:00", by: "วิศวกรหน้างาน", done: true },
            ],
            notes: "ส่งเสารั้ว 11 ต้นครบถ้วน",
          },
        });

        await prisma.receivingRecord.upsert({
          where: { tripId: trip17.id },
          update: {
            receivedAt: new Date("2026-09-11T15:00:00Z"),
            receivedBy: "วิศวกรหน้างาน",
            deliveredQty: 11,
            actualQty: 11,
            goodQty: 11,
            badQty: 0,
            missingQty: 0,
            status: "COMPLETE",
            damageNotes: "ตรวจรับเสาครบถ้วนตามแบบ ไม่มีความเสียหาย",
            attachedFiles: ["DN-260040.pdf"],
            notes: "รับครบตามใบส่งสินค้า",
          },
          create: {
            tripId: trip17.id,
            receivedAt: new Date("2026-09-11T15:00:00Z"),
            receivedBy: "วิศวกรหน้างาน",
            deliveredQty: 11,
            actualQty: 11,
            goodQty: 11,
            badQty: 0,
            missingQty: 0,
            status: "COMPLETE",
            damageNotes: "ตรวจรับเสาครบถ้วนตามแบบ ไม่มีความเสียหาย",
            attachedFiles: ["DN-260040.pdf"],
            notes: "รับครบตามใบส่งสินค้า",
          },
        });

        // Trip 3: TRN-260019 (วางแผน / ยังไม่รับ)
        await prisma.transportTrip.upsert({
          where: { tripNo: "TRN-260019" },
          update: {
            projectId: project.id,
            packageId: pkgA.id,
            origin: "โรงงานพรีคาสท์ PCC",
            destination: "โซน A",
            cargoDescription: "แผ่นทดแทน 2 แผ่น + เพิ่ม 10 แผ่น",
            cargoQty: 12,
            unit: "แผ่น",
            status: TripStatus.SCHEDULED,
            scheduledAt: new Date("2026-09-14T10:00:00Z"),
            driverName: "รอยืนยันคนขับ",
            plateNo: "รอยืนยันทะเบียน",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "12 ก.ย. 16:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "รอออกจากคลัง", at: "14 ก.ย. 08:00", by: "เจ้าหน้าที่ขนส่ง", done: false },
            ],
            notes: "เที่ยวรถเสริมสำหรับแผ่นทดแทนและแผ่นที่สั่งผลิตเพิ่ม",
          },
          create: {
            tripNo: "TRN-260019",
            projectId: project.id,
            packageId: pkgA.id,
            origin: "โรงงานพรีคาสท์ PCC",
            destination: "โซน A",
            cargoDescription: "แผ่นทดแทน 2 แผ่น + เพิ่ม 10 แผ่น",
            cargoQty: 12,
            unit: "แผ่น",
            status: TripStatus.SCHEDULED,
            scheduledAt: new Date("2026-09-14T10:00:00Z"),
            driverName: "รอยืนยันคนขับ",
            plateNo: "รอยืนยันทะเบียน",
            timeline: [
              { title: "วางแผนเที่ยวรถ", at: "12 ก.ย. 16:00", by: "เจ้าหน้าที่ขนส่ง", done: true },
              { title: "รอออกจากคลัง", at: "14 ก.ย. 08:00", by: "เจ้าหน้าที่ขนส่ง", done: false },
            ],
            notes: "เที่ยวรถเสริมสำหรับแผ่นทดแทนและแผ่นที่สั่งผลิตเพิ่ม",
          },
        });

        // ---------------------------------------------------------------------
        // Seed QC Inspections & NCR Records (SVG 19, 24, 25)
        // ---------------------------------------------------------------------
        await prisma.qcInspection.upsert({
          where: { inspectionNo: "IR-260023" },
          update: {
            projectId: project.id,
            packageId: pkgA.id,
            scope: "F01–F10",
            drawingRef: "Drawing F-101 Rev.03",
            status: "RE_INSPECT",
            inspector: "QC โครงการ (นายสมชาย ตรวจสอบ)",
            inspectedAt: new Date("2026-09-12T15:00:00Z"),
            checklist: [
              { item: "แนวและระดับ", ref: "ผลวัดแนบ SUR-F-012", status: "passed", statusLabel: "ผ่าน" },
              { item: "ส่วนประกอบ / การยึด", ref: "Checklist F Rev.02", status: "passed", statusLabel: "ผ่าน" },
              { item: "ผิวและรอยต่อ F08", ref: "ภาพ defect-F08.jpg", status: "failed", statusLabel: "ไม่ผ่าน" },
              { item: "ความครบถ้วนเอกสาร", ref: "แบบ / วัสดุ / ผลวัด", status: "passed", statusLabel: "ครบ" },
            ],
            notes: "แก้ไขผิวและรอยต่อ F08 แนบหลักฐานก่อนตรวจซ้ำ",
            ncrCode: "NCR-260006",
            photos: ["survey-01.jpg", "qc-inspect-02.jpg"],
          },
          create: {
            inspectionNo: "IR-260023",
            projectId: project.id,
            packageId: pkgA.id,
            scope: "F01–F10",
            drawingRef: "Drawing F-101 Rev.03",
            status: "RE_INSPECT",
            inspector: "QC โครงการ (นายสมชาย ตรวจสอบ)",
            inspectedAt: new Date("2026-09-12T15:00:00Z"),
            checklist: [
              { item: "แนวและระดับ", ref: "ผลวัดแนบ SUR-F-012", status: "passed", statusLabel: "ผ่าน" },
              { item: "ส่วนประกอบ / การยึด", ref: "Checklist F Rev.02", status: "passed", statusLabel: "ผ่าน" },
              { item: "ผิวและรอยต่อ F08", ref: "ภาพ defect-F08.jpg", status: "failed", statusLabel: "ไม่ผ่าน" },
              { item: "ความครบถ้วนเอกสาร", ref: "แบบ / วัสดุ / ผลวัด", status: "passed", statusLabel: "ครบ" },
            ],
            notes: "แก้ไขผิวและรอยต่อ F08 แนบหลักฐานก่อนตรวจซ้ำ",
            ncrCode: "NCR-260006",
            photos: ["survey-01.jpg", "qc-inspect-02.jpg"],
          },
        });

        await prisma.ncrRecord.upsert({
          where: { code: "NCR-260006" },
          update: {
            projectId: project.id,
            code: "NCR-260006",
            description: "ผิวและรอยต่อบริเวณ F08 ไม่ผ่านรายการตรวจ",
            severity: "MAJOR",
            location: "F08",
            referenceDoc: "IR-260023",
            assignedTo: "ทีมติดตั้ง / วิศวกรหน้างาน",
            dueDate: new Date("2026-09-14"),
            status: "OPEN",
            correctiveAction: "ดำเนินการตามวิธีที่วิศวกรอนุมัติ และขอตรวจซ้ำ",
            verificationNotes: "ยังไม่แนบ · ต้องระบุวันและผู้ดำเนินงาน",
            history: [
              { title: "พบข้อบกพร่อง", at: "12 ก.ย. 15:00 · QC โครงการ", done: true },
              { title: "มอบหมายแก้ไข", at: "ทีมติดตั้ง · กำหนด 14 ก.ย.", done: true },
              { title: "ส่งตรวจซ้ำ", at: "รอหลักฐานหลังแก้ไข", done: false },
              { title: "ปิด NCR", at: "ผู้มีอำนาจตรวจผ่านเท่านั้น", done: false },
            ],
          },
          create: {
            code: "NCR-260006",
            projectId: project.id,
            description: "ผิวและรอยต่อบริเวณ F08 ไม่ผ่านรายการตรวจ",
            severity: "MAJOR",
            location: "F08",
            referenceDoc: "IR-260023",
            assignedTo: "ทีมติดตั้ง / วิศวกรหน้างาน",
            dueDate: new Date("2026-09-14"),
            status: "OPEN",
            correctiveAction: "ดำเนินการตามวิธีที่วิศวกรอนุมัติ และขอตรวจซ้ำ",
            verificationNotes: "ยังไม่แนบ · ต้องระบุวันและผู้ดำเนินงาน",
            history: [
              { title: "พบข้อบกพร่อง", at: "12 ก.ย. 15:00 · QC โครงการ", done: true },
              { title: "มอบหมายแก้ไข", at: "ทีมติดตั้ง · กำหนด 14 ก.ย.", done: true },
              { title: "ส่งตรวจซ้ำ", at: "รอหลักฐานหลังแก้ไข", done: false },
              { title: "ปิด NCR", at: "ผู้มีอำนาจตรวจผ่านเท่านั้น", done: false },
            ],
          },
        });

        // ---------------------------------------------------------------------
        // Seed Daily Log (SVG 26)
        // ---------------------------------------------------------------------
        const existingLog = await prisma.dailyLog.findFirst({
          where: { projectId: project.id, logDate: new Date("2026-09-12") }
        });
        if (!existingLog) {
          await prisma.dailyLog.create({
            data: {
              projectId: project.id,
              packageId: pkgA.id,
              logDate: new Date("2026-09-12"),
              location: "F01–F05",
              activity: "ติดตั้งแผ่น",
              quantity: 20,
              unit: "แผ่น",
              workers: 6,
              workHours: 8,
              equipment: "รถ / เครื่องยก 1 คัน 4 ชม. (CC-F-EQP)",
              description: "ติดตั้งแผ่นรั้วสำเร็จรูป F-PANEL-01 ได้ 20 แผ่น ตามแนวเสา F01-F05",
              issues: "F08 รอวัสดุทดแทนและแก้ไขรอยต่อ",
              status: "DRAFT",
              qcStatus: "NOT_VERIFIED",
            },
          });
        }

        // ---------------------------------------------------------------------
        // Seed Budget Items (SVG 27)
        // ---------------------------------------------------------------------
        // PCC-26001 is a fence project; other work types belong to their own projects.
        const budgetData = [
          {
            packageId: pkgA.id,
            packageTitle: "งานเสารั้ว (F)",
            budgetAmount: 1.50,
            actualCost: 0.90,
            committedCost: 0.30,
            forecastTotal: 1.60,
            paidAmount: 0.80,
            variance: 0.10,
            notes: "เสารั้วสำเร็จรูป F01–F10 และงานเก็บรอยต่อ",
          },
        ];

        for (const b of budgetData) {
          const existingBudget = await prisma.budgetItem.findFirst({
            where: { projectId: project.id, packageTitle: b.packageTitle },
          });
          if (existingBudget) {
            await prisma.budgetItem.update({
              where: { id: existingBudget.id },
              data: b,
            });
          } else {
            await prisma.budgetItem.create({
              data: {
                projectId: project.id,
                ...b,
              },
            });
          }
        }

        // ---------------------------------------------------------------------
        // Seed Handover Items (SVG 29)
        // ---------------------------------------------------------------------
        const handoverData = [
          {
            title: "Final Inspection / ขอบเขตส่งมอบ",
            ownerRole: "QC / วิศวกร",
            status: "PENDING",
            statusLabel: "รอตรวจ",
            statusTone: "orange",
            sortOrder: 1,
            notes: "รอผลการตรวจรับรองขอบเขตช่วงเสา F01-F10",
          },
          {
            title: "NCR และงานแก้ไข",
            ownerRole: "วิศวกรหน้างาน",
            status: "HAS_ISSUES",
            statusLabel: "ค้าง 1 รายการ",
            statusTone: "rose",
            sortOrder: 2,
            notes: "ติดข้อบกพร่อง NCR-260006 รอยต่อผิว F08 รอส่งตรวจซ้ำ",
          },
          {
            title: "As-built / Dossier",
            ownerRole: "Document Control",
            status: "COLLECTING",
            statusLabel: "กำลังรวบรวม",
            statusTone: "blue",
            sortOrder: 3,
            notes: "รวบรวมแบบ As-built Drawing F-101 Rev.03 และผลแล็บ",
          },
          {
            title: "PT: AP7 และเงื่อนไขถอดค้ำยัน",
            ownerRole: "ผู้มีอำนาจ AP7",
            status: "NOT_READY",
            statusLabel: "ยังไม่พร้อม",
            statusTone: "gray",
            sortOrder: 4,
            notes: "ต้องผ่าน AP5 และ AP6 ก่อนอนุญาตถอดค้ำยัน",
          },
          {
            title: "คืนวัสดุ / อุปกรณ์ / หลักฐานรับคืน",
            ownerRole: "ผู้ประสาน / คลังภายนอก",
            status: "NOT_STARTED",
            statusLabel: "ยังไม่เริ่ม",
            statusTone: "gray",
            sortOrder: 5,
            notes: "เคลียร์สต็อกคงค้างและคืนอุปกรณ์ค้ำยัน",
          },
          {
            title: "ต้นทุนคงค้าง / บัญชี / เรียกเก็บ",
            ownerRole: "Cost Control / บัญชี",
            status: "READY_CLOSE",
            statusLabel: "รอยปิดยอด",
            statusTone: "amber",
            sortOrder: 6,
            notes: "สรุปยอดจ่ายจริง 5.40 ลบ. และเตรียมปิดบัญชีงวดสุดท้าย",
          },
        ];

        for (const h of handoverData) {
          const existingH = await prisma.handoverItem.findFirst({
            where: { projectId: project.id, title: h.title },
          });
          if (existingH) {
            await prisma.handoverItem.update({
              where: { id: existingH.id },
              data: h,
            });
          } else {
            await prisma.handoverItem.create({
              data: {
                projectId: project.id,
                ...h,
              },
            });
          }
        }

        // ---------------------------------------------------------------------
        // Seed Approval Tasks (SVG 32)
        // ---------------------------------------------------------------------
        const approvalData = [
          {
            requestCode: "REQ-260012",
            title: "ขอเบิกวัสดุ",
            category: "MATERIAL",
            requestedBy: "ผู้วางแผน",
            assignedRole: "PM",
            packageCode: "WP-F-01",
            bomRef: "Rev.03 / อนุมัติ",
            requiredDate: new Date("2026-09-14"),
            dueDate: new Date("2026-09-12"),
            status: "PENDING",
            statusLabel: "รอ PM",
            tabGroup: "WAITING_ME",
            details: {
              summary: "ขอเบิกแผ่นรั้ว F-PANEL-01 จำนวน 20 แผ่น และเสารั้ว 10 ต้น",
              warning: "เปิดรายละเอียดปริมาณ วันต้องใช้ และหลักฐานก่อนอนุมัติ",
            },
            referenceDoc: "BOM-F-101",
          },
          {
            requestCode: "PT-AP3",
            title: "กำลังอัด P01",
            category: "GATE",
            requestedBy: "วิศวกรสนาม",
            assignedRole: "วิศวกร",
            packageCode: "WP-PT-01",
            bomRef: "SPEC-PT Rev.02",
            requiredDate: new Date("2026-09-14"),
            dueDate: new Date("2026-09-14"),
            status: "PENDING",
            statusLabel: "รอวิศวกร",
            tabGroup: "WAITING_ME",
            details: {
              summary: "ผลทดสอบกำลังอัดลูกปูน 28 วัน LAB-P01-003 โซน P01",
              warning: "ต้องผ่าน AP3 และ AP4 ก่อนอนุญาตดึงลวดอัดแรง",
            },
            referenceDoc: "LAB-P01-003",
          },
          {
            requestCode: "IR-260023",
            title: "ตรวจติดตั้ง",
            category: "QC",
            requestedBy: "ทีมติดตั้ง",
            assignedRole: "QC",
            packageCode: "WP-F-01",
            bomRef: "Drawing F-101",
            requiredDate: new Date("2026-09-13"),
            dueDate: new Date("2026-09-12"),
            status: "PENDING",
            statusLabel: "รอ QC",
            tabGroup: "WAITING_ME",
            details: {
              summary: "ขอตรวจติดตั้งเสารั้วช่วงเสา F01–F10 และซ่อมผิวรอยต่อ F08",
              warning: "ตรวจสอบรายการข้อบกพร่องตาม NCR-260006 ให้ครบถ้วน",
            },
            referenceDoc: "NCR-260006",
          },
          {
            requestCode: "CO-260002",
            title: "ปรับงบ",
            category: "BUDGET",
            requestedBy: "PM โครงการ",
            assignedRole: "ผู้บริหาร",
            packageCode: "WP-RW-01",
            bomRef: "งบประมาณปี 2569",
            requiredDate: new Date("2026-09-15"),
            dueDate: new Date("2026-09-15"),
            status: "PENDING",
            statusLabel: "รอผู้บริหาร",
            tabGroup: "WAITING_ME",
            details: {
              summary: "ขออนุมัติเพิ่มงบ 0.50 ล้านบาท สำหรับปรับปรุงระดับดินแนวกันน้ำ",
              warning: "กระทบงบประมาณจบงานภาพรวมของโครงการ",
            },
            referenceDoc: "CO-260002",
          },
          {
            requestCode: "PUB-260009",
            title: "เผยแพร่รายงาน",
            category: "REPORT",
            requestedBy: "Document Control",
            assignedRole: "PM",
            packageCode: "PCC-26001",
            bomRef: "Monthly Report Sep 2026",
            requiredDate: new Date("2026-09-15"),
            dueDate: new Date("2026-09-15"),
            status: "PENDING",
            statusLabel: "รอ PM",
            tabGroup: "WAITING_ME",
            details: {
              summary: "รายงานความก้าวหน้าโครงการ ประจำเดือนกันยายน 2569 สำหรับเผยแพร่ให้ Owner",
              warning: "ตรวจสอบไม่ให้มีข้อมูลต้นทุนภายในปะปนในฉบับเผยแพร่",
            },
            referenceDoc: "REP-SEP-2026",
          },
        ];

        for (const a of approvalData) {
          const existingA = await prisma.approvalTask.findFirst({
            where: { projectId: project.id, requestCode: a.requestCode },
          });
          if (existingA) {
            await prisma.approvalTask.update({
              where: { id: existingA.id },
              data: a,
            });
          } else {
            await prisma.approvalTask.create({
              data: {
                projectId: project.id,
                ...a,
              },
            });
          }
        }
      }
    } else if (project.code === "PCC-26002") {
      const pkgRW = await prisma.workPackage.findFirst({
        where: { projectId: project.id, code: "WP-RW-01" }
      });
      const drawing = await prisma.drawing.upsert({
        where: { id: "dwg-rw-201" },
        update: {
          code: "Drawing RW-201",
          title: "แบบติดตั้งงานกำแพงกันดิน (L-Wall)",
          revision: "02",
          status: RecordStatus.APPROVED,
          packageId: pkgRW?.id,
          approvedBy: "นายสมชาย วิศวกรรม",
          approvedAt: new Date("2026-08-25T10:00:00Z"),
          notes: "รับรองแบบฐานรากและแผงกันดิน L-Wall",
        },
        create: {
          id: "dwg-rw-201",
          projectId: project.id,
          packageId: pkgRW?.id,
          code: "Drawing RW-201",
          title: "แบบติดตั้งงานกำแพงกันดิน (L-Wall)",
          revision: "02",
          status: RecordStatus.APPROVED,
          approvedBy: "นายสมชาย วิศวกรรม",
          approvedAt: new Date("2026-08-25T10:00:00Z"),
          notes: "รับรองแบบฐานรากและแผงกันดิน L-Wall",
        }
      });

      const bomItemsRW = [
        { id: "bom-rw-01", itemCode: "RW-LWALL-01", name: "แผ่นผนังกันดิน L-Wall 2.0m", quantity: 125, unit: "แผ่น", spec: "L-Shape Precast Wall H=2.0m L=2.0m", category: "ชิ้นส่วนคอนกรีตสำเร็จรูป" },
        { id: "bom-rw-02", itemCode: "RW-KEY-01", name: "สลักล็อกรอยต่อ Shear Key", quantity: 130, unit: "ชิ้น", spec: "Galvanized Steel Connector", category: "ข้อต่อเหล็ก" },
        { id: "bom-rw-03", itemCode: "RW-GROUT-01", name: "ปูนเกราท์กำลังสูง Non-Shrink", quantity: 80, unit: "ถุง", spec: "High Strength Non-Shrink Grout", category: "วัสดุประสาน" },
      ];

      for (const item of bomItemsRW) {
        await prisma.bomItem.upsert({
          where: { id: item.id },
          update: {
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          },
          create: {
            id: item.id,
            drawingId: drawing.id,
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          }
        });
      }
    } else if (project.code === "PCC-26004") {
      const pkgPT = await prisma.workPackage.findFirst({
        where: { projectId: project.id, code: "WP-PT-01" }
      });
      const drawing = await prisma.drawing.upsert({
        where: { id: "dwg-pt-401" },
        update: {
          code: "Drawing PT-401",
          title: "แบบวางแนวลวดโพสเทนชั่น (PT Slab)",
          revision: "04",
          status: RecordStatus.APPROVED,
          packageId: pkgPT?.id,
          approvedBy: "นายวิชาญ วิศวกรรม",
          approvedAt: new Date("2026-09-28T14:00:00Z"),
          notes: "อนุมัติแนวลวด Tendon Profile และตำแหน่ง Anchor Block AP1-AP7",
        },
        create: {
          id: "dwg-pt-401",
          projectId: project.id,
          packageId: pkgPT?.id,
          code: "Drawing PT-401",
          title: "แบบวางแนวลวดโพสเทนชั่น (PT Slab)",
          revision: "04",
          status: RecordStatus.APPROVED,
          approvedBy: "นายวิชาญ วิศวกรรม",
          approvedAt: new Date("2026-09-28T14:00:00Z"),
          notes: "อนุมัติแนวลวด Tendon Profile และตำแหน่ง Anchor Block AP1-AP7",
        }
      });

      const bomItemsPT = [
        { id: "bom-pt-01", itemCode: "PT-STRAND-01", name: "ลวดอัดแรง PC Strand 0.5 นิ้ว (12.7mm)", quantity: 4500, unit: "เมตร", spec: "Unbonded 7-wire strand ASTM A416", category: "ลวดอัดแรง" },
        { id: "bom-pt-02", itemCode: "PT-ANCHOR-01", name: "หัวยึดสมอ Anchor Head + Castings", quantity: 180, unit: "ชุด", spec: "Monostrand Live End Anchor System", category: "ระบบสมอยึด" },
        { id: "bom-pt-03", itemCode: "PT-BARREL-01", name: "ลิ่มยึดลวด 2-Part Wedges", quantity: 360, unit: "ชิ้น", spec: "Hardened steel wedges", category: "ระบบสมอยึด" },
        { id: "bom-pt-04", itemCode: "PT-CHAIR-01", name: "ขาหยั่งลวด Support Chair", quantity: 650, unit: "ตัว", spec: "Plastic tipped bar chair H=80-140mm", category: "อุปกรณ์จัดระดับ" },
      ];

      for (const item of bomItemsPT) {
        await prisma.bomItem.upsert({
          where: { id: item.id },
          update: {
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          },
          create: {
            id: item.id,
            drawingId: drawing.id,
            itemCode: item.itemCode,
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            spec: item.spec,
            category: item.category,
          }
        });
      }

      // Seed AP1 - AP7 Approval Gates for PT Project (SVG 23)
      const ptGates = [
        {
          gateCode: "AP1",
          title: "AP1 · Layout / Site",
          unlockedAction: "เบิกและส่ง PT เข้าโซน",
          status: "PASSED",
          pourZone: "ชั้น 2 / P01",
          notes: "ผ่านการตรวจสอบแนวลวดและตำแหน่งสมอยึดเรียบร้อย",
        },
        {
          gateCode: "AP2",
          title: "AP2 · Pre-Pour",
          unlockedAction: "ยืนยันส่งคอนกรีต / เท",
          status: "PASSED",
          pourZone: "ชั้น 2 / P01",
          notes: "ตรวจสอบความเรียบร้อยก่อนเทคอนกรีต",
        },
        {
          gateCode: "AP3",
          title: "AP3 · กำลังอัดคอนกรีต",
          unlockedAction: "Assign อุปกรณ์จริง > AP4",
          status: "UNDER_REVIEW",
          pourZone: "ชั้น 2 / P01",
          testResult: "LAB-P01-003",
          standardRef: "SPEC-PT Rev.02",
          approver: "ผู้มีอำนาจ AP3",
          notes: "ยังไม่อนุญาตดึง ต้องผ่าน AP3 และ AP4 การเตรียมเอกสารทำล่วงหน้าได้",
        },
        {
          gateCode: "AP4",
          title: "AP4 · อุปกรณ์ / Calibration",
          unlockedAction: "เริ่มดึงเมื่อ AP3 ยังมีผล",
          status: "WAITING_PREV",
          pourZone: "ชั้น 2 / P01",
          notes: "รอ AP3 ผ่านการอนุมัติกำลังอัด",
        },
        {
          gateCode: "AP5",
          title: "AP5 · ผล Stressing",
          unlockedAction: "Grouting · ยังไม่ตัดปลาย",
          status: "NOT_STARTED",
          pourZone: "ชั้น 2 / P01",
          notes: "ยังไม่เริ่มงานดึงลวด",
        },
        {
          gateCode: "AP6",
          title: "AP6 · ผล Grouting",
          unlockedAction: "ตัดปลาย / อุดหัวสมอตามวิธี",
          status: "NOT_STARTED",
          pourZone: "ชั้น 2 / P01",
          notes: "ยังไม่เริ่มงานเกราท์",
        },
        {
          gateCode: "AP7",
          title: "AP7 · รับมอบ / ถอดค้ำยัน",
          unlockedAction: "อนุญาตเฉพาะขอบเขตผ่าน",
          status: "NOT_STARTED",
          pourZone: "ชั้น 2 / P01",
          notes: "ยังไม่เริ่มการตรวจรับมอบ",
        },
      ];

      for (const gate of ptGates) {
        await prisma.approvalGate.upsert({
          where: {
            projectId_gateCode: {
              projectId: project.id,
              gateCode: gate.gateCode,
            },
          },
          update: {
            packageId: pkgPT?.id,
            title: gate.title,
            unlockedAction: gate.unlockedAction,
            status: gate.status,
            pourZone: gate.pourZone,
            testResult: gate.testResult,
            standardRef: gate.standardRef,
            approver: gate.approver,
            notes: gate.notes,
          },
          create: {
            projectId: project.id,
            packageId: pkgPT?.id,
            gateCode: gate.gateCode,
            title: gate.title,
            unlockedAction: gate.unlockedAction,
            status: gate.status,
            pourZone: gate.pourZone,
            testResult: gate.testResult,
            standardRef: gate.standardRef,
            approver: gate.approver,
            notes: gate.notes,
          },
        });
      }
    }

    console.log(`  🏗️ Project: ${project.code} — ${project.name} (${project.workType})`);
  }

  console.log("\n✨ Seed completed!");
  console.log("─────────────────────────────────────────");
  console.log("รหัสผ่านผู้ดูแลระบบ : PccAdmin2026!");
  console.log("รหัสผ่านผู้ใช้ทั่วไป : PccDemo2026!");
  console.log("─────────────────────────────────────────");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });