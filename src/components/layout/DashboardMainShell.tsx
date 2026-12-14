"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { ContentBreadcrumb } from "@/components/layout/ContentBreadcrumb";

interface DashboardMainShellProps {
  children: React.ReactNode;
  banners?: React.ReactNode;
}

export function DashboardMainShell({ children, banners }: DashboardMainShellProps) {
  const pathname = usePathname();
  const isHomeDashboard = pathname === "/dashboard";

  if (isHomeDashboard) {
    return (
      <main className="flex-1 min-h-0 flex flex-col overflow-y-auto xl:overflow-hidden bg-[#F7FAFF] px-4 md:px-5 pt-2.5 pb-2.5 max-w-[1920px] w-full mx-auto">
        {banners}
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 overflow-y-auto px-6 md:px-8 pt-5 pb-8 max-w-[1800px] w-full mx-auto">
      {banners}
      <div className="mb-4">
        <ContentBreadcrumb />
      </div>
      {children}
    </main>
  );
}
