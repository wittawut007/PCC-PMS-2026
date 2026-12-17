import type { Group3DocumentData, Group3TripRow } from "@/lib/pdf/group3-data";

/** Returns a real assigned team member name for a given project role, or null when unassigned. */
export function resolveGroup3TeamName(
  data: Group3DocumentData,
  roleCode: string
): string | null {
  const member = data.teamMatrix.find((m) => m.roleCode === roleCode);
  if (!member || !member.name || member.name === "ยังไม่แต่งตั้ง") {
    return null;
  }
  return member.name;
}

/** Strips trailing parenthetical role tags and ignores placeholder driver names. */
export function cleanSignerName(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed === "—" ||
    trimmed.includes("รอยืนยัน") ||
    trimmed.includes("ยังไม่ระบุ") ||
    trimmed === "วิศวกรหน้างาน" ||
    trimmed === "เจ้าหน้าที่ขนส่ง"
  ) {
    return null;
  }
  const withoutTag = trimmed.replace(/\s*\([^)]*\)\s*$/, "").trim();
  return withoutTag || null;
}

/** Selects the active trip matching refId, or the project's primary trip. */
export function resolveSelectedTrip(
  data: Group3DocumentData
): Group3TripRow | null {
  if (data.selectedTripId) {
    const matched = data.trips.find((t) => t.id === data.selectedTripId);
    if (matched) return matched;
  }
  return data.trips[0] ?? null;
}

export function tripStatusToneClass(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "pcc-pill-green";
    case "ARRIVED":
    case "IN_TRANSIT":
    case "LOADING":
      return "pcc-pill-blue";
    case "CANCELLED":
      return "pcc-pill-red";
    default:
      return "pcc-pill-amber";
  }
}

export function receivingToneClass(
  receiving: Group3TripRow["receiving"]
): string {
  if (!receiving) return "pcc-pill-amber";
  if (receiving.badQty > 0 || receiving.missingQty > 0 || receiving.status === "PARTIAL") {
    return "pcc-pill-amber";
  }
  return "pcc-pill-green";
}
