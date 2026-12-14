import {
  MOCK_STOCK_MOVEMENTS,
  MOCK_SYNC_INFO,
  MOCK_WAREHOUSE_STOCKS,
  createFallbackWarehouseStock,
} from "./mock-production-provider";
import {
  calculateInventoryMetrics,
  inferWorkType,
  type InventoryBalanceRow,
  type InventorySyncInfo,
  type MaterialWorkType,
  type ProjectDemandBreakdown,
  type StockMovementRecord,
  type WarehouseStockRecord,
} from "./types";

export interface InventoryProvider {
  getSyncInfo(): Promise<InventorySyncInfo>;
  getWarehouseStocks(): Promise<WarehouseStockRecord[]>;
  getStockMovements(): Promise<StockMovementRecord[]>;
}

const mockProductionProvider: InventoryProvider = {
  async getSyncInfo() {
    return MOCK_SYNC_INFO;
  },
  async getWarehouseStocks() {
    return MOCK_WAREHOUSE_STOCKS;
  },
  async getStockMovements() {
    return MOCK_STOCK_MOVEMENTS;
  },
};

/**
 * Factory point for inventory data source.
 * Phase 1: returns Mock Production Provider.
 * Phase 2: switch to ExternalProductionProvider when ERP/MES API is connected.
 */
export function getInventoryProvider(): InventoryProvider {
  return mockProductionProvider;
}

export interface SourceBomItem {
  id: string;
  itemCode: string;
  name: string;
  spec: string | null;
  category: string | null;
  unit: string;
  quantity: unknown;
  additionalQty: unknown;
  requiredDate: Date | null;
}

export interface SourceDrawing {
  id: string;
  projectId: string;
  code: string;
  revision: string;
  status: string;
  project: { id: string; code: string; name: string; workType: string };
  bomItems: SourceBomItem[];
}

export interface SourceMaterialRequest {
  id: string;
  projectId: string;
  drawingId: string | null;
  requestNo: string;
  status: string;
  externalRef: string | null;
  confirmedAt: Date | null;
  items: Array<{
    id: string;
    bomItemId: string | null;
    itemCode: string;
    quantity: unknown;
    allocated: unknown;
  }>;
}

export interface SourceProductionOrder {
  id: string;
  orderNo: string;
  projectId: string;
  itemCode: string;
  itemName: string;
  quantity: unknown;
  unit: string;
  status: string;
  readyDate: Date | null;
}

export interface BuildInventoryDashboardInput {
  drawings: SourceDrawing[];
  requests: SourceMaterialRequest[];
  productionOrders: SourceProductionOrder[];
  selectedProjectId: string;
}

export interface InventoryDashboardData {
  inventoryRows: InventoryBalanceRow[];
  stockMovements: StockMovementRecord[];
  syncInfo: InventorySyncInfo;
}

const toNum = (value: unknown) => Math.max(0, Number(value) || 0);

