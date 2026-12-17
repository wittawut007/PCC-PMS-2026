"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Camera,
  AlertTriangle,
  Loader2,
  X,
  ExternalLink,
  Printer,
} from "lucide-react";
import { submitQcInspectionDecisionAction } from "@/app/actions/installation";

interface ChecklistItem {
  item: string;
  ref: string;
  status: "passed" | "failed";
  statusLabel: string;
}

interface UploadedPhoto {
  id: string;
  filename: string;
  url: string;
}

interface QcInspectionViewProps {
  inspection: {
    id: string;
    inspectionNo: string;
    projectId: string;
    packageId?: string | null;
    scope?: string | null;
    drawingRef?: string | null;
    status: string;
    inspector?: string | null;
    inspectedAt?: Date | string | null;
    createdAt?: Date | string | null;
    checklist?: any;
    notes?: string | null;
    ncrCode?: string | null;
    photos?: any;
    project?: { id: string; code: string; name: string } | null;
    workPackage?: { id: string; code: string; name: string; zone?: string | null } | null;
  };
}

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { item: "ตำแหน่ง แนวเส้น และระดับความสูงตรงตามแบบก่อสร้าง", ref: "ตามแบบอนุมัติ", status: "passed", statusLabel: "ผ่าน" },
  { item: "ส่วนประกอบ การยึดต่อ และความมั่นคงแข็งแรง", ref: "Checklist มาตรฐาน", status: "passed", statusLabel: "ผ่าน" },
  { item: "สภาพผิวคอนกรีต รอยต่อ และความเรียบร้อย", ref: "เกณฑ์ตรวจคุณภาพ", status: "passed", statusLabel: "ผ่าน" },
  { item: "ความครบถ้วนของเอกสารและภาพประกอบ", ref: "เอกสารหน้างาน", status: "passed", statusLabel: "ผ่าน" },
];

function normalizeChecklist(raw: any): ChecklistItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_CHECKLIST;
  return raw.map((entry: any) => {
    if (entry && typeof entry === "object" && "label" in entry) {
      const passed = Boolean(entry.checked);
      return {
        item: String(entry.label || "รายการตรวจ"),
        ref: "รายการตรวจภาคสนาม",
        status: passed ? "passed" : "failed",
        statusLabel: passed ? "ผ่าน" : "ไม่ผ่าน",
      };
    }
    const passed = entry?.status === "passed" || entry?.status === "QC_PASSED" || entry?.statusLabel === "ผ่าน" || entry?.statusLabel === "ครบ";
    return {
      item: String(entry?.item || "รายการตรวจ"),
      ref: String(entry?.ref || ""),
      status: passed ? "passed" : "failed",
      statusLabel: String(entry?.statusLabel || (passed ? "ผ่าน" : "ไม่ผ่าน")),
    };
  });
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "รอตรวจ QC", cls: "bg-blue-50 text-[#075DD8] border-blue-200" },
  APPROVED: { label: "ผ่าน QC แล้ว", cls: "bg-emerald-50 text-emerald-700 border-emerald-300" },
  RE_INSPECT: { label: "รอตรวจซ้ำ", cls: "bg-amber-50 text-amber-700 border-amber-300" },
  REJECTED: { label: "ไม่ผ่าน QC", cls: "bg-rose-50 text-rose-700 border-rose-300" },
};

