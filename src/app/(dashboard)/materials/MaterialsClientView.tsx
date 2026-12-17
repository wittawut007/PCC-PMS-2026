"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Factory,
  Filter,
  Folder,
  Layers,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Truck,
  Undo2,
  Warehouse,
} from "lucide-react";
import {
  WORK_TYPE_META,
  WORK_TYPE_ORDER,
  calculateInventoryMetrics,
  type InventoryBalanceRow,
  type InventoryStockStatus,
  type InventorySyncInfo,
  type MaterialWorkType,
  type StockMovementRecord,
  type StockMovementType,
} from "@/lib/inventory/types";
import "./materials-dashboard.css";

export interface MaterialRowData {
  key: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  workType: MaterialWorkType;
  drawingId: string;
  drawingRev: string;
  drawingApproved: boolean;
  itemCode: string;
  itemName: string;
  spec: string;
  unit: string;
  required: number;
  requiredDate?: string | null;
  requested: number;
  unrequested: number;
  allocated: number;
  checked: number;
  pending: number;
  toOrder: number;
  shipped: number;
  assigned: number;
  received: number;
  damaged: number;
  missing: number;
  ordered: number;
  producing: number;
  factoryReady: number;
  coverage: number;
  flags: string[];
  summaries: Array<{
    requestId: string;
    packageId?: string;
    packageName?: string;
    requiredDate?: string;
    createdBy?: string;
    status: string;
    qty: number;
    unit: string;
    allocated: number;
    shortage: number;
    toOrder: number;
    assigned: number;
    shipped: number;
    received: number;
    damaged: number;
    missing: number;
    warehouseName?: string;
    storageLocation?: string;
    externalRef?: string;
    warehouseNote?: string;
    orders: Array<{
      id: string;
      qty: number;
      readyDate?: string;
      factory?: string;
      status: string;
      priority?: string;
    }>;
  }>;
}

interface MaterialsClientViewProps {
  allProjects: Array<{
    id: string;
    code: string;
    name: string;
  }>;
  selectedProjectId: string;
  inventoryRows: InventoryBalanceRow[];
  stockMovements: StockMovementRecord[];
  syncInfo: InventorySyncInfo;
  materialRows: MaterialRowData[];
  unapprovedDrawingsCount: number;
}

interface SimulationOverride {
  onHandQty?: number;
  safetyStock?: number;
  totalDemandQty?: number;
  inProductionQty?: number;
}

interface SimulatedInventoryRow extends InventoryBalanceRow {
  isModified: boolean;
  baselineToProduceQty: number;
  baselineStockStatus: InventoryStockStatus;
}

type ViewTab = "inventory" | "movements" | "bom";
type WorkTypeFilter = "ALL" | MaterialWorkType;
type InventoryKpiFilter =
  | "all"
  | "need_production"
  | "shortage"
  | "below_safety"
  | "in_production"
  | "sufficient";
type InventorySortKey =
  | "to_produce_desc"
  | "available_asc"
  | "demand_desc"
  | "code_asc";

const formatNumber = (n: number) =>
  Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 });

const formatDateTime = (iso?: string | null) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const STOCK_STATUS_META: Record<
  InventoryStockStatus,
  { label: string; tagClass: string }
> = {
  SHORTAGE: { label: "ขาดไม่พอใช้ (ด่วน)", tagClass: "red" },
  BELOW_SAFETY: { label: "เติม Safety Stock", tagClass: "orange" },
  PRODUCING_COVERED: { label: "กำลังผลิตครอบคลุม", tagClass: "purple" },
  SUFFICIENT: { label: "สต็อกเพียงพอ", tagClass: "green" },
};

const MOVEMENT_TYPE_META: Record<
  StockMovementType,
  {
    label: string;
    tagClass: string;
    sign: "+" | "-" | "•";
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  PRODUCTION_IN: {
    label: "รับเข้าจากผลิต",
    tagClass: "green",
    sign: "+",
    Icon: ArrowDownLeft,
  },
  DISBURSE: {
    label: "เบิกจ่ายโครงการ",
    tagClass: "red",
    sign: "-",
    Icon: ArrowUpRight,
  },
  RESERVE: {
    label: "จองรอจ่าย",
    tagClass: "purple",
    sign: "•",
    Icon: BookmarkCheck,
  },
  RETURN: {
    label: "รับคืนจากไซต์",
    tagClass: "orange",
    sign: "+",
    Icon: Undo2,
  },
};

