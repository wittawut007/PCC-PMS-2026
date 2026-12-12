"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, PackageCheck } from "lucide-react";
import { submitMobileReceivingAction } from "@/app/actions/mobile-site";
import { validateReceivingQuantities } from "@/lib/mobile/site-validation";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteReceivingFormProps {
  tripId: string;
  tripNo: string;
  projectId: string;
  cargoDescription: string;
  expectedQty: number;
  unit: string;
  initialGoodQty?: number;
  initialBadQty?: number;
  initialMissingQty?: number;
  initialDamageNotes?: string;
  backHref?: string;
}

export function SiteReceivingForm({
  tripId,
  tripNo,
  projectId,
  cargoDescription,
  expectedQty,
  unit,
  initialGoodQty,
  initialBadQty,
  initialMissingQty,
  initialDamageNotes,
  backHref,
}: SiteReceivingFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [goodQty, setGoodQty] = useState(String(initialGoodQty ?? expectedQty));
  const [badQty, setBadQty] = useState(String(initialBadQty ?? 0));
  const [missingQty, setMissingQty] = useState(String(initialMissingQty ?? 0));
  const [damageNotes, setDamageNotes] = useState(initialDamageNotes ?? "");
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [savedStatus, setSavedStatus] = useState<string | null>(null);

  const good = Number(goodQty) || 0;
  const bad = Number(badQty) || 0;
  const missing = Number(missingQty) || 0;

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateReceivingQuantities({
      goodQty: good,
      badQty: bad,
      missingQty: missing,
      damageNotes,
    });
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await submitMobileReceivingAction({
          tripId,
          goodQty: good,
          badQty: bad,
          missingQty: missing,
          damageNotes,
          photoUrls: photos.map((p) => p.url),
        });
        setShowReview(false);
        setSavedStatus(res.status);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกตรวจรับวัสดุได้");
      }
    });
  };

  if (savedStatus) {
    return (
      <div className="space-y-4">
        <aside className="m-info green">
          <div className="flex items-center gap-2 font-bold text-sm text-[#087E68]">
            <CheckCircle2 className="w-5 h-5" />
            <span>บันทึกใบตรวจรับวัสดุ {tripNo} เรียบร้อย ({savedStatus})</span>
          </div>
          <p className="mt-1">
            ดี {good} · เสียหาย {bad} · ขาดส่ง {missing} {unit}
          </p>
        </aside>
        <Link
          href={backHref || `/m/site/receiving?projectId=${encodeURIComponent(projectId)}`}
          className="m-button"
        >
          กลับหน้ารายการตรวจรับวัสดุ
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleOpenReview} className="space-y-4">
      <section className="m-card accent-blue space-y-3">
        <div>
          <div className="text-xs font-bold text-[#0964DE]">{tripNo}</div>
          <h2 className="text-[15px] font-extrabold text-[#0D2B62]">
            {cargoDescription} · ยอดส่ง {expectedQty.toLocaleString("th-TH")} {unit}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="m-field">
            <span className="m-field-label text-[#087E68]">สภาพดี *</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className="m-input"
              value={goodQty}
              onChange={(e) => setGoodQty(e.target.value)}
              required
            />
          </label>
          <label className="m-field">
            <span className="m-field-label text-[#B45309]">เสียหาย</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className="m-input"
              value={badQty}
              onChange={(e) => setBadQty(e.target.value)}
            />
          </label>
          <label className="m-field">
            <span className="m-field-label text-[#B72839]">ขาดส่ง</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className="m-input"
              value={missingQty}
              onChange={(e) => setMissingQty(e.target.value)}
            />
          </label>
        </div>

        <label className="m-field">
          <span className="m-field-label">
            รายละเอียดสภาพวัสดุ / ส่วนต่าง {(bad > 0 || missing > 0) ? "*" : ""}
          </span>
          <textarea
            className="m-textarea"
            value={damageNotes}
            onChange={(e) => setDamageNotes(e.target.value)}
            placeholder="ระบุจุดที่ชำรุดหรือรายการที่ขาดส่ง (บังคับกรอกเมื่อมีของเสีย/ขาด)"
          />
        </label>
      </section>

      <section className="m-card">
        <MobilePhotoUploader
          projectId={projectId}
          category="transport"
          reference={tripNo}
          photos={photos}
          onChange={setPhotos}
          helperText="ถ่ายภาพวัสดุ ณ จุดลงของ หรือภาพส่วนที่เสียหาย"
        />
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <PackageCheck className="w-4 h-4" />
        <span>ตรวจทานใบตรวจรับวัสดุ</span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title={`ยืนยันใบตรวจรับ ${tripNo}`}
        subtitle={cargoDescription}
        rows={[
          { label: "สภาพดี", value: `${good} ${unit}` },
          { label: "เสียหาย", value: `${bad} ${unit}` },
          { label: "ขาดส่ง", value: `${missing} ${unit}` },
          { label: "สถานะรับ", value: bad > 0 || missing > 0 ? "รับบางส่วน / มีส่วนต่าง" : "รับครบสมบูรณ์" },
          { label: "หมายเหตุ", value: damageNotes || "—" },
        ]}
        photos={photos}
        busy={isPending}
        error={error}
        confirmLabel="ยืนยันออกใบตรวจรับ"
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </form>
  );
}
