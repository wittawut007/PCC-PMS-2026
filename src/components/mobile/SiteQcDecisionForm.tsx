"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, MapPin, ShieldCheck } from "lucide-react";
import { decideMobileQcInspectionAction } from "@/app/actions/mobile-site";
import {
  MobileCameraCapture,
  formatCaptureTime,
  formatCoords,
  type CapturedMobilePhoto,
} from "./MobileCameraCapture";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface ChecklistItem {
  label: string;
  checked: boolean;
}

interface SiteQcDecisionFormProps {
  inspectionId: string;
  projectId: string;
  inspectionNo: string;
  scope: string;
  currentStatus: string;
  canDecide: boolean;
  initialChecklist: ChecklistItem[];
  initialNotes: string;
  existingPhotos: string[];
  backHref?: string;
}

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { label: "ตำแหน่ง แนวเส้น และระดับความสูงตรงตามแบบก่อสร้าง", checked: false },
  { label: "การยึดต่อ โครงสร้าง และความมั่นคงแข็งแรงผ่านเกณฑ์", checked: false },
  { label: "สภาพผิวคอนกรีต รอยต่อ และความเรียบร้อยไม่มีรอยแตกร้าว", checked: false },
];

export function SiteQcDecisionForm({
  inspectionId,
  projectId,
  inspectionNo,
  scope,
  currentStatus,
  canDecide,
  initialChecklist,
  initialNotes,
  existingPhotos,
  backHref,
}: SiteQcDecisionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [checklist, setChecklist] = useState<ChecklistItem[]>(
    initialChecklist.length > 0 ? initialChecklist : DEFAULT_CHECKLIST
  );
  const [decision, setDecision] = useState<"APPROVED" | "RE_INSPECT" | "REJECTED">("APPROVED");
  const [notes, setNotes] = useState(initialNotes);
  const [photos, setPhotos] = useState<CapturedMobilePhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [doneResult, setDoneResult] = useState<{ status: string; ncrCode?: string | null } | null>(
    null
  );

  const toggleItem = (idx: number) => {
    setChecklist((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, checked: !item.checked } : item))
    );
  };

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (decision !== "APPROVED" && !notes.trim()) {
      setError("กรุณากรอกจุดบกพร่องหรือหมายเหตุที่ต้องแก้ไขก่อนส่งตรวจซ้ำ/ไม่ผ่าน");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await decideMobileQcInspectionAction({
          inspectionId,
          decision,
          notes,
          checklist,
          photoIds: photos.map((p) => p.id),
          photoUrls: photos.map((p) => p.url),
        });
        setShowReview(false);
        setDoneResult({ status: res.status, ncrCode: res.ncrCode });
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกผลตรวจ QC ได้");
      }
    });
  };

  const decisionLabels = {
    APPROVED: "ผ่าน QC (อนุมัติ)",
    RE_INSPECT: "ส่งตรวจซ้ำ (เปิด NCR)",
    REJECTED: "ไม่ผ่าน QC (เปิด NCR)",
  };

  if (doneResult) {
    return (
      <div className="space-y-4">
        <aside className={`m-info ${doneResult.status === "APPROVED" ? "green" : "orange"}`}>
          <div className="flex items-center gap-2 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>บันทึกผลตรวจ {inspectionNo} แล้ว ({doneResult.status})</span>
          </div>
          <p className="mt-1">
            {doneResult.ncrCode
              ? `ระบบสร้าง/เชื่อมรายการแก้ไข ${doneResult.ncrCode} ให้ทีมหน้างานแล้ว`
              : "อัปเดตสถานะความก้าวหน้าผ่าน QC เรียบร้อยแล้ว"}
          </p>
        </aside>
        <Link
          href={backHref || `/m/site/qc?projectId=${encodeURIComponent(projectId)}`}
          className="m-button"
        >
          กลับหน้ารายการตรวจ QC
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {existingPhotos.length > 0 && (
        <section className="m-card space-y-2">
          <h3 className="text-xs font-bold text-[#0D2B62]">ภาพประกอบใบตรวจ ({existingPhotos.length})</h3>
          <div className="m-photo-grid">
            {existingPhotos.map((src, i) => (
              <a
                key={src + i}
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                className="m-photo-thumb block"
              >
                <img src={src} alt={`ภาพตรวจ ${inspectionNo}`} />
              </a>
            ))}
          </div>
        </section>
      )}

      {!canDecide ? (
        <aside className="m-info">
          <h2>เฉพาะเจ้าหน้าที่ QC / PM เท่านั้นที่ลงผลรับรองได้</h2>
          <p>
            สถานะปัจจุบัน: {currentStatus} · วิศวกรหน้างานสามารถติดตามผลและแก้ไขรายการ NCR
            ที่เกี่ยวข้องได้
          </p>
        </aside>
      ) : (
        <form onSubmit={handleOpenReview} className="space-y-4">
          <section className="m-card space-y-2.5">
            <h3 className="text-xs font-bold text-[#0D2B62]">รายการตรวจสอบ (QC Checklist)</h3>
            {checklist.map((item, idx) => (
              <label key={idx} className="m-check-row">
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleItem(idx)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </section>

          <section className="m-card space-y-3">
            <div className="text-xs font-bold text-[#0D2B62]">ผลการตรวจรับคุณภาพ *</div>
            <div className="space-y-2">
              {(["APPROVED", "RE_INSPECT", "REJECTED"] as const).map((opt) => (
                <label
                  key={opt}
                  className={`m-check-row ${
                    decision === opt ? "!border-[#0964DE] !bg-[#F0F6FF]" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="qcDecision"
                    checked={decision === opt}
                    onChange={() => setDecision(opt)}
                  />
                  <span className="font-bold">{decisionLabels[opt]}</span>
                </label>
              ))}
            </div>

            <label className="m-field">
              <span className="m-field-label">
                หมายเหตุผลการตรวจ {decision !== "APPROVED" ? "*" : ""}
              </span>
              <textarea
                className="m-textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="บันทึกผลการตรวจวัด หรือรายละเอียดจุดที่ต้องแก้ไข"
              />
            </label>
          </section>

          <section className="m-card">
            <MobileCameraCapture
              projectId={projectId}
              category="qc"
              reference={inspectionNo}
              photos={photos}
              onChange={setPhotos}
              title="ภาพถ่ายหลักฐานการตรวจ QC"
              required={false}
              helperText="ถ่ายจากกล้องเท่านั้น · ระบบบีบอัดภาพและบันทึกวันที่ เวลา และพิกัด GPS อัตโนมัติ"
            />
          </section>

          {error && !showReview && (
            <div className="m-info red flex items-start gap-2 text-xs" role="alert">
              <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="m-button">
            <ShieldCheck className="w-4 h-4" />
            <span>ตรวจทานผลตรวจ QC</span>
          </button>

          <MobileReviewSheet
            open={showReview}
            title={`ยืนยันผลตรวจ ${inspectionNo}`}
            subtitle={scope}
            rows={[
              { label: "ผลการตรวจ", value: decisionLabels[decision] },
              {
                label: "Checklist",
                value: `ผ่าน ${checklist.filter((c) => c.checked).length}/${checklist.length} ข้อ`,
              },
              { label: "หมายเหตุ", value: notes || "—" },
            ]}
            busy={isPending}
            error={error}
            confirmLabel="ยืนยันลงผลตรวจ QC"
            onConfirm={handleConfirm}
            onClose={() => setShowReview(false)}
          >
            {photos.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0D2B62]">
                  ภาพถ่ายการตรวจ QC ({photos.length} ภาพ)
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
            )}
          </MobileReviewSheet>
        </form>
      )}
    </div>
  );
}
