export type InventorySourceMode = "MOCK" | "PRODUCTION_API";

export type MaterialWorkType = "F" | "RW" | "RWF" | "PT";

export const WORK_TYPE_ORDER: MaterialWorkType[] = ["F", "RW", "RWF", "PT"];

export const WORK_TYPE_META: Record<
  MaterialWorkType,
  {
    code: MaterialWorkType;
    label: string;
    shortLabel: string;
    description: string;
    toneClass: string;
  }
> = {
  F: {
    code: "F",
    label: "งานเสารั้ว (F)",
    shortLabel: "งานเสารั้ว",
    description: "แผ่นรั้ว เสารั้ว คานทับหลัง และวัสดุเก็บรอยต่อ",
    toneClass: "wt-f",
  },
  RW: {
    code: "RW",
    label: "งานกำแพงกันดิน (RW)",
    shortLabel: "กำแพงกันดิน",
    description: "แผ่นผนัง L-Wall ฐานราก สลักล็อก และปูนเกราท์",
    toneClass: "wt-rw",
  },
  RWF: {
    code: "RWF",
    label: "งานกำแพงกันดินพร้อมรั้ว (RWF)",
    shortLabel: "กำแพงพร้อมรั้ว",
    description: "กำแพงกันดินหัวเสียบเสารั้ว เสารั้วส่วนบน และแผ่นรั้วส่วนบน",
    toneClass: "wt-rwf",
  },
  PT: {
    code: "PT",
    label: "งานพื้นโพสเทนชั่น (PT)",
    shortLabel: "พื้นโพสเทนชั่น",
    description: "ลวดอัดแรง PC Strand หัวยึดสมอ ลิ่มยึด และขาหยั่งลวด",
    toneClass: "wt-pt",
  },
};

export function inferWorkType(
  rawWorkType?: string | null,
  itemCode?: string
): MaterialWorkType {
  if (
    rawWorkType === "F" ||
    rawWorkType === "RW" ||
    rawWorkType === "RWF" ||
    rawWorkType === "PT"
  ) {
    return rawWorkType;
  }
  const code = (itemCode || "").toUpperCase();
  if (code.startsWith("RWF-")) return "RWF";
  if (code.startsWith("RW-")) return "RW";
  if (code.startsWith("PT-")) return "PT";
  return "F";
}

export type StockMovementType =
  | "DISBURSE"
  | "PRODUCTION_IN"
  | "RESERVE"
  | "RETURN";

export type InventoryStockStatus =
  | "SHORTAGE"
  | "BELOW_SAFETY"
  | "PRODUCING_COVERED"
  | "SUFFICIENT";

export interface WarehouseStockRecord {
  itemCode: string;
  itemName: string;
  spec: string;
  category: string;
  workType: MaterialWorkType;
  unit: string;
  warehouseCode: string;
  warehouseName: string;
  storageLocation: string;
  onHandQty: number;
  reservedQty: number;
  safetyStock: number;
  mockDisbursedQty: number;
  mockInProductionQty: number;
  mockFallbackDemand?: {
    projectId: string;
    projectCode: string;
    projectName: string;
    drawingRef: string;
    requiredQty: number;
  };
  factoryName: string;
  leadTimeDays: number;
  dailyCapacity: number;
  nextReadyDate?: string | null;
  lastSyncedAt: string;
  source: InventorySourceMode;
}

export interface StockMovementRecord {
  id: string;
  docNo: string;
  type: StockMovementType;
  workType: MaterialWorkType;
  itemCode: string;
  itemName: string;
  qty: number;
  unit: string;
  balanceAfter: number;
  projectId?: string | null;
  projectCode?: string | null;
  projectName?: string | null;
  warehouseName: string;
  actor: string;
  occurredAt: string;
  note?: string | null;
  source: InventorySourceMode;
}

export interface ProjectDemandBreakdown {
  projectId: string;
  projectCode: string;
  projectName: string;
  workType: MaterialWorkType;
  drawingRef: string;
  requiredQty: number;
  requestedQty: number;
  allocatedQty: number;
  disbursedQty: number;
  remainingDemandQty: number;
  inProductionQty: number;
  requiredDate?: string | null;
}

export interface InventoryMetricsInput {
  onHandQty: number;
  reservedQty: number;
  safetyStock: number;
  totalDemandQty: number;
  disbursedQty: number;
  inProductionQty: number;
}

