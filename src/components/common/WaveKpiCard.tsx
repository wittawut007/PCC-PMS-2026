"use client";

import React from "react";

export type WaveKpiTone = "blue" | "green" | "orange" | "purple" | "red";

const TONE_STYLES: Record<
  WaveKpiTone,
  { ink: string; accent: string; tint: string; wave: string }
> = {
  blue: {
    ink: "#0A285D",
    accent: "#1675FF",
    tint: "#E9F2FF",
    wave: "#EEF5FF",
  },
  green: {
    ink: "#04814F",
    accent: "#059465",
    tint: "#E7F7EF",
    wave: "#EDF9F3",
  },
  orange: {
    ink: "#BB6900",
    accent: "#E48614",
    tint: "#FFF3E4",
    wave: "#FFF7EE",
  },
  purple: {
    ink: "#6033C8",
    accent: "#7745DF",
    tint: "#F0EAFF",
    wave: "#F5F0FF",
  },
  red: {
    ink: "#D52437",
    accent: "#ED3446",
    tint: "#FFEDEF",
    wave: "#FFF0F2",
  },
};

interface WaveKpiCardProps {
  label: string;
  value: string | number;
  unit?: string;
  subtitle?: string;
  tone?: WaveKpiTone;
  icon: React.ReactNode;
}

export function WaveKpiCard({
  label,
  value,
  unit,
  subtitle,
  tone = "blue",
  icon,
}: WaveKpiCardProps) {
  const palette = TONE_STYLES[tone];

  return (
    <div className="relative flex items-start gap-3 min-w-0 min-h-[112px] px-4 pt-4 pb-7 bg-white border border-[#E0E9F5] rounded-[13px] overflow-hidden transition-all hover:border-[#A0C4FA] hover:shadow-[0_4px_14px_rgba(22,117,255,0.08)]">
      <span
        className="relative z-10 w-10 h-10 rounded-full grid place-items-center shrink-0"
        style={{ backgroundColor: palette.tint, color: palette.accent }}
      >
        {icon}
      </span>

      <div className="relative z-10 min-w-0 flex-1">
        <div className="text-[11.5px] font-semibold text-[#34507C] leading-snug truncate">
          {label}
        </div>
        <div
          className="text-[26px] font-extrabold leading-tight tabular-nums mt-0.5"
          style={{ color: palette.ink }}
        >
          {value}
          {unit && (
            <span className="text-xs font-medium text-[#64748B] ml-1.5">
              {unit}
            </span>
          )}
        </div>
        {subtitle && (
          <div className="text-[11px] text-[#6E86AA] mt-1 leading-snug truncate">
            {subtitle}
          </div>
        )}
      </div>

      <svg
        className="absolute left-0 bottom-0 w-full h-[34px] pointer-events-none z-0"
        viewBox="0 0 260 36"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z"
          fill={palette.wave}
        />
      </svg>
    </div>
  );
}
