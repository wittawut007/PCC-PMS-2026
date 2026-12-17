import type { Group6DocumentData } from "@/lib/pdf/group6-data";

export const BILLING_STATUS_LABEL: Record<string, string> = {
  DRAFT: "ร่างงวด / ยังไม่ส่ง",
  SUBMITTED: "ยื่นขอเบิกแล้ว",
  APPROVED: "อนุมัติ / รอออกเรียกเก็บ",
  INVOICED: "ออกเรียกเก็บแล้ว",
  PARTIALLY_PAID: "รับชำระบางส่วน",
  PAID: "รับชำระครบแล้ว",
  DISPUTED: "มีข้อโต้แย้ง",
};

export function resolveGroup6TeamName(
  data: Group6DocumentData,
  roleCode: string
): string | null {
  const member = data.teamMatrix.find((m) => m.roleCode === roleCode);
  if (!member || !member.name || member.name === "ยังไม่แต่งตั้ง") {
    return null;
  }
  return member.name;
}

export function finStatusToneClass(status: string): string {
  switch (status) {
    case "APPROVED":
    case "PAID":
    case "READY":
    case "COMPLETED":
      return "pcc-pill-green";
    case "DISPUTED":
    case "REJECTED":
      return "pcc-pill-red";
    case "SUBMITTED":
    case "INVOICED":
    case "PARTIALLY_PAID":
    case "PENDING":
      return "pcc-pill-amber";
    default:
      return "pcc-pill-blue";
  }
}