export interface InventoryMetricsResult {
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  safetyStock: number;
  totalDemandQty: number;
  disbursedQty: number;
  remainingDemandQty: number;
  inProductionQty: number;
  targetRequirementQty: number;
  shortageBeforeSafety: number;
  toProduceQty: number;
  safetyReplenishQty: number;
  projectedClosingStock: number;
  coveragePct: number;
  stockStatus: InventoryStockStatus;
}

export interface InventoryBalanceRow {
  itemCode: string;
  itemName: string;
  spec: string;
  category: string;
  workType: MaterialWorkType;
  unit: string;
  warehouseCode: string;
  warehouseName: string;
  storageLocation: string;
  factoryName: string;
  leadTimeDays: number;
  dailyCapacity: number;
  nextReadyDate?: string | null;
  lastSyncedAt: string;
  source: InventorySourceMode;
  primaryProjectId: string | null;
  // Current scope quantities
  onHandQty: number;
  reservedQty: number;
  availableQty: number;
  safetyStock: number;
  totalDemandQty: number;
  disbursedQty: number;
  remainingDemandQty: number;
  inProductionQty: number;
  targetRequirementQty: number;
  shortageBeforeSafety: number;
  toProduceQty: number;
  safetyReplenishQty: number;
  projectedClosingStock: number;
  coveragePct: number;
  stockStatus: InventoryStockStatus;
  // Cross-project totals so single-project view keeps global context
  allProjectsDemandQty: number;
  allProjectsRemainingDemandQty: number;
  projectBreakdowns: ProjectDemandBreakdown[];
  recentMovements: StockMovementRecord[];
}

export interface InventorySyncInfo {
  mode: InventorySourceMode;
  providerName: string;
  lastSyncedAt: string;
  endpointHint: string;
}

export function calculateInventoryMetrics(
  input: InventoryMetricsInput
): InventoryMetricsResult {
  const safeOnHand = Math.max(0, Number(input.onHandQty) || 0);
  const safeReserved = Math.min(
    safeOnHand,
    Math.max(0, Number(input.reservedQty) || 0)
  );
  const availableQty = Math.max(0, safeOnHand - safeReserved);

  const safeDemand = Math.max(0, Number(input.totalDemandQty) || 0);
  const safeDisbursed = Math.max(0, Number(input.disbursedQty) || 0);
  const remainingDemandQty = Math.max(0, safeDemand - safeDisbursed);

  const safeSafety = Math.max(0, Number(input.safetyStock) || 0);
  const safeInProd = Math.max(0, Number(input.inProductionQty) || 0);

  const targetRequirementQty = remainingDemandQty + safeSafety;
  const shortageBeforeSafety = Math.max(
    0,
    remainingDemandQty - availableQty - safeInProd
  );
  // สูตรคำนวณยอดต้องผลิตเพิ่ม (รวม Safety Stock ตามเงื่อนไขบริหารความเพียงพอ)
  const toProduceQty = Math.max(
    0,
    remainingDemandQty + safeSafety - availableQty - safeInProd
  );
  const safetyReplenishQty = Math.max(0, toProduceQty - shortageBeforeSafety);
  const projectedClosingStock = availableQty + safeInProd - remainingDemandQty;

  const coveragePct =
    targetRequirementQty > 0
      ? Math.min(
          100,
          Math.round(((availableQty + safeInProd) / targetRequirementQty) * 100)
        )
      : 100;

  let stockStatus: InventoryStockStatus = "SUFFICIENT";
  if (shortageBeforeSafety > 0) {
    stockStatus = "SHORTAGE";
  } else if (toProduceQty > 0) {
    stockStatus = "BELOW_SAFETY";
  } else if (safeInProd > 0) {
    stockStatus = "PRODUCING_COVERED";
  }

  return {
    onHandQty: safeOnHand,
    reservedQty: safeReserved,
    availableQty,
    safetyStock: safeSafety,
    totalDemandQty: safeDemand,
    disbursedQty: safeDisbursed,
    remainingDemandQty,
    inProductionQty: safeInProd,
    targetRequirementQty,
    shortageBeforeSafety,
    toProduceQty,
    safetyReplenishQty,
    projectedClosingStock,
    coveragePct,
    stockStatus,
  };
}
