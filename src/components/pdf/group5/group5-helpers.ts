import type {
  Group5DocumentData,
  Group5GateRow,
  Group5InspectionRow,
  Group5NcrRow,
} from "@/lib/pdf/group5-data";

export function resolveGroup5TeamName(
  data: Group5DocumentData,
  roleCode: string
): string | null {
  const member = data.teamMatrix.find((m) => m.roleCode === roleCode);
  if (!member || !member.name || member.name === "ยังไม่แต่งตั้ง") {
    return null;
  }
  return member.name;
}

export function cleanQcSignerName(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === "—" ||
    trimmed.startsWith("รอ") ||
    trimmed.includes("ยังไม่") ||
    trimmed.startsWith("ผู้มีอำนาจ") ||
    trimmed.includes("ทีมติดตั้ง")
  ) {
    return null;
  }

  // Handle "QC โครงการ (นายสมชาย ตรวจสอบ)" -> extract inner person name
  const rolePrefixMatch = /^(?:QC\s*โครงการ|วิศวกร|เจ้าหน้าที่)\s*\(([^)]+)\)\s*$/.exec(
    trimmed
  );
  if (rolePrefixMatch?.[1]) {
    return rolePrefixMatch[1].trim();
  }

  const withoutTag = trimmed.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return withoutTag || null;
}

export function resolveSelectedInspection(
  data: Group5DocumentData
): Group5InspectionRow | null {
  if (data.selectedInspectionId) {
    const matched = data.inspections.find(
      (i) => i.id === data.selectedInspectionId
    );
    if (matched) return matched;
  }
  return data.inspections[0] ?? null;
}

export function resolveSelectedNcr(
  data: Group5DocumentData
): Group5NcrRow | null {
  if (data.selectedNcrId) {
    const matched = data.ncrs.find((n) => n.id === data.selectedNcrId);
    if (matched) return matched;
  }
  return data.ncrs[0] ?? null;
}

export function qcStatusToneClass(status: string): string {
  switch (status) {
    case "APPROVED":
    case "PASSED":
      return "pcc-pill-green";
    case "REJECTED":
      return "pcc-pill-red";
    case "RE_INSPECT":
      return "pcc-pill-amber";
    default:
      return "pcc-pill-blue";
  }
}

export function gateStatusToneClass(status: string): string {
  switch (status) {
    case "PASSED":
    case "APPROVED":
      return "pcc-pill-green";
    case "REJECTED":
      return "pcc-pill-red";
    case "UNDER_REVIEW":
    case "WAITING":
    case "PENDING":
      return "pcc-pill-amber";
    case "WAITING_PREV":
      return "pcc-pill-blue";
    default:
      return "pcc-pill-neutral";
  }
}

export function ncrStatusToneClass(status: string): string {
  switch (status) {
    case "CLOSED":
      return "pcc-pill-green";
    case "OPEN":
      return "pcc-pill-red";
    case "PENDING_REVIEW":
      return "pcc-pill-amber";
    default:
      return "pcc-pill-blue";
  }
}

export function findGateByCode(
  gates: Group5GateRow[],
  code: string
): Group5GateRow | null {
  return (
    gates.find((g) => g.gateCode.toUpperCase() === code.toUpperCase()) ?? null
  );
}
