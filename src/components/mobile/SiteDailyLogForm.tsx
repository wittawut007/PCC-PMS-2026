"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Lock, MapPin, ShieldCheck } from "lucide-react";
import type { SiteMobilePackageItem } from "@/lib/mobile/site-data";
import { createMobileDailyLogAction } from "@/app/actions/mobile-site";
import {
  MobileCameraCapture,
  formatCaptureTime,
  formatCoords,
  type CapturedMobilePhoto,
} from "./MobileCameraCapture";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteDailyLogFormProps {
  projectId: string;
  projectCode: string;
  projectName: string;
  packages: SiteMobilePackageItem[];
  initialPackageId?: string;
  initialTaskId?: string;
}

function localToday() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatThaiDay(isoDate: string) {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function SiteDailyLogForm({
  projectId,
  projectCode,
  projectName,
  packages,
  initialPackageId,
  initialTaskId,
}: SiteDailyLogFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Context is fixed by the step the user opened — not editable here.
  const pkg =
    packages.find((p) => p.id === initialPackageId) ??
    packages.find((p) => p.tasks.some((t) => t.id === initialTaskId)) ??
    packages[0];
  const task =
    pkg?.tasks.find((t) => t.id === initialTaskId) ??
    pkg?.tasks.find((t) => t.readyToAct) ??
    pkg?.tasks[0];

  const [logDate] = useState(localToday);
  const location = pkg?.zone || "โซนหลัก";
  const activity = task ? `${task.code} · ${task.name}` : pkg?.name || "";
  const unit = pkg?.unit || "หน่วย";

  const [quantity, setQuantity] = useState("");
  const [workers, setWorkers] = useState("");
  const [description, setDescription] = useState("");
  const [issues, setIssues] = useState("");
  const [photos, setPhotos] = useState<CapturedMobilePhoto[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!pkg) {
      setError("ไม่พบชุดงานสำหรับบันทึกผลงาน");
      return;
    }
    const qtyNum = Number(quantity);
    if (quantity.trim() === "" || !Number.isFinite(qtyNum) || qtyNum < 0) {
      setError("กรุณาระบุปริมาณงานที่ถูกต้อง");
      return;
    }
    const workersNum = Number(workers);
    if (workers.trim() === "" || !Number.isInteger(workersNum) || workersNum < 1) {
      setError("กรุณาระบุจำนวนคนงาน (อย่างน้อย 1 คน)");
      return;
    }
    if (!description.trim()) {
      setError("กรุณาระบุรายละเอียดงาน");
      return;
    }
    if (photos.length === 0) {
      setError("กรุณาถ่ายภาพหน้างานอย่างน้อย 1 ภาพ");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    if (!pkg) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await createMobileDailyLogAction({
          projectId,
          packageId: pkg.id,
          taskId: task?.id,
          logDate,
          location,
          activity,
          quantity: Number(quantity),
          unit,
          workers: Number(workers),
          workHours: 8,
          issues,
          description,
          photoIds: photos.map((p) => p.id),
          photoUrls: photos.map((p) => p.url),
        });
        setShowReview(false);
        setSavedLogId(res.logId);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกผลงานได้");
      }
    });
  };

  if (savedLogId) {
    return (
      <div className="space-y-4">
        <aside className="m-info green space-y-1">
          <div className="flex items-center gap-2 text-[#087E68] font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>บันทึกผลงานประจำวันสำเร็จ</span>
          </div>
          <p>
            ระบบบันทึกผลงาน {quantity} {unit} และภาพถ่าย {photos.length} ภาพ (พร้อมวันเวลาและพิกัด)
            เข้าสู่โครงการ {projectCode} แล้ว
          </p>
        </aside>
        <div className="space-y-2">
          {pkg && (
            <Link
              href={`/m/site/qc/new?projectId=${encodeURIComponent(projectId)}&packageId=${encodeURIComponent(pkg.id)}`}
              className="m-button"
            >
              ส่งคำขอตรวจ QC ต่อ
            </Link>
          )}
          <Link
            href={`/m/site?projectId=${encodeURIComponent(projectId)}`}
            className="m-button secondary"
          >
            กลับหน้างานวันนี้
          </Link>
        </div>
      </div>
    );
  }

  const contextRows = [
    { label: "ชุดงาน", value: pkg ? `${pkg.code} · ${pkg.name}` : "—" },
    { label: "ขั้นตอน", value: activity || "—" },
    { label: "วันที่", value: formatThaiDay(logDate) },
    { label: "โซน", value: location },
  ];

  if (pkg && task && task.isGate) {
    const isWaitingQc = task.activeInspection?.status === "PENDING";
    return (
      <div className="space-y-3">
        <section className="rounded-2xl bg-[#FFF4E6] border border-[#F4DCB9] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#9A4A06]">
              {projectCode} · {projectName}
            </span>
            <span className="m-pill orange">จุดอนุมัติ QC</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-[14px] font-extrabold text-[#0D2B62]">
                ขั้นตอนนี้เป็นจุดอนุมัติโดย QC — ไม่อนุญาตให้พนักงานหน้างานบันทึกผลงานเอง
              </h2>
              <p className="text-xs text-[#64799B]">
                ต้องส่งคำขอตรวจคุณภาพประจำจุดนี้ไปยังเจ้าหน้าที่ QC และรอจนกว่า QC จะอนุมัติผ่านจึงจะดำเนินการขั้นตอนถัดไปได้
              </p>
            </div>
          </div>

          <dl className="space-y-1.5 text-xs pt-2 border-t border-[#F4DCB9]">
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-[#64799B]">ชุดงาน</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">
                {pkg.code} · {pkg.name}
              </dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-[#64799B]">จุดอนุมัติ</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">{activity}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-16 shrink-0 text-[#64799B]">โซน</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">{location}</dd>
            </div>
          </dl>
        </section>

        {isWaitingQc && task.activeInspection ? (
          <>
            <aside className="m-info">
              <h2>
                ส่งคำขอตรวจแล้ว ({task.activeInspection.inspectionNo})
              </h2>
              <p>กำลังรอเจ้าหน้าที่ QC ตรวจสอบและลงผล เมื่อผ่านแล้วจะปลดล็อกขั้นตอนถัดไปให้อัตโนมัติ</p>
            </aside>
            <Link
              href={`/m/site/qc/${encodeURIComponent(task.activeInspection.id)}`}
              className="m-button"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>ติดตามผลตรวจ QC</span>
            </Link>
          </>
        ) : (
          <Link
            href={`/m/site/qc/new?projectId=${encodeURIComponent(
              projectId
            )}&packageId=${encodeURIComponent(pkg.id)}&taskId=${encodeURIComponent(task.id)}`}
            className="m-button"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>ส่งคำขอตรวจคุณภาพประจำจุดนี้</span>
          </Link>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleOpenReview} className="space-y-3">
      {/* Fixed context — tells the user which step they are reporting on */}
      <section className="rounded-2xl bg-[#EEF5FF] border border-[#D3E5FC] p-3.5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] font-bold text-[#0964DE]">
            {projectCode} · {projectName}
          </span>
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#64799B]">
            <Lock className="w-3 h-3" /> กำหนดโดยระบบ
          </span>
        </div>
        <dl className="space-y-1.5 text-xs">
          {contextRows.map((row) => (
            <div key={row.label} className="flex gap-3">
              <dt className="w-14 shrink-0 text-[#64799B]">{row.label}</dt>
              <dd className="font-bold text-[#0D2B62] min-w-0 break-words">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="m-card accent-blue space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="m-field">
            <span className="m-field-label">ปริมาณงาน ({unit}) *</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className="m-input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
              required
            />
          </label>
          <label className="m-field">
            <span className="m-field-label">จำนวนคนงาน (คน) *</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              className="m-input"
              value={workers}
              onChange={(e) => setWorkers(e.target.value)}
              placeholder="0"
              required
            />
          </label>
        </div>

        <label className="m-field">
          <span className="m-field-label">รายละเอียด *</span>
          <textarea
            className="m-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="ระบุความคืบหน้าและสภาพงานวันนี้"
            required
          />
        </label>

        <label className="m-field">
          <span className="m-field-label">ปัญหาที่พบ (ถ้ามี)</span>
          <input
            type="text"
            className="m-input"
            value={issues}
            onChange={(e) => setIssues(e.target.value)}
            placeholder="เช่น ฝนตกช่วงบ่าย รอวัสดุเพิ่มเติม"
          />
        </label>
      </section>

      <section className="m-card">
        <MobileCameraCapture
          projectId={projectId}
          category="installation"
          reference={task?.code || pkg?.code}
          photos={photos}
          onChange={setPhotos}
        />
      </section>

      {error && !showReview && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <ClipboardCheck className="w-4 h-4" />
        <span>ตรวจทานการบันทึกข้อมูล</span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title="ยืนยันบันทึกผลงานประจำวัน"
        subtitle={`${projectCode} · ${projectName}`}
        rows={[
          ...contextRows,
          { label: "ปริมาณงาน", value: `${quantity} ${unit}` },
          { label: "จำนวนคนงาน", value: `${workers} คน` },
          { label: "รายละเอียด", value: description },
          { label: "ปัญหาที่พบ", value: issues || "ไม่มี" },
        ]}
        busy={isPending}
        error={error}
        confirmLabel="ยืนยันบันทึกข้อมูล"
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      >
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[#0D2B62]">
            ภาพถ่ายหน้างาน ({photos.length} ภาพ)
          </div>
          {photos.map((p) => (
            <div
              key={p.id}
              className="flex gap-2.5 p-2 rounded-xl border border-[#E3ECF7] bg-[#F8FAFD]"
            >
              <img
                src={p.url}
                alt={p.filename}
                className="w-14 h-14 rounded-lg object-cover bg-[#EDF4FF] shrink-0"
              />
              <div className="min-w-0 text-[11px] text-[#425C80] space-y-0.5">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  {formatCaptureTime(p.capturedAt)}
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{formatCoords(p)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </MobileReviewSheet>
    </form>
  );
}
