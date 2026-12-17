import type { Group4DocumentData, Group4GateRow } from "@/lib/pdf/group4-data";

export function resolveGroup4TeamName(
  data: Group4DocumentData,
  roleCode: string
): string | null {
  const member = data.teamMatrix.find((m) => m.roleCode === roleCode);
  if (!member || !member.name || member.name === "ยังไม่แต่งตั้ง") {
    return null;
  }
  return member.name;
}

export function cleanOpsSignerName(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === "—" ||
    trimmed.startsWith("รอ") ||
    trimmed.includes("ยังไม่") ||
    trimmed.startsWith("ผู้มีอำนาจ") ||
    trimmed.includes("ทีมติดตั้ง") ||
    trimmed.includes("QC โครงการ")
  ) {
    return null;
  }
  const rolePrefixMatch = /^(?:QC\s*โครงการ|วิศวกร|เจ้าหน้าที่)\s*\(([^)]+)\)\s*$/.exec(
    trimmed
  );
  if (rolePrefixMatch?.[1]) {
    return rolePrefixMatch[1].trim();
  }
  const withoutTag = trimmed.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return withoutTag || null;
}

export function findGroup4Gate(
  gates: Group4GateRow[],
  code: string
): Group4GateRow | null {
  const target = code.toUpperCase().replace(/^PT-/, "");
  return (
    gates.find(
      (g) => g.gateCode.toUpperCase().replace(/^PT-/, "") === target
    ) ?? null
  );
}

export function opsStatusToneClass(status: string): string {
  switch (status) {
    case "PASSED":
    case "APPROVED":
    case "QC_PASSED":
    case "VERIFIED":
    case "COMPLETED":
    case "CLOSED":
      return "pcc-pill-green";
    case "REJECTED":
    case "BLOCKED":
    case "OPEN":
      return "pcc-pill-red";
    case "UNDER_REVIEW":
    case "WAITING":
    case "PENDING":
    case "SUBMITTED":
    case "RE_INSPECT":
    case "NOT_VERIFIED":
    case "PENDING_REVIEW":
      return "pcc-pill-amber";
    case "IN_PROGRESS":
    case "READY":
    case "WAITING_PREV":
    case "DONE":
      return "pcc-pill-blue";
    default:
      return "pcc-pill-neutral";
  }
}
