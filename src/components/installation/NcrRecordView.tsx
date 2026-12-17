"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  ArrowLeft,
  Camera,
  Send,
  Calendar,
  User,
  ExternalLink,
  Loader2,
  X,
  Printer,
} from "lucide-react";
import { submitNcrAction } from "@/app/actions/installation";

interface NcrHistoryItem {
  title: string;
  at: string;
  by?: string;
  note?: string;
  photos?: string[];
  done: boolean;
}

interface UploadedPhoto {
  id: string;
  filename: string;
  url: string;
}

interface NcrRecordViewProps {
  ncr: {
    id: string;
    code: string;
    projectId: string | null;
    description: string;
    severity: string;
    location?: string | null;
    referenceDoc?: string | null;
    assignedTo?: string | null;
    dueDate?: Date | string | null;
    status: string;
    correctiveAction?: string | null;
    verificationNotes?: string | null;
    history?: any;
    project?: { id: string; code: string; name: string } | null;
  };
}

const NCR_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  OPEN: { label: "รอแก้ไข", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  IN_PROGRESS: { label: "กำลังแก้ไข", cls: "bg-blue-50 text-[#075DD8] border-blue-200" },
  PENDING_REVIEW: { label: "รอตรวจซ้ำ", cls: "bg-amber-50 text-amber-700 border-amber-300" },
  CLOSED: { label: "ปิด NCR แล้ว", cls: "bg-emerald-50 text-emerald-700 border-emerald-300" },
};

