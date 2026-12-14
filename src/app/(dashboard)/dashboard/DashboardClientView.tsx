"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Folder,
  BarChart3,
  Clock,
  AlertTriangle,
  Package,
  Truck,
  ShieldCheck,
  Calendar,
  Wallet,
  History,
  MapPin,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import "./home-dashboard.css";
import type { GeoPoint, TripGpsRoute } from "@/lib/maps/route-utils";
import {
  ProjectStatusDonut,
  ProgressDualGauge,
  BudgetUtilizationRing,
  SegmentedProportionBar,
} from "@/components/dashboard/InfographicCharts";
import {
  DashboardMiniCalendar,
  type CalendarDashboardEvent,
} from "@/components/dashboard/DashboardMiniCalendar";
import { DashboardOverviewMap } from "@/components/dashboard/DashboardOverviewMap";

export interface ProjectDashboardItem {
  id: string;
  code: string;
  name: string;
  client: string;
  status: "active" | "draft" | "closed" | "waiting" | "late";
  start: string;
  end: string;
  budget: number;
  value: number;
  cost: number;
  siteAddress?: string;
  siteCoords?: GeoPoint | null;
  progress: {
    done: number;
    qc: number;
  };
}

export interface TripDashboardItem {
  id: string;
  projectId: string;
  projectName: string;
  origin?: string;
  destination?: string;
  eta: string;
  status: "planned" | "accepted" | "ready" | "departed" | "arrived" | "delivered";
  gpsRoute?: TripGpsRoute | null;
}

export interface ActivityDashboardItem {
  logId: string;
  id: string;
  projectId: string;
  projectName: string;
  kind: string;
  title: string;
  createdAt: string;
  href: string;
}

export interface MaterialUnitSummary {
  unit: string;
  needed: number;
  confirmed: number;
  pct: number;
}

export interface DashboardStats {
  taskCounts: { completed: number; active: number; pending: number };
  materials: {
    total: number;
    stocked: number;
    pending: number;
    shortage: number;
    unitLines: string[];
    unitSummaries?: MaterialUnitSummary[];
  };
  transport: {
    today: number;
    thisWeek: number;
    transporting: number;
    planned: number;
    delivered: number;
  };
  installation: {
    workingPackages: number;
    qcApproved: number;
    qcPending: number;
    openNcr: number;
  };
  todayActivitiesCount: number;
}

interface DashboardClientViewProps {
  initialProjects: ProjectDashboardItem[];
  initialTrips: TripDashboardItem[];
  initialActivities: ActivityDashboardItem[];
  initialCalendarEvents?: CalendarDashboardEvent[];
  todayStr?: string;
  formattedTodayThai?: string;
  formattedTimeThai?: string;
  stats?: DashboardStats;
}

const ACTIVITY_DOT_COLOR: Record<string, string> = {
  trip: "#1675FF",
  material: "#F7A63C",
  approval: "#8F73EB",
  qc: "#16B77B",
  project: "#0F2B5C",
  activity: "#64748B",
};