function SimNumberControl({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (nextVal: number) => void;
}) {
  const handleNumericInput = (raw: string) => {
    if (raw.trim() === "") {
      onChange(0);
      return;
    }
    const parsed = Number(raw);
    onChange(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
  };

  return (
    <div className="mat-sim-control">
      <label>{label}</label>
      <div className="mat-sim-input-row">
        <button
          type="button"
          className="mat-sim-step"
          onClick={() => onChange(Math.max(0, value - step))}
          aria-label={`ลด ${label}`}
        >
          −
        </button>
        <input
          type="number"
          min={0}
          step="any"
          className="mat-sim-input"
          value={value}
          onChange={(e) => handleNumericInput(e.target.value)}
          aria-label={label}
        />
        <button
          type="button"
          className="mat-sim-step"
          onClick={() => onChange(Math.max(0, value + step))}
          aria-label={`เพิ่ม ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function MaterialsClientView({
  allProjects,
  selectedProjectId,
  inventoryRows,
  stockMovements,
  syncInfo,
  materialRows,
  unapprovedDrawingsCount,
}: MaterialsClientViewProps) {
  const router = useRouter();

  // Active main tab & WorkType filter
  const [activeTab, setActiveTab] = useState<ViewTab>("inventory");
  const [selectedWorkType, setSelectedWorkType] =
    useState<WorkTypeFilter>("ALL");
  const [collapsedGroups, setCollapsedGroups] = useState<
    Partial<Record<MaterialWorkType, boolean>>
  >({});

  // Reset WorkType filter automatically when switching project scope
  useEffect(() => {
    setSelectedWorkType("ALL");
  }, [selectedProjectId]);

  // What-If Simulation state
  const [simMode, setSimMode] = useState<boolean>(false);
  const [simOverrides, setSimOverrides] = useState<
    Record<string, SimulationOverride>
  >({});

  // Tab 1 (Inventory & Production Gap) filters
  const [invStatusFilter, setInvStatusFilter] =
    useState<InventoryKpiFilter>("all");
  const [invSearch, setInvSearch] = useState<string>("");
  const [invCategoryFilter, setInvCategoryFilter] = useState<string>("");
  const [invWarehouseFilter, setInvWarehouseFilter] = useState<string>("");
  const [invSort, setInvSort] = useState<InventorySortKey>("to_produce_desc");

  // Tab 2 (Movements) filters
  const [movSearch, setMovSearch] = useState<string>("");
  const [movTypeFilter, setMovTypeFilter] = useState<string>("all");

  // Tab 3 (BOM & Request tracking - preserved) filters
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [zoneFilter, setZoneFilter] = useState<string>("");

  const handleProjectSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "all" || !val) {
      router.push("/materials");
    } else {
      router.push(`/materials?projectId=${val}`);
    }
  };

  // Compute simulated inventory rows using calculateInventoryMetrics
  const effectiveRows = useMemo<SimulatedInventoryRow[]>(() => {
    return inventoryRows.map((row) => {
      const ov = simMode ? simOverrides[row.itemCode] : undefined;
      const isModified = Boolean(
        ov &&
          ((ov.onHandQty !== undefined && ov.onHandQty !== row.onHandQty) ||
            (ov.safetyStock !== undefined &&
              ov.safetyStock !== row.safetyStock) ||
            (ov.totalDemandQty !== undefined &&
              ov.totalDemandQty !== row.totalDemandQty) ||
            (ov.inProductionQty !== undefined &&
              ov.inProductionQty !== row.inProductionQty))
      );

      if (!isModified || !ov) {
        return {
          ...row,
          isModified: false,
          baselineToProduceQty: row.toProduceQty,
          baselineStockStatus: row.stockStatus,
        };
      }

      const metrics = calculateInventoryMetrics({
        onHandQty: ov.onHandQty ?? row.onHandQty,
        reservedQty: row.reservedQty,
        safetyStock: ov.safetyStock ?? row.safetyStock,
        totalDemandQty: ov.totalDemandQty ?? row.totalDemandQty,
        disbursedQty: row.disbursedQty,
        inProductionQty: ov.inProductionQty ?? row.inProductionQty,
      });

      return {
        ...row,
        ...metrics,
        isModified: true,
        baselineToProduceQty: row.toProduceQty,
        baselineStockStatus: row.stockStatus,
      };
    });
  }, [inventoryRows, simMode, simOverrides]);

  // Per-WorkType summary counts for the 4-WorkType Filter Bar
  const workTypeCounts = useMemo(() => {
    const map: Record<
      MaterialWorkType,
      { total: number; needProduction: number }
    > = {
      F: { total: 0, needProduction: 0 },
      RW: { total: 0, needProduction: 0 },
      RWF: { total: 0, needProduction: 0 },
      PT: { total: 0, needProduction: 0 },
    };
    for (const r of effectiveRows) {
      map[r.workType].total += 1;
      if (r.toProduceQty > 0) {
        map[r.workType].needProduction += 1;
      }
    }
    return map;
  }, [effectiveRows]);

  // Scope rows by selectedWorkType for KPIs & all tabs
  const workTypeScopedRows = useMemo(() => {
    if (selectedWorkType === "ALL") return effectiveRows;
    return effectiveRows.filter((r) => r.workType === selectedWorkType);
  }, [effectiveRows, selectedWorkType]);

  const modifiedCount = useMemo(
    () => workTypeScopedRows.filter((r) => r.isModified).length,
    [workTypeScopedRows]
  );

  // Baseline vs Simulated KPI counts (within selectedWorkType)
  const baselineKpis = useMemo(() => {
    const scopedBaseline =
      selectedWorkType === "ALL"
        ? inventoryRows
        : inventoryRows.filter((r) => r.workType === selectedWorkType);
    return {
      needProduction: scopedBaseline.filter((r) => r.toProduceQty > 0).length,
      shortage: scopedBaseline.filter((r) => r.shortageBeforeSafety > 0).length,
    };
  }, [inventoryRows, selectedWorkType]);

  const invKpis = useMemo(() => {
    const needProductionRows = workTypeScopedRows.filter(
      (r) => r.toProduceQty > 0
    );
    const shortageRows = workTypeScopedRows.filter(
      (r) => r.shortageBeforeSafety > 0
    );
    const safetyOnlyRows = workTypeScopedRows.filter(
      (r) => r.shortageBeforeSafety === 0 && r.toProduceQty > 0
    );
    const belowSafetyRows = workTypeScopedRows.filter(
      (r) => r.projectedClosingStock < r.safetyStock
    );
    const inProdRows = workTypeScopedRows.filter((r) => r.inProductionQty > 0);
    const sufficientRows = workTypeScopedRows.filter(
      (r) => r.toProduceQty === 0
    );

    return {
      all: workTypeScopedRows.length,
      needProduction: needProductionRows.length,
      shortage: shortageRows.length,
      safetyOnly: safetyOnlyRows.length,
      belowSafety: belowSafetyRows.length,
      inProduction: inProdRows.length,
      sufficient: sufficientRows.length,
    };
  }, [workTypeScopedRows]);

  // Unique categories & warehouses for Tab 1 dropdowns
  const invCategories = useMemo(
    () => Array.from(new Set(workTypeScopedRows.map((r) => r.category))).sort(),
    [workTypeScopedRows]
  );
  const invWarehouses = useMemo(
    () =>
      Array.from(
        new Set(workTypeScopedRows.map((r) => r.warehouseName))
      ).sort(),
    [workTypeScopedRows]
  );

  // Filtered & sorted Tab 1 rows
  const filteredInvRows = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    const filtered = workTypeScopedRows.filter((r) => {
      const matchStatus =
        invStatusFilter === "all" ||
        (invStatusFilter === "need_production" && r.toProduceQty > 0) ||
        (invStatusFilter === "shortage" && r.shortageBeforeSafety > 0) ||
        (invStatusFilter === "below_safety" &&
          r.projectedClosingStock < r.safetyStock) ||
        (invStatusFilter === "in_production" && r.inProductionQty > 0) ||
        (invStatusFilter === "sufficient" && r.toProduceQty === 0);

      const matchCat =
        !invCategoryFilter || r.category === invCategoryFilter;
      const matchWh =
        !invWarehouseFilter || r.warehouseName === invWarehouseFilter;
      const matchQuery =
        !q ||
        [
          r.itemCode,
          r.itemName,
          r.spec,
          r.category,
          r.warehouseName,
          r.storageLocation,
          WORK_TYPE_META[r.workType].label,
          ...r.projectBreakdowns.map((p) => `${p.projectCode} ${p.projectName}`),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);

      return matchStatus && matchCat && matchWh && matchQuery;
    });

    return [...filtered].sort((a, b) => {
      if (invSort === "to_produce_desc") {
        if (b.toProduceQty !== a.toProduceQty)
          return b.toProduceQty - a.toProduceQty;
        if (b.shortageBeforeSafety !== a.shortageBeforeSafety)
          return b.shortageBeforeSafety - a.shortageBeforeSafety;
        return a.itemCode.localeCompare(b.itemCode);
      }
      if (invSort === "available_asc") {
        return a.availableQty - b.availableQty;
      }
      if (invSort === "demand_desc") {
        return b.remainingDemandQty - a.remainingDemandQty;
      }
      return a.itemCode.localeCompare(b.itemCode);
    });
  }, [
    workTypeScopedRows,
    invStatusFilter,
    invCategoryFilter,
    invWarehouseFilter,
    invSearch,
    invSort,
  ]);

  // Group Tab 1 rows by the 4 WorkTypes in WORK_TYPE_ORDER
  const groupedInvRows = useMemo(() => {
    return WORK_TYPE_ORDER.map((wt) => {
      const items = filteredInvRows.filter((r) => r.workType === wt);
      return {
        workType: wt,
        meta: WORK_TYPE_META[wt],
        items,
        needProdCount: items.filter((r) => r.toProduceQty > 0).length,
        inProdCount: items.filter((r) => r.inProductionQty > 0).length,
        sufficientCount: items.filter((r) => r.toProduceQty === 0).length,
      };
    }).filter((g) => g.items.length > 0);
  }, [filteredInvRows]);

  // Tab 2 Movements scoped by selectedWorkType
  const workTypeScopedMovements = useMemo(() => {
    if (selectedWorkType === "ALL") return stockMovements;
    return stockMovements.filter((m) => m.workType === selectedWorkType);
  }, [stockMovements, selectedWorkType]);

  const movementSummary = useMemo(() => {
    return {
      PRODUCTION_IN: workTypeScopedMovements.filter(
        (m) => m.type === "PRODUCTION_IN"
      ).length,
      DISBURSE: workTypeScopedMovements.filter((m) => m.type === "DISBURSE")
        .length,
      RESERVE: workTypeScopedMovements.filter((m) => m.type === "RESERVE")
        .length,
      RETURN: workTypeScopedMovements.filter((m) => m.type === "RETURN").length,
    };
  }, [workTypeScopedMovements]);

  const filteredMovements = useMemo(() => {
    const q = movSearch.trim().toLowerCase();
    return workTypeScopedMovements.filter((m) => {
      const matchType = movTypeFilter === "all" || m.type === movTypeFilter;
      const matchQuery =
        !q ||
        [
          m.docNo,
          m.itemCode,
          m.itemName,
          m.projectCode || "",
          m.projectName || "",
          m.warehouseName,
          m.actor,
          m.note || "",
          WORK_TYPE_META[m.workType].label,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchType && matchQuery;
    });
  }, [workTypeScopedMovements, movTypeFilter, movSearch]);

  // Tab 3 (Legacy BOM) scoped by selectedWorkType
  const workTypeScopedBomRows = useMemo(() => {
    if (selectedWorkType === "ALL") return materialRows;
    return materialRows.filter((r) => r.workType === selectedWorkType);
  }, [materialRows, selectedWorkType]);

  const zones = useMemo(() => {
    const set = new Map<string, string>();
    for (const r of workTypeScopedBomRows) {
      for (const s of r.summaries) {
        if (s.packageId && s.packageName) {
          set.set(s.packageId, s.packageName);
        }
      }
    }
    return Array.from(set.entries()).map(([id, name]) => ({ id, name }));
  }, [workTypeScopedBomRows]);

  const filteredBomRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const effectiveStatus = activeFilter !== "all" ? activeFilter : statusFilter;

    return workTypeScopedBomRows.filter((r) => {
      const matchStatus =
        effectiveStatus === "all" || r.flags.includes(effectiveStatus);
      const matchZone =
        !zoneFilter || r.summaries.some((s) => s.packageId === zoneFilter);
      const matchQuery =
        !q ||
        [
          r.projectName,
          r.projectCode,
          r.drawingId,
          r.itemCode,
          r.itemName,
          r.spec,
          WORK_TYPE_META[r.workType].label,
          ...r.summaries.map((s) => s.requestId),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q);

      return matchStatus && matchZone && matchQuery;
    });
  }, [
    workTypeScopedBomRows,
    activeFilter,
    statusFilter,
    zoneFilter,
    searchQuery,
  ]);

  const groupedBomRows = useMemo(() => {
    return WORK_TYPE_ORDER.map((wt) => ({
      workType: wt,
      meta: WORK_TYPE_META[wt],
      items: filteredBomRows.filter((r) => r.workType === wt),
    })).filter((g) => g.items.length > 0);
  }, [filteredBomRows]);

  // Simulation handlers
  const updateOverride = (
    itemCode: string,
    field: keyof SimulationOverride,
    value: number
  ) => {
    const safeVal = Math.max(0, Number(value) || 0);
    setSimOverrides((prev) => ({
      ...prev,
      [itemCode]: {
        ...prev[itemCode],
        [field]: safeVal,
      },
    }));
  };

  const resetRowOverride = (itemCode: string) => {
    setSimOverrides((prev) => {
      const next = { ...prev };
      delete next[itemCode];
      return next;
    });
  };

  const resetAllOverrides = () => setSimOverrides({});

  const toggleGroupCollapse = (wt: MaterialWorkType) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [wt]: !prev[wt],
    }));
  };

  const handleKpiClick = (filter: InventoryKpiFilter) => {
    setActiveTab("inventory");
    setInvStatusFilter(filter);
  };

  const handleClearInvFilters = () => {
    setInvStatusFilter("all");
    setInvSearch("");
    setInvCategoryFilter("");
    setInvWarehouseFilter("");
    setInvSort("to_produce_desc");
  };

  const handleClearBomFilters = () => {
    setActiveFilter("all");
    setStatusFilter("all");
    setZoneFilter("");
    setSearchQuery("");
  };

  const selectedProjectObj = allProjects.find((p) => p.id === selectedProjectId);

  const renderInventoryRow = (r: SimulatedInventoryRow) => {
    const statusMeta = STOCK_STATUS_META[r.stockStatus];
    const ov = simOverrides[r.itemCode];
    const totalVisualBase = Math.max(
      1,
      r.targetRequirementQty,
      r.availableQty + r.inProductionQty
    );
    const availPct = Math.min(100, (r.availableQty / totalVisualBase) * 100);
    const prodPct = Math.min(
      100 - availPct,
      (r.inProductionQty / totalVisualBase) * 100
    );
    const gapPct = Math.min(
      100 - availPct - prodPct,
      (r.shortageBeforeSafety / totalVisualBase) * 100
    );
    const safetyGapPct = Math.max(
      0,
      Math.min(
        100 - availPct - prodPct - gapPct,
        (r.safetyReplenishQty / totalVisualBase) * 100
      )
    );

    const toProduceDelta = r.toProduceQty - r.baselineToProduceQty;
    const stepSize = r.unit === "เมตร" ? 100 : 5;

    return (
      <React.Fragment key={r.itemCode}>
        <tr className={r.isModified ? "sim-modified-row" : ""}>
          {/* Col 1: Material & Warehouse */}
          <td>
            <div className="mat-name">
              <span className="mat-cube">
                <Package className="w-5 h-5" />
              </span>
              <div>
                <strong>{r.itemName}</strong>
                <small>
                  {r.itemCode} · {r.category} · หน่วย {r.unit}
                </small>
                <small>{r.spec || "ตามแบบก่อสร้าง"}</small>
                <span className="mat-wh-pill">
                  <Warehouse className="w-3 h-3" />
                  {r.warehouseName} ({r.storageLocation})
                </span>
              </div>
            </div>
          </td>

          {/* Col 2: On-Hand / Available / Safety Stock */}
          <td>
            <b className="mat-quantity green">{formatNumber(r.availableQty)}</b>
            <small>
              พร้อมจ่ายจริง ({r.unit}) · คงเหลือรวม {formatNumber(r.onHandQty)}
            </small>
            <small>
              จองรอจ่าย {formatNumber(r.reservedQty)} · Safety Stock{" "}
              {formatNumber(r.safetyStock)}
            </small>

            {simMode && (
              <>
                <SimNumberControl
                  label={`จำลองคงเหลือรวม (${r.unit})`}
                  value={ov?.onHandQty ?? r.onHandQty}
                  step={stepSize}
                  onChange={(val) =>
                    updateOverride(r.itemCode, "onHandQty", val)
                  }
                />
                <SimNumberControl
                  label={`จำลอง Safety Stock (${r.unit})`}
                  value={ov?.safetyStock ?? r.safetyStock}
                  step={stepSize}
                  onChange={(val) =>
                    updateOverride(r.itemCode, "safetyStock", val)
                  }
                />
              </>
            )}
          </td>

          {/* Col 3: Demand */}
          <td>
            <b className="mat-quantity">{formatNumber(r.remainingDemandQty)}</b>
            <small>ความต้องการคงค้าง ({r.unit})</small>
            <small>
              ตาม BOM รวม {formatNumber(r.totalDemandQty)} · เบิกจ่ายแล้ว{" "}
              {formatNumber(r.disbursedQty)}
            </small>
            {selectedProjectId &&
              r.allProjectsRemainingDemandQty > r.remainingDemandQty && (
                <small className="text-[#075dd8] font-semibold">
                  ความต้องการคงค้างทุกโครงการ:{" "}
                  {formatNumber(r.allProjectsRemainingDemandQty)} {r.unit}
                </small>
              )}

            {simMode && (
              <SimNumberControl
                label={`จำลองความต้องการรวม (${r.unit})`}
                value={ov?.totalDemandQty ?? r.totalDemandQty}
                step={stepSize}
                onChange={(val) =>
                  updateOverride(r.itemCode, "totalDemandQty", val)
                }
              />
            )}
          </td>

          {/* Col 4: In Production */}
          <td>
            <b className="mat-quantity blue">
              {formatNumber(r.inProductionQty)}
            </b>
            <small>
              {r.unit} · {r.factoryName}
            </small>
            <small>
              กำลังผลิต {formatNumber(r.dailyCapacity)} {r.unit}/วัน · Lead{" "}
              {r.leadTimeDays} วัน
            </small>
            {r.nextReadyDate && (
              <small className="text-[#075dd8] font-semibold">
                กำหนดเสร็จ:{" "}
                {new Date(r.nextReadyDate).toLocaleDateString("th-TH", {
                  day: "numeric",
                  month: "short",
                  year: "2-digit",
                })}
              </small>
            )}

            {simMode && (
              <SimNumberControl
                label={`จำลองกำลังผลิต (${r.unit})`}
                value={ov?.inProductionQty ?? r.inProductionQty}
                step={stepSize}
                onChange={(val) =>
                  updateOverride(r.itemCode, "inProductionQty", val)
                }
              />
            )}
          </td>

          {/* Col 5: To Produce (incl. Safety Stock) */}
          <td>
            <b
              className={`mat-quantity ${
                r.shortageBeforeSafety > 0
                  ? "red"
                  : r.toProduceQty > 0
                  ? "orange"
                  : "green"
              }`}
            >
              {formatNumber(r.toProduceQty)}
            </b>
            <small>
              {r.unit} · เป้าหมายรวม Safety{" "}
              {formatNumber(r.targetRequirementQty)}
            </small>
            {r.toProduceQty > 0 ? (
              <small>
                ขาดใช้งาน {formatNumber(r.shortageBeforeSafety)} + เติม Safety{" "}
                {formatNumber(r.safetyReplenishQty)}
              </small>
            ) : (
              <small className="text-[#087d51] font-semibold">
                คงเหลือหลังใช้ {formatNumber(r.projectedClosingStock)} {r.unit}
              </small>
            )}

            <div
              className="mat-stack-bar"
              title={`พร้อมจ่าย ${formatNumber(r.availableQty)} | กำลังผลิต ${formatNumber(r.inProductionQty)} | ขาดใช้งาน ${formatNumber(r.shortageBeforeSafety)} | เติม Safety ${formatNumber(r.safetyReplenishQty)}`}
            >
              {availPct > 0 && (
                <div className="seg-avail" style={{ width: `${availPct}%` }} />
              )}
              {prodPct > 0 && (
                <div className="seg-prod" style={{ width: `${prodPct}%` }} />
              )}
              {gapPct > 0 && (
                <div className="seg-gap" style={{ width: `${gapPct}%` }} />
              )}
              {safetyGapPct > 0 && (
                <div
                  className="seg-safety"
                  style={{ width: `${safetyGapPct}%` }}
                />
              )}
            </div>

            {r.isModified && toProduceDelta !== 0 && (
              <span
                className={`mat-sim-delta ${
                  toProduceDelta > 0 ? "worse" : "better"
                }`}
              >
                {toProduceDelta > 0 ? "+" : ""}
                {formatNumber(toProduceDelta)} จากค่าเดิม (
                {formatNumber(r.baselineToProduceQty)})
              </span>
            )}
          </td>

          {/* Col 6: Status & Actions */}
          <td>
            <div className="mat-tags">
              <span className={`mat-tag ${statusMeta.tagClass}`}>
                {statusMeta.label}
              </span>
              {r.isModified && (
                <span className="mat-tag amber">ปรับค่าจำลองแล้ว</span>
              )}
            </div>

            <div className="mat-actions">
              {r.toProduceQty > 0 && (
                <Link
                  href={
                    r.primaryProjectId
                      ? `/production?projectId=${r.primaryProjectId}`
                      : "/production"
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#2f80ed] text-white text-[11px] font-semibold hover:bg-[#206cd4]"
                >
                  <Plus className="w-3 h-3" />
                  สั่งผลิตเพิ่ม {formatNumber(r.toProduceQty)} {r.unit}
                </Link>
              )}

              {r.isModified && (
                <button
                  type="button"
                  onClick={() => resetRowOverride(r.itemCode)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#f59e0b] bg-white text-[#92400e] text-[11px] font-semibold hover:bg-[#fffbeb] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  รีเซ็ตแถวนี้
                </button>
              )}
            </div>
          </td>
        </tr>

        {/* Expandable Detail Row */}
        <tr className="mat-detail-row">
          <td colSpan={6}>
            <details>
              <summary>
                ดูรายละเอียดสูตรคำนวณ สัดส่วนตามโครงการ (
                {r.projectBreakdowns.length}) และประวัติเบิกจ่ายล่าสุด (
                {r.recentMovements.length})
              </summary>
              <div className="mat-inv-detail-grid">
                <div className="mat-inv-detail-box">
                  <h4>
                    <Calculator className="w-3.5 h-3.5 text-[#075dd8]" />
                    สูตรคำนวณความเพียงพอ ({r.unit})
                  </h4>
                  <div className="mat-formula-list">
                    <div className="mat-formula-row">
                      <span>คงเหลือในคลัง (On-Hand)</span>
                      <b>{formatNumber(r.onHandQty)}</b>
                    </div>
                    <div className="mat-formula-row">
                      <span>หัก จองรอจ่าย (Reserved)</span>
                      <b>− {formatNumber(r.reservedQty)}</b>
                    </div>
                    <div className="mat-formula-row">
                      <span>พร้อมจ่ายจริง (Available)</span>
                      <b className="text-[#087d51]">
                        {formatNumber(r.availableQty)}
                      </b>
                    </div>
                    <div className="mat-formula-row">
                      <span>
                        ความต้องการคงค้าง (BOM {formatNumber(r.totalDemandQty)}{" "}
                        − เบิก {formatNumber(r.disbursedQty)})
                      </span>
                      <b>{formatNumber(r.remainingDemandQty)}</b>
                    </div>
                    <div className="mat-formula-row">
                      <span>บวก Safety Stock ขั้นต่ำ</span>
                      <b>+ {formatNumber(r.safetyStock)}</b>
                    </div>
                    <div className="mat-formula-row">
                      <span>หัก กำลังผลิตอยู่แล้ว</span>
                      <b>− {formatNumber(r.inProductionQty)}</b>
                    </div>
                    <div className="mat-formula-row total">
                      <span>ยอดต้องผลิตเพิ่มสุทธิ</span>
                      <b
                        className={
                          r.toProduceQty > 0
                            ? "text-[#d52642]"
                            : "text-[#087d51]"
                        }
                      >
                        {formatNumber(r.toProduceQty)} {r.unit}
                      </b>
                    </div>
                  </div>
                </div>

                <div className="mat-inv-detail-box">
                  <h4>
                    <Folder className="w-3.5 h-3.5 text-[#075dd8]" />
                    ความต้องการใช้แยกตามโครงการ ({r.projectBreakdowns.length})
                  </h4>
                  {r.projectBreakdowns.length > 0 ? (
                    <div className="space-y-2">
                      {r.projectBreakdowns.map((pb) => (
                        <div
                          key={pb.projectId}
                          className="p-2.5 rounded-lg bg-[#f8fbff] border border-[#e5edf8] text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-[#0c2340]">
                              {pb.projectCode} · {pb.projectName}
                            </strong>
                            <span className="font-bold text-[#075dd8]">
                              คงค้าง {formatNumber(pb.remainingDemandQty)}{" "}
                              {r.unit}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#627d98] mt-1">
                            {pb.drawingRef} · BOM {formatNumber(pb.requiredQty)}{" "}
                            · เบิกจ่ายแล้ว {formatNumber(pb.disbursedQty)} ·
                            ขอเบิก {formatNumber(pb.requestedQty)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#627d98]">
                      วัสดุสต็อกคลังกลาง ยังไม่ผูกความต้องการจาก BOM โครงการ
                    </p>
                  )}
                </div>

                <div className="mat-inv-detail-box">
                  <h4>
                    <Truck className="w-3.5 h-3.5 text-[#075dd8]" />
                    ประวัติรับเข้า-เบิกจ่ายล่าสุด ({r.recentMovements.length})
                  </h4>
                  {r.recentMovements.length > 0 ? (
                    <div className="space-y-2">
                      {r.recentMovements.map((m) => {
                        const meta = MOVEMENT_TYPE_META[m.type];
                        return (
                          <div
                            key={m.id}
                            className="p-2 rounded-lg bg-[#f8fbff] border border-[#e5edf8] text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`mat-tag ${meta.tagClass}`}>
                                {meta.label}
                              </span>
                              <strong className="text-[#0c2340]">
                                {meta.sign}
                                {formatNumber(m.qty)} {m.unit}
                              </strong>
                            </div>
                            <div className="text-[11px] text-[#627d98] mt-1">
                              {m.docNo} · {formatDateTime(m.occurredAt)} ·{" "}
                              {m.projectCode || "คลังกลาง"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#627d98]">
                      ยังไม่มีรายการเคลื่อนไหวล่าสุดของวัสดุนี้
                    </p>
                  )}
                </div>
              </div>
            </details>
          </td>
        </tr>
      </React.Fragment>
    );
  };

  return (
    <div className="materials-dashboard-page">
      {/* Back to All Projects Banner if a project is selected */}
      {selectedProjectObj && (
        <div className="module-detail-back">
          <button
            type="button"
            onClick={() => router.push("/materials")}
            aria-label="กลับภาพรวมวัสดุและคลัง"
          >
            ← กลับภาพรวมวัสดุและคลัง
          </button>
          <span>
            {selectedProjectObj.code} · {selectedProjectObj.name}
          </span>
        </div>
      )}

      {/* 1. Page Heading & Controls */}
      <div className="mat-page-heading">
        <div className="heading-text">
          <div className="mat-heading-title-row">
            <h1>วัสดุและคลัง</h1>
            <span
              className={`mat-sync-badge ${
                syncInfo.mode === "PRODUCTION_API" ? "live" : ""
              }`}
              title={syncInfo.endpointHint}
            >
              <Warehouse className="w-3.5 h-3.5" />
              {syncInfo.mode === "MOCK"
                ? "โหมดข้อมูลจำลอง (Mock) · พร้อมเชื่อมระบบผลิต"
                : "เชื่อมต่อระบบผลิตจริงแล้ว"}
              {" · "}อัปเดต {formatDateTime(syncInfo.lastSyncedAt)}
            </span>
          </div>
          <p>
            {selectedProjectObj
              ? `${selectedProjectObj.name} • ${selectedProjectObj.code} (แสดงเฉพาะวัสดุที่ใช้ในโครงการนี้ เทียบสต็อกคลังกลาง)`
              : `${allProjects.length} โครงการในขอบเขตของคุณ • แยกหมวดตามประเภทงานทั้ง 4 ประเภท (F, RW, RWF, PT)`}
          </p>
        </div>

        <div className="mat-heading-controls">
          <div className="mat-project-filter">
            <label htmlFor="project-select">
              <Folder className="w-4 h-4 text-[#1675ff]" />
              <span>เลือกโครงการ</span>
            </label>
            <select
              id="project-select"
              value={selectedProjectId || "all"}
              onChange={handleProjectSelect}
              aria-label="เลือกโครงการ"
            >
              <option value="all">
                ทุกโครงการตามสิทธิ์ ({allProjects.length})
              </option>
              {allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </div>

          <Link
            href={
              selectedProjectId
                ? `/materials/request/new?projectId=${selectedProjectId}`
                : "/materials/request/new"
            }
            className="mat-quick-link primary"
          >
            <Plus className="w-3.5 h-3.5" />
            สร้างคำขอเบิกวัสดุ
          </Link>

          <Link
            href={
              selectedProjectId
                ? `/production?projectId=${selectedProjectId}`
                : "/production"
            }
            className="mat-quick-link"
          >
            <Factory className="w-3.5 h-3.5" />
            ติดตามการผลิต
          </Link>
        </div>
      </div>

      {/* 2. 4-WorkType Filter Bar */}
      <div
        className="mat-worktype-bar"
        role="group"
        aria-label="กรองวัสดุตามประเภทงาน 4 ประเภท"
      >
        <span className="mat-worktype-bar-label">
          <Filter className="w-3.5 h-3.5 text-[#075dd8]" />
          ประเภทงาน:
        </span>

        <button
          type="button"
          onClick={() => setSelectedWorkType("ALL")}
          aria-pressed={selectedWorkType === "ALL"}
          className={`mat-wt-pill ${selectedWorkType === "ALL" ? "active" : ""}`}
        >
          <span>ทุกประเภทงาน</span>
          <span className="mat-wt-count">({effectiveRows.length})</span>
        </button>

        {WORK_TYPE_ORDER.map((wt) => {
          const meta = WORK_TYPE_META[wt];
          const c = workTypeCounts[wt];
          return (
            <button
              key={wt}
              type="button"
              onClick={() => setSelectedWorkType(wt)}
              aria-pressed={selectedWorkType === wt}
              className={`mat-wt-pill ${meta.toneClass} ${
                selectedWorkType === wt ? "active" : ""
              }`}
              title={meta.description}
            >
              <span className={`mat-wt-code ${meta.toneClass}`}>
                {meta.code}
              </span>
              <span>{meta.shortLabel}</span>
              <span className="mat-wt-count">({c.total})</span>
              {c.needProduction > 0 && (
                <span className="mat-wt-alert">
                  ผลิตเพิ่ม {c.needProduction}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 3. 5 KPI Cards (Scoped by selectedWorkType, live with What-If simulation) */}
      <div className="mat-kpis">
        <button
          type="button"
          className="mat-kpi-button"
          aria-pressed={activeTab === "inventory" && invStatusFilter === "all"}
          onClick={() => handleKpiClick("all")}
          aria-label="กรอง: วัสดุในคลังทั้งหมด"
        >
          <div className="card kpi pd-kpi blue">
            <div className="symbol">
              <Package className="w-5 h-5" />
            </div>
            <div className="pd-kpi-text">
              <span className="label">
                {selectedWorkType === "ALL"
                  ? "วัสดุในคลังทั้งหมด"
                  : `วัสดุ${WORK_TYPE_META[selectedWorkType].shortLabel}`}
              </span>
              <span className="value">{invKpis.all}</span>
              <small>
                {selectedWorkType === "ALL"
                  ? "รวมทั้ง 4 ประเภทงาน (SKU)"
                  : WORK_TYPE_META[selectedWorkType].label}
              </small>
            </div>
            <svg
              className="pd-wave"
              viewBox="0 0 260 36"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        </button>

        <button
          type="button"
          className="mat-kpi-button"
          aria-pressed={
            activeTab === "inventory" && invStatusFilter === "need_production"
          }
          onClick={() => handleKpiClick("need_production")}
          aria-label="กรอง: ต้องผลิตเพิ่ม"
        >
          <div className="card kpi pd-kpi red">
            <div className="symbol">
              <Factory className="w-5 h-5" />
            </div>
            <div className="pd-kpi-text">
              <span className="label">ต้องผลิตเพิ่ม</span>
              <span className="value">{invKpis.needProduction}</span>
              <small>
                ขาดด่วน {invKpis.shortage} · เติม Safety Stock{" "}
                {invKpis.safetyOnly}
              </small>
            </div>
            <svg
              className="pd-wave"
              viewBox="0 0 260 36"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        </button>

        <button
          type="button"
          className="mat-kpi-button"
          aria-pressed={
            activeTab === "inventory" && invStatusFilter === "below_safety"
          }
          onClick={() => handleKpiClick("below_safety")}
          aria-label="กรอง: ต่ำกว่า Safety Stock"
        >
          <div className="card kpi pd-kpi orange">
            <div className="symbol">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="pd-kpi-text">
              <span className="label">ต่ำกว่า Safety Stock</span>
              <span className="value">{invKpis.belowSafety}</span>
              <small>ยอดคงเหลือคาดการณ์ต่ำกว่าเกณฑ์ขั้นต่ำ</small>
            </div>
            <svg
              className="pd-wave"
              viewBox="0 0 260 36"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        </button>

        <button
          type="button"
          className="mat-kpi-button"
          aria-pressed={
            activeTab === "inventory" && invStatusFilter === "in_production"
          }
          onClick={() => handleKpiClick("in_production")}
          aria-label="กรอง: กำลังผลิต / รอรับเข้า"
        >
          <div className="card kpi pd-kpi purple">
            <div className="symbol">
              <Truck className="w-5 h-5" />
            </div>
            <div className="pd-kpi-text">
              <span className="label">กำลังผลิต / รอรับเข้า</span>
              <span className="value">{invKpis.inProduction}</span>
              <small>มีแผนผลิตจากโรงงานรองรับอยู่</small>
            </div>
            <svg
              className="pd-wave"
              viewBox="0 0 260 36"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        </button>

        <button
          type="button"
          className="mat-kpi-button"
          aria-pressed={
            activeTab === "inventory" && invStatusFilter === "sufficient"
          }
          onClick={() => handleKpiClick("sufficient")}
          aria-label="กรอง: สต็อกเพียงพอ"
        >
          <div className="card kpi pd-kpi green">
            <div className="symbol">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="pd-kpi-text">
              <span className="label">สต็อกเพียงพอ</span>
              <span className="value">{invKpis.sufficient}</span>
              <small>พร้อมจ่าย + กำลังผลิตครอบคลุมรวม Safety Stock</small>
            </div>
            <svg
              className="pd-wave"
              viewBox="0 0 260 36"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        </button>
      </div>

      {/* 4. Context Banner + What-If Simulation Toggle */}
      <div className="mat-context">
        <div className="mat-context-left">
          <Calculator className="icon" />
          <div>
            <b>
              สูตรวางแผนผลิต: ต้องผลิตเพิ่ม = max(0, ความต้องการคงค้าง + Safety
              Stock − พร้อมจ่ายในคลัง − กำลังผลิตอยู่)
            </b>
            <p>
              {syncInfo.providerName} · {syncInfo.endpointHint}
            </p>
          </div>
        </div>

        <div className="mat-context-actions">
          <span className="mat-source">
            {workTypeScopedRows.length} SKU · {workTypeScopedMovements.length}{" "}
            รายการเบิก-รับ
          </span>
          <button
            type="button"
            onClick={() => {
              setSimMode((prev) => !prev);
              setActiveTab("inventory");
            }}
            className={`mat-sim-toggle-btn ${simMode ? "active" : ""}`}
            aria-pressed={simMode}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {simMode
              ? "กำลังเปิดโหมดจำลอง (What-If)"
              : "ทดลองจำลองตัวเลข (What-If)"}
          </button>
        </div>
      </div>

      {/* What-If Simulation Status Banner */}
      {simMode && (
        <div
          className="mat-sim-banner"
          role="region"
          aria-label="โหมดจำลองตัวเลข"
        >
          <div className="mat-sim-banner-info">
            <SlidersHorizontal className="w-5 h-5 text-[#b45309] flex-shrink-0 mt-0.5" />
            <div>
              <b>
                กำลังอยู่ในโหมดจำลองตัวเลขชั่วคราว (ไม่บันทึกทับฐานข้อมูลจริง)
              </b>
              <p>
                สามารถปรับค่า <b>คงเหลือในคลัง</b>, <b>Safety Stock</b>,{" "}
                <b>ความต้องการใช้</b> และ <b>กำลังผลิตอยู่</b>{" "}
                ในตารางด้านล่างเพื่อดูผลคำนวณยอดต้องผลิตเพิ่มแบบสดทันที
              </p>
            </div>
          </div>

          <div className="mat-sim-metrics-diff">
            <span className="mat-sim-pill">
              ปรับแก้แล้ว {modifiedCount} รายการ
            </span>
            <span className="mat-sim-pill">
              ต้องผลิตเพิ่ม: เดิม {baselineKpis.needProduction} → จำลอง{" "}
              {invKpis.needProduction} รายการ
            </span>
            <span className="mat-sim-pill">
              ขาดด่วน: เดิม {baselineKpis.shortage} → จำลอง{" "}
              {invKpis.shortage} รายการ
            </span>
          </div>

          <div className="mat-sim-banner-actions">
            <button
              type="button"
              className="mat-sim-action-btn"
              onClick={resetAllOverrides}
              disabled={modifiedCount === 0}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              รีเซ็ตค่าจำลองทั้งหมด
            </button>
            <button
              type="button"
              className="mat-sim-action-btn close"
              onClick={() => setSimMode(false)}
            >
              ปิดโหมดจำลอง
            </button>
          </div>
        </div>
      )}

      {/* Notice if unapproved drawings exist */}
      {unapprovedDrawingsCount > 0 && (
        <div className="mat-notice">
          <AlertTriangle className="w-4 h-4 text-[#d97706]" />
          <span>
            มีแบบ / BOM {unapprovedDrawingsCount} ฉบับยังไม่อนุมัติ
            จึงยังไม่นำมารวมยอดความต้องการใช้ตาม BOM
          </span>
          <Link
            href={
              selectedProjectId
                ? `/projects/${selectedProjectId}?tab=drawings`
                : "/projects"
            }
          >
            ตรวจแบบ / BOM →
          </Link>
        </div>
      )}

      {/* 5. View Switcher Tabs */}
      <div
        className="mat-view-tabs"
        role="tablist"
        aria-label="มุมมองวัสดุและคลัง"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "inventory"}
          onClick={() => setActiveTab("inventory")}
          className={`mat-view-tab ${activeTab === "inventory" ? "active" : ""}`}
        >
          <Warehouse className="w-4 h-4" />
          <span>คงเหลือคลัง &amp; แผนผลิตเพิ่ม</span>
          <span className="tab-count">{workTypeScopedRows.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "movements"}
          onClick={() => setActiveTab("movements")}
          className={`mat-view-tab ${activeTab === "movements" ? "active" : ""}`}
        >
          <ArrowUpRight className="w-4 h-4" />
          <span>การเบิกจ่ายและรับเข้าคลัง</span>
          <span className="tab-count">{workTypeScopedMovements.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "bom"}
          onClick={() => setActiveTab("bom")}
          className={`mat-view-tab ${activeTab === "bom" ? "active" : ""}`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>รายการตาม BOM &amp; คำขอโครงการ</span>
          <span className="tab-count">{workTypeScopedBomRows.length}</span>
        </button>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: คงเหลือคลัง & แผนผลิตเพิ่ม (จัดกลุ่มตามประเภทงาน 4 ประเภท)   */}
      {/* =================================================================== */}
      {activeTab === "inventory" && (
        <div className="mat-list-card">
          <div className="card-head">
            <div>
              <h2>
                คงเหลือในคลัง ความต้องการใช้ และยอดต้องผลิตเพิ่ม
                {selectedWorkType === "ALL"
                  ? " (แยกตาม 4 ประเภทงาน)"
                  : ` · ${WORK_TYPE_META[selectedWorkType].label}`}
              </h2>
              <p className="section-caption">
                เปรียบเทียบยอดพร้อมจ่ายจริงและกำลังผลิต กับความต้องการใช้คงค้าง +
                Safety Stock แยกหมวดหมู่ตามประเภทงานเพื่อความสะดวกในการตรวจสอบ
              </p>
            </div>
          </div>

          <div className="mat-toolbar-inv">
            <label className="mat-search">
              <Search className="icon w-4 h-4" />
              <input
                type="search"
                placeholder="ค้นหารหัสวัสดุ ชื่อ สเปก คลัง หรือโครงการ..."
                value={invSearch}
                onChange={(e) => setInvSearch(e.target.value)}
                aria-label="ค้นหาวัสดุในคลัง"
              />
            </label>

            <select
              value={invStatusFilter}
              onChange={(e) =>
                setInvStatusFilter(e.target.value as InventoryKpiFilter)
              }
              aria-label="กรองตามสถานะความเพียงพอ"
            >
              <option value="all">ทุกสถานะความเพียงพอ</option>
              <option value="need_production">ต้องผลิตเพิ่มทั้งหมด</option>
              <option value="shortage">ขาดไม่พอใช้ (ด่วน)</option>
              <option value="below_safety">ต่ำกว่า Safety Stock</option>
              <option value="in_production">มีกำลังผลิตอยู่</option>
              <option value="sufficient">สต็อกเพียงพอ</option>
            </select>

            <select
              value={invCategoryFilter}
              onChange={(e) => setInvCategoryFilter(e.target.value)}
              aria-label="กรองตามหมวดหมู่"
            >
              <option value="">ทุกหมวดหมู่วัสดุ</option>
              {invCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={invWarehouseFilter}
              onChange={(e) => setInvWarehouseFilter(e.target.value)}
              aria-label="กรองตามคลัง"
            >
              <option value="">ทุกคลัง / โรงงาน</option>
              {invWarehouses.map((wh) => (
                <option key={wh} value={wh}>
                  {wh}
                </option>
              ))}
            </select>

            <select
              value={invSort}
              onChange={(e) => setInvSort(e.target.value as InventorySortKey)}
              aria-label="เรียงลำดับรายการ"
            >
              <option value="to_produce_desc">เรียง: ต้องผลิตเพิ่มมากสุด</option>
              <option value="available_asc">เรียง: พร้อมจ่ายน้อยสุด</option>
              <option value="demand_desc">เรียง: ความต้องการใช้สูงสุด</option>
              <option value="code_asc">เรียง: รหัสวัสดุ (A-Z)</option>
            </select>

            <button
              type="button"
              className="mat-toolbar-btn"
              onClick={handleClearInvFilters}
            >
              ล้างตัวกรอง
            </button>
          </div>

          <div className="mat-list-summary" aria-live="polite">
            <span>
              แสดง {filteredInvRows.length} จาก {workTypeScopedRows.length}{" "}
              รายการ SKU ({groupedInvRows.length} ประเภทงาน)
            </span>
            <div className="mat-legend">
              <span>
                <i style={{ background: "#10b981" }} />
                พร้อมจ่ายในคลัง
              </span>
              <span>
                <i style={{ background: "#3b82f6" }} />
                กำลังผลิตอยู่
              </span>
              <span>
                <i style={{ background: "#ef4444" }} />
                ขาดใช้งานจริง
              </span>
              <span>
                <i style={{ background: "#f59e0b" }} />
                เติม Safety Stock
              </span>
            </div>
          </div>

          {groupedInvRows.length > 0 ? (
            <div className="mat-wt-groups">
              {groupedInvRows.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.workType]);
                return (
                  <section
                    key={group.workType}
                    className="mat-wt-group"
                    aria-label={group.meta.label}
                  >
                    <div
                      className={`mat-wt-group-head ${group.meta.toneClass}`}
                    >
                      <div className="mat-wt-group-title">
                        <span
                          className={`mat-wt-badge ${group.meta.toneClass}`}
                        >
                          {group.meta.code}
                        </span>
                        <div>
                          <strong>{group.meta.label}</strong>
                          <small>{group.meta.description}</small>
                        </div>
                      </div>

                      <div className="mat-wt-group-right">
                        <div className="mat-wt-group-stats">
                          <span className="mat-wt-stat">
                            ทั้งหมด {group.items.length} รายการ
                          </span>
                          {group.needProdCount > 0 && (
                            <span className="mat-wt-stat red">
                              ต้องผลิตเพิ่ม {group.needProdCount}
                            </span>
                          )}
                          {group.inProdCount > 0 && (
                            <span className="mat-wt-stat purple">
                              กำลังผลิต {group.inProdCount}
                            </span>
                          )}
                          <span className="mat-wt-stat green">
                            เพียงพอ {group.sufficientCount}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="mat-wt-toggle"
                          onClick={() => toggleGroupCollapse(group.workType)}
                          aria-expanded={!isCollapsed}
                        >
                          {isCollapsed ? (
                            <>
                              <ChevronRight className="w-3.5 h-3.5" />
                              ขยายกลุ่ม
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3.5 h-3.5" />
                              ย่อกลุ่ม
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="mat-table-wrap">
                        <table className="mat-table inv-table">
                          <thead>
                            <tr>
                              <th>วัสดุ / รหัส / คลังที่เก็บ</th>
                              <th>คงเหลือในคลัง</th>
                              <th>ความต้องการใช้</th>
                              <th>กำลังผลิตอยู่</th>
                              <th>ต้องผลิตเพิ่ม (รวม Safety Stock)</th>
                              <th>สถานะ / ดำเนินการ</th>
                            </tr>
                          </thead>
                          <tbody>{group.items.map(renderInventoryRow)}</tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-[#627d98]">
              ไม่พบรายการวัสดุตามตัวกรองที่เลือก
            </div>
          )}

          <div className="mat-footer">
            <span>
              ยอดต้องผลิตเพิ่มคำนวณจาก (ความต้องการคงค้าง + Safety Stock) −
              พร้อมจ่ายในคลัง − กำลังผลิตอยู่ ·
              ระยะถัดไปจะเชื่อมข้อมูลคงเหลือและรับเข้าจริงจากระบบผลิตอัตโนมัติ
            </span>
            <span>
              ข้อมูลคลังวัสดุ {syncInfo.mode === "MOCK" ? "(Mock)" : "(Live)"}
            </span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: การเบิกจ่ายและรับเข้าคลัง                                   */}
      {/* =================================================================== */}
      {activeTab === "movements" && (
        <div className="mat-list-card">
          <div className="card-head">
            <div>
              <h2>
                ประวัติการเบิกจ่ายและรับเข้าคลังวัสดุ
                {selectedWorkType !== "ALL" &&
                  ` · ${WORK_TYPE_META[selectedWorkType].label}`}
              </h2>
              <p className="section-caption">
                ติดตามการรับเข้าจากโรงงานผลิต การจองรอส่ง
                และการเบิกจ่ายวัสดุไปยังแต่ละโครงการ (ค่าจำลองระยะแรก)
              </p>
            </div>
          </div>

          <div className="mat-mov-summary">
            <div className="mat-mov-pill">
              <span>รับเข้าจากผลิต</span>
              <b className="text-[#087d51]">{movementSummary.PRODUCTION_IN}</b>
            </div>
            <div className="mat-mov-pill">
              <span>เบิกจ่ายโครงการ</span>
              <b className="text-[#d52642]">{movementSummary.DISBURSE}</b>
            </div>
            <div className="mat-mov-pill">
              <span>จองรอจ่าย</span>
              <b className="text-[#6844c9]">{movementSummary.RESERVE}</b>
            </div>
            <div className="mat-mov-pill">
              <span>รับคืนจากไซต์</span>
              <b className="text-[#c25e00]">{movementSummary.RETURN}</b>
            </div>
          </div>

          <div className="mat-toolbar-mov">
            <label className="mat-search">
              <Search className="icon w-4 h-4" />
              <input
                type="search"
                placeholder="ค้นหาเลขที่เอกสาร รหัสวัสดุ ชื่อวัสดุ โครงการ หรือผู้ทำรายการ..."
                value={movSearch}
                onChange={(e) => setMovSearch(e.target.value)}
                aria-label="ค้นหาประวัติเบิกจ่ายและรับเข้า"
              />
            </label>

            <select
              value={movTypeFilter}
              onChange={(e) => setMovTypeFilter(e.target.value)}
              aria-label="กรองตามประเภทรายการ"
            >
              <option value="all">ทุกประเภทรายการ</option>
              <option value="PRODUCTION_IN">รับเข้าจากผลิต</option>
              <option value="DISBURSE">เบิกจ่ายโครงการ</option>
              <option value="RESERVE">จองรอจ่าย</option>
              <option value="RETURN">รับคืนจากไซต์</option>
            </select>

            <button
              type="button"
              className="mat-toolbar-btn"
              onClick={() => {
                setMovSearch("");
                setMovTypeFilter("all");
              }}
            >
              ล้างตัวกรอง
            </button>
          </div>

          <div className="mat-list-summary">
            <span>
              แสดง {filteredMovements.length} จาก{" "}
              {workTypeScopedMovements.length} รายการเคลื่อนไหว
            </span>
          </div>

          {filteredMovements.length > 0 ? (
            <div className="mat-table-wrap">
              <table className="mat-table mov-table">
                <thead>
                  <tr>
                    <th>วันที่ / เวลา</th>
                    <th>เลขที่เอกสาร</th>
                    <th>ประเภทรายการ</th>
                    <th>วัสดุ / ประเภทงาน</th>
                    <th>จำนวน</th>
                    <th>คงเหลือหลังรายการ</th>
                    <th>โครงการ / ปลายทาง</th>
                    <th>คลัง / ผู้ทำรายการ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.map((m) => {
                    const meta = MOVEMENT_TYPE_META[m.type];
                    const wtMeta = WORK_TYPE_META[m.workType];
                    const Icon = meta.Icon;
                    return (
                      <tr key={m.id}>
                        <td>
                          <strong className="text-xs text-[#0c2340]">
                            {formatDateTime(m.occurredAt)}
                          </strong>
                        </td>
                        <td>
                          <span className="font-mono text-xs font-bold text-[#075dd8]">
                            {m.docNo}
                          </span>
                        </td>
                        <td>
                          <span className={`mat-tag ${meta.tagClass}`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                            <span
                              className={`mat-wt-code ${wtMeta.toneClass}`}
                            >
                              {wtMeta.code}
                            </span>
                            <strong className="text-xs text-[#0c2340]">
                              {m.itemName}
                            </strong>
                          </div>
                          <small>
                            {m.itemCode} · {wtMeta.shortLabel}
                          </small>
                          {m.note && <small>{m.note}</small>}
                        </td>
                        <td>
                          <b
                            className={`text-base font-extrabold ${
                              m.type === "DISBURSE"
                                ? "text-[#d52642]"
                                : m.type === "RESERVE"
                                ? "text-[#6844c9]"
                                : "text-[#087d51]"
                            }`}
                          >
                            {meta.sign}
                            {formatNumber(m.qty)} {m.unit}
                          </b>
                        </td>
                        <td>
                          <strong className="text-xs text-[#0c2340]">
                            {formatNumber(m.balanceAfter)} {m.unit}
                          </strong>
                        </td>
                        <td>
                          <strong className="text-xs text-[#0c2340] block">
                            {m.projectCode || "คลังกลาง"}
                          </strong>
                          <small>{m.projectName || "เข้าสต็อกกลาง"}</small>
                        </td>
                        <td>
                          <strong className="text-xs text-[#0c2340] block">
                            {m.warehouseName}
                          </strong>
                          <small>{m.actor}</small>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-[#627d98]">
              ไม่พบรายการเคลื่อนไหวตามตัวกรองที่เลือก
            </div>
          )}

          <div className="mat-footer">
            <span>
              ข้อมูลเคลื่อนไหวระยะแรกใช้ชุดข้อมูลจำลอง ·
              พร้อมเชื่อมต่อประวัติรับเข้าและตัดจ่ายจริงจากระบบผลิตในเฟสถัดไป
            </span>
            <span>เรียงจากรายการล่าสุด</span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: รายการตาม BOM & คำขอโครงการ (จัดกลุ่มตาม 4 ประเภทงาน)         */}
      {/* =================================================================== */}
      {activeTab === "bom" && (
        <div className="mat-list-card">
          <div className="card-head">
            <div>
              <h2>
                รายการวัสดุที่ต้องใช้ทั้งหมด (BOM &amp; คำขอเบิกโครงการ)
                {selectedWorkType !== "ALL" &&
                  ` · ${WORK_TYPE_META[selectedWorkType].label}`}
              </h2>
              <p className="section-caption">
                แยกตามประเภทงาน รหัสวัสดุ และ BOM พร้อมยอดคลัง การผลิต
                และการขนส่ง
              </p>
            </div>
          </div>

          <div className="mat-toolbar">
            <label className="mat-search">
              <Search className="icon w-4 h-4" />
              <input
                type="search"
                placeholder="ค้นหาวัสดุ รหัส สเปก หรือเลขคำขอ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="ค้นหาวัสดุ รหัส หรือ BOM"
              />
            </label>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setActiveFilter(e.target.value);
              }}
              aria-label="สถานะวัสดุ"
            >
              <option value="all">ทั้งหมด</option>
              <option value="stocked">มีของครบตาม BOM</option>
              <option value="pending">รอตรวจสอบคลัง</option>
              <option value="shipped">ขนส่งแล้ว</option>
              <option value="shortage">ต้องสั่งผลิตเพิ่ม</option>
              <option value="ordered">มีใบสั่งผลิต</option>
              <option value="issue">รายการต้องติดตาม</option>
            </select>

            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              aria-label="ชุดงานวัสดุ"
            >
              <option value="">ทุกชุดงาน / โซน</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="mat-toolbar-btn"
              onClick={handleClearBomFilters}
            >
              ล้างตัวกรอง
            </button>
          </div>

          <div className="mat-list-summary" aria-live="polite">
            <span>
              แสดง {filteredBomRows.length} จาก {workTypeScopedBomRows.length}{" "}
              รายการ ({groupedBomRows.length} ประเภทงาน)
            </span>
          </div>

          {groupedBomRows.length > 0 ? (
            <div className="mat-wt-groups">
              {groupedBomRows.map((group) => (
                <section
                  key={group.workType}
                  className="mat-wt-group"
                  aria-label={group.meta.label}
                >
                  <div className={`mat-wt-group-head ${group.meta.toneClass}`}>
                    <div className="mat-wt-group-title">
                      <span className={`mat-wt-badge ${group.meta.toneClass}`}>
                        {group.meta.code}
                      </span>
                      <div>
                        <strong>{group.meta.label}</strong>
                        <small>{group.meta.description}</small>
                      </div>
                    </div>
                    <div className="mat-wt-group-stats">
                      <span className="mat-wt-stat">
                        {group.items.length} รายการ BOM
                      </span>
                    </div>
                  </div>

                  <div className="mat-table-wrap">
                    <table className="mat-table bom-table">
                      <thead>
                        <tr>
                          <th>วัสดุ / สเปก / BOM</th>
                          <th>ต้องใช้ตาม BOM</th>
                          <th>คลังยืนยันจัดสรร</th>
                          <th>รอตรวจสอบ</th>
                          <th>ขนส่ง / ตรวจรับ</th>
                          <th>ต้องผลิตเพิ่ม</th>
                          <th>สถานะ / ดำเนินการ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((r) => (
                          <React.Fragment key={r.key}>
                            <tr>
                              <td>
                                <div className="mat-name">
                                  <span className="mat-cube">
                                    <Package className="w-5 h-5" />
                                  </span>
                                  <div>
                                    <strong>{r.itemName}</strong>
                                    <small>
                                      {r.itemCode} · {r.projectCode} ·{" "}
                                      {r.projectName}
                                    </small>
                                    <small>
                                      {r.spec || "ยังไม่ระบุสเปก / ขนาด"}
                                    </small>
                                    <span className="mat-bom-link">
                                      {r.drawingId} · Rev.{r.drawingRev}{" "}
                                      {r.drawingApproved
                                        ? "อนุมัติแล้ว"
                                        : "ยังไม่ผูก BOM อนุมัติ"}
                                    </span>
                                  </div>
                                </div>
                              </td>

                              <td>
                                <b className="mat-quantity">
                                  {r.drawingApproved
                                    ? formatNumber(r.required)
                                    : "—"}
                                </b>
                                <small>
                                  {r.unit} · ต้องใช้{" "}
                                  {r.requiredDate
                                    ? new Date(
                                        r.requiredDate
                                      ).toLocaleDateString("th-TH", {
                                        day: "numeric",
                                        month: "short",
                                        year: "2-digit",
                                      })
                                    : "ตามแผนงาน"}
                                </small>
                                <small>
                                  ขอแล้ว {formatNumber(r.requested)} / ยังไม่ขอ{" "}
                                  {formatNumber(r.unrequested)}
                                </small>
                              </td>

                              <td>
                                <b className="mat-quantity green">
                                  {formatNumber(r.allocated)}
                                </b>
                                <small>
                                  {r.unit} · {Math.round(r.coverage)}% ของ BOM
                                </small>
                                <div className="mat-progress">
                                  <i
                                    style={{
                                      width: `${Math.min(100, r.coverage)}%`,
                                    }}
                                  />
                                </div>
                                <small>
                                  เหลือจัดเที่ยว{" "}
                                  {formatNumber(
                                    Math.max(0, r.allocated - r.assigned)
                                  )}
                                </small>
                              </td>

                              <td>
                                <b className="mat-quantity purple">
                                  {formatNumber(r.pending)}
                                </b>
                                <small>{r.unit} · รวมส่วนยังไม่สร้างคำขอ</small>
                              </td>

                              <td>
                                <b className="mat-quantity">
                                  {formatNumber(r.shipped)}
                                </b>
                                <small>{r.unit} ออกจากต้นทางแล้ว</small>
                                <small>
                                  จัดเที่ยว {formatNumber(r.assigned)} · รับดี{" "}
                                  {formatNumber(r.received)}
                                </small>
                                {r.damaged + r.missing > 0 && (
                                  <small className="text-red-600 font-semibold">
                                    เสียหาย {formatNumber(r.damaged)} / ขาด{" "}
                                    {formatNumber(r.missing)}
                                  </small>
                                )}
                              </td>

                              <td>
                                <b
                                  className={`mat-quantity ${
                                    r.toOrder > 0 ? "red" : ""
                                  }`}
                                >
                                  {formatNumber(r.toOrder)}
                                </b>
                                <small>{r.unit} ยังไม่สั่ง</small>
                                <small>
                                  สั่งแล้ว {formatNumber(r.ordered)} · กำลังผลิต{" "}
                                  {formatNumber(r.producing)}
                                </small>
                                <small>
                                  โรงงานพร้อม {formatNumber(r.factoryReady)}
                                </small>
                              </td>

                              <td>
                                <div className="mat-tags">
                                  {r.flags.includes("stocked") && (
                                    <span className="mat-tag green">
                                      มีของครบตาม BOM
                                    </span>
                                  )}
                                  {r.flags.includes("pending") && (
                                    <span className="mat-tag purple">
                                      รอตรวจสอบคลัง
                                    </span>
                                  )}
                                  {r.flags.includes("shipped") && (
                                    <span className="mat-tag">ขนส่งแล้ว</span>
                                  )}
                                  {r.flags.includes("shortage") && (
                                    <span className="mat-tag red">
                                      ต้องสั่งผลิต
                                    </span>
                                  )}
                                  {r.flags.includes("ordered") && (
                                    <span className="mat-tag orange">
                                      มีใบสั่งผลิต
                                    </span>
                                  )}
                                </div>
                                <div className="mat-actions">
                                  {r.toOrder > 0 && (
                                    <Link
                                      href={`/production?projectId=${r.projectId}`}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2f80ed] text-white text-[11px] font-semibold hover:bg-[#206cd4]"
                                    >
                                      <Plus className="w-3 h-3" />
                                      ออกใบสั่งผลิต {formatNumber(r.toOrder)}{" "}
                                      {r.unit}
                                    </Link>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {r.summaries.length > 0 && (
                              <tr className="mat-detail-row">
                                <td colSpan={7}>
                                  <details>
                                    <summary>
                                      รายละเอียดคลัง คำขอวัสดุ ใบสั่งผลิต
                                      และเที่ยวขนส่ง ({r.summaries.length} คำขอ)
                                    </summary>
                                    <div className="mat-detail-body">
                                      {r.summaries.map((s, idx) => (
                                        <section
                                          key={idx}
                                          className="mat-request"
                                        >
                                          <div className="mat-request-head">
                                            <div>
                                              <b>
                                                {s.requestId} · {r.itemName}
                                              </b>
                                              <small>
                                                {s.packageName || "ชุดงานหลัก"}{" "}
                                                · ต้องใช้{" "}
                                                {s.requiredDate || "ตามแผนงาน"}{" "}
                                                · {s.createdBy || "ผู้ขอ"}
                                              </small>
                                            </div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <Link
                                                href={`/projects/${r.projectId}/documents/print/material-request?refId=${encodeURIComponent(s.requestId)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8] text-[11px] font-semibold hover:bg-[#dbeafe]"
                                              >
                                                <Printer className="w-3 h-3" />
                                                พิมพ์ MR
                                              </Link>
                                              <Link
                                                href={`/projects/${r.projectId}/documents/print/warehouse-confirm?refId=${encodeURIComponent(s.requestId)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#d8e2ef] bg-white text-[#334155] text-[11px] font-semibold hover:bg-[#f8fafc]"
                                              >
                                                <Printer className="w-3 h-3" />
                                                ใบยืนยันคลัง
                                              </Link>
                                              <span className="mat-tag">
                                                {s.status === "approved"
                                                  ? "อนุมัติแล้ว"
                                                  : s.status === "confirmed"
                                                  ? "ยืนยันแล้ว"
                                                  : s.status}
                                              </span>
                                            </div>
                                          </div>

                                          <dl className="mat-request-fields">
                                            <div>
                                              <dt>จำนวนขอ</dt>
                                              <dd>
                                                {formatNumber(s.qty)} {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>คลังจัดสรร</dt>
                                              <dd>
                                                {formatNumber(s.allocated)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>ส่วนขาดยืนยัน</dt>
                                              <dd>
                                                {formatNumber(s.shortage)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>ยังไม่ออกใบสั่งผลิต</dt>
                                              <dd>
                                                {formatNumber(s.toOrder)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>จัดเที่ยวแล้ว</dt>
                                              <dd>
                                                {formatNumber(s.assigned)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>ออกจากต้นทางแล้ว</dt>
                                              <dd>
                                                {formatNumber(s.shipped)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>รับดี / เสียหาย / ขาด</dt>
                                              <dd>
                                                {formatNumber(s.received)} /{" "}
                                                {formatNumber(s.damaged)} /{" "}
                                                {formatNumber(s.missing)}{" "}
                                                {s.unit}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>คลัง / ตำแหน่งจัดเก็บ</dt>
                                              <dd>
                                                {[
                                                  s.warehouseName,
                                                  s.storageLocation,
                                                ]
                                                  .filter(Boolean)
                                                  .join(" • ") || "คลังกลาง PCC"}
                                              </dd>
                                            </div>
                                            <div>
                                              <dt>เลขยืนยันคลัง</dt>
                                              <dd>
                                                {s.externalRef || "รอผลยืนยัน"}
                                              </dd>
                                            </div>
                                          </dl>

                                          {s.orders.length > 0 && (
                                            <div className="mt-3 pt-3 border-t border-[#e2eaf5]">
                                              <b className="text-xs text-[#0c2340] flex items-center gap-1.5 mb-2">
                                                <Factory className="w-3.5 h-3.5 text-[#2f80ed]" />
                                                ใบสั่งผลิตที่เชื่อมกับคำขอนี้
                                              </b>
                                              <div className="space-y-1.5">
                                                {s.orders.map((o) => (
                                                  <div
                                                    key={o.id}
                                                    className="flex items-center justify-between p-2 bg-[#f8fbff] rounded border border-[#e5edf8] text-xs"
                                                  >
                                                    <div>
                                                      <strong className="text-[#0c2340]">
                                                        {o.id}
                                                      </strong>
                                                      <span className="text-[#627d98] ml-2">
                                                        {formatNumber(o.qty)}{" "}
                                                        {s.unit} · ต้องพร้อม{" "}
                                                        {o.readyDate ||
                                                          "ตามกำหนด"}{" "}
                                                        ·{" "}
                                                        {o.factory ||
                                                          "โรงงานพรีคาสท์ PCC"}
                                                      </span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                      <Link
                                                        href={`/projects/${r.projectId}/documents/print/production-order?refId=${encodeURIComponent(o.id)}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#bfdbfe] bg-white text-[#1d4ed8] text-[11px] font-semibold hover:bg-[#eff6ff]"
                                                      >
                                                        <Printer className="w-3 h-3" />
                                                        พิมพ์ PRD
                                                      </Link>
                                                      <span className="mat-tag orange">
                                                        {o.status === "producing"
                                                          ? "กำลังผลิต"
                                                          : o.status === "ready"
                                                          ? "พร้อมส่ง"
                                                          : "รอผลิต"}
                                                      </span>
                                                    </div>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          )}
                                        </section>
                                      ))}
                                    </div>
                                  </details>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-[#627d98]">
              ไม่พบรายการวัสดุตามตัวกรองที่เลือก
            </div>
          )}

          <div className="mat-footer">
            <span>
              รอตรวจสอบไม่ถือเป็นส่วนขาด · รายการหนึ่งมีได้หลายสถานะ ·
              ใบสั่งผลิตหักใบสั่งเดิมที่ยังไม่ยกเลิก
            </span>
            <span>ข้อมูลโครงการตามสิทธิ์ของผู้ใช้</span>
          </div>
        </div>
      )}

      {/* 6. Workflow Guide */}
      <div className="mat-guide">
        <b>
          <Layers className="w-4 h-4 text-[#2f80ed]" />
          ขั้นตอนดำเนินการบริหารวัสดุและคลัง
        </b>
        <ol>
          <li>
            <b>ตรวจคงเหลือคลัง</b>
            <span>เทียบพร้อมจ่าย + Safety Stock</span>
          </li>
          <li>
            <b>เทียบความต้องการใช้</b>
            <span>รวมยอด BOM ที่อนุมัติแล้ว</span>
          </li>
          <li>
            <b>วางแผนผลิตเพิ่ม</b>
            <span>ออกใบสั่งผลิตส่วนขาด + Safety</span>
          </li>
          <li>
            <b>เบิกจ่าย / จองวัสดุ</b>
            <span>ติดตามประวัติรับเข้า-จ่ายออก</span>
          </li>
          <li>
            <b>จัดเที่ยว / ตรวจรับ</b>
            <span>ติดตามรับดีและส่วนต่างหน้างาน</span>
          </li>
        </ol>
      </div>
    </div>
  );
}