export function QcInspectionView({ inspection }: QcInspectionViewProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [scope, setScope] = useState(inspection.scope || "");
  const [notes, setNotes] = useState(inspection.notes || "");
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    normalizeChecklist(inspection.checklist)
  );
  const [newPhotos, setNewPhotos] = useState<UploadedPhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const existingPhotos: string[] = Array.isArray(inspection.photos)
    ? inspection.photos.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
    : [];

  const allPhotoUrls = [...new Set([...existingPhotos, ...newPhotos.map((p) => p.url)])];
  const hasFailedItems = checklist.some((c) => c.status === "failed");
  const statusInfo = STATUS_BADGE[inspection.status] || {
    label: inspection.status,
    cls: "bg-gray-100 text-gray-700 border-gray-300",
  };

  const formattedDate = (() => {
    const raw = inspection.inspectedAt || inspection.createdAt;
    if (!raw) return "ยังไม่ระบุวันที่";
    return new Date(raw).toLocaleString("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  })();

  const toggleChecklistItem = (idx: number) => {
    setChecklist((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const nextStatus = row.status === "passed" ? "failed" : "passed";
        return {
          ...row,
          status: nextStatus,
          statusLabel: nextStatus === "passed" ? "ผ่าน" : "ไม่ผ่าน",
        };
      })
    );
  };

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploading) return;
    setUploadError(null);
    const files = Array.from(fileList);
    if (newPhotos.length + files.length > 6) {
      setUploadError("เพิ่มรูปภาพได้สูงสุด 6 ภาพต่อครั้ง");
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
        fd.set("projectId", inspection.projectId);
        fd.set("category", "qc");
        fd.set("reference", inspection.inspectionNo);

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
      setNewPhotos((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      setUploadError(err?.message || "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDecision = async (decision: "APPROVED" | "REJECTED" | "RE_INSPECT") => {
    if (decision !== "APPROVED" && !notes.trim()) {
      alert("กรุณาระบุเหตุผลหรือจุดที่ต้องแก้ไขก่อนส่งกลับ/เปิด NCR");
      return;
    }
    try {
      setIsSubmitting(true);
      const res = await submitQcInspectionDecisionAction({
        inspectionNo: inspection.inspectionNo,
        decision,
        scope: scope.trim() || inspection.scope || "",
        notes: notes.trim(),
        checklist,
        photoUrls: newPhotos.map((p) => p.url),
      });
      if ((decision === "REJECTED" || decision === "RE_INSPECT") && res.ncrCode) {
        router.push(`/installation/ncr/${encodeURIComponent(res.ncrCode)}`);
      } else {
        router.push(`/installation?projectId=${encodeURIComponent(inspection.projectId)}`);
      }
      router.refresh();
    } catch (err: any) {
      alert("เกิดข้อผิดพลาด: " + (err?.message || "ไม่สามารถบันทึกผลตรวจได้"));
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
              href={`/installation?projectId=${encodeURIComponent(inspection.projectId)}`}
              className="text-xs font-medium text-gray-500 hover:text-[#075DD8] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              การติดตั้งและตรวจคุณภาพ
            </Link>
            <span className="text-xs text-gray-400">/</span>
            <span className="text-xs font-semibold text-[#075DD8]">ตรวจและพิจารณาคำขอ QC</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#132142]">ตรวจและพิจารณาคำขอ QC</h1>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusInfo.cls}`}>
              {statusInfo.label}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {inspection.inspectionNo}
            {inspection.project ? ` · ${inspection.project.code} ${inspection.project.name}` : ""}
            {inspection.workPackage ? ` · ${inspection.workPackage.code} (${inspection.workPackage.zone || "โซนหลัก"})` : ""}
            {inspection.drawingRef ? ` · ${inspection.drawingRef}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={`/projects/${encodeURIComponent(inspection.projectId)}/documents/print/qc-inspection?refId=${encodeURIComponent(inspection.id)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#075DD8] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์ใบตรวจคุณภาพ IR (PDF)
          </Link>
          {inspection.ncrCode && (
            <Link
              href={`/installation/ncr/${encodeURIComponent(inspection.ncrCode)}`}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 transition"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              ดู NCR: {inspection.ncrCode}
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* Card 1: Checklist (interactive) */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50/50 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#132142]">รายการตรวจสอบและผลตรวจ</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  คลิกที่ผลตรวจของแต่ละข้อเพื่อสลับระหว่าง ผ่าน / ไม่ผ่าน
                </p>
              </div>
              <span className="text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-md">
                {checklist.length} รายการ
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">รายการตรวจ</th>
                    <th className="py-3 px-4">เกณฑ์ / เอกสารอ้างอิง</th>
                    <th className="py-3 px-4 text-center">ผลตรวจ (คลิกเพื่อสลับ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {checklist.map((item, idx) => (
                    <tr
                      key={idx}
                      onClick={() => toggleChecklistItem(idx)}
                      className={`cursor-pointer transition ${
                        item.status === "failed" ? "bg-rose-50/40 hover:bg-rose-50/70" : "hover:bg-gray-50/80"
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-[#132142]">{item.item}</td>
                      <td className="py-3 px-4 text-gray-600">{item.ref || "ตามเกณฑ์โครงการ"}</td>
                      <td className="py-3 px-4 text-center">
                        {item.status === "passed" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            ผ่าน
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-300">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            ไม่ผ่าน
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 2: Real Evidence Photos + Uploader */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#132142] flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#075DD8]" />
                ภาพหลักฐานหน้างาน ({allPhotoUrls.length} ภาพ)
              </h3>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#075DD8] hover:underline flex items-center gap-1 disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <span>{uploading ? "กำลังอัปโหลด..." : "+ แนบภาพผลตรวจ QC"}</span>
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

            {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}

            {allPhotoUrls.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {allPhotoUrls.map((src, idx) => {
                  const isNew = newPhotos.some((p) => p.url === src);
                  const isManagedUrl = src.startsWith("/") || /^https?:\/\//i.test(src);
                  return (
                    <div
                      key={src + idx}
                      className="relative border border-gray-200 rounded-lg overflow-hidden bg-gray-50"
                    >
                      {isManagedUrl ? (
                        <a href={src} target="_blank" rel="noopener noreferrer" className="block h-36">
                          <img
                            src={src}
                            alt={`หลักฐาน ${inspection.inspectionNo}`}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ) : (
                        <div className="h-36 flex flex-col items-center justify-center p-2 text-gray-500">
                          <Camera className="w-6 h-6 mb-1 opacity-60" />
                          <span className="text-[11px] font-medium truncate max-w-full">{src}</span>
                        </div>
                      )}
                      {isNew && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewPhotos((prev) => prev.filter((p) => p.url !== src))
                          }
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-rose-600"
                          aria-label="ลบรูปภาพที่เพิ่งเพิ่ม"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div className="px-2.5 py-1.5 text-[11px] text-gray-600 flex items-center justify-between bg-white border-t border-gray-100">
                        <span>ภาพที่ {idx + 1}</span>
                        {isManagedUrl && (
                          <a
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#075DD8] inline-flex items-center gap-0.5 hover:underline"
                          >
                            เปิดดู <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-28 rounded-lg bg-gray-50 border border-dashed border-gray-300 flex flex-col items-center justify-center text-gray-500 cursor-pointer hover:bg-gray-100/70 transition"
              >
                <Camera className="w-5 h-5 mb-1 opacity-60" />
                <span className="text-xs">ยังไม่มีภาพแนบ คลิกเพื่ออัปโหลดภาพผลตรวจ QC</span>
              </div>
            )}

            <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span>ผู้ตรวจ: {inspection.inspector || "รอเจ้าหน้าที่ QC"}</span>
              <span>อัปเดต: {formattedDate}</span>
            </div>
          </div>
        </div>

        {/* Right Column: Decision Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#132142] pb-3 border-b border-gray-100">
              คำตัดสินและขอบเขต
            </h3>

            {hasFailedItems ? (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-rose-800">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  มีรายการตรวจที่ไม่ผ่าน
                </div>
                <p className="text-[11px] text-rose-700 mt-1 leading-relaxed">
                  ยังพบข้อบกพร่องใน Checklist กรุณาแก้ไขรายการหรือกดส่งกลับแก้ไข / เปิด NCR
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Checklist ผ่านครบทุกรายการ
                </div>
                <p className="text-[11px] text-emerald-700 mt-1 leading-relaxed">
                  พร้อมกด “อนุมัติผ่าน QC” เพื่อรับรองผลงานและอัปเดตความก้าวหน้าผ่าน QC ของชุดงาน
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                ขอบเขตที่ตรวจ
              </label>
              <input
                type="text"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                ความเห็นผลตรวจ / ข้อแก้ไข {hasFailedItems ? "*" : ""}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="บันทึกผลการตรวจหรือจุดที่ต้องแก้ไข (จำเป็นเมื่อส่งกลับแก้ไข/ไม่ผ่าน)"
                className="w-full text-xs p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>

            <div className="pt-4 border-t border-gray-100 space-y-2.5">
              <button
                type="button"
                disabled={isSubmitting || uploading || hasFailedItems}
                onClick={() => handleDecision("APPROVED")}
                className="w-full py-2.5 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                title={hasFailedItems ? "ยังมีรายการไม่ผ่านใน Checklist" : "อนุมัติผ่าน QC"}
              >
                <CheckCircle2 className="w-4 h-4" />
                อนุมัติผ่าน QC
              </button>

              <button
                type="button"
                disabled={isSubmitting || uploading}
                onClick={() => handleDecision("RE_INSPECT")}
                className="w-full py-2.5 text-xs font-bold text-white bg-rose-600 rounded-lg hover:bg-rose-700 shadow-sm transition flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <AlertTriangle className="w-4 h-4" />
                ส่งกลับแก้ไข / เปิด NCR
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