export function DashboardClientView({
  initialProjects,
  initialTrips,
  initialActivities,
  initialCalendarEvents = [],
  todayStr,
  formattedTodayThai,
  formattedTimeThai,
  stats,
}: DashboardClientViewProps) {
  const now = new Date();
  const effectiveTodayStr =
    todayStr || now.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
  const effectiveFormattedTodayThai =
    formattedTodayThai ||
    now.toLocaleDateString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const effectiveFormattedTimeThai =
    formattedTimeThai ||
    now.toLocaleTimeString("th-TH", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

  const buddhistYear = Number(effectiveTodayStr.slice(0, 4)) + 543;
  const [period, setPeriod] = useState<"year" | "month" | "all">("year");
  const [hoveredStatusIdx, setHoveredStatusIdx] = useState<number | null>(null);

  const [periodStart, periodEnd] = useMemo(() => {
    const year = effectiveTodayStr.slice(0, 4);
    const month = effectiveTodayStr.slice(0, 7);
    if (period === "year") return [`${year}-01-01`, `${year}-12-31`];
    if (period === "month") {
      const [y, m] = month.split("-").map(Number);
      const endDay = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
      return [`${month}-01`, endDay];
    }
    return ["", ""];
  }, [period, effectiveTodayStr]);

  const visibleProjects = useMemo(() => {
    return initialProjects.filter((p) => {
      if (periodStart && p.end && p.end < periodStart) return false;
      if (periodEnd && p.start && p.start > periodEnd) return false;
      return true;
    });
  }, [initialProjects, periodStart, periodEnd]);

  const total = visibleProjects.length;

  const statusCounts = useMemo(() => {
    let active = 0;
    let waiting = 0;
    let late = 0;
    let closed = 0;

    visibleProjects.forEach((p) => {
      if (p.status === "closed") {
        closed++;
      } else if (
        p.end &&
        p.end < effectiveTodayStr &&
        p.progress.qc < 100
      ) {
        late++;
      } else if (p.status === "active") {
        active++;
      } else {
        waiting++;
      }
    });

    return { active, waiting, late, closed };
  }, [visibleProjects, effectiveTodayStr]);

  const statusRows = [
    { label: "กำลังดำเนินงาน", count: statusCounts.active, color: "#16B77B" },
    { label: "รอเริ่ม / รออนุมัติ", count: statusCounts.waiting, color: "#F7A63C" },
    { label: "ล่าช้า", count: statusCounts.late, color: "#F34B63" },
    { label: "เสร็จสิ้น", count: statusCounts.closed, color: "#8F73EB" },
  ];

  const avgQc = useMemo(() => {
    if (!total) return 0;
    const sum = visibleProjects.reduce((acc, p) => acc + (p.progress.qc || 0), 0);
    return Math.round((sum / total) * 10) / 10;
  }, [visibleProjects, total]);

  const avgDone = useMemo(() => {
    if (!total) return 0;
    const sum = visibleProjects.reduce((acc, p) => acc + (p.progress.done || 0), 0);
    return Math.round((sum / total) * 10) / 10;
  }, [visibleProjects, total]);

  const taskCounts = stats?.taskCounts ?? { completed: 0, active: 0, pending: 0 };

  const totalBudget = useMemo(
    () => visibleProjects.reduce((acc, p) => acc + (p.budget || 0), 0),
    [visibleProjects]
  );
  const totalCost = useMemo(
    () => visibleProjects.reduce((acc, p) => acc + (p.cost || 0), 0),
    [visibleProjects]
  );
  const totalValue = useMemo(
    () => visibleProjects.reduce((acc, p) => acc + (p.value || 0), 0),
    [visibleProjects]
  );

  const remaining = totalBudget - totalCost;
  const usedPct = totalBudget > 0 ? Math.round((totalCost / totalBudget) * 100) : 0;
  const isOverBudget = remaining < 0;

  const financeBars = useMemo(() => {
    const maxAmt = Math.max(totalValue, totalBudget, totalCost, Math.abs(remaining), 1);
    return [
      {
        label: "มูลค่าสัญญารวม",
        amount: totalValue,
        pct: Math.max(totalValue > 0 ? 8 : 0, Math.round((totalValue / maxAmt) * 100)),
        color: "#64748B",
      },
      {
        label: "งบอนุมัติ",
        amount: totalBudget,
        pct: Math.max(totalBudget > 0 ? 8 : 0, Math.round((totalBudget / maxAmt) * 100)),
        color: "#1675FF",
      },
      {
        label: "ต้นทุนจริง",
        amount: totalCost,
        pct: Math.max(totalCost > 0 ? 8 : 0, Math.round((totalCost / maxAmt) * 100)),
        color: "#F7A63C",
      },
      {
        label: isOverBudget ? "เกินงบ" : "คงเหลือ",
        amount: Math.abs(remaining),
        pct: Math.max(
          Math.abs(remaining) > 0 ? 8 : 0,
          Math.round((Math.abs(remaining) / maxAmt) * 100)
        ),
        color: isOverBudget ? "#F34B63" : "#16B77B",
      },
    ];
  }, [totalValue, totalBudget, totalCost, remaining, isOverBudget]);

  const materialCount = stats?.materials.total ?? 0;
  const materialStocked = stats?.materials.stocked ?? 0;
  const materialPending = stats?.materials.pending ?? 0;
  const materialShortage = stats?.materials.shortage ?? 0;
  const unitSummaries = stats?.materials.unitSummaries ?? [];

  const todayTripsCount = stats?.transport.today ?? 0;
  const thisWeekTripsCount = stats?.transport.thisWeek ?? 0;
  const transportingCount = stats?.transport.transporting ?? 0;
  const plannedCount = stats?.transport.planned ?? 0;
  const deliveredCount = stats?.transport.delivered ?? 0;

  const workingPackagesCount = stats?.installation.workingPackages ?? 0;
  const qcApprovedCount = stats?.installation.qcApproved ?? 0;
  const qcPendingCount = stats?.installation.qcPending ?? 0;
  const openNcrCount = stats?.installation.openNcr ?? 0;
  const todayActivitiesCount = stats?.todayActivitiesCount ?? 0;

  const formatThaiShortDate = (dateString?: string) => {
    if (!dateString) return "—";
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString("th-TH", {
      day: "numeric",
      month: "short",
      year: "2-digit",
      timeZone: "Asia/Bangkok",
    });
  };

  const getStatusBadge = (p: ProjectDashboardItem) => {
    const isLate =
      p.status !== "closed" &&
      p.end &&
      p.end < effectiveTodayStr &&
      p.progress.qc < 100;
    if (isLate) return <span className="badge red">ล่าช้า</span>;
    if (p.status === "active") return <span className="badge green">กำลังดำเนินการ</span>;
    if (p.status === "draft") return <span className="badge gray">ร่าง</span>;
    if (p.status === "closed") return <span className="badge purple">เสร็จสิ้น</span>;
    return <span className="badge orange">รอเริ่ม</span>;
  };

  return (
    <section className="home-dashboard">
      {/* 1. Compact Top Utility Bar (Timestamp & Period Selector) */}
      <header className="hd-topbar">
        <div className="hd-heading-actions">
          <small className="hd-updated">
            ณ {effectiveFormattedTodayThai} {effectiveFormattedTimeThai}
          </small>
          <label
            className="hd-period-control"
            title="เลือกช่วงดำเนินงานโครงการ ข้อมูลสรุปเป็นยอดสะสมปัจจุบัน"
          >
            <Calendar className="icon" />
            <select
              id="home-period"
              aria-label="ช่วงเวลาโครงการ"
              value={period}
              onChange={(e) => setPeriod(e.target.value as "year" | "month" | "all")}
            >
              <option value="year">ปี {buddhistYear} (1 ม.ค. – 31 ธ.ค.)</option>
              <option value="month">เดือนปัจจุบัน</option>
              <option value="all">ทุกช่วงเวลา</option>
            </select>
          </label>
        </div>
      </header>

      {/* 2. Row 0: 6 Prominent Clickable KPI Cards */}
      <div className="hd-kpis">
        <Link href="/projects" className="card kpi pd-kpi blue">
          <span className="symbol pd-kpi-icon">
            <Folder className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">โครงการทั้งหมด</b>
            <strong className="value">{total}</strong>
            <small className="sub">ในขอบเขตที่เลือก</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>

        <Link href="/projects" className="card kpi pd-kpi green">
          <span className="symbol pd-kpi-icon">
            <BarChart3 className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">กำลังดำเนินงาน</b>
            <strong className="value">{statusCounts.active}</strong>
            <small className="sub">ยังไม่เกินกำหนด</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>

        <Link href="/projects" className="card kpi pd-kpi orange">
          <span className="symbol pd-kpi-icon">
            <Clock className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">รอเริ่มงาน</b>
            <strong className="value">{statusCounts.waiting}</strong>
            <small className="sub">ร่าง / รออนุมัติ</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>

        <Link
          href="/projects"
          className={`card kpi pd-kpi red ${statusCounts.late > 0 ? "is-alert" : ""}`}
        >
          <span className="symbol pd-kpi-icon">
            <AlertTriangle className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">ล่าช้า</b>
            <strong className="value">{statusCounts.late}</strong>
            <small className="sub">เกินกำหนด / QC ไม่ครบ</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>

        <Link href="/materials" className="card kpi pd-kpi blue">
          <span className="symbol pd-kpi-icon">
            <Package className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">รายการวัสดุ</b>
            <strong className="value">{materialCount}</strong>
            <small className="sub">ตาม BOM และคำขอ</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>

        <Link href="/transport" className="card kpi pd-kpi purple">
          <span className="symbol pd-kpi-icon">
            <Truck className="icon" />
          </span>
          <div className="pd-kpi-text">
            <b className="label">อยู่ระหว่างขนส่ง</b>
            <strong className="value">{transportingCount}</strong>
            <small className="sub">ออกจากต้นทางแล้ว</small>
          </div>
          <svg className="pd-wave" viewBox="0 0 260 32" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 26 Q50 32 90 15 T180 12 T260 5 V32 H0Z" />
          </svg>
        </Link>
      </div>

      {/* 3. Main Zero-Scroll Bento Area */}
      <div className="hd-bento">
        {/* ROW 1: 3 Large Hero Infographic Cards */}
        <div className="hd-grid hd-row-hero">
          {/* Card 1: สถานะโครงการ */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Folder className="icon" />
                <span>สถานะโครงการ</span>
              </h2>
              <Link href="/projects" className="text-button">
                ดูโครงการ →
              </Link>
            </div>

            <div className="hd-status-body">
              <ProjectStatusDonut
                total={total}
                segments={statusRows}
                hoveredIndex={hoveredStatusIdx}
                onHover={setHoveredStatusIdx}
              />

              <div className="hd-status-legend">
                {statusRows.map((r, idx) => {
                  const pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
                  const isActive = hoveredStatusIdx === idx;
                  return (
                    <div
                      key={r.label}
                      className={`hd-legend-row ${isActive ? "is-highlighted" : ""}`}
                      onMouseEnter={() => setHoveredStatusIdx(idx)}
                      onMouseLeave={() => setHoveredStatusIdx(null)}
                    >
                      <div className="hd-legend-top">
                        <i style={{ background: r.color }} />
                        <span className="hd-legend-label">{r.label}</span>
                        <b>{r.count}</b>
                        <small>({pct}%)</small>
                      </div>
                      <div className="hd-legend-bar">
                        <span style={{ width: `${pct}%`, background: r.color }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Card 2: ความก้าวหน้ารวม */}
          <section className="card">
            <div className="card-head">
              <h2>
                <BarChart3 className="icon" />
                <span>ความก้าวหน้ารวม</span>
              </h2>
              <Link href="/planning" className="text-button">
                ดูแผนงาน →
              </Link>
            </div>

            <div className="hd-progress-body">
              <ProgressDualGauge qcPct={avgQc} donePct={avgDone} />

              <div className="hd-task-stats">
                <div>
                  <small>
                    <i className="bg-[#16B77B]" /> เสร็จแล้ว
                  </small>
                  <b>{taskCounts.completed}</b>
                </div>
                <div>
                  <small>
                    <i className="bg-[#1675FF]" /> กำลังทำ
                  </small>
                  <b>{taskCounts.active}</b>
                </div>
                <div>
                  <small>
                    <i className="bg-[#94A3B8]" /> ยังไม่เสร็จ
                  </small>
                  <b>{taskCounts.pending}</b>
                </div>
              </div>
            </div>
          </section>

          {/* Card 3: งบประมาณรวม */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Wallet className="icon" />
                <span>งบประมาณรวม</span>
              </h2>
              <Link href="/costs" className="text-button">
                ดูรายละเอียด →
              </Link>
            </div>

            <div className="hd-budget-body">
              <div className="hd-budget-left">
                <div className="hd-budget-headline">
                  <strong>
                    {(totalBudget / 1e6).toLocaleString("th-TH", {
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                  <span>ล้านบาท</span>
                </div>
                <BudgetUtilizationRing usedPct={usedPct} isOverBudget={isOverBudget} />
              </div>

              <div className="hd-budget-bars">
                {financeBars.map((bar) => (
                  <div key={bar.label} className="hd-bar-row">
                    <div className="hd-bar-meta">
                      <span>{bar.label}</span>
                      <b>{(bar.amount / 1e6).toFixed(2)} ลบ.</b>
                    </div>
                    <div className="hd-bar-track">
                      <i style={{ width: `${bar.pct}%`, backgroundColor: bar.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* ROW 2: 3 Operations Infographic Cards */}
        <div className="hd-grid hd-row-ops">
          {/* Card 4: วัสดุและคลัง */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Package className="icon" />
                <span>วัสดุและคลัง</span>
              </h2>
              <Link href="/materials" className="text-button">
                ดูวัสดุทั้งหมด →
              </Link>
            </div>

            <div className="hd-ops-body">
              <div className="hd-ops-top">
                <div className="hd-ops-headline">
                  <strong>{materialCount}</strong>
                  <span>รายการ BOM</span>
                </div>
                <div className="hd-inline-dots">
                  <span>
                    <i style={{ background: "#16B77B" }} />
                    ครบ <b>{materialStocked}</b>
                  </span>
                  <span>
                    <i style={{ background: "#F7A63C" }} />
                    รอตรวจ <b>{materialPending}</b>
                  </span>
                  <span>
                    <i style={{ background: "#F34B63" }} />
                    สั่งผลิต <b>{materialShortage}</b>
                  </span>
                </div>
              </div>

              <SegmentedProportionBar
                segments={[
                  { key: "stocked", label: "ของครบ", value: materialStocked, color: "#16B77B" },
                  { key: "pending", label: "รอตรวจสอบ", value: materialPending, color: "#F7A63C" },
                  { key: "shortage", label: "ต้องสั่งผลิต", value: materialShortage, color: "#F34B63" },
                ]}
              />

              <div className="hd-unit-bars">
                {unitSummaries.length > 0 ? (
                  unitSummaries.map((u) => (
                    <div key={u.unit} className="hd-unit-bar-row">
                      <span className="hd-unit-name">{u.unit}</span>
                      <div className="hd-unit-track">
                        <i
                          style={{
                            width: `${u.pct}%`,
                            backgroundColor: u.pct >= 100 ? "#16B77B" : "#1675FF",
                          }}
                        />
                      </div>
                      <span className="hd-unit-nums">
                        {u.confirmed.toLocaleString("th-TH")}/
                        {u.needed.toLocaleString("th-TH")}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-[#64748B]">
                    ยังไม่มีรายการวัสดุตาม BOM ในระบบ
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Card 5: การขนส่ง */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Truck className="icon" />
                <span>การขนส่ง</span>
              </h2>
              <Link href="/transport" className="text-button">
                ดูขนส่งทั้งหมด →
              </Link>
            </div>

            <div className="hd-ops-body">
              <div className="hd-ops-top">
                <div className="hd-ops-headline">
                  <strong>{todayTripsCount}</strong>
                  <span>เที่ยววันนี้</span>
                </div>
                <span className="hd-soft-pill">สัปดาห์นี้ {thisWeekTripsCount} เที่ยว</span>
              </div>

              <div className="hd-pipeline">
                <div className="hd-pipe-step slate">
                  <Clock className="w-3.5 h-3.5 text-[#64748B]" />
                  <small>รอออก</small>
                  <b>{plannedCount}</b>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                <div className="hd-pipe-step blue">
                  <Truck className="w-3.5 h-3.5 text-[#1675FF]" />
                  <small>กำลังขนส่ง</small>
                  <b>{transportingCount}</b>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                <div className="hd-pipe-step green">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#16B77B]" />
                  <small>ส่งมอบแล้ว</small>
                  <b>{deliveredCount}</b>
                </div>
              </div>
            </div>
          </section>

          {/* Card 6: การติดตั้งและ QC */}
          <section className="card">
            <div className="card-head">
              <h2>
                <ShieldCheck className="icon" />
                <span>การติดตั้งและ QC</span>
              </h2>
              <Link href="/installation" className="text-button">
                ดูรายละเอียด →
              </Link>
            </div>

            <div className="hd-ops-body">
              <div className="hd-ops-top">
                <div className="hd-ops-headline">
                  <strong>{workingPackagesCount}</strong>
                  <span>ชุดงานกำลังดำเนินงาน</span>
                </div>
                <span className="hd-soft-pill">
                  รอตรวจ {qcPendingCount} คำขอ
                </span>
              </div>

              <SegmentedProportionBar
                segments={[
                  { key: "approved", label: "QC อนุมัติ", value: qcApprovedCount, color: "#16B77B" },
                  { key: "pending", label: "รอตรวจ", value: qcPendingCount, color: "#F7A63C" },
                  { key: "ncr", label: "NCR ยังไม่ปิด", value: openNcrCount, color: "#F34B63" },
                ]}
              />

              <div className="hd-qc-tiles">
                <div className="hd-qc-tile green">
                  <small>QC อนุมัติ</small>
                  <b>{qcApprovedCount}</b>
                </div>
                <div className="hd-qc-tile orange">
                  <small>รอตรวจ</small>
                  <b>{qcPendingCount}</b>
                </div>
                <div className={`hd-qc-tile red ${openNcrCount > 0 ? "is-alert" : ""}`}>
                  <small>NCR ยังไม่ปิด</small>
                  <b>{openNcrCount}</b>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* ROW 3: 4 Live Operations Hub Widgets */}
        <div className="hd-grid hd-row-hub">
          {/* Card 7: โครงการล่าสุด */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Folder className="icon" />
                <span>โครงการล่าสุด</span>
              </h2>
              <Link href="/projects" className="text-button">
                ดูทั้งหมด →
              </Link>
            </div>

            <div className="hd-scroll-inner overflow-x-auto">
              <table className="hd-compact-table">
                <thead>
                  <tr>
                    <th>โครงการ</th>
                    <th>สถานะ</th>
                    <th>QC</th>
                    <th>กำหนดส่ง</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProjects.slice(0, 5).map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/projects/${p.id}`} className="hd-tbl-proj">
                          <span className="hd-tbl-code">{p.code}</span>
                          <span className="hd-tbl-name" title={p.name}>
                            {p.name}
                          </span>
                        </Link>
                      </td>
                      <td>{getStatusBadge(p)}</td>
                      <td>
                        <div className="hd-tbl-prog">
                          <div className="progress">
                            <i style={{ width: `${p.progress.qc}%` }} />
                          </div>
                          <span>{p.progress.qc}%</span>
                        </div>
                      </td>
                      <td className="text-[#475569] tabular-nums whitespace-nowrap">
                        {formatThaiShortDate(p.end)}
                      </td>
                    </tr>
                  ))}
                  {visibleProjects.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-[#64748B] py-4">
                        ไม่พบโครงการในช่วงเวลาที่เลือก
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Card 8: แผนที่ */}
          <section className="card">
            <div className="card-head">
              <h2>
                <MapPin className="icon" />
                <span>แผนที่</span>
              </h2>
              <Link href="/transport" className="text-button">
                ดูแผนที่ →
              </Link>
            </div>

            <DashboardOverviewMap trips={initialTrips} projects={visibleProjects} />
          </section>

          {/* Card 9: ปฏิทินงาน */}
          <section className="card">
            <div className="card-head">
              <h2>
                <Calendar className="icon" />
                <span>ปฏิทินงาน</span>
              </h2>
              <Link href="/planning" className="text-button">
                ดูปฏิทิน →
              </Link>
            </div>

            <DashboardMiniCalendar
              events={initialCalendarEvents}
              todayStr={effectiveTodayStr}
            />
          </section>

          {/* Card 10: กิจกรรมวันนี้ */}
          <section className="card">
            <div className="card-head">
              <h2>
                <History className="icon" />
                <span>กิจกรรมวันนี้</span>
                <span className="hd-count-badge">{todayActivitiesCount}</span>
              </h2>
              <Link href="/reports" className="text-button">
                รายงาน →
              </Link>
            </div>

            <div className="hd-scroll-inner hd-activity">
              {initialActivities.length > 0 ? (
                initialActivities.slice(0, 5).map((act) => (
                  <Link key={act.logId} href={act.href}>
                    <i
                      style={{
                        backgroundColor: ACTIVITY_DOT_COLOR[act.kind] || "#1675FF",
                      }}
                    />
                    <div>
                      <small>{act.createdAt}</small>
                      <b>{act.title}</b>
                      <small className="truncate">{act.projectName}</small>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-xs text-[#64748B] py-3">
                  ยังไม่มีประวัติกิจกรรมในระบบ
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
