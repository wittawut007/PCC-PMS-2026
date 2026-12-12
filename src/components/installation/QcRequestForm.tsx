"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, Loader2, ShieldCheck, X } from "lucide-react";
import { createQcInspectionAction } from "@/app/actions/installation";

interface PackageOption {
  id: string;
  code: string;
  name: string;
  zone: string;
}

interface UploadedPhoto {
  id: string;
  filename: string;
  url: string;
}

interface QcRequestFormProps {
  project: {
    id: string;
    code: string;
    name: string;
  };
  workPackages: PackageOption[];
}

export function QcRequestForm({ project, workPackages }: QcRequestFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultPkg = workPackages[0];
  const [packageId, setPackageId] = useState(defaultPkg?.id || "");
  const [scope, setScope] = useState(
    defaultPkg ? `ตรวจรับงาน ${defaultPkg.name} (${defaultPkg.zone})` : ""
  );
  const [drawingRef, setDrawingRef] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const nextPkg = workPackages.find((p) => p.id === nextPkgId);
    if (nextPkg) {
      setScope(`ตรวจรับงาน ${nextPkg.name} (${nextPkg.zone})`);
    }
  };

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploading) return;
    setUploadError(null);
    const files = Array.from(fileList);
    if (photos.length + files.length > 6) {
      setUploadError("แนบภาพได้สูงสุด 6 ภาพต่อใบคำขอ");
      return;
    }
    for (const file of files) {
      if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
        setUploadError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น");
        return;
      }
      if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
        setUploadError("รูปภาพต้องมีขนาดไม่เกิน 8 MB ต่อภาพ");
        return;
      }
    }

    setUploading(true);
    try {
      const uploaded: UploadedPhoto[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.set("file", file);
        fd.set("projectId", project.id);
        fd.set("category", "qc");
        if (scope.trim()) fd.set("reference", scope.trim());

        const res = await fetch("/api/mobile/upload", {
          method: "POST",
          body: fd,
          credentials: "same-origin",
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(payload?.error || "ไม่สามารถอัปโหลดรูปภาพได้");
        }
        uploaded.push({
          id: payload.id,
          filename: payload.filename,
          url: payload.url,
        });
      }
      setPhotos((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      setUploadError(err?.message || "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageId || !scope.trim()) {
      alert("กรุณาเลือกชุดงานและระบุขอบเขตที่ขอตรวจ QC");
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await createQcInspectionAction({
        projectId: project.id,
        packageId,
        scope: scope.trim(),
        drawingRef: drawingRef.trim() || undefined,
        notes: notes.trim() || undefined,
        photoUrls: photos.map((p) => p.url),
      });
      router.push(`/installation/inspection/${encodeURIComponent(res.inspectionNo)}`);
      router.refresh();
    } catch (err: any) {
      alert("เกิดข้อผิดพลาด: " + (err?.message || "ไม่สามารถส่งคำขอตรวจ QC ได้"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href={`/installation?projectId=${encodeURIComponent(project.id)}`}
              className="text-xs font-medium text-gray-500 hover:text-[#075DD8] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              การติดตั้งและตรวจคุณภาพ
            </Link>
            <span className="text-xs text-gray-400">/</span>
            <span className="text-xs font-semibold text-[#075DD8]">ส่งคำขอตรวจ QC</span>
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[#132142]">ส่งคำขอตรวจคุณภาพ (QC)</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#075DD8] border border-blue-200">
              {project.name}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {project.code} · สร้างใบคำขอตรวจคุณภาพ (IR) พร้อมแนบภาพหลักฐานจากหน้างาน
          </p>
        </div>

        <Link
          href={`/installation?projectId=${encodeURIComponent(project.id)}`}
          className="px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
        >
          ยกเลิก
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              ชุดงานที่ส่งตรวจ *
            </label>
            <select
              value={packageId}
              onChange={(e) => handlePackageChange(e.target.value)}
              className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              required
            >
              {workPackages.map((wp) => (
                <option key={wp.id} value={wp.id}>
                  {wp.code} · {wp.name} ({wp.zone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              แบบอ้างอิง / Drawing
            </label>
            <input
              type="text"
              value={drawingRef}
              onChange={(e) => setDrawingRef(e.target.value)}
              placeholder="เช่น Drawing F-101 Rev.03"
              className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            ขอบเขตงาน / จุดที่ขอตรวจ *
          </label>
          <input
            type="text"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            placeholder="เช่น ตรวจแนวและระดับเสารั้วช่วง F01–F10"
            className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
            required
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            หมายเหตุ / เวลานัดตรวจ
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ระบุรายละเอียดเพิ่มเติมหรือเวลานัดหมาย QC"
            className="w-full text-xs p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-gray-700">
              ภาพประกอบก่อนตรวจ ({photos.length}/6 ภาพ)
            </label>
            <button
              type="button"
              disabled={uploading || photos.length >= 6}
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold text-[#075DD8] hover:underline flex items-center gap-1 disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>{uploading ? "กำลังอัปโหลด..." : "+ แนบรูปภาพ"}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => void handlePhotoUpload(e.target.files)}
            />
          </div>

          {uploadError && <p className="text-xs text-rose-600 mb-2">{uploadError}</p>}

          {photos.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id + idx}
                  className="relative h-28 rounded-lg bg-gray-50 border border-gray-200 overflow-hidden"
                >
                  <img
                    src={photo.url}
                    alt={photo.filename}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-rose-600 transition"
                    aria-label={`ลบภาพ ${photo.filename}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="h-24 rounded-lg bg-gray-50 border border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-500 cursor-pointer hover:bg-gray-100/70 transition"
            >
              <Camera className="w-5 h-5 mb-1 opacity-60" />
              <span className="text-xs">คลิกเพื่อเลือกรูปภาพประกอบคำขอตรวจ (JPG, PNG, WebP)</span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
          <Link
            href={`/installation?projectId=${encodeURIComponent(project.id)}`}
            className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          >
            ยกเลิก
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || uploading}
            className="px-5 py-2.5 text-xs font-bold text-white bg-[#075DD8] rounded-lg hover:bg-blue-700 shadow-sm transition flex items-center gap-1.5 disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isSubmitting ? "กำลังส่งคำขอ..." : "ส่งคำขอตรวจ QC"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
