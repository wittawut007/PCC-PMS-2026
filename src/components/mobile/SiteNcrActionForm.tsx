"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { submitMobileNcrAction } from "@/app/actions/mobile-site";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteNcrActionFormProps {
  ncrId: string;
  projectId: string;
  code: string;
  status: string;
  canFix: boolean;
  canClose: boolean;
  backHref?: string;
}

export function SiteNcrActionForm({
  ncrId,
  projectId,
  code,
  status,
  canFix,
  canClose,
  backHref,
}: SiteNcrActionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const defaultMode: "SUBMIT_CORRECTION" | "CLOSE" =
    canClose && status === "PENDING_REVIEW" ? "CLOSE" : "SUBMIT_CORRECTION";

  const [actionType, setActionType] = useState<"SUBMIT_CORRECTION" | "CLOSE">(defaultMode);
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [doneStatus, setDoneStatus] = useState<string | null>(null);

  if (status === "CLOSED" || doneStatus) {
    return (
      <div className="space-y-3">
        <aside className="m-info green">
          <div className="flex items-center gap-2 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {doneStatus ? `อัปเดตสถานะ ${code} แล้ว (${doneStatus})` : `รายการ ${code} ปิดเรียบร้อยแล้ว`}
            </span>
          </div>
        </aside>
        <Link
          href={backHref || `/m/site/qc?projectId=${encodeURIComponent(projectId)}`}
          className="m-button secondary"
        >
          กลับหน้าตรวจงานและ NCR
        </Link>
      </div>
    );
  }

  if (!canFix && !canClose) return null;

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!notes.trim()) {
      setError("กรุณากรอกรายละเอียดการแก้ไขหรือผลการทวนสอบ");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await submitMobileNcrAction({
          ncrId,
          actionType,
          notes,
          photoUrls: photos.map((p) => p.url),
        });
        setShowReview(false);
        setDoneStatus(res.status);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึก NCR ได้");
      }
    });
  };

  return (
    <form onSubmit={handleReview} className="space-y-4">
      <section className="m-card space-y-3">
        <h3 className="text-xs font-bold text-[#0D2B62]">ดำเนินการแก้ไข / ปิด NCR</h3>

        {canFix && canClose && (
          <div className="m-action-grid">
            <button
              type="button"
              onClick={() => setActionType("SUBMIT_CORRECTION")}
              className={`m-button !min-h-[40px] !text-xs ${
                actionType === "SUBMIT_CORRECTION" ? "" : "secondary"
              }`}
            >
              ส่งแก้ไขเพื่อตรวจซ้ำ
            </button>
            <button
              type="button"
              onClick={() => setActionType("CLOSE")}
              className={`m-button !min-h-[40px] !text-xs ${
                actionType === "CLOSE" ? "" : "secondary"
              }`}
            >
              ปิด NCR (QC ผ่าน)
            </button>
          </div>
        )}

        <label className="m-field">
          <span className="m-field-label">
            {actionType === "CLOSE" ? "บันทึกการตรวจทวนสอบก่อนปิด *" : "รายละเอียดการแก้ไข *"}
          </span>
          <textarea
            className="m-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              actionType === "CLOSE"
                ? "ยืนยันการแก้ไขถูกต้องตามมาตรฐาน"
                : "ระบุวิธีแก้ไขที่ดำเนินการแล้ว เช่น ซ่อมผิวและแต่งแนวรอยต่อใหม่"
            }
            required
          />
        </label>
      </section>

      <section className="m-card">
        <MobilePhotoUploader
          projectId={projectId}
          category="ncr"
          reference={code}
          photos={photos}
          onChange={setPhotos}
          helperText="แนบภาพหลังการแก้ไข"
        />
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <ShieldAlert className="w-4 h-4" />
        <span>
          {actionType === "CLOSE" ? "ตรวจทานและปิด NCR" : "ตรวจทานส่งแก้ไขเพื่อตรวจซ้ำ"}
        </span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title={actionType === "CLOSE" ? `ยืนยันปิด ${code}` : `ยืนยันส่งแก้ไข ${code}`}
        rows={[
          {
            label: "การดำเนินการ",
            value: actionType === "CLOSE" ? "ปิดรายการ NCR" : "ส่งตรวจซ้ำ (PENDING_REVIEW)",
          },
          { label: "รายละเอียด", value: notes },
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
