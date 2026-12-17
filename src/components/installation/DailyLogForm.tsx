"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Camera,
  AlertCircle,
  Save,
  Printer,
  ArrowLeft,
  Loader2,
  X,
  CheckSquare,
} from "lucide-react";
import { createDailyLogAction } from "@/app/actions/installation";
import { CallyDatePicker } from "@/components/common/CallyDatePicker";
import { isApprovalCheckpointTask } from "@/lib/mobile/task-checkpoints";

interface DailyLogTaskOption {
  id: string;
  code: string;
  name: string;
  stepIndex: number;
  status: string;
  isGate: boolean;
}

interface DailyLogPackageOption {
  id: string;
  code: string;
  name: string;
  zone: string;
  unit: string;
  tasks: DailyLogTaskOption[];
}

interface UploadedPhotoItem {
  id: string;
  filename: string;
  url: string;
}

interface DailyLogFormProps {
  project: { id: string; code: string; name: string };
  allProjects: { id: string; code: string; name: string }[];
  workPackages: DailyLogPackageOption[];
}

export function DailyLogForm({ project, allProjects, workPackages }: DailyLogFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialPkg = workPackages[0];
  const initialTask =
    initialPkg?.tasks.find(
      (t) =>
        !isApprovalCheckpointTask(t) &&
        t.status !== "QC_PASSED" &&
        t.status !== "SKIPPED"
    ) ?? initialPkg?.tasks.find((t) => !isApprovalCheckpointTask(t));

  const [packageId, setPackageId] = useState(initialPkg?.id || "");
  const [taskId, setTaskId] = useState(initialTask?.id || "");
  const [markTaskDone, setMarkTaskDone] = useState(false);
  const [logDate, setLogDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" })
  );
  const [location, setLocation] = useState(initialPkg?.zone || "พื้นที่หลัก");
  const [activity, setActivity] = useState(
    initialTask ? `${initialTask.code} · ${initialTask.name}` : "ดำเนินการติดตั้งหน้างาน"
  );
  const [quantity, setQuantity] = useState("10");
  const [unit, setUnit] = useState(initialPkg?.unit || "หน่วย");
  const [workers, setWorkers] = useState("6");
  const [workHours, setWorkHours] = useState("8");
  const [equipment, setEquipment] = useState("");
  const [issues, setIssues] = useState("");
  const [photos, setPhotos] = useState<UploadedPhotoItem[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedPkg = workPackages.find((wp) => wp.id === packageId) ?? workPackages[0];

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const nextPkg = workPackages.find((wp) => wp.id === nextPkgId);
    if (nextPkg) {
      setLocation(nextPkg.zone || "พื้นที่หลัก");
      setUnit(nextPkg.unit || "หน่วย");
      const nextTask =
        nextPkg.tasks.find(
          (t) =>
            !isApprovalCheckpointTask(t) &&
            t.status !== "QC_PASSED" &&
            t.status !== "SKIPPED"
        ) ?? nextPkg.tasks.find((t) => !isApprovalCheckpointTask(t));
      setTaskId(nextTask?.id || "");
      if (nextTask) {
        setActivity(`${nextTask.code} · ${nextTask.name}`);
      }
    }
  };

  const handleTaskChange = (nextTaskId: string) => {
    setTaskId(nextTaskId);
    const t = selectedPkg?.tasks.find((item) => item.id === nextTaskId);
    if (t) {
      setActivity(`${t.code} · ${t.name}`);
    }
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploadingPhotos) return;
    setUploadError(null);
    const files = Array.from(fileList);
    if (photos.length + files.length > 8) {
      setUploadError("แนบภาพได้สูงสุด 8 ภาพต่อรายงาน");
      return;
    }

    for (const file of files) {
      if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
        setUploadError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น");
        return;
      }
      if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
        setUploadError("ขนาดรูปภาพต้องไม่เกิน 8 MB ต่อภาพ");
        return;
      }
    }

    setUploadingPhotos(true);
    try {
      const uploaded: UploadedPhotoItem[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.set("file", file);
        formData.set("projectId", project.id);
        formData.set("category", "installation");
        if (location.trim()) formData.set("reference", location.trim());

        const res = await fetch("/api/mobile/upload", {
          method: "POST",
          body: formData,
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
      setUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageId) {
      alert("กรุณาเลือกชุดงาน");
      return;
    }
    if (!activity.trim() || !location.trim()) {
      alert("กรุณากรอกกิจกรรมและตำแหน่งพื้นที่ติดตั้ง");
      return;
    }
    try {
      setIsSubmitting(true);
      await createDailyLogAction({
        projectId: project.id,
        packageId,
        taskId: taskId || undefined,
        markTaskDone,
        logDate,
        location: location.trim(),
        activity: activity.trim(),
        quantity: Number(quantity) || 0,
        unit: unit.trim() || "หน่วย",
        workers: Number(workers) || 1,
        workHours: Number(workHours) || 8,
        equipment: equipment.trim() || undefined,
        issues: issues.trim() || undefined,
        photoIds: photos.map((p) => p.id),
        photoUrls: photos.map((p) => p.url),
      });
      router.push(`/installation?projectId=${encodeURIComponent(project.id)}`);
      router.refresh();
    } catch (err: any) {
      alert("เกิดข้อผิดพลาด: " + err.message);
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
              href={`/installation?projectId=${encodeURIComponent(project.id)}`}
              className="text-xs font-medium text-gray-500 hover:text-[#075DD8] transition flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              การติดตั้งและตรวจคุณภาพ
            </Link>
            <span className="text-xs text-gray-400">/</span>
            <span className="text-xs font-semibold text-gray-700">พื้นที่ทำงาน</span>
            <span className="text-xs text-gray-400">/</span>
            <span className="text-xs font-semibold text-[#075DD8]">บันทึกผลงานประจำวัน</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#132142]">บันทึกผลงานประจำวัน</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#075DD8] border border-blue-200">
              {project.code} · {project.name}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            บันทึกความก้าวหน้าตามวันที่กำหนด เชื่อมขั้นตอนงาน (WBS) และแนบภาพหลักฐานจริงเข้าสู่ระบบโครงการ
          </p>
        </div>

        <div className="flex items-center gap-2">
          {allProjects.length > 1 && (
            <select
              aria-label="เปลี่ยนโครงการ"
              value={project.id}
              onChange={(e) =>
                router.push(`/installation/daily-log/new?projectId=${encodeURIComponent(e.target.value)}`)
              }
              className="text-xs px-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-700"
            >
              {allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          )}
          <Link
            href={`/projects/${encodeURIComponent(project.id)}/documents/print/daily-site-log`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#075DD8] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            พิมพ์บันทึกประจำวัน (PDF)
          </Link>
          <Link
            href={`/installation?projectId=${encodeURIComponent(project.id)}`}
            className="px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          >
            ยกเลิก
          </Link>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
            <h2 className="text-sm font-bold text-[#132142] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#075DD8]" />
              บันทึกประจำวันหน้างาน
            </h2>
            <div className="w-full sm:w-auto min-w-[190px]">
              <CallyDatePicker
                value={logDate}
                onChange={(val) => setLogDate(val)}
                size="sm"
                align="right"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                ชุดงาน (Work Package) *
              </label>
              <select
                value={packageId}
                onChange={(e) => handlePackageChange(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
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
                ขั้นตอนในแผนงาน (WBS)
              </label>
              <select
                value={taskId}
                onChange={(e) => handleTaskChange(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              >
                <option value="">-- ไม่ผูกขั้นตอนเฉพาะ --</option>
                {(selectedPkg?.tasks || []).map((t) => {
                  const isCheckpoint = isApprovalCheckpointTask(t);
                  return (
                    <option key={t.id} value={t.id} disabled={isCheckpoint}>
                      {t.code} · {t.name}{" "}
                      {isCheckpoint
                        ? "(จุดอนุมัติ QC — ส่งตรวจแทนบันทึกผลงาน)"
                        : `(${t.status})`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                กิจกรรมที่ดำเนินการ *
              </label>
              <input
                type="text"
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                placeholder="เช่น ติดตั้งแผ่นรั้ว หรือ ตั้งเสา"
                required
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                ตำแหน่ง / โซนหน้างาน *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="เช่น โซน A / ช่วงเสา F01–F05"
                required
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                ปริมาณทำวันนี้ *
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                หน่วยตามกิจกรรม
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
              />
            </div>
          </div>

          {taskId && (
            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-blue-200 bg-blue-50/60 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={markTaskDone}
                onChange={(e) => setMarkTaskDone(e.target.checked)}
                className="rounded border-gray-300 text-[#075DD8] focus:ring-[#075DD8]"
              />
              <CheckSquare className="w-4 h-4 text-[#075DD8]" />
              <span className="font-semibold text-[#132142]">
                บันทึกว่าขั้นตอนนี้ติดตั้งเสร็จแล้ว (อัปเดตสถานะเป็น DONE / รอ QC)
              </span>
            </label>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-2">ทรัพยากร</label>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-2.5 px-3">ทรัพยากร</th>
                    <th className="py-2.5 px-3">จำนวน</th>
                    <th className="py-2.5 px-3">ระยะเวลา</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  <tr>
                    <td className="py-2.5 px-3 font-medium text-gray-800">ทีมติดตั้ง</td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="1"
                        value={workers}
                        onChange={(e) => setWorkers(e.target.value)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                      />{" "}
                      คน
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min="0.5"
                        step="0.5"
                        value={workHours}
                        onChange={(e) => setWorkHours(e.target.value)}
                        className="w-16 px-2 py-1 border border-gray-300 rounded text-center"
                      />{" "}
                      ชม.
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-medium text-gray-800">เครื่องจักร / อุปกรณ์</td>
                    <td className="py-2.5 px-3" colSpan={2}>
                      <input
                        type="text"
                        value={equipment}
                        onChange={(e) => setEquipment(e.target.value)}
                        placeholder="ระบุเครื่องจักรหรืออุปกรณ์หลักที่ใช้ (ถ้ามี)"
                        className="w-full px-2.5 py-1 border border-gray-300 rounded text-xs"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              ปัญหา / งานต่อเนื่อง
            </label>
            <textarea
              rows={3}
              value={issues}
              onChange={(e) => setIssues(e.target.value)}
              placeholder="ระบุอุปสรรคหน้างาน จุดที่ต้องประสานงาน หรือรายละเอียดเพิ่มเติม"
              className="w-full text-xs p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#075DD8]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-gray-700">
                แนบรูปผลงานหน้างาน ({photos.length}/8 ภาพ)
              </label>
              <button
                type="button"
                disabled={uploadingPhotos || photos.length >= 8}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#075DD8] hover:underline flex items-center gap-1 disabled:opacity-50"
              >
                {uploadingPhotos ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                + อัปโหลดรูปภาพจริง
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handlePhotoFiles(e.target.files)}
              />
            </div>

            {uploadError && (
              <div className="mb-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {uploadError}
              </div>
            )}

            {photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id + idx}
                    className="relative group h-28 rounded-lg overflow-hidden border border-gray-200 bg-gray-50"
                  >
                    <img
                      src={photo.url}
                      alt={photo.filename}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-rose-600 transition"
                      aria-label={`ลบ ${photo.filename}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="h-24 rounded-lg bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 p-3 cursor-pointer hover:border-[#075DD8] hover:text-[#075DD8] transition"
              >
                <Camera className="w-6 h-6 mb-1 opacity-70" />
                <span className="text-xs font-medium">
                  คลิกเพื่อเลือกรูปถ่ายผลงาน (JPG, PNG, WebP ไม่เกิน 8 MB)
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#132142] pb-3 border-b border-gray-100">
              สรุปการบันทึก
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">วันที่บันทึก</span>
                <span className="font-semibold text-[#132142]">{logDate}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">ทำวันนี้</span>
                <span className="text-base font-bold text-[#075DD8]">
                  {quantity || 0} {unit}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">สถานะรายงาน</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-[#075DD8]">
                  ส่งบันทึกเข้าระบบ
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">สถานะ QC</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-300">
                  รอตรวจรับรอง QC
                </span>
              </div>
            </div>
          </div>

          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#075DD8]">
              <AlertCircle className="w-4 h-4 text-[#075DD8]" />
              ทำแล้ว ≠ ผ่าน QC
            </div>
            <p className="text-xs text-blue-900 mt-1 leading-relaxed">
              ส่งตรวจแยกตามขอบเขตงาน ปริมาณงานที่บันทึกยังไม่ถือเป็นผลงานรับรองจนกว่าจะผ่านการตรวจ QC
            </p>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="submit"
              disabled={isSubmitting || uploadingPhotos}
              className="w-full py-2.5 text-xs font-bold text-white rounded-xl shadow-md transition flex items-center justify-center gap-1.5 btn-gradient-pcc cursor-pointer disabled:opacity-60"
              style={{
                background: "linear-gradient(90deg, #0867e8, #12a77c)",
                color: "#ffffff",
              }}
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? "กำลังบันทึก..." : "บันทึกผลงานประจำวัน"}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-gray-500" />
              พิมพ์รายงานประจำวัน
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
