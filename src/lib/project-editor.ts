import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { personnelRoles, type ProjectForm, type WorkPackageItem } from "./project-form";
import { planDays } from "./templates";
import { parseSiteCoords } from "./maps/route-utils";

export const projectEditorInclude = {
  contracts: { orderBy: { createdAt: "asc" } },
  members: { orderBy: { assignedAt: "asc" } },
  workPackages: { orderBy: { code: "asc" }, include: { _count: { select: { materialRequests: true } }, tasks: { orderBy: { stepIndex: "asc" } } } },
  budgetItems: { select: { budgetAmount: true } },
} as const;

export function taskMetadata(notes: string | null) {
  try {
    const parsed = JSON.parse(notes || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

type ProjectContracts = Pick<Prisma.ProjectGetPayload<{ include: typeof projectEditorInclude }>, "formDetails" | "contractNo" | "contracts" | "budgetItems">;

export function projectFormContract(p: ProjectContracts) {
  const extra = (p.formDetails ?? {}) as Partial<ProjectForm>;
  const contract = p.contracts.find(c => c.contractNo === p.contractNo) ?? p.contracts[0];
  const legacyBudget = contract?.notes?.match(/งบประมาณที่อนุมัติ: ([\d,.]+) บาท/);
  return {
    extra, contract,
    budget: extra.budget ?? (legacyBudget ? Number(legacyBudget[1].replaceAll(",", "")) : p.budgetItems.reduce((sum,b) => sum + Number(b.budgetAmount) * 1_000_000, 0)),
    paymentTerms: extra.paymentTerms ?? contract?.notes?.split("เงื่อนไขชำระเงิน: ")[1] ?? "",
  };
}

export async function loadProjectEditor(id: string) {
  const p = await prisma.project.findUnique({ where: { id }, include: projectEditorInclude });
  if (!p) return null;
  const { extra, contract, budget, paymentTerms } = projectFormContract(p);
  const date = (value: Date | null) => value?.toISOString().slice(0, 10) ?? "";
  const personnel = { pm: "", engineer: "", site: "", qc: "", logistics: "", cost: "" };
  for (const key of Object.keys(personnel) as (keyof typeof personnel)[]) {
    personnel[key] = p.members.find(m => m.roleInProject === personnelRoles[key])?.userId ?? "";
  }
  const coords = parseSiteCoords(p.formDetails);
  const form: ProjectForm = {
    name: p.name, type: p.workType, client: p.clientName, contract: p.contractNo ?? contract?.contractNo ?? "",
    location: p.siteAddress ?? "",
    siteLat: coords ? String(coords.lat) : "",
    siteLng: coords ? String(coords.lng) : "",
    start: date(p.startDate), end: date(p.targetDate),
    readiness: p.notes ?? "", accessRoute: extra.accessRoute ?? "", stagingArea: extra.stagingArea ?? "",
    value: Number(contract?.baseValue ?? 0), contractType: extra.contractType ?? "",
    budget, paymentTerms,
    personnel,
    packages: p.workPackages.map(w => {
      const fields = (w.formDetails ?? {}) as Partial<WorkPackageItem>;
      const crew = w.notes?.match(/^ทีมช่าง: (.*) \((.*)\)$/);
      return {
        ...fields, id: w.id, name: w.name, zone: w.zone ?? "", target: Number(w.target), weight: Number(w.weight), unit: w.unit,
        siteStatus: fields.siteStatus ?? (["READY","IN_PROGRESS","COMPLETED"].includes(w.status) ? "ready" : "pending"),
        crew: fields.crew ?? crew?.[1] ?? "", crewContact: fields.crewContact ?? (crew?.[2] === "—" ? "" : crew?.[2] ?? ""),
        crewUserId: fields.crewUserId ?? "",
        quantities: fields.quantities ?? [{ id: w.id, kind: "other", name: w.name, qty: Number(w.target), unit: w.unit, primary: true }],
        plan: w.tasks.map(t => {
          const meta = taskMetadata(t.notes);
          const start = date(t.plannedStart), end = date(t.plannedEnd);
          return { code: t.code, title: t.name, start, end, predecessor: t.dependsOn[0] ?? "",
            type: meta.type ?? (t.isGate ? "Hold Point" : "Task"), duration: meta.duration ?? (start && end ? planDays(start,end) : 1),
            responsible: meta.responsible ?? "" };
        }),
      };
    }),
  };
  return { id, code: p.code, version: p.updatedAt.toISOString(), materialLinkedIds: p.workPackages.filter(w => w._count.materialRequests > 0).map(w => w.id), form };
}

