"use client";

import { usePathname, useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

export interface MobileProjectOption {
  id: string;
  code: string;
  name: string;
}

interface MobileProjectPickerProps {
  projects: MobileProjectOption[];
  selectedProjectId: string;
  label?: string;
}

export function MobileProjectPicker({
  projects,
  selectedProjectId,
  label = "โครงการที่กำลังดู",
}: MobileProjectPickerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const current = projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  if (!current) return null;

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold text-[#4d6383] block">{label}</span>
      <div className="m-project-select-wrap">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-[#0964DE] leading-tight">
            {current.code}
          </div>
          <div className="text-[14px] font-extrabold text-[#0D2B62] truncate">
            {current.name}
          </div>
        </div>
        <span className="w-7 h-7 rounded-lg bg-[#E5EFFF] text-[#1763BD] grid place-items-center shrink-0">
          <ChevronDown className="w-4 h-4" />
        </span>
        <select
          aria-label={label}
          value={current.id}
          onChange={(e) => {
            const nextId = e.target.value;
            router.push(`${pathname}?projectId=${encodeURIComponent(nextId)}`);
          }}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
