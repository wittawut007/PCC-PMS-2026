"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Factory,
  CheckCircle2,
  Package,
  Plus,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  FileText,
  Clock,
  ExternalLink,
  Truck,
  Search,
  Printer,
  X,
  Loader2,
  Calendar,
  Flame,
} from "lucide-react";
import { WaveKpiCard } from "@/components/common/WaveKpiCard";
import {
  ProjectStatusDonut,
  SegmentedProportionBar,
} from "@/components/dashboard/InfographicCharts";
import {
  createProductionOrderAction,
  updateProductionOrderStatusAction,
  type ProductionOverviewData,
  type ProductionOrderRow,
  type ScheduleHealthStatus,
  type ShortageQueueItem,
} from "@/app/actions/production";
import "./production-dashboard.css";

interface ProductionDashboardProps {
  data: ProductionOverviewData;
}

const WORK_TYPE_BADGE: Record<string, { label: string; cls: string }> = {
  F: { label: "เสารั้ว (F)", cls: "bg-[#F3E8FF] text-[#6B21A8]" },
  RW: { label: "กำแพงกันดิน (RW)", cls: "bg-[#EAF7F0] text-[#04814F]" },
  RWF: { label: "กำแพง+รั้ว (RWF)", cls: "bg-[#EAF3FF] text-[#075DD8]" },
  PT: { label: "โพสเทนชั่น (PT)", cls: "bg-[#FFF3E4] text-[#B45309]" },
};

const ORDER_STATUS_META: Record<
  ProductionOrderRow["status"],
  { label: string; cls: string }
> = {
  PENDING: { label: "รอยืนยัน", cls: "bg-[#FFF7EB] text-[#B45309] border border-[#FDE3B8]" },
  PRODUCING: { label: "กำลังผลิต", cls: "bg-[#EAF3FF] text-[#075DD8] border border-[#CFE2FF]" },
  READY: { label: "พร้อมส่ง", cls: "bg-[#EAF7F0] text-[#04814F] border border-[#C6F0DD]" },
  CANCELLED: { label: "ยกเลิก", cls: "bg-[#F1F5F9] text-[#64748B] border border-[#E2E8F0]" },
};

const SCHEDULE_BADGE: Record<ScheduleHealthStatus, string> = {
  on_track: "bg-[#EAF7F0] text-[#04814F]",
  at_risk: "bg-[#FFF3E4] text-[#B45309]",
  delayed: "bg-[#FFEDEF] text-[#D52437]",
  unscheduled: "bg-[#F1F5F9] text-[#64748B]",
};

