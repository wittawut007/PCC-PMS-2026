"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Lock, ShieldCheck } from "lucide-react";
import type { SiteMobilePackageItem } from "@/lib/mobile/site-data";
import { requestMobileQcInspectionAction } from "@/app/actions/mobile-site";

interface SiteQcRequestFormProps {
  projectId: string;
  projectCode: string;
  projectName: string;
  packages: SiteMobilePackageItem[];
  initialPackageId?: string;
  initialTaskId?: string;
}

export function SiteQcRequestForm({
  projectId,
  projectCode,
  projectName,
  packages,
  initialPackageId,
  initialTaskId,
}: SiteQcRequestFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const initialPkg =
    packages.find((p) => p.id === initialPackageId) ??
    packages.find((p) => p.tasks.some((t) => t.id === initialTaskId)) ??
    packages[0];

  const lockedTask = initialTaskId
    ? initialPkg?.tasks.find((t) => t.id === initialTaskId) ?? null
    : null;

  const [packageId, setPackageId] = useState(initialPkg?.id || "");
  const selectedPkg = packages.find((p) => p.id === packageId) ?? packages[0];

  const checkpointOptions = (selectedPkg?.tasks || []).filter(
    (t) => t.isGate && t.status !== "QC_PASSED" && t.status !== "SKIPPED"
  );
  const defaultCheckpoint =
    lockedTask ??
    checkpointOptions.find((t) => t.readyToAct) ??
    checkpointOptions[0] ??
    null;

  const [taskId, setTaskId] = useState(defaultCheckpoint?.id || "");
  const selectedTask =
    lockedTask ??
    selectedPkg?.tasks.find((t) => t.id === taskId) ??
    null;

  const [scope, setScope] = useState(
    lockedTask
      ? `${lockedTask.code} · ${lockedTask.name}`
      : defaultCheckpoint
      ? `${defaultCheckpoint.code} · ${defaultCheckpoint.name}`
      : initialPkg
      ? `ตรวจรับงาน ${initialPkg.name} (${initialPkg.zone})`
      : ""
  );
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [createdNo, setCreatedNo] = useState<string | null>(null);

  const todayLabel = new Date().toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const nextPkg = packages.find((p) => p.id === nextPkgId);
    if (nextPkg) {
      const nextGate =
        nextPkg.tasks.find(
          (t) => t.isGate && t.status !== "QC_PASSED" && t.status !== "SKIPPED" && t.readyToAct
        ) ??
        nextPkg.tasks.find(
          (t) => t.isGate && t.status !== "QC_PASSED" && t.status !== "SKIPPED"
        ) ??
        null;
      setTaskId(nextGate?.id || "");
      setScope(
        nextGate
          ? `${nextGate.code} · ${nextGate.name}`
          : `ตรวจรับงาน ${nextPkg.name} (${nextPkg.zone})`
      );
    }
  };

  const handleTaskChange = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    const t = selectedPkg?.tasks.find((item) => item.id === nextTaskId);
    if (t) {
      setScope(`${t.code} · ${t.name}`);
    } else if (selectedPkg) {
      setScope(`ตรวจรับงาน ${selectedPkg.name} (${selectedPkg.zone})`);
    }
  };

  const resolvedScope = selectedTask
    ? `${selectedTask.code} · ${selectedTask.name}`
    : scope.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!packageId || !resolvedScope) {
      setError("กรุณาเลือกชุดงานและระบุขอบเขตงานที่จะส่งตรวจ QC");
      return;
    }

    startTransition(async () => {
      try {
        const res = await requestMobileQcInspectionAction({
          projectId,
          packageId,
          taskId: selectedTask?.id || undefined,
          scope: resolvedScope,
          notes,
          photoUrls: [],
        });
        setCreatedNo(res.inspectionNo);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถส่งคำขอตรวจ QC ได้");
      }
    });
  };

  if (createdNo) {
    return (
      <div className="space-y-4">
        <aside className="m-info green space-y-1">
          <div className="flex items-center gap-2 text-[#087E68] font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>ส่งคำขอตรวจ QC เรียบร้อย ({createdNo})</span>
          </div>
          <p>
            ระบบส่งรายการให้เจ้าหน้าที่ QC แล้ว ขั้นตอนถัดไปจะปลดล็อกเมื่อเจ้าหน้าที่ QC อนุมัติผ่าน
          </p>
        </aside>
        <div className="space-y-2">
          <Link
            href={`/m/site/qc?projectId=${encodeURIComponent(projectId)}`}
            className="m-button"
          >
            กลับหน้ารายการตรวจ QC
          </Link>
          <Link
            href={`/m/site/work?projectId=${encodeURIComponent(projectId)}`}
            className="m-button secondary"
          >
            กลับหน้าชุดงานและขั้นตอน
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {lockedTask ? (
        <section className="rounded-2xl bg-[#EEF5FF] border border-[#D3E5FC] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#0964DE]">
              สรุปข้อมูลคำขอตรวจคุณภาพ
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#64799B]">
              <Lock className="w-3 h-3" /> กำหนดโดยระบบ
            </span>
          </div>
          <dl className="space-y-1.5 text-xs pt-1 border-t border-[#D3E5FC]">
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-[#64799B]">โครงการ</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">
                {projectCode} · {projectName}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-[#64799B]">ชุดงาน</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">
                {selectedPkg ? `${selectedPkg.code} · ${selectedPkg.name}` : "—"}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-[#64799B]">จุดอนุมัติ</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">
                {lockedTask.code} · {lockedTask.name}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-[#64799B]">โซน</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">
                {selectedPkg?.zone || "—"}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-20 shrink-0 text-[#64799B]">วันที่ส่งคำขอ</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">{todayLabel}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="m-card accent-blue space-y-3">
        {!lockedTask && (
          <>
            <div className="text-xs font-bold text-[#0964DE]">
              {projectCode} · {projectName}
            </div>

            <label className="m-field">
              <span className="m-field-label">ชุดงานที่ส่งตรวจ *</span>
              <select
                className="m-select"
                value={packageId}
                onChange={(e) => handlePackageChange(e.target.value)}
                required
              >
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name} ({p.zone})
                  </option>
                ))}
              </select>
            </label>

            {checkpointOptions.length > 0 && (
              <label className="m-field">
                <span className="m-field-label">จุดอนุมัติ QC ในชุดงาน</span>
                <select
                  className="m-select"
                  value={taskId}
                  onChange={(e) => handleTaskChange(e.target.value)}
                >
                  <option value="">ตรวจคุณภาพทั่วไปของชุดงาน</option>
                  {checkpointOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {!selectedTask && (
              <label className="m-field">
                <span className="m-field-label">ขอบเขตงาน / จุดที่ขอตรวจ *</span>
                <input
                  type="text"
                  className="m-input"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  placeholder="เช่น ตรวจแนวและระดับการติดตั้งเสา F01–F10"
                  required
                />
              </label>
            )}
          </>
        )}

        <label className="m-field">
          <span className="m-field-label">รายละเอียด / หมายเหตุสำหรับ QC (ถ้ามี)</span>
          <textarea
            className="m-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ระบุเวลานัดตรวจ รายละเอียดความพร้อม หรือหมายเหตุเพิ่มเติม"
          />
        </label>
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" disabled={isPending} className="m-button">
        {isPending ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <ShieldCheck className="w-4 h-4" />
        )}
        <span>{isPending ? "กำลังส่งคำขอตรวจ..." : "ยืนยันส่งคำขอตรวจคุณภาพ (QC)"}</span>
      </button>
    </form>
  );
}
