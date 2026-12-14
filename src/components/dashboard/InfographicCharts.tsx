"use client";

import React, { useId, useState } from "react";

export interface DonutSegment {
  label: string;
  count: number;
  color: string;
}

interface ProjectStatusDonutProps {
  total: number;
  segments: DonutSegment[];
  centerLabel?: string;
  hoveredIndex?: number | null;
  onHover?: (idx: number | null) => void;
}

export function ProjectStatusDonut({
  total,
  segments,
  centerLabel = "โครงการ",
  hoveredIndex,
  onHover,
}: ProjectStatusDonutProps) {
  const [internalHover, setInternalHover] = useState<number | null>(null);
  const activeHover = hoveredIndex !== undefined ? hoveredIndex : internalHover;
  const setHover = onHover ?? setInternalHover;

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const r = 64;
  const strokeWidth = 22;
  const circumference = 2 * Math.PI * r;

  const nonZeroCount = segments.filter((s) => s.count > 0).length;
  const gapPx = nonZeroCount > 1 ? 3 : 0;

  let accumulated = 0;
  const arcs = segments.map((seg, idx) => {
    const ratio = total > 0 ? seg.count / total : 0;
    const rawLen = ratio * circumference;
    const dashLen = seg.count > 0 ? Math.max(3, rawLen - gapPx) : 0;
    const dashOffset = -(accumulated + (seg.count > 0 && gapPx > 0 ? gapPx / 2 : 0));
    accumulated += rawLen;
    return { ...seg, idx, dashLen, dashOffset };
  });

  return (
    <div className="relative flex items-center justify-center shrink-0 w-[132px] h-[132px] 2xl:w-[148px] 2xl:h-[148px]">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full -rotate-90 overflow-visible"
        role="img"
        aria-label={segments.map((s) => `${s.label} ${s.count} ${centerLabel}`).join(", ")}
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#EDF2FA"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          arcs.map((arc) => {
            if (arc.count <= 0) return null;
            const isActive = activeHover === arc.idx;
            return (
              <circle
                key={arc.label}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={arc.color}
                strokeWidth={isActive ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${arc.dashLen} ${circumference}`}
                strokeDashoffset={arc.dashOffset}
                strokeLinecap="butt"
                className="transition-all duration-200 cursor-pointer"
                style={{
                  opacity: activeHover !== null && !isActive ? 0.55 : 1,
                }}
                onMouseEnter={() => setHover(arc.idx)}
                onMouseLeave={() => setHover(null)}
              >
                <title>
                  {`${arc.label}: ${arc.count} ${centerLabel} (${total > 0 ? Math.round((arc.count / total) * 100) : 0}%)`}
                </title>
              </circle>
            );
          })}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <strong className="text-[28px] 2xl:text-[32px] font-extrabold leading-none text-[#0F2B5C] tabular-nums">
          {total}
        </strong>
        <span className="mt-1 text-[11px] font-medium text-[#64748B]">{centerLabel}</span>
      </div>
    </div>
  );
}

interface ProgressDualGaugeProps {
  qcPct: number;
  donePct: number;
}

export function ProgressDualGauge({ qcPct, donePct }: ProgressDualGaugeProps) {
  const gradId = useId();
  const safeQc = Number.isFinite(qcPct) ? Math.min(100, Math.max(0, qcPct)) : 0;
  const safeDone = Number.isFinite(donePct) ? Math.min(100, Math.max(0, donePct)) : 0;

  const cx = 130;
  const cy = 118;
  const outerR = 98;
  const innerR = 76;

  const outerArcLen = Math.PI * outerR;
  const innerArcLen = Math.PI * innerR;
  const outerOffset = outerArcLen * (1 - safeDone / 100);
  const innerOffset = innerArcLen * (1 - safeQc / 100);

  return (
    <div className="relative flex flex-col items-center justify-center w-full max-w-[235px] mx-auto">
      <div className="w-full flex justify-between items-center px-1 -mb-1">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F7EF] border border-[#BBEAD4] px-2 py-0.5 text-[10px] font-semibold text-[#059465]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#16B77B]" />
          ทำแล้ว {Math.round(safeDone)}%
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFF] border border-[#DDD0FF] px-2 py-0.5 text-[10px] font-semibold text-[#6D28D9]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#8F73EB]" />
          ผ่าน QC {Math.round(safeQc)}%
        </span>
      </div>

      <svg
        viewBox="0 0 260 132"
        className="w-full h-auto max-h-[116px] 2xl:max-h-[126px] overflow-visible"
        role="img"
        aria-label={`ความก้าวหน้าผ่าน QC ${Math.round(safeQc)}% ทำแล้ว ${Math.round(safeDone)}%`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#7745DF" />
            <stop offset="100%" stopColor="#A78BFA" />
          </linearGradient>
        </defs>

        {/* Outer Arc Track (Done %) */}
        <path
          d={`M ${cx - outerR} ${cy} A ${outerR} ${outerR} 0 0 1 ${cx + outerR} ${cy}`}
          fill="none"
          stroke="#E8EFFA"
          strokeWidth={8}
          strokeLinecap="round"
        />
        {safeDone > 0 && (
          <path
            d={`M ${cx - outerR} ${cy} A ${outerR} ${outerR} 0 0 1 ${cx + outerR} ${cy}`}
            fill="none"
            stroke="#16B77B"
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={outerArcLen}
            strokeDashoffset={outerOffset}
            className="transition-all duration-500"
          />
        )}

        {/* Inner Bold Arc Track (QC Passed %) */}
        <path
          d={`M ${cx - innerR} ${cy} A ${innerR} ${innerR} 0 0 1 ${cx + innerR} ${cy}`}
          fill="none"
          stroke="#E8EFFA"
          strokeWidth={16}
          strokeLinecap="round"
        />
        {safeQc > 0 && (
          <path
            d={`M ${cx - innerR} ${cy} A ${innerR} ${innerR} 0 0 1 ${cx + innerR} ${cy}`}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={16}
            strokeLinecap="round"
            strokeDasharray={innerArcLen}
            strokeDashoffset={innerOffset}
            className="transition-all duration-500"
          />
        )}

        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fill="#7745DF"
          fontSize="32"
          fontWeight="800"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {Math.round(safeQc)}%
        </text>
        <text
          x={cx}
          y={cy + 2}
          textAnchor="middle"
          fill="#64748B"
          fontSize="12"
          fontWeight="600"
        >
          ผ่าน QC เฉลี่ย
        </text>
      </svg>
    </div>
  );
}

interface BudgetUtilizationRingProps {
  usedPct: number;
  isOverBudget?: boolean;
}

export function BudgetUtilizationRing({
  usedPct,
  isOverBudget = false,
}: BudgetUtilizationRingProps) {
  const safePct = Number.isFinite(usedPct) ? Math.max(0, usedPct) : 0;
  const visualPct = Math.min(100, safePct);
  const size = 120;
  const cx = 60;
  const cy = 60;
  const r = 45;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - visualPct / 100);
  const strokeColor = isOverBudget ? "#F34B63" : "#1675FF";

  return (
    <div className="relative flex items-center justify-center w-[96px] h-[96px] 2xl:w-[108px] 2xl:h-[108px] shrink-0">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full -rotate-90"
        role="img"
        aria-label={`${isOverBudget ? "เกินงบ" : "ใช้ไป"} ${Math.round(safePct)}%`}
      >
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#E8EFFA"
          strokeWidth={11}
        />
        {visualPct > 0 && (
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth={11}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <strong
          className={`text-[20px] 2xl:text-[22px] font-extrabold leading-none tabular-nums ${
            isOverBudget ? "text-[#F34B63]" : "text-[#0F2B5C]"
          }`}
        >
          {Math.round(safePct)}%
        </strong>
        <span className="mt-0.5 text-[10px] font-semibold text-[#64748B]">
          {isOverBudget ? "เกินงบ" : "ใช้ไป"}
        </span>
      </div>
    </div>
  );
}

export interface SegmentedBarItem {
  key: string;
  label: string;
  value: number;
  color: string;
}

export function SegmentedProportionBar({
  segments,
}: {
  segments: SegmentedBarItem[];
}) {
  const sum = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0);

  if (sum <= 0) {
    return (
      <div
        className="h-2.5 w-full rounded-full bg-[#EDF2FA]"
        aria-label="ยังไม่มีข้อมูลสัดส่วน"
      />
    );
  }

  return (
    <div
      className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#EDF2FA] gap-[2px]"
      role="img"
      aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}
    >
      {segments.map((s) => {
        if (s.value <= 0) return null;
        const pct = (s.value / sum) * 100;
        return (
          <div
            key={s.key}
            title={`${s.label}: ${s.value}`}
            className="h-full min-w-[6px] first:rounded-l-full last:rounded-r-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              backgroundColor: s.color,
            }}
          />
        );
      })}
    </div>
  );
}
