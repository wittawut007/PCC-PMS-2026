"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, X } from "lucide-react";
import type { UploadedMobilePhoto } from "./MobilePhotoUploader";

export interface ReviewRow {
  label: string;
  value: string;
}

interface MobileReviewSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  rows: ReviewRow[];
  photos?: UploadedMobilePhoto[];
  busy?: boolean;
  error?: string | null;
  confirmLabel?: string;
  children?: React.ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}

export function MobileReviewSheet({
  open,
  title,
  subtitle,
  rows,
  photos = [],
  busy = false,
  error,
  confirmLabel = "ยืนยันบันทึก",
  children,
  onConfirm,
  onClose,
}: MobileReviewSheetProps) {
  if (!open) return null;

  return (
    <div className="m-modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="m-modal-sheet">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#E3ECF7]">
          <div>
            <span className="text-[11px] font-bold text-[#0964DE]">ตรวจสอบก่อนส่งข้อมูล</span>
            <h2 className="text-[16px] font-extrabold text-[#0D2B62] mt-0.5">{title}</h2>
            {subtitle && <p className="text-xs text-[#64799B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="m-icon-btn"
            aria-label="ปิดหน้าต่างตรวจทาน"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <aside className="m-info !p-3">
          <h2 className="!text-xs">ยังไม่ถือว่าบันทึกจนกว่าจะกดยืนยัน</h2>
          <p className="!text-[11px]">
            กรุณาตรวจสอบรายละเอียดและภาพหลักฐานด้านล่างให้ถูกต้องก่อนส่งเข้าระบบ
          </p>
        </aside>

        <dl className="space-y-2 text-xs bg-[#F8FAFD] border border-[#E3ECF7] rounded-xl p-3">
          {rows.map((row, idx) => (
            <div key={idx} className="flex justify-between gap-3">
              <dt className="text-[#64799B] shrink-0">{row.label}</dt>
              <dd className="font-bold text-[#0D2B62] text-right break-words">{row.value || "—"}</dd>
            </div>
          ))}
        </dl>

        {children}

        {!children && photos.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#0D2B62]">
              ภาพหลักฐานที่จะบันทึก ({photos.length} ภาพ)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p) => (
                <img
                  key={p.id}
                  src={p.url}
                  alt={p.filename}
                  className="w-full h-16 object-cover rounded-lg bg-[#EDF4FF]"
                />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="m-info red flex items-start gap-2 !p-2.5 text-xs" role="alert">
            <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="m-button"
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{busy ? "กำลังบันทึกข้อมูล..." : confirmLabel}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="m-button secondary"
          >
            กลับไปแก้ไข
          </button>
        </div>
      </div>
    </div>
  );
}
