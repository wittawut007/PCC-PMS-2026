/** Pure validation helpers for mobile site receiving & daily log workflows. */

export function validateReceivingQuantities(input: {
  goodQty: number;
  badQty: number;
  missingQty: number;
  damageNotes: string;
}): { ok: true; total: number; status: "COMPLETE" | "PARTIAL" } | { ok: false; error: string } {
  const good = Number(input.goodQty);
  const bad = Number(input.badQty);
  const missing = Number(input.missingQty);

  if (!Number.isFinite(good) || good < 0 || !Number.isFinite(bad) || bad < 0 || !Number.isFinite(missing) || missing < 0) {
    return { ok: false, error: "จำนวนสินค้าต้องเป็นตัวเลขที่ไม่ติดลบ" };
  }

  const total = good + bad + missing;
  if (total <= 0) {
    return { ok: false, error: "กรุณาระบุยอดตรวจรับ (ดี + เสียหาย + ขาดส่ง) มากกว่า 0" };
  }

  if ((bad > 0 || missing > 0) && !input.damageNotes.trim()) {
    return { ok: false, error: "กรุณาระบุรายละเอียดความเสียหายหรือรายการขาดส่ง" };
  }

  return {
    ok: true,
    total,
    status: bad > 0 || missing > 0 ? "PARTIAL" : "COMPLETE",
  };
}
