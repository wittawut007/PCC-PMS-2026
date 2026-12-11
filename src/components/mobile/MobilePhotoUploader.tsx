"use client";

import React, { useRef, useState } from "react";
import { Camera, Image as ImageIcon, Loader2, X, AlertTriangle } from "lucide-react";

export interface UploadedMobilePhoto {
  id: string;
  filename: string;
  url: string;
}

interface MobilePhotoUploaderProps {
  projectId: string;
  category: "installation" | "qc" | "ncr" | "transport" | "general";
  reference?: string;
  maxPhotos?: number;
  photos: UploadedMobilePhoto[];
  onChange: (photos: UploadedMobilePhoto[]) => void;
  required?: boolean;
  helperText?: string;
  disabled?: boolean;
}

const ACCEPTED_TYPES = /\.(jpe?g|png|webp)$/i;
const MAX_SIZE_BYTES = 8 * 1024 * 1024;

export function MobilePhotoUploader({
  projectId,
  category,
  reference,
  maxPhotos = 6,
  photos,
  onChange,
  required = false,
  helperText,
  disabled = false,
}: MobilePhotoUploaderProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const albumInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploading || disabled) return;
    setError(null);

    const files = Array.from(fileList);
    if (photos.length + files.length > maxPhotos) {
      setError(`แนบภาพได้สูงสุด ${maxPhotos} ภาพต่อรายการ`);
      return;
    }

    for (const file of files) {
      if (!ACCEPTED_TYPES.test(file.name)) {
        setError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น");
        return;
      }
      if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
        setError("รูปภาพต้องมีขนาดไม่เกิน 8 MB ต่อภาพ");
        return;
      }
    }

    setUploading(true);
    try {
      const uploaded: UploadedMobilePhoto[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.set("file", file);
        formData.set("projectId", projectId);
        formData.set("category", category);
        if (reference) formData.set("reference", reference);

        const res = await fetch("/api/mobile/upload", {
          method: "POST",
          body: formData,
          credentials: "same-origin",
        });

        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(payload?.error || "ไม่สามารถอัปโหลดภาพได้");
        }
        uploaded.push({
          id: payload.id,
          filename: payload.filename,
          url: payload.url,
        });
      }

      onChange([...photos, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการอัปโหลดภาพ");
    } finally {
      setUploading(false);
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (albumInputRef.current) albumInputRef.current.value = "";
    }
  };

  const handleRemove = (idx: number) => {
    if (uploading || disabled) return;
    onChange(photos.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-[#0D2B62]">
          ภาพหลักฐานหน้างาน {required ? <span className="text-[#B72839]">*</span> : ""}
        </span>
        <span className="text-[11px] font-semibold text-[#64799B]">
          {photos.length}/{maxPhotos} ภาพ
        </span>
      </div>

      {helperText && <p className="text-[11px] text-[#64799B]">{helperText}</p>}

      {photos.length > 0 && (
        <div className="m-photo-grid">
          {photos.map((photo, idx) => (
            <div key={photo.id + idx} className="m-photo-thumb">
              <img src={photo.url} alt={photo.filename} />
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="m-photo-remove"
                aria-label={`ลบภาพ ${photo.filename}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="m-action-grid">
        <button
          type="button"
          disabled={uploading || disabled || photos.length >= maxPhotos}
          onClick={() => cameraInputRef.current?.click()}
          className="m-button secondary !min-h-[42px] !text-xs"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
          <span>ถ่ายภาพ</span>
        </button>

        <button
          type="button"
          disabled={uploading || disabled || photos.length >= maxPhotos}
          onClick={() => albumInputRef.current?.click()}
          className="m-button secondary !min-h-[42px] !text-xs"
        >
          <ImageIcon className="w-4 h-4" />
          <span>เลือกจากอัลบั้ม</span>
        </button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <input
        ref={albumInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
      />

      {error && (
        <div className="m-info red flex items-start gap-2 !p-2.5 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