export function ProductionDashboard({ data }: ProductionDashboardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const statusFormRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<"orders" | "shortages">("orders");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [riskFilter, setRiskFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [hoveredSchedIdx, setHoveredSchedIdx] = useState<number | null>(null);

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    data.orders[0]?.id || ""
  );

  // Sync selectedOrderId if data.orders changes (e.g. after switching project or creating order)
  useEffect(() => {
    if (data.orders.length === 0) {
      setSelectedOrderId("");
      return;
    }
    if (!data.orders.some((o) => o.id === selectedOrderId)) {
      setSelectedOrderId(data.orders[0].id);
    }
  }, [data.orders, selectedOrderId]);

  const selectedOrder = useMemo(
    () => data.orders.find((o) => o.id === selectedOrderId) || data.orders[0] || null,
    [data.orders, selectedOrderId]
  );

  // Status Update Form State (bound to selectedOrder)
  const [editStatus, setEditStatus] = useState<ProductionOrderRow["status"]>("PENDING");
  const [editReadyDate, setEditReadyDate] = useState<string>("");
  const [editPriority, setEditPriority] = useState<"normal" | "urgent">("normal");
  const [editFactory, setEditFactory] = useState<string>("");
  const [editNote, setEditNote] = useState<string>("");
  const [updateMsg, setUpdateMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!selectedOrder) return;
    setEditStatus(selectedOrder.status);
    setEditReadyDate(selectedOrder.readyDateIso || "");
    setEditPriority(selectedOrder.priority);
    setEditFactory(selectedOrder.factory);
    setEditNote("");
    setUpdateMsg(null);
  }, [selectedOrder?.id]);

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createProjectId, setCreateProjectId] = useState<string>(
    data.scope !== "all" ? data.scope : data.allProjects[0]?.id || ""
  );
  const [createBomItemId, setCreateBomItemId] = useState<string>("");
  const [createItemCode, setCreateItemCode] = useState<string>("");
  const [createItemName, setCreateItemName] = useState<string>("");
  const [createSpec, setCreateSpec] = useState<string>("");
  const [createQty, setCreateQty] = useState<string>("10");
  const [createUnit, setCreateUnit] = useState<string>("แผ่น");
  const [createFactory, setCreateFactory] = useState<string>("โรงงานพรีคาสท์ PCC");
  const [createPriority, setCreatePriority] = useState<"normal" | "urgent">("normal");
  const [createReadyDate, setCreateReadyDate] = useState<string>("");
  const [createNotes, setCreateNotes] = useState<string>("");
  const [createError, setCreateError] = useState<string>("");

  // Print Modal State
  const [printOrder, setPrintOrder] = useState<ProductionOrderRow | null>(null);

  const handleScopeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "all") {
      router.push("/production");
    } else {
      router.push(`/production?projectId=${val}`);
    }
  };

  const openCreateFromShortage = (item: ShortageQueueItem) => {
    setCreateProjectId(item.projectId);
    setCreateBomItemId(item.bomItemId);
    setCreateItemCode(item.itemCode);
    setCreateItemName(item.itemName);
    setCreateSpec(item.spec || "");
    setCreateQty(String(item.gapQty));
    setCreateUnit(item.unit);
    setCreateFactory(item.factoryName);
    setCreatePriority(item.urgency === "delayed" ? "urgent" : "normal");
    setCreateReadyDate(item.requiredDateIso || "");
    setCreateNotes(`เปิดคำขอผลิตจากยอดขาด BOM (${item.drawingRef})`);
    setCreateError("");
    setShowCreateModal(true);
  };

  const openBlankCreateModal = () => {
    const defaultProjId =
      data.scope !== "all" ? data.scope : data.allProjects[0]?.id || "";
    const firstBom = data.bomOptionsByProject[defaultProjId]?.[0];
    setCreateProjectId(defaultProjId);
    if (firstBom) {
      setCreateBomItemId(firstBom.bomItemId);
      setCreateItemCode(firstBom.itemCode);
      setCreateItemName(firstBom.itemName);
      setCreateSpec(firstBom.spec || "");
      setCreateQty(String(firstBom.remainingGap > 0 ? firstBom.remainingGap : 10));
      setCreateUnit(firstBom.unit);
      setCreateFactory(firstBom.factoryName);
      setCreateReadyDate(firstBom.requiredDateIso || "");
    } else {
      setCreateBomItemId("CUSTOM");
      setCreateItemCode("");
      setCreateItemName("");
      setCreateSpec("");
      setCreateQty("10");
      setCreateUnit("แผ่น");
      setCreateFactory("โรงงานพรีคาสท์ PCC");
      setCreateReadyDate("");
    }
    setCreatePriority("normal");
    setCreateNotes("");
    setCreateError("");
    setShowCreateModal(true);
  };

  const handleBomPickChange = (bomId: string) => {
    setCreateBomItemId(bomId);
    if (bomId === "CUSTOM") return;
    const found = (data.bomOptionsByProject[createProjectId] || []).find(
      (b) => b.bomItemId === bomId
    );
    if (found) {
      setCreateItemCode(found.itemCode);
      setCreateItemName(found.itemName);
      setCreateSpec(found.spec || "");
      setCreateQty(String(found.remainingGap > 0 ? found.remainingGap : 10));
      setCreateUnit(found.unit);
      setCreateFactory(found.factoryName);
      setCreateReadyDate(found.requiredDateIso || "");
    }
  };

  const handleCreateProjectChange = (projId: string) => {
    setCreateProjectId(projId);
    const firstBom = data.bomOptionsByProject[projId]?.[0];
    if (firstBom) {
      setCreateBomItemId(firstBom.bomItemId);
      setCreateItemCode(firstBom.itemCode);
      setCreateItemName(firstBom.itemName);
      setCreateSpec(firstBom.spec || "");
      setCreateQty(String(firstBom.remainingGap > 0 ? firstBom.remainingGap : 10));
      setCreateUnit(firstBom.unit);
      setCreateFactory(firstBom.factoryName);
      setCreateReadyDate(firstBom.requiredDateIso || "");
    } else {
      setCreateBomItemId("CUSTOM");
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    const qtyNum = Number(createQty);
    if (!createProjectId || !createItemName.trim() || !(qtyNum > 0)) {
      setCreateError("กรุณาระบุโครงการ ชื่อรายการ และจำนวนมากกว่า 0");
      return;
    }
    startTransition(async () => {
      const res = await createProductionOrderAction({
        projectId: createProjectId,
        bomItemId:
          createBomItemId && createBomItemId !== "CUSTOM"
            ? createBomItemId
            : null,
        itemCode: createItemCode || "CUSTOM",
        itemName: createItemName,
        spec: createSpec || null,
        quantity: qtyNum,
        unit: createUnit || "ชิ้น",
        factory: createFactory,
        priority: createPriority,
        readyDate: createReadyDate || null,
        notes: createNotes || null,
      });
      if (!res.success) {
        setCreateError(res.error || "บันทึกคำขอผลิตไม่สำเร็จ");
        return;
      }
      setShowCreateModal(false);
      if (res.orderId) setSelectedOrderId(res.orderId);
      setActiveTab("orders");
      router.refresh();
    });
  };

  const handleUpdateOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdateMsg(null);
    startTransition(async () => {
      const res = await updateProductionOrderStatusAction({
        orderId: selectedOrder.id,
        status: editStatus,
        readyDate: editReadyDate || null,
        priority: editPriority,
        factory: editFactory,
        note: editNote,
      });
      if (!res.success) {
        setUpdateMsg({
          ok: false,
          text: res.error || "บันทึกสถานะไม่สำเร็จ",
        });
        return;
      }
      setEditNote("");
      setUpdateMsg({
        ok: true,
        text: `บันทึกสถานะ ${selectedOrder.orderNo} เรียบร้อยแล้ว`,
      });
      router.refresh();
    });
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (riskFilter !== "all" && o.scheduleStatus !== riskFilter) return false;
      if (q) {
        const hay = `${o.orderNo} ${o.projectCode} ${o.projectName} ${o.itemCode} ${o.itemName} ${o.factory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.orders, statusFilter, riskFilter, searchQuery]);

  const filteredShortages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.shortages;
    return data.shortages.filter((s) =>
      `${s.projectCode} ${s.projectName} ${s.itemCode} ${s.itemName} ${s.drawingRef}`
        .toLowerCase()
        .includes(q)
    );
  }, [data.shortages, searchQuery]);

  const currentProjectObj =
    data.scope !== "all"
      ? data.allProjects.find((p) => p.id === data.scope) || null
      : null;

  const schedTotal =
    data.scheduleHealth.onTrack +
    data.scheduleHealth.atRisk +
    data.scheduleHealth.delayed +
    data.scheduleHealth.unscheduled;

  const schedRows = [
    {
      key: "on_track",
      label: "ทันแผน / พร้อมส่ง",
      count: data.scheduleHealth.onTrack,
      color: "#16B77B",
    },
    {
      key: "at_risk",
      label: "เสี่ยงล่าช้า / รอยืนยัน",
      count: data.scheduleHealth.atRisk,
      color: "#F7A63C",
    },
    {
      key: "delayed",
      label: "ช้ากว่าแผนงาน",
      count: data.scheduleHealth.delayed,
      color: "#F34B63",
    },
    {
      key: "unscheduled",
      label: "ยังไม่ระบุวันแผน",
      count: data.scheduleHealth.unscheduled,
      color: "#94A3B8",
    },
  ];

  const bomOptionsForCreateProject = data.bomOptionsByProject[createProjectId] || [];

  return (
    <div className="space-y-5">
      {/* 1. Top Header & Project Scope Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-extrabold text-[#0F2B5C] tracking-tight">
              ติดตามการผลิต
            </h1>
            {currentProjectObj ? (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  WORK_TYPE_BADGE[currentProjectObj.workType]?.cls ||
                  "bg-[#EAF3FF] text-[#075DD8]"
                }`}
              >
                {currentProjectObj.code} · {currentProjectObj.name}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF3FF] text-[#075DD8]">
                ทุกโครงการ (ภาพรวมโรงงาน · {data.allProjects.length} โครงการ)
              </span>
            )}
          </div>
          <p className="text-xs text-[#64748B] mt-1">
            เชื่อมโยงยอดขาด BOM จากคลังวัสดุ กำหนดพร้อมส่งโรงงาน เทียบวันเริ่มติดตั้งตามแผนงาน และส่งต่อจัดเที่ยวขนส่ง
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="relative">
            <select
              aria-label="เลือกขอบเขตโครงการ"
              value={data.scope}
              onChange={handleScopeChange}
              className="appearance-none bg-white border border-[#D5E2F4] text-xs font-semibold text-[#0F2B5C] rounded-xl py-2 pl-3 pr-8 hover:border-[#075DD8] focus:outline-none focus:ring-1 focus:ring-[#075DD8] shadow-2xs cursor-pointer"
            >
              <option value="all">ทุกโครงการ (ภาพรวมโรงงาน)</option>
              {data.allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} ({p.workType})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={openBlankCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#075DD8] hover:bg-[#054BB2] text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            เปิดคำขอผลิตใหม่
          </button>

          <Link
            href={
              data.scope !== "all"
                ? `/materials?projectId=${data.scope}`
                : "/materials"
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D5E2F4] bg-white text-xs font-semibold text-[#075DD8] hover:bg-[#F3F7FD] transition-all"
          >
            คลังวัสดุ
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 2. Row 1: 4 Real Wave KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <WaveKpiCard
          label="ยอดขาดรอเปิดผลิต"
          value={data.kpis.shortageCount}
          unit="รายการ"
          subtitle={data.kpis.shortageUnitsText}
          tone="blue"
          icon={<Package className="w-5 h-5" />}
        />

        <WaveKpiCard
          label="กำลังผลิต / รอยืนยัน"
          value={data.kpis.inProgressOrdersCount}
          unit="คำขอ"
          subtitle={`รอยืนยัน ${data.kpis.pendingCount} · กำลังผลิต ${data.kpis.producingCount}`}
          tone="purple"
          icon={<Factory className="w-5 h-5" />}
        />

        <WaveKpiCard
          label="พร้อมส่งจากโรงงาน"
          value={data.kpis.readyOrdersCount}
          unit="คำขอ"
          subtitle={`รอจัดเที่ยวรถ ${data.kpis.readyAwaitingTripCount} รายการ`}
          tone="green"
          icon={<CheckCircle2 className="w-5 h-5" />}
        />

        <WaveKpiCard
          label="เสี่ยงล่าช้า / เกินแผน"
          value={data.kpis.riskDelayedCount}
          unit="รายการ"
          subtitle={`ช้ากว่าแผน ${data.kpis.delayedCount} · เสี่ยง ${data.kpis.atRiskCount}`}
          tone="red"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
      </div>

      {/* 3. Row 2: 2 Infographic Analytics Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card 1: Supply Coverage & 5-Step Pipeline */}
        <section className="lg:col-span-7 bg-white border border-[#E0E9F5] rounded-[13px] p-4 flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Factory className="w-4 h-4 text-[#5B79A6]" />
              <h2 className="text-[14px] font-bold text-[#0F2B5C]">
                ความครอบคลุมตาม BOM & สายพานผลิต (Pipeline)
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#64748B]">
              ทั้งหมด {data.supplyCoverage.totalBomItems} รายการ BOM
            </span>
          </div>

          <div className="space-y-2">
            <SegmentedProportionBar
              segments={[
                {
                  key: "wh",
                  label: "พร้อมจากคลัง",
                  value: data.supplyCoverage.coveredByWarehouse,
                  color: "#16B77B",
                },
                {
                  key: "prod",
                  label: "อยู่ระหว่างผลิต",
                  value: data.supplyCoverage.coveredByProduction,
                  color: "#8F73EB",
                },
                {
                  key: "short",
                  label: "ยังขาดรอเปิดผลิต",
                  value: data.supplyCoverage.stillShortage,
                  color: "#F7A63C",
                },
              ]}
            />
            <div className="flex items-center gap-4 flex-wrap text-[11px] text-[#334E78]">
              <span className="inline-flex items-center gap-1.5">
                <i className="w-2 h-2 rounded-full bg-[#16B77B] inline-block" />
                พร้อมจากคลัง <b>{data.supplyCoverage.coveredByWarehouse}</b>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="w-2 h-2 rounded-full bg-[#8F73EB] inline-block" />
                ครอบคลุมด้วยคำขอผลิต <b>{data.supplyCoverage.coveredByProduction}</b>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="w-2 h-2 rounded-full bg-[#F7A63C] inline-block" />
                ยังขาดรอเปิดผลิต <b>{data.supplyCoverage.stillShortage}</b>
              </span>
            </div>
          </div>

          <div className="prod-pipeline">
            <button
              type="button"
              onClick={() => setActiveTab("shortages")}
              className="prod-pipe-step orange hover:brightness-95 transition cursor-pointer"
            >
              <small>ยอดขาด BOM</small>
              <b>{data.pipeline.shortageItems}</b>
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 self-center hidden sm:block" />
            <button
              type="button"
              onClick={() => {
                setActiveTab("orders");
                setStatusFilter("PENDING");
              }}
              className="prod-pipe-step hover:brightness-95 transition cursor-pointer"
            >
              <small>รอยืนยัน</small>
              <b>{data.pipeline.pendingOrders}</b>
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 self-center hidden sm:block" />
            <button
              type="button"
              onClick={() => {
                setActiveTab("orders");
                setStatusFilter("PRODUCING");
              }}
              className="prod-pipe-step purple hover:brightness-95 transition cursor-pointer"
            >
              <small>กำลังผลิต</small>
              <b>{data.pipeline.producingOrders}</b>
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 self-center hidden sm:block" />
            <button
              type="button"
              onClick={() => {
                setActiveTab("orders");
                setStatusFilter("READY");
              }}
              className="prod-pipe-step green hover:brightness-95 transition cursor-pointer"
            >
              <small>พร้อมส่ง</small>
              <b>{data.pipeline.readyOrders}</b>
            </button>
            <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 self-center hidden sm:block" />
            <Link
              href={
                data.scope !== "all"
                  ? `/transport?projectId=${data.scope}`
                  : "/transport"
              }
              className="prod-pipe-step blue hover:brightness-95 transition"
            >
              <small>จัดรถขนส่ง</small>
              <b>{data.pipeline.linkedTrips}</b>
            </Link>
          </div>
        </section>

        {/* Card 2: Schedule Health Donut */}
        <section className="lg:col-span-5 bg-white border border-[#E0E9F5] rounded-[13px] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#5B79A6]" />
              <h2 className="text-[14px] font-bold text-[#0F2B5C]">
                สถานะเทียบแผนงานติดตั้ง (Schedule Health)
              </h2>
            </div>
            <Link
              href={
                data.scope !== "all"
                  ? `/planning?projectId=${data.scope}`
                  : "/planning"
              }
              className="text-[11px] font-semibold text-[#075DD8] hover:underline whitespace-nowrap"
            >
              ดูแผนงาน →
            </Link>
          </div>

          <div className="flex items-center gap-4">
            <ProjectStatusDonut
              total={schedTotal}
              segments={schedRows}
              centerLabel="คำขอผลิต"
              hoveredIndex={hoveredSchedIdx}
              onHover={setHoveredSchedIdx}
            />

            <div className="flex-1 min-w-0 flex flex-col gap-2">
              {schedRows.map((r, idx) => {
                const pct = schedTotal > 0 ? Math.round((r.count / schedTotal) * 100) : 0;
                const isActive = hoveredSchedIdx === idx;
                return (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => {
                      setActiveTab("orders");
                      setRiskFilter((prev) => (prev === r.key ? "all" : r.key));
                    }}
                    onMouseEnter={() => setHoveredSchedIdx(idx)}
                    onMouseLeave={() => setHoveredSchedIdx(null)}
                    className={`text-left px-1.5 py-1 rounded-md transition-colors cursor-pointer ${
                      isActive || riskFilter === r.key ? "bg-[#F3F7FD]" : ""
                    }`}
                  >
                    <div className="grid grid-cols-[7px_1fr_auto_auto] gap-1.5 items-center text-[11.5px]">
                      <i
                        className="w-[7px] h-[7px] rounded-full block"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="text-[#334E78] font-medium truncate">
                        {r.label}
                      </span>
                      <b className="text-[#0F2B5C] font-bold tabular-nums">
                        {r.count}
                      </b>
                      <small className="text-[10.5px] text-[#64748B] tabular-nums min-w-[30px] text-right">
                        ({pct}%)
                      </small>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-[#EDF2FA] overflow-hidden">
                      <span
                        className="block h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: r.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {data.scheduleHealth.criticalLabel ? (
            <button
              type="button"
              onClick={() => {
                if (data.scheduleHealth.criticalOrderId) {
                  setActiveTab("orders");
                  setSelectedOrderId(data.scheduleHealth.criticalOrderId);
                }
              }}
              className="w-full text-left flex items-center gap-2 rounded-lg bg-[#FFF5F6] hover:bg-[#FFECEE] border border-[#FECDD3] px-3 py-1.5 text-[11px] text-[#BE123C] transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-medium">
                เร่งด่วน: <b>{data.scheduleHealth.criticalLabel}</b>
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-lg bg-[#EEFBF5] border border-[#C6F0DD] px-3 py-1.5 text-[11px] text-[#04814F] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>คำขอผลิตทั้งหมดสอดคล้องกับแผนงานติดตั้ง</span>
            </div>
          )}
        </section>
      </div>

      {/* 4. Row 3: Main 2-Tab Workspace (Orders & BOM Shortage Queue) */}
      <section className="bg-white rounded-[13px] border border-[#E0E9F5] overflow-hidden">
        {/* Tabs + Filter Toolbar */}
        <div className="px-5 pt-3 pb-3 border-b border-[#E4EAF4] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("orders")}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "orders"
                  ? "bg-[#EAF3FF] text-[#075DD8] border border-[#CFE2FF]"
                  : "text-[#596780] hover:bg-[#F8FAFD]"
              }`}
            >
              <Factory className="w-3.5 h-3.5" />
              คำขอผลิตที่กำลังติดตาม
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white border border-[#DCE6F5] text-[#0F2B5C] tabular-nums">
                {data.orders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("shortages")}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === "shortages"
                  ? "bg-[#FFF7EB] text-[#B45309] border border-[#FDE3B8]"
                  : "text-[#596780] hover:bg-[#F8FAFD]"
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              คิวยอดขาดจาก BOM รอเปิดผลิต
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                  data.shortages.length > 0
                    ? "bg-[#F34B63] text-white"
                    : "bg-white border border-[#DCE6F5] text-[#0F2B5C]"
                }`}
              >
                {data.shortages.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeTab === "orders" && (
              <div className="inline-flex rounded-lg bg-[#F4F7FC] p-0.5 border border-[#E0E9F5]">
                {[
                  { key: "all", label: "ทั้งหมด" },
                  { key: "PENDING", label: "รอยืนยัน" },
                  { key: "PRODUCING", label: "กำลังผลิต" },
                  { key: "READY", label: "พร้อมส่ง" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setStatusFilter(opt.key)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      statusFilter === opt.key
                        ? "bg-white text-[#075DD8] shadow-2xs"
                        : "text-[#64748B] hover:text-[#0F2B5C]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === "orders" && riskFilter !== "all" && (
              <button
                type="button"
                onClick={() => setRiskFilter("all")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#CFE2FF] text-[11px] font-semibold text-[#075DD8] cursor-pointer"
              >
                ตัวกรองแผนงาน: {schedRows.find((r) => r.key === riskFilter)?.label}
                <X className="w-3 h-3" />
              </button>
            )}

            <div className="relative min-w-[210px]">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเลขคำขอ, ชิ้นงาน, โครงการ..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#DCE6F5] text-xs text-[#0F2B5C] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#075DD8]"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: Production Orders Table */}
        {activeTab === "orders" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFD] border-b border-[#E4EAF4] text-[#596780] font-semibold text-[11px]">
                  <th className="py-3 px-4">เลขคำขอ / โครงการ</th>
                  <th className="py-3 px-4">ชิ้นงาน / ไลน์ผลิต</th>
                  <th className="py-3 px-4 text-right">จำนวน</th>
                  <th className="py-3 px-4">วันต้องใช้ตามแผน</th>
                  <th className="py-3 px-4">กำหนดพร้อม & เทียบแผน</th>
                  <th className="py-3 px-4 text-center">สถานะผลิต</th>
                  <th className="py-3 px-4">ขนส่ง</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4FA]">
                {filteredOrders.map((order) => {
                  const isSelected = selectedOrder?.id === order.id;
                  const statusMeta =
                    ORDER_STATUS_META[order.status] || ORDER_STATUS_META.PENDING;
                  const wt = WORK_TYPE_BADGE[order.workType];
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-[#F0F6FF]" : "hover:bg-[#F9FBFE]"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#075DD8]">
                            {order.orderNo}
                          </span>
                          {order.priority === "urgent" && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFEDEF] text-[#D52437] text-[10px] font-bold">
                              <Flame className="w-2.5 h-2.5" />
                              ด่วน
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] font-semibold text-[#0F2B5C] truncate max-w-[190px]">
                            {order.projectCode} · {order.projectName}
                          </span>
                          {wt && (
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9.5px] font-semibold ${wt.cls}`}
                            >
                              {order.workType}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F2B5C]">
                          {order.itemName}
                        </div>
                        <div className="text-[10.5px] text-[#64748B]">
                          {order.itemCode} · {order.factory}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-[#0F2B5C] tabular-nums whitespace-nowrap">
                        {order.quantity.toLocaleString("th-TH")} {order.unit}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#0F2B5C]">
                          {order.requiredDateLabel}
                        </div>
                        <div className="text-[10px] text-[#64748B]">
                          {order.requiredSourceLabel}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#0F2B5C]">
                          {order.readyDateLabel}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            SCHEDULE_BADGE[order.scheduleStatus]
                          }`}
                        >
                          {order.scheduleDeltaLabel}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {order.linkedTripNo ? (
                          <Link
                            href={`/transport?projectId=${order.projectId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF3FF] text-[#075DD8] text-[10.5px] font-semibold hover:underline"
                          >
                            <Truck className="w-3 h-3" />
                            {order.linkedTripNo}
                          </Link>
                        ) : order.status === "READY" ? (
                          <Link
                            href={`/transport?projectId=${order.projectId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF7F0] text-[#04814F] border border-[#C6F0DD] text-[10.5px] font-bold hover:bg-[#DCF4E7]"
                          >
                            จัดรถ →
                          </Link>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8]">รอผลิตเสร็จ</span>
                        )}
                      </td>

                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(order.id);
                              statusFormRef.current?.scrollIntoView({
                                behavior: "smooth",
                                block: "nearest",
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg border border-[#DCE6F5] bg-white hover:bg-[#F3F7FD] text-[11px] font-semibold text-[#0F2B5C] cursor-pointer"
                          >
                            อัปเดต
                          </button>
                          <Link
                            href={`/projects/${order.projectId}/documents/print/production-order?refId=${encodeURIComponent(order.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="พิมพ์ใบคำขอผลิตมาตรฐาน (PDF)"
                            className="p-1.5 rounded-lg border border-[#DCE6F5] bg-white hover:bg-[#F3F7FD] text-[#075DD8] inline-flex items-center justify-center"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#64748B]">
                      ไม่พบคำขอผลิตตามเงื่อนไขที่เลือก
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Tab 2: BOM Shortage Queue */
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFD] border-b border-[#E4EAF4] text-[#596780] font-semibold text-[11px]">
                  <th className="py-3 px-4">โครงการ / แบบอ้างอิง</th>
                  <th className="py-3 px-4">รายการชิ้นงาน / สเปก</th>
                  <th className="py-3 px-4 text-right">ต้องใช้ / คลัง / สั่งผลิต</th>
                  <th className="py-3 px-4 text-right">ยอดขาดสุทธิ</th>
                  <th className="py-3 px-4">โรงงาน / Lead Time</th>
                  <th className="py-3 px-4">วันต้องใช้หน้างาน</th>
                  <th className="py-3 px-4 text-right">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F4FA]">
                {filteredShortages.map((item) => {
                  const wt = WORK_TYPE_BADGE[item.workType];
                  return (
                    <tr key={item.key} className="hover:bg-[#F9FBFE] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#0F2B5C]">
                            {item.projectCode}
                          </span>
                          {wt && (
                            <span
                              className={`px-1.5 py-0.2 rounded text-[9.5px] font-semibold ${wt.cls}`}
                            >
                              {item.workType}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#64748B] truncate max-w-[200px]">
                          {item.projectName} · {item.drawingRef}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#0F2B5C]">
                          {item.itemName}
                        </div>
                        <div className="text-[10.5px] text-[#64748B]">
                          {item.itemCode}
                          {item.spec ? ` · ${item.spec}` : ""}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap text-[#334E78]">
                        <div>
                          BOM <b>{item.neededQty.toLocaleString("th-TH")}</b> {item.unit}
                        </div>
                        <div className="text-[10.5px] text-[#64748B]">
                          คลัง {item.confirmedQty.toLocaleString("th-TH")} · ผลิต{" "}
                          {item.activeProdQty.toLocaleString("th-TH")}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFEDEF] text-[#D52437] font-extrabold tabular-nums">
                          ขาด {item.gapQty.toLocaleString("th-TH")} {item.unit}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F2B5C]">
                          {item.factoryName}
                        </div>
                        <div className="text-[10.5px] text-[#64748B]">
                          Lead Time {item.leadTimeDays} วัน · คลังกลางเหลือ{" "}
                          {item.availableStock.toLocaleString("th-TH")}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#0F2B5C]">
                          {item.requiredDateLabel}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            SCHEDULE_BADGE[item.urgency]
                          }`}
                        >
                          {item.daysUntilRequired === null
                            ? "ยังไม่ระบุแผน"
                            : item.daysUntilRequired < 0
                              ? `เลยกำหนด ${Math.abs(item.daysUntilRequired)} วัน`
                              : item.daysUntilRequired < item.leadTimeDays
                                ? `เร่งด่วน (เหลือ ${item.daysUntilRequired} วัน)`
                                : `อีก ${item.daysUntilRequired} วัน`}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openCreateFromShortage(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075DD8] hover:bg-[#054BB2] text-white text-[11px] font-bold shadow-2xs transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          เปิดคำขอผลิต
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {filteredShortages.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-[#04814F] font-semibold">
                      ไม่มียอดขาดรอเปิดคำขอผลิต — รายการตาม BOM ครอบคลุมครบแล้ว
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 5. Row 4: Selected Order Timeline + Real Status Update Form */}
      {selectedOrder && (
        <div
          ref={statusFormRef}
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          {/* Left: Selected Order Details & History */}
          <section className="lg:col-span-7 bg-white rounded-[13px] p-5 border border-[#E0E9F5] flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-[#EDF2FA]">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold text-[#0F2B5C]">
                      ประวัติและรายละเอียด · {selectedOrder.orderNo}
                    </h3>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-semibold ${
                        ORDER_STATUS_META[selectedOrder.status].cls
                      }`}
                    >
                      {ORDER_STATUS_META[selectedOrder.status].label}
                    </span>
                    {selectedOrder.priority === "urgent" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFEDEF] text-[#D52437] text-[10.5px] font-bold">
                        <Flame className="w-3 h-3" />
                        เร่งด่วน
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    {selectedOrder.itemName} ({selectedOrder.quantity.toLocaleString("th-TH")}{" "}
                    {selectedOrder.unit}) ·{" "}
                    <Link
                      href={`/projects/${selectedOrder.projectId}`}
                      className="text-[#075DD8] font-semibold hover:underline"
                    >
                      {selectedOrder.projectCode} {selectedOrder.projectName}
                    </Link>
                  </p>
                </div>

                <Link
                  href={`/projects/${selectedOrder.projectId}/documents/print/production-order?refId=${encodeURIComponent(selectedOrder.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6F5] bg-[#F8FAFD] hover:bg-[#EAF3FF] text-xs font-semibold text-[#075DD8] transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  ออกเอกสารคำขอผลิต (PDF)
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-3 text-[11px]">
                <div className="rounded-lg bg-[#F8FAFD] border border-[#EDF2FA] px-3 py-2">
                  <span className="text-[#64748B] block">แบบ / ชุดงาน</span>
                  <b className="text-[#0F2B5C] truncate block">
                    {selectedOrder.drawingRef || "—"}
                  </b>
                </div>
                <div className="rounded-lg bg-[#F8FAFD] border border-[#EDF2FA] px-3 py-2">
                  <span className="text-[#64748B] block">วันต้องใช้หน้างาน</span>
                  <b className="text-[#0F2B5C]">{selectedOrder.requiredDateLabel}</b>
                </div>
                <div className="rounded-lg bg-[#F8FAFD] border border-[#EDF2FA] px-3 py-2">
                  <span className="text-[#64748B] block">กำหนดพร้อมส่ง</span>
                  <b className="text-[#0F2B5C]">{selectedOrder.readyDateLabel}</b>
                </div>
                <div className="rounded-lg bg-[#F8FAFD] border border-[#EDF2FA] px-3 py-2">
                  <span className="text-[#64748B] block">อัปเดตล่าสุด</span>
                  <b className="text-[#0F2B5C] truncate block">
                    {selectedOrder.latestUpdate}
                  </b>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[210px] overflow-y-auto pr-1">
                {selectedOrder.history.length > 0 ? (
                  [...selectedOrder.history].reverse().map((h, i) => (
                    <div
                      key={`${h.date}-${i}`}
                      className="flex items-start gap-3 text-xs border-l-2 border-[#CFE2FF] pl-3 py-0.5"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#0F2B5C]">{h.date}</span>
                          {h.actor && (
                            <span className="text-[10.5px] text-[#64748B]">
                              โดย {h.actor}
                            </span>
                          )}
                        </div>
                        <p className="text-[#334E78] mt-0.5">{h.text}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#64748B] py-2">
                    ยังไม่มีประวัติบันทึกความคืบหน้าสำหรับใบคำขอนี้
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#F4F8FF] border border-[#DCE6F5] px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs text-[#334E78]">
                <FileText className="w-4 h-4 text-[#075DD8] shrink-0" />
                <span>
                  <b>พร้อมผลิต ≠ พร้อมติดตั้ง</b> — หลังผลิตเสร็จและตรวจ QC โรงงานแล้ว สามารถส่งต่อเพื่อจัดเที่ยวรถขนส่งได้ทันที
                </span>
              </div>
              <Link
                href={`/transport?projectId=${selectedOrder.projectId}`}
                className="text-xs font-bold text-[#075DD8] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                วางแผนการขนส่ง
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>

          {/* Right: Real Status & Ready Date Update Form */}
          <section className="lg:col-span-5 bg-white rounded-[13px] p-5 border border-[#E0E9F5]">
            <h3 className="text-sm font-bold text-[#0F2B5C] mb-1">
              อัปเดตสถานะการผลิต ({selectedOrder.orderNo})
            </h3>
            <p className="text-[11px] text-[#64748B] mb-3.5">
              บันทึกความคืบหน้าจริงจากฝ่ายผลิตลงระบบและแจ้งเตือนแผนงาน
            </p>

            <form onSubmit={handleUpdateOrderSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#334E78] mb-1">
                    สถานะผลิต
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as ProductionOrderRow["status"])
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-xs font-semibold text-[#0F2B5C] bg-white focus:border-[#075DD8] outline-none"
                  >
                    <option value="PENDING">รอยืนยัน</option>
                    <option value="PRODUCING">กำลังผลิต</option>
                    <option value="READY">พร้อมส่ง</option>
                    <option value="CANCELLED">ยกเลิก</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#334E78] mb-1">
                    กำหนดพร้อมส่ง
                  </label>
                  <input
                    type="date"
                    value={editReadyDate}
                    onChange={(e) => setEditReadyDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-xs font-semibold text-[#0F2B5C] bg-white focus:border-[#075DD8] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#334E78] mb-1">
                    ความสำคัญ
                  </label>
                  <select
                    value={editPriority}
                    onChange={(e) =>
                      setEditPriority(e.target.value as "normal" | "urgent")
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-xs font-semibold text-[#0F2B5C] bg-white focus:border-[#075DD8] outline-none"
                  >
                    <option value="normal">ปกติ</option>
                    <option value="urgent">เร่งด่วน</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#334E78] mb-1">
                    โรงงาน / ไลน์ผลิต
                  </label>
                  <input
                    type="text"
                    value={editFactory}
                    onChange={(e) => setEditFactory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-xs text-[#0F2B5C] bg-white focus:border-[#075DD8] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#334E78] mb-1">
                  บันทึกความคืบหน้า / หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="เช่น หล่อชิ้นงานครบ 100% อยู่ระหว่างบ่มคอนกรีต..."
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-xs text-[#0F2B5C] bg-white focus:border-[#075DD8] outline-none resize-none"
                />
              </div>

              {updateMsg && (
                <div
                  className={`px-3 py-2 rounded-lg text-xs font-medium ${
                    updateMsg.ok
                      ? "bg-[#EAF7F0] text-[#04814F] border border-[#C6F0DD]"
                      : "bg-[#FFEDEF] text-[#D52437] border border-[#FECDD3]"
                  }`}
                >
                  {updateMsg.text}
                </div>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="w-full py-2.5 px-4 rounded-xl bg-[#075DD8] hover:bg-[#054BB2] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                บันทึกสถานะล่าสุด
              </button>
            </form>
          </section>
        </div>
      )}

      {/* 6. Create Production Order Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-[#DCE5F2] shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EDF2FA] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#0F2B5C]">
                  เปิดคำขอผลิตใหม่
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  สร้างใบคำขอผลิตเชื่อมกับรายการ BOM และแผนงานโครงการ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#334E78] mb-1">
                  โครงการ
                </label>
                <select
                  value={createProjectId}
                  onChange={(e) => handleCreateProjectChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] font-semibold bg-white outline-none focus:border-[#075DD8]"
                >
                  {data.allProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name} ({p.workType})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#334E78] mb-1">
                  เลือกจากรายการ BOM ของโครงการ
                </label>
                <select
                  value={createBomItemId}
                  onChange={(e) => handleBomPickChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] bg-white outline-none focus:border-[#075DD8]"
                >
                  {bomOptionsForCreateProject.map((b) => (
                    <option key={b.bomItemId} value={b.bomItemId}>
                      {b.itemCode} · {b.itemName} (
                      {b.remainingGap > 0
                        ? `ขาด ${b.remainingGap} ${b.unit}`
                        : "ครบแล้ว"}
                      )
                    </option>
                  ))}
                  <option value="CUSTOM">+ กำหนดรายการผลิตเอง</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    รหัสชิ้นงาน
                  </label>
                  <input
                    type="text"
                    value={createItemCode}
                    onChange={(e) => setCreateItemCode(e.target.value)}
                    placeholder="เช่น F-PANEL-01"
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none focus:border-[#075DD8]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-[#334E78] mb-1">
                    ชื่อรายการชิ้นงาน *
                  </label>
                  <input
                    type="text"
                    required
                    value={createItemName}
                    onChange={(e) => setCreateItemName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none focus:border-[#075DD8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    จำนวน *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={createQty}
                    onChange={(e) => setCreateQty(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] font-bold outline-none focus:border-[#075DD8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    หน่วย
                  </label>
                  <input
                    type="text"
                    value={createUnit}
                    onChange={(e) => setCreateUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none focus:border-[#075DD8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    ความสำคัญ
                  </label>
                  <select
                    value={createPriority}
                    onChange={(e) =>
                      setCreatePriority(e.target.value as "normal" | "urgent")
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] bg-white outline-none focus:border-[#075DD8]"
                  >
                    <option value="normal">ปกติ</option>
                    <option value="urgent">เร่งด่วน</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    โรงงาน / ไลน์ผลิต
                  </label>
                  <input
                    type="text"
                    value={createFactory}
                    onChange={(e) => setCreateFactory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none focus:border-[#075DD8]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#334E78] mb-1">
                    กำหนดพร้อมส่งเป้าหมาย
                  </label>
                  <input
                    type="date"
                    value={createReadyDate}
                    onChange={(e) => setCreateReadyDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none focus:border-[#075DD8]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#334E78] mb-1">
                  หมายเหตุคำขอผลิต
                </label>
                <textarea
                  rows={2}
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  placeholder="ระบุรายละเอียดเพิ่มเติมสำหรับฝ่ายผลิต..."
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE6F5] text-[#0F2B5C] outline-none resize-none focus:border-[#075DD8]"
                />
              </div>

              {createError && (
                <div className="px-3 py-2 rounded-lg bg-[#FFEDEF] text-[#D52437] border border-[#FECDD3] font-medium">
                  {createError}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE6F5] text-[#475569] font-semibold hover:bg-[#F8FAFC] cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-5 py-2 rounded-xl bg-[#075DD8] hover:bg-[#054BB2] disabled:opacity-60 text-white font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  ยืนยันเปิดคำขอผลิต
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. Printable Production Document Modal */}
      {printOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            id="production-print-sheet"
            className="bg-white rounded-2xl border border-[#DCE5F2] shadow-xl max-w-2xl w-full p-7 space-y-5 text-[#0F2B5C]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E0E9F5] pb-4">
              <div>
                <div className="text-[11px] font-bold text-[#075DD8] tracking-wider uppercase">
                  PCC PROJECT MANAGEMENT SYSTEM
                </div>
                <h2 className="text-xl font-extrabold mt-0.5">
                  ใบคำขอผลิตชิ้นส่วน (Production Request)
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  เลขที่เอกสาร: <b className="text-[#0F2B5C]">{printOrder.orderNo}</b> · สถานะ:{" "}
                  {ORDER_STATUS_META[printOrder.status].label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="no-print p-1.5 rounded-lg hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-[#F8FAFD] border border-[#E0E9F5] rounded-xl p-4">
              <div>
                <span className="text-[#64748B] block">โครงการ</span>
                <b>
                  {printOrder.projectCode} · {printOrder.projectName}
                </b>
                <span className="text-[#64748B] block mt-2">ผู้ว่าจ้าง</span>
                <b>{printOrder.clientName}</b>
              </div>
              <div>
                <span className="text-[#64748B] block">โรงงาน / ไลน์ผลิต</span>
                <b>{printOrder.factory}</b>
                <span className="text-[#64748B] block mt-2">แบบอ้างอิง / ชุดงาน</span>
                <b>
                  {printOrder.drawingRef || "—"} {printOrder.packageName ? `· ${printOrder.packageName}` : ""}
                </b>
              </div>
            </div>

            <table className="w-full text-xs border border-[#E0E9F5] rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-[#F1F6FD] text-[#334E78]">
                  <th className="py-2.5 px-3 text-left">รหัส</th>
                  <th className="py-2.5 px-3 text-left">รายการชิ้นงาน / สเปก</th>
                  <th className="py-2.5 px-3 text-right">จำนวน</th>
                  <th className="py-2.5 px-3 text-center">วันต้องใช้หน้างาน</th>
                  <th className="py-2.5 px-3 text-center">กำหนดพร้อมส่ง</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-[#E0E9F5]">
                  <td className="py-3 px-3 font-semibold">{printOrder.itemCode}</td>
                  <td className="py-3 px-3">
                    <b>{printOrder.itemName}</b>
                    {printOrder.spec && (
                      <div className="text-[11px] text-[#64748B]">{printOrder.spec}</div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-bold">
                    {printOrder.quantity.toLocaleString("th-TH")} {printOrder.unit}
                  </td>
                  <td className="py-3 px-3 text-center">{printOrder.requiredDateLabel}</td>
                  <td className="py-3 px-3 text-center font-bold text-[#075DD8]">
                    {printOrder.readyDateLabel}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="text-xs space-y-1">
              <div className="font-bold text-[#334E78]">หมายเหตุ / ประวัติล่าสุด</div>
              <p className="text-[#475569]">
                {printOrder.notes ||
                  printOrder.history[printOrder.history.length - 1]?.text ||
                  "—"}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 text-center text-[11px] text-[#64748B]">
              <div className="border-t border-[#CBD5E1] pt-2">ผู้ขอผลิต / วิศวกรโครงการ</div>
              <div className="border-t border-[#CBD5E1] pt-2">ฝ่ายผลิต / หัวหน้าโรงงาน</div>
              <div className="border-t border-[#CBD5E1] pt-2">ผู้ตรวจคุณภาพ (QC โรงงาน)</div>
            </div>

            <div className="no-print pt-2 flex justify-end gap-2 border-t border-[#EDF2FA]">
              <button
                type="button"
                onClick={() => setPrintOrder(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE6F5] text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 rounded-xl bg-[#075DD8] hover:bg-[#054BB2] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                พิมพ์เอกสาร
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
