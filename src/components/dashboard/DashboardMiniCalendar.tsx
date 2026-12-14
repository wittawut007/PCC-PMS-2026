"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface CalendarDashboardEvent {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  title: string;
  projectId: string;
  projectName: string;
  category: "logistics" | "installation" | "qc" | "milestone" | "other";
  href: string;
}

interface DashboardMiniCalendarProps {
  events: CalendarDashboardEvent[];
  todayStr: string;
}

const THAI_MONTHS_SHORT = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

const CATEGORY_COLORS: Record<CalendarDashboardEvent["category"], string> = {
  logistics: "#1675FF",
  installation: "#16B77B",
  qc: "#8F73EB",
  milestone: "#F59E0B",
  other: "#64748B",
};

const DAY_MS = 86400000;

export function DashboardMiniCalendar({
  events,
  todayStr,
}: DashboardMiniCalendarProps) {
  const [viewAnchor, setViewAnchor] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayStr.split("-").map(Number);
    return { year: y || 2026, month: (m || 1) - 1 };
  });
  const [selectedIso, setSelectedIso] = useState<string>(todayStr);

  const currentYear = Number(todayStr.slice(0, 4));
  const currentMonth = Number(todayStr.slice(5, 7)) - 1;
  const isCurrentMonth =
    viewAnchor.year === currentYear && viewAnchor.month === currentMonth;

  const moveMonth = (delta: number) => {
    setViewAnchor((prev) => {
      const d = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  };

  const resetToToday = () => {
    setViewAnchor({ year: currentYear, month: currentMonth });
    setSelectedIso(todayStr);
  };

  const { cells, weeksCount } = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(viewAnchor.year, viewAnchor.month, 1));
    const lastOfMonth = new Date(Date.UTC(viewAnchor.year, viewAnchor.month + 1, 0));
    const startDow = firstOfMonth.getUTCDay();
    const totalCells = Math.ceil((startDow + lastOfMonth.getUTCDate()) / 7) * 7;
    const startDate = new Date(firstOfMonth.getTime() - startDow * DAY_MS);

    const gridCells = Array.from({ length: totalCells }, (_, i) => {
      const d = new Date(startDate.getTime() + i * DAY_MS);
      const iso = d.toISOString().slice(0, 10);
      const isOutside = d.getUTCMonth() !== viewAnchor.month;
      const isToday = iso === todayStr;

      const dayEvents = events.filter(
        (ev) => ev.startDate <= iso && ev.endDate >= iso
      );

      // Deduplicate category dots (max 3 dots)
      const uniqueCats: CalendarDashboardEvent["category"][] = [];
      for (const ev of dayEvents) {
        if (!uniqueCats.includes(ev.category)) {
          uniqueCats.push(ev.category);
          if (uniqueCats.length >= 3) break;
        }
      }

      return {
        iso,
        dayNum: d.getUTCDate(),
        isOutside,
        isToday,
        dots: uniqueCats,
        eventCount: dayEvents.length,
      };
    });

    return { cells: gridCells, weeksCount: totalCells / 7 };
  }, [viewAnchor, todayStr, events]);

  const selectedEvents = useMemo(
    () => events.filter((ev) => ev.startDate <= selectedIso && ev.endDate >= selectedIso),
    [events, selectedIso]
  );

  const selectedLabel = useMemo(() => {
    const d = new Date(`${selectedIso}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return selectedIso;
    return `${d.getUTCDate()} ${THAI_MONTHS_SHORT[d.getUTCMonth()]}`;
  }, [selectedIso]);

  const buddhistYear = viewAnchor.year + 543;
  const monthTitle = `${THAI_MONTHS_SHORT[viewAnchor.month]} ${buddhistYear}`;

  return (
    <div className="flex flex-col flex-1 min-h-0 justify-between gap-1.5">
      {/* Month Navigation Row */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#0F2B5C]">{monthTitle}</span>
          {!isCurrentMonth && (
            <button
              type="button"
              onClick={resetToToday}
              className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1675FF] hover:bg-[#DCEBFF] transition-colors cursor-pointer"
            >
              วันนี้
            </button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label="เดือนก่อนหน้า"
            className="w-6 h-6 rounded-md border border-[#E0E9F5] bg-white hover:bg-[#F3F7FD] text-[#34507C] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            aria-label="เดือนถัดไป"
            className="w-6 h-6 rounded-md border border-[#E0E9F5] bg-white hover:bg-[#F3F7FD] text-[#34507C] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Weekday Header + Grid */}
      <div className="flex flex-col flex-1 min-h-0">
        <div className="grid grid-cols-7 text-center shrink-0 mb-0.5">
          {WEEKDAYS.map((wd, i) => (
            <span
              key={wd}
              className={`text-[10px] font-semibold ${
                i === 0 || i === 6 ? "text-[#94A3B8]" : "text-[#64748B]"
              }`}
            >
              {wd}
            </span>
          ))}
        </div>

        <div
          className="grid grid-cols-7 flex-1 min-h-0 gap-y-0.5"
          style={{ gridTemplateRows: `repeat(${weeksCount}, minmax(0, 1fr))` }}
        >
          {cells.map((cell) => {
            const isSelected = cell.iso === selectedIso;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedIso(cell.iso)}
                className="flex flex-col items-center justify-center rounded-md hover:bg-[#F3F7FD] transition-colors cursor-pointer min-h-0 py-0.5"
                title={
                  cell.eventCount > 0
                    ? `${cell.iso}: ${cell.eventCount} งาน`
                    : cell.iso
                }
              >
                <span
                  className={`w-[22px] h-[22px] rounded-full flex items-center justify-center text-[11px] leading-none tabular-nums transition-colors ${
                    cell.isToday
                      ? "bg-[#1675FF] text-white font-bold shadow-xs"
                      : isSelected
                        ? "bg-[#E9F2FF] text-[#075DD8] font-bold ring-1 ring-[#1675FF]"
                        : cell.isOutside
                          ? "text-[#CBD5E1] font-normal"
                          : "text-[#0F2B5C] font-medium"
                  }`}
                >
                  {cell.dayNum}
                </span>
                <span className="flex items-center justify-center gap-[2px] h-[5px] mt-[1px]">
                  {cell.dots.map((cat) => (
                    <i
                      key={cat}
                      className="w-[4px] h-[4px] rounded-full block"
                      style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Selected Day Preview Bar */}
      {selectedEvents.length > 0 ? (
        <Link
          href={selectedEvents[0].href}
          className="shrink-0 flex items-center gap-1.5 rounded-lg bg-[#F3F7FD] hover:bg-[#E9F2FF] border border-[#E0E9F5] px-2.5 py-1.5 text-[11px] transition-colors min-w-0"
        >
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: CATEGORY_COLORS[selectedEvents[0].category] }}
          />
          <span className="font-semibold text-[#075DD8] shrink-0">{selectedLabel}</span>
          <span className="text-[#0F2B5C] font-medium truncate flex-1">
            {selectedEvents[0].title}
          </span>
          {selectedEvents.length > 1 && (
            <span className="shrink-0 rounded-full bg-white border border-[#DCE6F5] px-1.5 py-0.2 text-[10px] font-bold text-[#1675FF]">
              +{selectedEvents.length - 1}
            </span>
          )}
        </Link>
      ) : (
        <Link
          href="/planning"
          className="shrink-0 flex items-center justify-between gap-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#F3F7FD] border border-[#E2E8F0] px-2.5 py-1.5 text-[11px] text-[#64748B] transition-colors"
        >
          <span className="truncate">
            <strong className="text-[#0F2B5C] font-semibold">{selectedLabel}</strong>{" "}
            · ไม่มีงานตามแผนวันนี้
          </span>
          <span className="text-[10px] font-semibold text-[#075DD8] shrink-0">
            ดูแผน →
          </span>
        </Link>
      )}
    </div>
  );
}