export function NcrRecordView({ ncr }: NcrRecordViewProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [correctiveAction, setCorrectiveAction] = useState(
    ncr.correctiveAction || "ดำเนินการแก้ไขตามวิธีที่วิศวกรอนุมัติ และแนบหลักฐานขอตรวจซ้ำ"
  );
  const [verificationNotes, setVerificationNotes] = useState(ncr.verificationNotes || "");
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const historyItems: NcrHistoryItem[] = Array.isArray(ncr.history) ? ncr.history : [];
  const statusInfo = NCR_STATUS_BADGE[ncr.status] || {
    label: ncr.status,
    cls: "bg-gray-100 text-gray-700 border-gray-300",
  };
  const projectHref = ncr.projectId
    ? `/installation?projectId=${encodeURIComponent(ncr.projectId)}`
    : "/installation";

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploading || !ncr.projectId) return;
    setUploadError(null);
    const files = Array.from(fileList);
    if (photos.length + files.length > 6) {
      setUploadError("แนบภาพได้สูงสุด 6 ภาพ");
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
        fd.set("projectId", ncr.projectId);
        fd.set("category", "ncr");
        fd.set("reference", ncr.code);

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

  const handleNcrAction = async (actionType: "REQUEST_REINSPECT" | "CLOSE") => {
    if (!correctiveAction.trim() && actionType === "REQUEST_REINSPECT") {
      alert("กรุณาระบุรายละเอียดการแก้ไขก่อนส่งตรวจซ้ำ");
      return;
    }
    try {
      setIsSubmitting(true);
      await submitNcrAction({
        code: ncr.code,
        actionType,
        correctiveAction: correctiveAction.trim(),
        verificationNotes:
          verificationNotes.trim() ||
          (actionType === "CLOSE" ? "ตรวจซ้ำหลังแก้ไขผ่านเกณฑ์" : "ส่งหลักฐานแก้ไขเพื่อตรวจซ้ำ"),
        photoUrls: photos.map((p) => p.url),
      });
      setPhotos([]);
      router.refresh();
    } catch (err: any) {
      alert("เกิดข้อผิดพลาด: " + (err?.message || "ไม่สามารถอัปเดต NCR ได้"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href={projectHref}
              className="text-xs font-medium text-gray-500 hover:text-[#075DD8] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              การติดตั้งและตรวจคุณภาพ
            </Link>
            <span className="text-xs text-gray-400">/</span>
            <span className="text-xs font-semibold text-[#075DD8]">แก้ไขข้อบกพร่อง NCR</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#132142]">แก้ไขข้อบกพร่อง NCR</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              {ncr.severity}
            </span>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusInfo.cls}`}>
              {statusInfo.label}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {ncr.code}
            {ncr.project ? ` · ${ncr.project.code} ${ncr.project.name}` : ""}
            {ncr.location ? ` · ตำแหน่ง ${ncr.location}` : ""}
            {ncr.referenceDoc ? ` · อ้างอิง ${ncr.referenceDoc}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {ncr.projectId && (
            <Link
              href={`/projects/${encodeURIComponent(ncr.projectId)}/documents/print/ncr-report?refId=${encodeURIComponent(ncr.id)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              พิมพ์รายงาน NCR (PDF)
            </Link>
          )}
          {ncr.referenceDoc && (
            <Link
              href={`/installation/inspection/${encodeURIComponent(ncr.referenceDoc)}`}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#075DD8] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              เปิดใบตรวจ {ncr.referenceDoc}
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h2 className="text-sm font-bold text-[#132142] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                รายละเอียดและแนวทางแก้ไข
              </h2>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${statusInfo.cls}`}>
                {statusInfo.label}
              </span>
            </div>

            <div className="bg-rose-50/50 p-4 rounded-lg border border-rose-100">
              <label className="block text-xs font-semibold text-rose-800 mb-1">ปัญหาที่พบ</label>
              <p className="text-xs text-rose-900 font-medium">{ncr.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-gray-400" />
                  ผู้รับผิดชอบ
                </label>
                <input
                  type="text"
                  disabled
                  value={ncr.assignedTo || "ทีมติดตั้ง / วิศวกรหน้างาน"}
                  className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  กำหนดเสร็จ
                </label>
                <input
                  type="text"
                  disabled
                  value={
                    ncr.dueDate
                      ? new Date(ncr.dueDate).toLocaleDateString("th-TH", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "ยังไม่ระบุ"
                  }
                  className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-700 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                วิธีแก้ไขที่ดำเนินการ
              </label>
              <textarea
                rows={3}
                disabled={ncr.status === "CLOSED"}
                value={correctiveAction}
                onChange={(e) => setCorrectiveAction(e.target.value)}
                className="w-full text-xs p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8] disabled:bg-gray-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                บันทึกผลตรวจสอบหลังแก้ไข / หมายเหตุปิด NCR
              </label>
              <textarea
                rows={2}
                disabled={ncr.status === "CLOSED"}
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                placeholder="เช่น ซ่อมผิวเรียบร้อยพร้อมตรวจซ้ำ หรือ QC ตรวจซ้ำผ่านตามเกณฑ์"
                className="w-full text-xs p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8] disabled:bg-gray-50"
              />
            </div>

            {ncr.status !== "CLOSED" && ncr.projectId && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-gray-700">
                    หลักฐานภาพถ่ายหลังแก้ไข ({photos.length}/6 ภาพ)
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
                    <span>{uploading ? "กำลังอัปโหลด..." : "+ แนบภาพหลังแก้ไข"}</span>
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
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-rose-600"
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
                    className="p-4 border-2 border-dashed border-gray-200 rounded-lg bg-gray-50/50 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-gray-100/70 transition"
                  >
                    <Camera className="w-5 h-5 text-gray-400 mb-1" />
                    <p className="text-xs text-gray-500 font-medium">
                      คลิกเพื่อแนบภาพถ่ายหลังแก้ไข (JPG, PNG, WebP)
                    </p>
                  </div>
                )}
              </div>
            )}

            {ncr.status !== "CLOSED" && (
              <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={isSubmitting || uploading}
                  onClick={() => handleNcrAction("REQUEST_REINSPECT")}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#075DD8] rounded-lg hover:bg-blue-700 shadow-sm transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  ส่งตรวจซ้ำ
                </button>
                <button
                  type="button"
                  disabled={isSubmitting || uploading}
                  onClick={() => handleNcrAction("CLOSE")}
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 shadow-sm transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  ปิด NCR (ตรวจซ้ำผ่าน)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: NCR History */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
            <h3 className="text-sm font-bold text-[#132142] pb-3 border-b border-gray-100 mb-4">
              ประวัติการดำเนินการ NCR
            </h3>

            {historyItems.length > 0 ? (
              <div className="relative pl-6 space-y-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
                {historyItems.map((item, idx) => (
                  <div key={idx} className="relative space-y-1.5">
                    <div
                      className={`absolute -left-6 top-0.5 w-4 h-4 rounded-full flex items-center justify-center ring-4 ring-white ${
                        item.done
                          ? "bg-emerald-500 text-white"
                          : "bg-gray-200 text-gray-400"
                      }`}
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-gray-800">{item.title}</h4>
                      <p className="text-[11px] text-gray-500 mt-0.5">{item.at}</p>
                      {item.note && (
                        <p className="text-xs text-gray-700 mt-1">{item.note}</p>
                      )}
                      {Array.isArray(item.photos) && item.photos.length > 0 && (
                        <div className="grid grid-cols-3 gap-2 mt-2">
                          {item.photos.map((src, pIdx) => (
                            <a
                              key={src + pIdx}
                              href={src}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block h-14 rounded overflow-hidden border border-gray-200"
                            >
                              <img
                                src={src}
                                alt={`หลักฐาน ${ncr.code}`}
                                className="w-full h-full object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500">ยังไม่มีประวัติเพิ่มเติม</p>
            )}
          </div>

          <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 mb-1">
              <Clock className="w-4 h-4 text-amber-600" />
              ยังไม่นับเป็นผลงานผ่าน QC จนกว่าจะปิด NCR
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              ผลแก้ไขต้องผ่านการตรวจซ้ำและปิด NCR ก่อน จึงจะสามารถรับรองผลงานในใบตรวจ QC ได้
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
