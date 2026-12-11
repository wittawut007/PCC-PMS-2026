"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CheckCircle2, Truck } from "lucide-react";
import type { TransportMobileTripItem } from "@/lib/mobile/transport-data";
import { advanceMobileTripStepAction } from "@/app/actions/mobile-transport";
import {
  MobilePhotoUploader,
  type UploadedMobilePhoto,
} from "./MobilePhotoUploader";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface TransportTripWorkflowProps {
  trip: TransportMobileTripItem;
  canAct: boolean;
}

function nowLocalInput(): string {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return now.toISOString().slice(0, 16);
}

export function TransportTripWorkflow({ trip, canAct }: TransportTripWorkflowProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [eventAt, setEventAt] = useState(nowLocalInput);
  const [note, setNote] = useState("");
  const [loadedQty, setLoadedQty] = useState(String(trip.cargoQty || 0));
  const [checks, setChecks] = useState({
    documents: false,
    cargo: false,
    vehicle: false,
  });
  const [odometer, setOdometer] = useState("");
  const [recipient, setRecipient] = useState("");
  const [documentNo, setDocumentNo] = useState(trip.deliveryNoteNo || "");
  const [photos, setPhotos] = useState<UploadedMobilePhoto[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const currentStep = trip.steps.find((s) => s.state === "current");

  const handleOpenReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentStep) return;

    if (photos.length === 0) {
      setError("กรุณาถ่ายหรือแนบภาพหลักฐานอย่างน้อย 1 ภาพก่อนบันทึกขั้นตอนนี้");
      return;
    }
    if (currentStep.key === "ready") {
      if (!checks.documents || !checks.cargo || !checks.vehicle) {
        setError("กรุณาติ๊กตรวจเอกสาร สินค้า และสภาพรถให้ครบทั้ง 3 ข้อ");
        return;
      }
      if (!Number.isFinite(Number(loadedQty)) || Number(loadedQty) <= 0) {
        setError("กรุณาระบุจำนวนสินค้าที่ตรวจนับให้ถูกต้อง");
        return;
      }
    }
    if (currentStep.key === "completed") {
      if (!recipient.trim() || !documentNo.trim()) {
        setError("กรุณาระบุชื่อผู้รับสินค้าและเลขที่เอกสารส่งมอบ");
        return;
      }
    }
    setShowReview(true);
  };

  const handleConfirm = () => {
    if (!currentStep) return;
    setError(null);
    startTransition(async () => {
      try {
        const isoEvent = new Date(`${eventAt}:00+07:00`).toISOString();
        await advanceMobileTripStepAction({
          tripId: trip.id,
          stepKey: currentStep.key,
          eventAt: isoEvent,
          note,
          photos: photos.map((p) => p.url),
          checks: currentStep.key === "ready" ? checks : undefined,
          loadedQty: currentStep.key === "ready" ? Number(loadedQty) : undefined,
          odometer: currentStep.key === "in_transit" ? odometer : undefined,
          recipient: currentStep.key === "completed" ? recipient : undefined,
          documentNo: currentStep.key === "completed" ? documentNo : undefined,
        });
        setShowReview(false);
        setPhotos([]);
        setNote("");
        setSuccessMsg(`บันทึกขั้นตอน "${currentStep.title}" เรียบร้อยแล้ว`);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถบันทึกสถานะได้");
      }
    });
  };

  const reviewRows = currentStep
    ? [
        { label: "เที่ยวขนส่ง", value: trip.tripNo },
        { label: "ขั้นตอน", value: `${currentStep.index}. ${currentStep.title}` },
        { label: "เวลาเหตุการณ์", value: eventAt.replace("T", " ") },
        ...(currentStep.key === "ready"
          ? [{ label: "จำนวนสินค้าที่รับ", value: `${loadedQty} ${trip.unit}` }]
          : []),
        ...(currentStep.key === "in_transit" && odometer
          ? [{ label: "เลขไมล์", value: `${odometer} กม.` }]
          : []),
        ...(currentStep.key === "completed"
          ? [
              { label: "ผู้รับสินค้า", value: recipient },
              { label: "เลขเอกสารส่งมอบ", value: documentNo },
            ]
          : []),
        { label: "หมายเหตุ", value: note || "—" },
      ]
    : [];

  return (
    <div className="space-y-4">
      {successMsg && (
        <aside className="m-info green flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#087E68] shrink-0 mt-0.5" />
          <div>
            <h2>บันทึกสำเร็จ</h2>
            <p>{successMsg}</p>
          </div>
        </aside>
      )}

      {trip.issues.length > 0 && (
        <aside className="m-info orange space-y-1">
          <h2>มีการแจ้งปัญหาในเที่ยวนี้ ({trip.issues.length} รายการ)</h2>
          {trip.issues.map((iss) => (
            <p key={iss.id}>
              • {iss.title}: {iss.note}
            </p>
          ))}
        </aside>
      )}

      <section className="space-y-2.5">
        <h2 className="text-sm font-bold text-[#0D2B62]">
          ลำดับขั้นตอนขนส่ง (ทำทีละขั้นพร้อมภาพหลักฐาน)
        </h2>

        <ol className="m-timeline">
          {trip.steps.map((step) => (
            <li key={step.key} className={`m-timeline-item ${step.state}`}>
              <span className="m-step-dot">
                {step.state === "done" ? <Check className="w-4 h-4 stroke-[2.5]" /> : step.index}
              </span>

              <article
                className={`m-card !p-4 space-y-2.5 ${
                  step.state === "current"
                    ? "accent-blue"
                    : step.state === "done"
                    ? "accent-green tint-green"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#0D2B62]">{step.title}</h3>
                  <span
                    className={`m-pill ${
                      step.state === "done"
                        ? "green"
                        : step.state === "current"
                        ? "blue"
                        : "gray"
                    }`}
                  >
                    {step.state === "done"
                      ? "เสร็จแล้ว"
                      : step.state === "current"
                      ? "ขั้นตอนปัจจุบัน"
                      : "ยังไม่เริ่ม"}
                  </span>
                </div>

                {step.timestampLabel && (
                  <p className="text-[11px] font-semibold text-[#087E68]">
                    {step.timestampLabel}
                  </p>
                )}

                {step.state === "done" && (
                  <>
                    {step.note && <p className="text-xs text-[#425C80]">{step.note}</p>}
                    {step.photos.length > 0 && (
                      <div className="m-photo-grid">
                        {step.photos.map((url, idx) => (
                          <a
                            key={url + idx}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="m-photo-thumb block"
                          >
                            <img src={url} alt={`หลักฐาน ${step.title}`} />
                          </a>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {step.state === "pending" && (
                  <p className="text-xs text-[#64799B]">รอทำขั้นตอนก่อนหน้าให้ครบก่อน</p>
                )}

                {step.state === "current" && (
                  <>
                    <p className="text-xs text-[#64799B]">{step.hint}</p>

                    {!canAct ? (
                      <p className="text-xs font-semibold text-[#B45309]">
                        บัญชีนี้ดูสถานะได้อย่างเดียว
                      </p>
                    ) : !trip.projectId ? (
                      <p className="text-xs text-[#B72839]">
                        เที่ยวงานนี้ยังไม่เชื่อมรหัสโครงการ จึงยังไม่สามารถแนบภาพหลักฐานได้
                      </p>
                    ) : (
                      <form onSubmit={handleOpenReview} className="space-y-3 pt-1">
                        <label className="m-field">
                          <span className="m-field-label">เวลาเหตุการณ์ *</span>
                          <input
                            type="datetime-local"
                            className="m-input"
                            value={eventAt}
                            onChange={(e) => setEventAt(e.target.value)}
                            required
                          />
                        </label>

                        {step.key === "ready" && (
                          <>
                            <label className="m-field">
                              <span className="m-field-label">
                                จำนวนสินค้าที่ตรวจรับ ({trip.unit}) *
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                className="m-input"
                                value={loadedQty}
                                onChange={(e) => setLoadedQty(e.target.value)}
                                required
                              />
                            </label>

                            <div className="space-y-2">
                              <label className="m-check-row">
                                <input
                                  type="checkbox"
                                  checked={checks.documents}
                                  onChange={(e) =>
                                    setChecks({ ...checks, documents: e.target.checked })
                                  }
                                />
                                <span>ตรวจเอกสารเที่ยวงานและใบกำกับสินค้าแล้ว</span>
                              </label>
                              <label className="m-check-row">
                                <input
                                  type="checkbox"
                                  checked={checks.cargo}
                                  onChange={(e) =>
                                    setChecks({ ...checks, cargo: e.target.checked })
                                  }
                                />
                                <span>ตรวจจำนวนและสภาพสินค้าก่อนขึ้นรถแล้ว</span>
                              </label>
                              <label className="m-check-row">
                                <input
                                  type="checkbox"
                                  checked={checks.vehicle}
                                  onChange={(e) =>
                                    setChecks({ ...checks, vehicle: e.target.checked })
                                  }
                                />
                                <span>ตรวจสภาพรถและการรัดยึดสินค้าปลอดภัย</span>
                              </label>
                            </div>
                          </>
                        )}

                        {step.key === "in_transit" && (
                          <label className="m-field">
                            <span className="m-field-label">เลขไมล์รถ (ไม่บังคับ)</span>
                            <input
                              type="number"
                              min="0"
                              className="m-input"
                              value={odometer}
                              onChange={(e) => setOdometer(e.target.value)}
                              placeholder="เช่น 145280"
                            />
                          </label>
                        )}

                        {step.key === "completed" && (
                          <>
                            <label className="m-field">
                              <span className="m-field-label">ชื่อผู้รับสินค้าหน้างาน *</span>
                              <input
                                type="text"
                                className="m-input"
                                value={recipient}
                                onChange={(e) => setRecipient(e.target.value)}
                                placeholder="เช่น นายสมชาย วิศวกรหน้างาน"
                                required
                              />
                            </label>
                            <label className="m-field">
                              <span className="m-field-label">เลขที่เอกสารส่งมอบ *</span>
                              <input
                                type="text"
                                className="m-input"
                                value={documentNo}
                                onChange={(e) => setDocumentNo(e.target.value)}
                                required
                              />
                            </label>
                          </>
                        )}

                        <label className="m-field">
                          <span className="m-field-label">หมายเหตุเพิ่มเติม</span>
                          <textarea
                            className="m-textarea !min-h-[68px]"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            placeholder="ระบุรายละเอียดเพิ่มเติม (ถ้ามี)"
                          />
                        </label>

                        <MobilePhotoUploader
                          projectId={trip.projectId}
                          category="transport"
                          reference={`${trip.tripNo}-${step.key}`}
                          photos={photos}
                          onChange={setPhotos}
                          required
                          helperText="บังคับแนบภาพหลักฐานอย่างน้อย 1 ภาพในขั้นตอนนี้"
                        />

                        {error && (
                          <div
                            className="m-info red flex items-start gap-2 !p-2.5 text-xs"
                            role="alert"
                          >
                            <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
                            <span>{error}</span>
                          </div>
                        )}

                        <button type="submit" className="m-button">
                          <Truck className="w-4 h-4" />
                          <span>ตรวจทานและบันทึก: {step.title}</span>
                        </button>
                      </form>
                    )}
                  </>
                )}
              </article>
            </li>
          ))}
        </ol>
      </section>

      {trip.status !== "COMPLETED" && trip.status !== "CANCELLED" && canAct && (
        <Link
          href={`/m/transport/${encodeURIComponent(trip.id)}/issue`}
          className="m-button secondary !text-[#B45309] !border-[#F4DCB9]"
        >
          <AlertTriangle className="w-4 h-4" />
          <span>แจ้งปัญหาการขนส่ง / ความล่าช้า</span>
        </Link>
      )}

      <MobileReviewSheet
        open={showReview}
        title={`ยืนยัน: ${currentStep?.title || ""}`}
        subtitle={`${trip.tripNo} · ${trip.projectName}`}
        rows={reviewRows}
        photos={photos}
        busy={isPending}
        error={error}
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </div>
  );
}
