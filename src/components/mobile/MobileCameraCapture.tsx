"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, Camera, Clock, ImagePlus, Loader2, MapPin, X } from "lucide-react";

export interface CapturedMobilePhoto {
  id: string;
  filename: string;
  url: string;
  capturedAt: string;
  latitude: number;
  longitude: number;
  gpsAccuracy: number | null;
  sizeBytes: number;
  originalSizeBytes: number;
  isDevTest?: boolean;
}

interface MobileCameraCaptureProps {
  projectId: string;
  category: "installation" | "qc" | "ncr" | "transport" | "general";
  reference?: string;
  maxPhotos?: number;
  photos: CapturedMobilePhoto[];
  onChange: (photos: CapturedMobilePhoto[]) => void;
  title?: string;
  required?: boolean;
  helperText?: string;
  disabled?: boolean;
}

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.72;
/** A photo just taken by the camera has a lastModified of "now"; album picks are older. */
const MAX_PHOTO_AGE_MS = 3 * 60 * 1000;
const IS_DEV = process.env.NODE_ENV === "development";
const DEV_FALLBACK_COORDS = { latitude: 13.7563, longitude: 100.5018, accuracy: 15 };

function getPosition(timeoutMs = 15000): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("อุปกรณ์นี้ไม่รองรับการระบุพิกัดตำแหน่ง (GPS)"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (err) => {
      if (err.code === err.PERMISSION_DENIED) {
        reject(new Error("กรุณาอนุญาตการเข้าถึงตำแหน่ง (GPS) เพื่อบันทึกพิกัดของภาพ"));
      } else {
        reject(new Error("ไม่สามารถระบุพิกัดตำแหน่งได้ กรุณาลองใหม่ในที่โล่ง"));
      }
    }, { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 30000 });
  });
}

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("ไม่สามารถประมวลผลภาพได้");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
  );
  if (!blob) throw new Error("ไม่สามารถบีบอัดภาพได้");
  return blob;
}

