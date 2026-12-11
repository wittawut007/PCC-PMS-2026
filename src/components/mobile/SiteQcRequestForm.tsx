"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import type { SiteMobilePackageItem } from "@/lib/mobile/site-data";
import { requestMobileQcInspectionAction } from "@/app/actions/mobile-site";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteQcRequestFormProps {
  projectId: string;
  projectCode: string;
  projectName: string;
  packages: SiteMobilePackageItem[];
  initialPackageId?: string;
}

export function SiteQcRequestForm({
  projectId,
  projectCode,
  projectName,
  packages,
  initialPackageId,
}: SiteQcRequestFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const defaultPkg = packages.find((p) => p.id === initialPackageId) ?? packages[0];
  const [packageId, setPackageId] = useState(defaultPkg?.id || "");
  const [scope, setScope] = useState(
    defaultPkg ? `ตรวจรับงาน ${defaultPkg.name} (${defaultPkg.zone})` : ""
  );
  const [drawingRef, setDrawingRef] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [createdNo, setCreatedNo] = useState<string | null>(null);

  const selectedPkg = packages.find((p) => p.id === packageId) ?? packages[0];

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!packageId || !scope.trim()) {
      setError("กรุณาเลือกชุดงานและระบุขอบเขตงานที่จะส่งตรวจ QC");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await requestMobileQcInspectionAction({
          projectId,
          packageId,
          scope,
          drawingRef,
          notes,
          photoUrls: photos.map((p) => p.url),
        });
        setShowReview(false);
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
          <p>ระบบส่งรายการให้เจ้าหน้าที่ QC แล้ว สามารถติดตามผลได้ในหน้าตรวจงาน</p>
        </aside>
        <Link
          href={`/m/site/qc?projectId=${encodeURIComponent(projectId)}`}
          className="m-button"
        >
          กลับหน้ารายการตรวจ QC
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleReview} className="space-y-4">
      <section className="m-card accent-blue space-y-3">
        <div className="text-xs font-bold text-[#0964DE]">
          {projectCode} · {projectName}
        </div>

        <label className="m-field">
          <span className="m-field-label">ชุดงานที่ส่งตรวจ *</span>
          <select
            className="m-select"
            value={packageId}
            onChange={(e) => {
              setPackageId(e.target.value);
              const nextPkg = packages.find((p) => p.id === e.target.value);
              if (nextPkg) setScope(`ตรวจรับงาน ${nextPkg.name} (${nextPkg.zone})`);
            }}
            required
          >
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name} ({p.zone})
              </option>
            ))}
          </select>
        </label>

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

        <label className="m-field">
          <span className="m-field-label">แบบอ้างอิง / Drawing</span>
          <input
            type="text"
            className="m-input"
            value={drawingRef}
            onChange={(e) => setDrawingRef(e.target.value)}
            placeholder="เช่น DWG-F-101 Rev.02"
          />
        </label>

        <label className="m-field">
          <span className="m-field-label">หมายเหตุ / เวลานัดตรวจ</span>
          <textarea
            className="m-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ระบุเวลานัดหมายหรือรายละเอียดเพิ่มเติมสำหรับ QC"
          />
        </label>
      </section>

      <section className="m-card">
        <MobilePhotoUploader
          projectId={projectId}
          category="qc"
          reference={selectedPkg?.code}
          photos={photos}
          onChange={setPhotos}
          helperText="แนบภาพความพร้อมก่อนตรวจ QC"
        />
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <ShieldCheck className="w-4 h-4" />
        <span>ตรวจทานคำขอตรวจ QC</span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title="ยืนยันส่งคำขอตรวจคุณภาพ (QC)"
        subtitle={`${projectCode} · ${selectedPkg?.name || ""}`}
        rows={[
          { label: "ชุดงาน", value: selectedPkg ? `${selectedPkg.code} · ${selectedPkg.name}` : "—" },
          { label: "ขอบเขตตรวจ", value: scope },
          { label: "แบบอ้างอิง", value: drawingRef || "—" },
          { label: "หมายเหตุ", value: notes || "—" },
        ]}
        photos={photos}
        busy={isPending}
        error={error}
        confirmLabel="ยืนยันส่งคำขอตรวจ"
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </form>
  );
}
