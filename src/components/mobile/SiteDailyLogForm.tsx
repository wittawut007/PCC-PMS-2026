"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import type { SiteMobilePackageItem } from "@/lib/mobile/site-data";
import { createMobileDailyLogAction } from "@/app/actions/mobile-site";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteDailyLogFormProps {
  projectId: string;
  projectCode: string;
  projectName: string;
  packages: SiteMobilePackageItem[];
  initialPackageId?: string;
  initialTaskId?: string;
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

  const defaultPkg =
    packages.find((p) => p.id === initialPackageId) ??
    packages.find((p) => p.tasks.some((t) => t.id === initialTaskId)) ??
    packages[0];

  const [packageId, setPackageId] = useState(defaultPkg?.id || "");
  const selectedPkg = packages.find((p) => p.id === packageId) ?? packages[0];

  const defaultTask =
    selectedPkg?.tasks.find((t) => t.id === initialTaskId) ??
    selectedPkg?.tasks.find((t) => t.readyToAct) ??
    selectedPkg?.tasks[0];

  const [taskId, setTaskId] = useState(defaultTask?.id || "");
  const [logDate, setLogDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState(defaultPkg?.zone || "โซนหลัก");
  const [activity, setActivity] = useState(
    defaultTask ? `${defaultTask.code} · ${defaultTask.name}` : ""
  );
  const [quantity, setQuantity] = useState("10");
  const [unit, setUnit] = useState(defaultPkg?.unit || "แผ่น");
  const [workers, setWorkers] = useState("6");
  const [workHours, setWorkHours] = useState("8");
  const [issues, setIssues] = useState("");
  const [description, setDescription] = useState("");
  const [markTaskDone, setMarkTaskDone] = useState(false);
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [savedLogId, setSavedLogId] = useState<string | null>(null);

  const selectedTask = selectedPkg?.tasks.find((t) => t.id === taskId);

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const nextPkg = packages.find((p) => p.id === nextPkgId);
    if (nextPkg) {
      setLocation(nextPkg.zone || "โซนหลัก");
      setUnit(nextPkg.unit || "หน่วย");
      const firstReady = nextPkg.tasks.find((t) => t.readyToAct) ?? nextPkg.tasks[0];
      setTaskId(firstReady?.id || "");
      if (firstReady) setActivity(`${firstReady.code} · ${firstReady.name}`);
    }
  };

  const handleTaskChange = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    const t = selectedPkg?.tasks.find((item) => item.id === nextTaskId);
    if (t) setActivity(`${t.code} · ${t.name}`);
  };

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!packageId) {
      setError("กรุณาเลือกชุดงาน");
      return;
    }
    if (!activity.trim()) {
      setError("กรุณาระบุกิจกรรมหรืองานที่ทำ");
      return;
    }
    if (!location.trim()) {
      setError("กรุณาระบุตำแหน่งหรือโซนหน้างาน");
      return;
    }
    const qtyNum = Number(quantity);
    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      setError("กรุณาระบุปริมาณผลงานที่ถูกต้อง");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await createMobileDailyLogAction({
          projectId,
          packageId,
          taskId: taskId || undefined,
          logDate,
          location,
          activity,
          quantity: Number(quantity) || 0,
          unit,
          workers: Number(workers) || 1,
          workHours: Number(workHours) || 8,
          issues,
          description,
          markTaskDone,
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
            ระบบบันทึกผลงาน {quantity} {unit} และภาพถ่าย {photos.length} ภาพเข้าสู่โครงการ{" "}
            {projectCode} แล้ว (สถานะรอตรวจ QC)
          </p>
        </aside>

        <div className="space-y-2">
          <Link
            href={`/m/site/qc/new?projectId=${encodeURIComponent(projectId)}&packageId=${encodeURIComponent(packageId)}`}
            className="m-button"
          >
            ส่งคำขอตรวจ QC ต่อ
          </Link>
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

  return (
    <form onSubmit={handleOpenReview} className="space-y-4">
      <section className="m-card accent-blue space-y-3">
        <div className="text-xs font-bold text-[#0964DE]">
          {projectCode} · {projectName}
        </div>

        <label className="m-field">
          <span className="m-field-label">ชุดงาน (Work Package) *</span>
          <select
            className="m-select"
            value={packageId}
            onChange={(e) => handlePackageChange(e.target.value)}
            required
          >
            {packages.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.code} · {pkg.name} ({pkg.zone})
              </option>
            ))}
          </select>
        </label>

        {selectedPkg && selectedPkg.tasks.length > 0 && (
          <label className="m-field">
            <span className="m-field-label">ขั้นตอนในแผนงาน</span>
            <select
              className="m-select"
              value={taskId}
              onChange={(e) => handleTaskChange(e.target.value)}
            >
              <option value="">ระบุกิจกรรมทั่วไป</option>
              {selectedPkg.tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} · {t.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="m-field">
            <span className="m-field-label">วันที่ปฏิบัติงาน *</span>
            <input
              type="date"
              className="m-input"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              required
            />
          </label>

          <label className="m-field">
            <span className="m-field-label">โซน / ตำแหน่ง *</span>
            <input
              type="text"
              className="m-input"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="เช่น ช่วงเสา F01–F05"
              required
            />
          </label>
        </div>

        <label className="m-field">
          <span className="m-field-label">กิจกรรม / รายละเอียดงาน *</span>
          <input
            type="text"
            className="m-input"
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="เช่น ติดตั้งแผ่นรั้วสำเร็จรูป"
            required
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="m-field">
            <span className="m-field-label">ปริมาณผลงาน *</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className="m-input"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              required
            />
          </label>

          <label className="m-field">
            <span className="m-field-label">หน่วย *</span>
            <input
              type="text"
              className="m-input"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              required
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="m-field">
            <span className="m-field-label">จำนวนช่าง (คน)</span>
            <input
              type="number"
              min="1"
              className="m-input"
              value={workers}
              onChange={(e) => setWorkers(e.target.value)}
            />
          </label>

          <label className="m-field">
            <span className="m-field-label">ชั่วโมงทำงาน</span>
            <input
              type="number"
              min="0.5"
              step="0.5"
              className="m-input"
              value={workHours}
              onChange={(e) => setWorkHours(e.target.value)}
            />
          </label>
        </div>

        <label className="m-field">
          <span className="m-field-label">รายละเอียดเพิ่มเติม</span>
          <textarea
            className="m-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="ระบุความคืบหน้า สภาพงาน หรือหมายเหตุหน้างาน"
          />
        </label>

        <label className="m-field">
          <span className="m-field-label">ปัญหา / อุปสรรค (ถ้ามี)</span>
          <input
            type="text"
            className="m-input"
            value={issues}
            onChange={(e) => setIssues(e.target.value)}
            placeholder="เช่น ฝนตกช่วงบ่าย รอวัสดุเพิ่มเติม"
          />
        </label>

        {selectedTask && (
          <label className="m-check-row">
            <input
              type="checkbox"
              checked={markTaskDone}
              onChange={(e) => setMarkTaskDone(e.target.checked)}
            />
            <div>
              <div className="font-bold">ยืนยันว่าขั้นตอน {selectedTask.code} เสร็จสิ้นแล้ว</div>
              <div className="text-[11px] text-[#64799B]">
                ระบบจะเปลี่ยนสถานะขั้นตอนเป็นเสร็จสิ้นและพร้อมส่งต่อ QC
              </div>
            </div>
          </label>
        )}
      </section>

      <section className="m-card">
        <MobilePhotoUploader
          projectId={projectId}
          category="installation"
          reference={selectedTask?.code || selectedPkg?.code}
          photos={photos}
          onChange={setPhotos}
          helperText="ถ่ายภาพหน้างานหรือเลือกภาพจากอัลบั้มเพื่อแนบกับรายงาน"
        />
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <ClipboardCheck className="w-4 h-4" />
        <span>ตรวจทานก่อนบันทึกผลงาน</span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title="ยืนยันบันทึกผลงานประจำวัน"
        subtitle={`${projectCode} · ${selectedPkg?.name || ""}`}
        rows={[
          { label: "วันที่", value: logDate },
          { label: "ตำแหน่ง", value: location },
          { label: "กิจกรรม", value: activity },
          { label: "ปริมาณผลงาน", value: `${quantity} ${unit}` },
          { label: "ทีมช่าง", value: `${workers} คน · ${workHours} ชม.` },
          ...(selectedTask
            ? [{ label: "สถานะขั้นตอน", value: markTaskDone ? "เสร็จสิ้น (รอ QC)" : "กำลังดำเนินการ" }]
            : []),
        ]}
        photos={photos}
        busy={isPending}
        error={error}
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </form>
  );
}