function formatKb(bytes: number) {
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("th-TH")} KB`;
}

export function formatCaptureTime(iso: string) {
  return new Date(iso).toLocaleString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatCoords(p: { latitude: number; longitude: number }) {
  return `${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}`;
}

export function MobileCameraCapture({
  projectId,
  category,
  reference,
  maxPhotos = 6,
  photos,
  onChange,
  title = "ภาพถ่ายหน้างาน",
  required = true,
  helperText = "ถ่ายจากกล้องเท่านั้น · ระบบบีบอัดภาพและบันทึกวันที่ เวลา และพิกัด GPS อัตโนมัติ",
  disabled = false,
}: MobileCameraCaptureProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const devInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCapture = async (
    fileList: FileList | null,
    mode: "camera" | "dev_test" = "camera"
  ) => {
    const file = fileList?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (devInputRef.current) devInputRef.current.value = "";
    if (!file || busy || disabled) return;
    setError(null);

    const isDevTest = mode === "dev_test" && IS_DEV;

    if (!file.type.startsWith("image/")) {
      setError("รองรับเฉพาะภาพถ่ายจากกล้องเท่านั้น");
      return;
    }
    if (!isDevTest && Date.now() - file.lastModified > MAX_PHOTO_AGE_MS) {
      setError("ไม่อนุญาตให้ใช้ภาพจากอัลบั้ม กรุณาถ่ายภาพใหม่จากกล้อง");
      return;
    }

    const capturedAt = new Date().toISOString();
    try {
      setBusy("กำลังระบุพิกัดตำแหน่ง...");
      let coords: { latitude: number; longitude: number; accuracy: number | null };
      if (isDevTest) {
        try {
          const position = await getPosition(3500);
          coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy ?? null,
          };
        } catch {
          coords = DEV_FALLBACK_COORDS;
        }
      } else {
        const position = await getPosition();
        coords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
        };
      }

      setBusy("กำลังบีบอัดภาพ...");
      const compressed = await compressImage(file);

      setBusy("กำลังอัปโหลดภาพ...");
      const stamp = capturedAt.replace(/[-:]/g, "").slice(0, 15);
      const formData = new FormData();
      formData.set("file", new File([compressed], `site-${stamp}.jpg`, { type: "image/jpeg" }));
      formData.set("projectId", projectId);
      formData.set("category", category);
      if (reference) formData.set("reference", reference);
      formData.set("capturedAt", capturedAt);
      formData.set("latitude", String(coords.latitude));
      formData.set("longitude", String(coords.longitude));
      formData.set("gpsAccuracy", String(coords.accuracy ?? ""));
      formData.set("captureSource", isDevTest ? "dev_test" : "camera");
      formData.set("originalSizeBytes", String(file.size));

      const res = await fetch("/api/mobile/upload", {
        method: "POST",
        body: formData,
        credentials: "same-origin",
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) throw new Error(payload?.error || "ไม่สามารถอัปโหลดภาพได้");

      onChange([
        ...photos,
        {
          id: payload.id,
          filename: payload.filename,
          url: payload.url,
          capturedAt,
          latitude: coords.latitude,
          longitude: coords.longitude,
          gpsAccuracy: coords.accuracy,
          sizeBytes: compressed.size,
          originalSizeBytes: file.size,
          isDevTest,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการถ่ายภาพ");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#0D2B62]">
          {title} {required ? <span className="text-[#B72839]">*</span> : ""}
        </span>
        <span className="text-[11px] font-semibold text-[#64799B]">
          {photos.length}/{maxPhotos} ภาพ
        </span>
      </div>
      {helperText && <p className="text-[11px] text-[#64799B]">{helperText}</p>}

      {photos.length > 0 && (
        <div className="space-y-2">
          {photos.map((photo, idx) => (
            <div
              key={photo.id}
              className="flex gap-2.5 p-2 rounded-xl border border-[#E3ECF7] bg-[#F8FAFD]"
            >
              <img
                src={photo.url}
                alt={photo.filename}
                className="w-16 h-16 rounded-lg object-cover bg-[#EDF4FF] shrink-0"
              />
              <div className="min-w-0 flex-1 text-[11px] text-[#425C80] space-y-0.5">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{formatCaptureTime(photo.capturedAt)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{formatCoords(photo)}</span>
                </div>
                <div className="text-[10.5px] text-[#7C90AD]">
                  บีบอัด {formatKb(photo.originalSizeBytes)} → {formatKb(photo.sizeBytes)}
                  {photo.gpsAccuracy ? ` · ±${Math.round(photo.gpsAccuracy)} ม.` : ""}
                  {photo.isDevTest && (
                    <span className="ml-1.5 inline-block px-1.5 py-0.2 rounded bg-[#FEF3C7] text-[#92400E] font-semibold text-[9.5px]">
                      โหมดพัฒนา
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={!!busy || disabled}
                onClick={() => onChange(photos.filter((_, i) => i !== idx))}
                className="self-start w-7 h-7 grid place-items-center rounded-lg text-[#B72839] hover:bg-[#FFEDF0]"
                aria-label={`ลบภาพที่ ${idx + 1}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={!!busy || disabled || photos.length >= maxPhotos}
        onClick={() => inputRef.current?.click()}
        className="m-button secondary !min-h-[46px]"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        <span>{busy || (photos.length === 0 ? "เปิดกล้องถ่ายภาพ" : "ถ่ายภาพเพิ่ม")}</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleCapture(e.target.files, "camera")}
      />

      {IS_DEV && (
        <>
          <button
            type="button"
            disabled={!!busy || disabled || photos.length >= maxPhotos}
            onClick={() => devInputRef.current?.click()}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-dashed border-[#D97706] bg-[#FFFBEB] text-[#92400E] text-xs font-bold flex items-center justify-center gap-2 transition hover:bg-[#FEF3C7] disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 shrink-0" />
            <span>เลือกภาพทดสอบ (โหมดพัฒนา)</span>
          </button>
          <input
            ref={devInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void handleCapture(e.target.files, "dev_test")}
          />
        </>
      )}

      {error && (
        <div className="m-info red flex items-start gap-2 !p-2.5 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
