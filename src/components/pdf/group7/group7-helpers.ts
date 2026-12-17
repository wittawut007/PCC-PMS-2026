import type { Group7DocumentData } from "@/lib/pdf/group7-data";

export function resolveGroup7TeamName(
  data: Group7DocumentData,
  roleCode: string
): string | null {
  const member = data.teamMatrix.find((m) => m.roleCode === roleCode);
  if (!member || !member.name || member.name === "ยังไม่แต่งตั้ง") {
    return null;
  }
  return member.name;
}

export function handoverStatusToneClass(statusTone: string, status: string): string {
  const t = statusTone.toLowerCase();
  if (t === "green" || t === "emerald" || ["DONE", "PASSED", "READY", "CLOSED", "COMPLETED"].includes(status)) {
    return "pcc-pill-green";
  }
  if (t === "rose" || t === "red" || ["HAS_ISSUES", "REJECTED", "OPEN"].includes(status)) {
    return "pcc-pill-red";
  }
  if (t === "blue" || t === "indigo" || ["COLLECTING", "IN_PROGRESS"].includes(status)) {
    return "pcc-pill-blue";
  }
  if (t === "orange" || t === "amber" || ["PENDING", "READY_CLOSE"].includes(status)) {
    return "pcc-pill-amber";
  }
  return "pcc-pill-neutral";
}

export function isHandoverItemReady(status: string): boolean {
  return ["DONE", "PASSED", "COMPLETED", "APPROVED", "CLOSED"].includes(
    status.toUpperCase()
  );
}