export async function buildInventoryDashboardData(
  input: BuildInventoryDashboardInput
): Promise<InventoryDashboardData> {
  const provider = getInventoryProvider();
  const [syncInfo, warehouseStocks, allMovements] = await Promise.all([
    provider.getSyncInfo(),
    provider.getWarehouseStocks(),
    provider.getStockMovements(),
  ]);

  const stockMap = new Map<string, WarehouseStockRecord>();
  for (const s of warehouseStocks) {
    stockMap.set(s.itemCode, s);
  }

  // Group movements by itemCode (newest first)
  const sortedMovements = [...allMovements].sort(
    (a, b) =>
      new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
  );

  // Track disbursed qty per (itemCode::projectId) from DISBURSE movements
  const disbursedByItemProject = new Map<string, number>();
  for (const m of sortedMovements) {
    if (m.type === "DISBURSE" && m.projectId) {
      const key = `${m.itemCode}::${m.projectId}`;
      disbursedByItemProject.set(
        key,
        (disbursedByItemProject.get(key) || 0) + toNum(m.qty)
      );
    }
  }

  // Group active DB production orders by itemCode and by (itemCode::projectId)
  const activeStatuses = new Set(["PENDING", "PRODUCING", "READY"]);
  const dbProdByItem = new Map<string, number>();
  const dbProdByItemProject = new Map<string, number>();
  for (const po of input.productionOrders) {
    if (!activeStatuses.has(po.status)) continue;
    const qty = toNum(po.quantity);
    dbProdByItem.set(po.itemCode, (dbProdByItem.get(po.itemCode) || 0) + qty);
    const key = `${po.itemCode}::${po.projectId}`;
    dbProdByItemProject.set(key, (dbProdByItemProject.get(key) || 0) + qty);
  }

  // Aggregate BOM demand from approved drawings grouped by itemCode -> projectId
  interface BomMeta {
    itemName: string;
    spec: string;
    category: string;
    unit: string;
    workType: MaterialWorkType;
  }
  const bomMetaByItem = new Map<string, BomMeta>();
  const breakdownMap = new Map<
    string,
    Map<
      string,
      {
        projectId: string;
        projectCode: string;
        projectName: string;
        workType: MaterialWorkType;
        drawingRefs: Set<string>;
        requiredQty: number;
        requestedQty: number;
        allocatedQty: number;
        earliestDate: Date | null;
      }
    >
  >();

  for (const d of input.drawings) {
    if (d.status !== "APPROVED") continue;
    const drawingWorkType = inferWorkType(d.project.workType);
    for (const b of d.bomItems) {
      if (!bomMetaByItem.has(b.itemCode)) {
        bomMetaByItem.set(b.itemCode, {
          itemName: b.name,
          spec: b.spec || "",
          category: b.category || "วัสดุโครงการ",
          unit: b.unit,
          workType: inferWorkType(d.project.workType, b.itemCode),
        });
      }

      let projMap = breakdownMap.get(b.itemCode);
      if (!projMap) {
        projMap = new Map();
        breakdownMap.set(b.itemCode, projMap);
      }

      let entry = projMap.get(d.projectId);
      if (!entry) {
        entry = {
          projectId: d.projectId,
          projectCode: d.project.code,
          projectName: d.project.name,
          workType: drawingWorkType,
          drawingRefs: new Set(),
          requiredQty: 0,
          requestedQty: 0,
          allocatedQty: 0,
          earliestDate: null,
        };
        projMap.set(d.projectId, entry);
      }

      entry.drawingRefs.add(`${d.code} Rev.${d.revision}`);
      entry.requiredQty += toNum(b.quantity) + toNum(b.additionalQty);
      if (
        b.requiredDate &&
        (!entry.earliestDate || b.requiredDate < entry.earliestDate)
      ) {
        entry.earliestDate = b.requiredDate;
      }
    }
  }

  // Add requested & allocated quantities per (itemCode, projectId)
  for (const r of input.requests) {
    if (r.status === "REJECTED") continue;
    for (const item of r.items) {
      const projMap = breakdownMap.get(item.itemCode);
      const entry = projMap?.get(r.projectId);
      if (entry) {
        entry.requestedQty += toNum(item.quantity);
        if (r.externalRef || r.confirmedAt) {
          entry.allocatedQty += toNum(item.allocated);
        }
      }
    }
  }

  // Collect all unique itemCodes from both warehouseStocks and approved BOMs
  const allItemCodes = new Set<string>([
    ...stockMap.keys(),
    ...breakdownMap.keys(),
  ]);

  const inventoryRows: InventoryBalanceRow[] = [];

  for (const itemCode of allItemCodes) {
    const bomMeta = bomMetaByItem.get(itemCode);
    const stock =
      stockMap.get(itemCode) ||
      createFallbackWarehouseStock({
        itemCode,
        itemName: bomMeta?.itemName || itemCode,
        spec: bomMeta?.spec,
        category: bomMeta?.category,
        workType: bomMeta?.workType,
        unit: bomMeta?.unit || "หน่วย",
      });

    const resolvedWorkType: MaterialWorkType =
      stock.workType ||
      bomMeta?.workType ||
      inferWorkType(null, itemCode);

    const projMap = breakdownMap.get(itemCode);
    const projectBreakdowns: ProjectDemandBreakdown[] = [];

    if (projMap) {
      for (const entry of projMap.values()) {
        const key = `${itemCode}::${entry.projectId}`;
        const disbursedQty = disbursedByItemProject.get(key) || 0;
        const dbInProd = dbProdByItemProject.get(key) || 0;
        projectBreakdowns.push({
          projectId: entry.projectId,
          projectCode: entry.projectCode,
          projectName: entry.projectName,
          workType: entry.workType,
          drawingRef: Array.from(entry.drawingRefs).join(", "),
          requiredQty: entry.requiredQty,
          requestedQty: entry.requestedQty,
          allocatedQty: entry.allocatedQty,
          disbursedQty,
          remainingDemandQty: Math.max(0, entry.requiredQty - disbursedQty),
          inProductionQty: dbInProd,
          requiredDate: entry.earliestDate
            ? entry.earliestDate.toISOString()
            : null,
        });
      }
    } else if (stock.mockFallbackDemand) {
      // Fallback simulated demand when a project (e.g. RWF) does not yet have a BOM in DB
      const fb = stock.mockFallbackDemand;
      const key = `${itemCode}::${fb.projectId}`;
      const disbursedQty =
        disbursedByItemProject.get(key) || stock.mockDisbursedQty;
      const dbInProd = dbProdByItemProject.get(key) || 0;
      projectBreakdowns.push({
        projectId: fb.projectId,
        projectCode: fb.projectCode,
        projectName: fb.projectName,
        workType: resolvedWorkType,
        drawingRef: fb.drawingRef,
        requiredQty: fb.requiredQty,
        requestedQty: fb.requiredQty,
        allocatedQty: Math.min(fb.requiredQty, stock.onHandQty),
        disbursedQty,
        remainingDemandQty: Math.max(0, fb.requiredQty - disbursedQty),
        inProductionQty: dbInProd,
        requiredDate: null,
      });
    }

    const allProjectsDemandQty = projectBreakdowns.reduce(
      (sum, pb) => sum + pb.requiredQty,
      0
    );
    const allProjectsDisbursedFromMovements = projectBreakdowns.reduce(
      (sum, pb) => sum + pb.disbursedQty,
      0
    );
    const allProjectsDisbursedQty =
      allProjectsDisbursedFromMovements > 0
        ? allProjectsDisbursedFromMovements
        : stock.mockDisbursedQty;
    const allProjectsRemainingDemandQty = Math.max(
      0,
      allProjectsDemandQty - allProjectsDisbursedQty
    );

    const hasDbOrders = (dbProdByItem.get(itemCode) || 0) > 0;
    const allProjectsInProdQty = hasDbOrders
      ? dbProdByItem.get(itemCode) || 0
      : stock.mockInProductionQty;

    // Filter to selectedProjectId if one is chosen
    const selectedBreakdown = input.selectedProjectId
      ? projectBreakdowns.find((pb) => pb.projectId === input.selectedProjectId)
      : undefined;

    if (input.selectedProjectId && !selectedBreakdown) {
      continue;
    }

    const scopedDemandQty = selectedBreakdown
      ? selectedBreakdown.requiredQty
      : allProjectsDemandQty;
    const scopedDisbursedQty = selectedBreakdown
      ? selectedBreakdown.disbursedQty
      : allProjectsDisbursedQty;
    const scopedInProdQty = selectedBreakdown
      ? selectedBreakdown.inProductionQty > 0
        ? selectedBreakdown.inProductionQty
        : projectBreakdowns.length <= 1
          ? allProjectsInProdQty
          : 0
      : allProjectsInProdQty;

    const metrics = calculateInventoryMetrics({
      onHandQty: stock.onHandQty,
      reservedQty: stock.reservedQty,
      safetyStock: stock.safetyStock,
      totalDemandQty: scopedDemandQty,
      disbursedQty: scopedDisbursedQty,
      inProductionQty: scopedInProdQty,
    });

    const itemMovements = sortedMovements
      .filter(
        (m) =>
          m.itemCode === itemCode &&
          (!input.selectedProjectId ||
            !m.projectId ||
            m.projectId === input.selectedProjectId)
      )
      .slice(0, 5);

    inventoryRows.push({
      itemCode: stock.itemCode,
      itemName: stock.itemName,
      spec: stock.spec,
      category: stock.category,
      workType: resolvedWorkType,
      unit: stock.unit,
      warehouseCode: stock.warehouseCode,
      warehouseName: stock.warehouseName,
      storageLocation: stock.storageLocation,
      factoryName: stock.factoryName,
      leadTimeDays: stock.leadTimeDays,
      dailyCapacity: stock.dailyCapacity,
      nextReadyDate: stock.nextReadyDate || null,
      lastSyncedAt: stock.lastSyncedAt,
      source: stock.source,
      primaryProjectId:
        selectedBreakdown?.projectId ||
        projectBreakdowns[0]?.projectId ||
        null,
      ...metrics,
      allProjectsDemandQty,
      allProjectsRemainingDemandQty,
      projectBreakdowns,
      recentMovements: itemMovements,
    });
  }

  // Sort by urgency: toProduceQty desc -> shortageBeforeSafety desc -> itemCode asc
  inventoryRows.sort((a, b) => {
    if (b.toProduceQty !== a.toProduceQty) {
      return b.toProduceQty - a.toProduceQty;
    }
    if (b.shortageBeforeSafety !== a.shortageBeforeSafety) {
      return b.shortageBeforeSafety - a.shortageBeforeSafety;
    }
    return a.itemCode.localeCompare(b.itemCode);
  });

  // Filter movements for Tab 2
  const visibleItemCodes = new Set(inventoryRows.map((r) => r.itemCode));
  const stockMovements = sortedMovements.filter((m) => {
    if (!input.selectedProjectId) return true;
    if (m.projectId) return m.projectId === input.selectedProjectId;
    return visibleItemCodes.has(m.itemCode);
  });

  return {
    inventoryRows,
    stockMovements,
    syncInfo,
  };
}
