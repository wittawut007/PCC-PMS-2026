"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { reportMobileTripIssueAction } from "@/app/actions/mobile-transport";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface TransportIssueFormProps {
  tripId: string;
  tripNo: string;
  projectId: string | null;
  projectName: string;
}

const ISSUE_CATEGORIES = [
  "การจราจรติดขัด",
  "รถขัดข้อง / ซ่อมบำรุง",
  "อุบัติเหตุระหว่างทาง",
  "สินค้าเสี่ยงเสียหาย",
  "หน้างานยังไม่พร้อมลงของ",
  "อื่นๆ",
];

function nowLocalInput(): string {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return now.toISOString().slice(0, 16);
}

export function TransportIssueForm({
  tripId,
  tripNo,
  projectId,
  projectName,
}: TransportIssueFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [issueCategory, setIssueCategory] = useState(ISSUE_CATEGORIES[0]);
  const [eventAt, setEventAt] = useState(nowLocalInput);
  const [delayMinutes, setDelayMinutes] = useState("");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!note.trim()) {
      setError("กรุณาระบุรายละเอียดเหตุการณ์ ตำแหน่ง และการแก้ไขเบื้องต้น");
      return;
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const isoEvent = new Date(`${eventAt}:00+07:00`).toISOString();
        await reportMobileTripIssueAction({
          tripId,
          issueCategory,
          delayMinutes: delayMinutes ? Number(delayMinutes) : undefined,
          note,
          eventAt: isoEvent,
          photos: photos.map((p) => p.url),
        });
        setShowReview(false);
        setSubmitted(true);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถส่งแจ้งปัญหาได้");
      }
    });
  };

  if (submitted) {
    return (
      <div className="space-y-4">
        <aside className="m-info green">
          <div className="flex items-center gap-2 font-bold text-sm text-[#087E68]">
            <CheckCircle2 className="w-5 h-5" />
            <span>บันทึกแจ้งปัญหาเที่ยว {tripNo} เรียบร้อย</span>
          </div>
          <p className="mt-1">ระบบบันทึกข้อมูลเข้าสู่ประวัติเหตุการณ์ให้ทีมงานติดตามต่อแล้ว</p>
        </aside>
        <Link
          href={`/m/transport/${encodeURIComponent(tripId)}`}
          className="m-button"
        >
          กลับหน้าอัปเดตสถานะเที่ยวงาน
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleOpenReview} className="space-y-4">
      <section className="m-card accent-orange space-y-3">
        <div className="text-xs font-bold text-[#C45F00]">
          {tripNo} · {projectName}
        </div>

        <label className="m-field">
          <span className="m-field-label">ประเภทเหตุการณ์ *</span>
          <select
            className="m-select"
            value={issueCategory}
            onChange={(e) => setIssueCategory(e.target.value)}
          >
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="m-field">
            <span className="m-field-label">เวลาเกิดเหตุ *</span>
            <input
              type="datetime-local"
              className="m-input"
              value={eventAt}
              onChange={(e) => setEventAt(e.target.value)}
              required
            />
          </label>

          <label className="m-field">
            <span className="m-field-label">คาดว่าล่าช้า (นาที)</span>
            <input
              type="number"
              min="0"
              className="m-input"
              value={delayMinutes}
              onChange={(e) => setDelayMinutes(e.target.value)}
              placeholder="เช่น 45"
            />
          </label>
        </div>

        <label className="m-field">
          <span className="m-field-label">รายละเอียด *</span>
          <textarea
            className="m-textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="ระบุสาเหตุ ตำแหน่งอ้างอิง และการแก้ไขเบื้องต้น"
            required
          />
        </label>
      </section>

      {projectId && (
        <section className="m-card">
          <MobilePhotoUploader
            projectId={projectId}
            category="transport"
            reference={`${tripNo}-ISSUE`}
            photos={photos}
            onChange={setPhotos}
            helperText="ถ่ายภาพประกอบเหตุการณ์ (ถ้ามี)"
          />
        </section>
      )}

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <button type="submit" className="m-button">
        <AlertTriangle className="w-4 h-4" />
        <span>ตรวจทานและแจ้งปัญหา</span>
      </button>

      <MobileReviewSheet
        open={showReview}
        title={`ยืนยันแจ้งปัญหา ${tripNo}`}
        subtitle={projectName}
        rows={[
          { label: "ประเภท", value: issueCategory },
          { label: "เวลาเกิดเหตุ", value: eventAt.replace("T", " ") },
          { label: "ล่าช้าโดยประมาณ", value: delayMinutes ? `${delayMinutes} นาที` : "—" },
          { label: "รายละเอียด", value: note },
        ]}
        photos={photos}
        busy={isPending}
        error={error}
        confirmLabel="ยืนยันแจ้งปัญหา"
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </form>
  );
}
