"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  HardDrive,
  KeyRound,
  MapPin,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";
import {
  saveAiIntegrationAction,
  saveMapsIntegrationAction,
  saveStoragePolicyAction,
} from "@/app/actions/settings-phase34";
import { CompactRouteMap } from "@/components/maps/CompactRouteMap";
import { GoogleMapsSetupModal } from "@/components/maps/GoogleMapsSetupModal";
import {
  getEffectiveMapsConfig,
  setSessionMapProvider,
  subscribeMapsConfig,
  type EffectiveMapsConfig,
} from "@/lib/maps/google-maps-client";
import {
  GEMINI_MODEL_OPTIONS,
  type AiIntegrationSettings,
  type EnvIntegrationStatus,
  type MapsIntegrationSettings,
  type StoragePolicy,
} from "@/lib/settings-phase34-defaults";
import { cn } from "@/lib/utils";

interface IntegrationsPanelProps {
  initialMaps: MapsIntegrationSettings;
  initialAi: AiIntegrationSettings;
  initialStorage: StoragePolicy;
  envStatus: EnvIntegrationStatus;
  canEdit: boolean;
  requireReason: boolean;
}

export function IntegrationsPanel({
  initialMaps,
  initialAi,
  initialStorage,
  envStatus,
  canEdit,
  requireReason,
}: IntegrationsPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<"maps" | "ai" | "storage">("maps");

  const [savedMaps, setSavedMaps] = useState(initialMaps);
  const [mapsForm, setMapsForm] = useState(initialMaps);
  const [mapsModalOpen, setMapsModalOpen] = useState(false);
  const [liveMapsConfig, setLiveMapsConfig] =
    useState<EffectiveMapsConfig | null>(null);

  const [savedAi, setSavedAi] = useState(initialAi);
  const [aiForm, setAiForm] = useState(initialAi);

  const [savedStorage, setSavedStorage] = useState(initialStorage);
  const [storageForm, setStorageForm] = useState(initialStorage);

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getEffectiveMapsConfig().then((cfg) => {
        if (active) setLiveMapsConfig(cfg);
      });
    };
    refresh();
    const unsub = subscribeMapsConfig(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const isDirty =
    subTab === "maps"
      ? JSON.stringify(mapsForm) !== JSON.stringify(savedMaps)
      : subTab === "ai"
        ? JSON.stringify(aiForm) !== JSON.stringify(savedAi)
        : JSON.stringify(storageForm) !== JSON.stringify(savedStorage);

  const handleSave = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireReason && !reason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขตามนโยบายการเก็บประวัติของระบบ");
      return;
    }

    startTransition(async () => {
      try {
        if (subTab === "maps") {
          const res = await saveMapsIntegrationAction(mapsForm, reason);
          setSavedMaps(res.data);
          setMapsForm(res.data);
          setSessionMapProvider(res.data.provider);
          setSuccessMsg("บันทึกการตั้งค่าแผนที่ระดับระบบลงฐานข้อมูลเรียบร้อยแล้ว");
        } else if (subTab === "ai") {
          const res = await saveAiIntegrationAction(aiForm, reason);
          setSavedAi(res.data);
          setAiForm(res.data);
          setSuccessMsg("บันทึกการตั้งค่า Gemini AI เรียบร้อยแล้ว");
        } else {
          const res = await saveStoragePolicyAction(storageForm, reason);
          setSavedStorage(res.data);
          setStorageForm(res.data);
          setSuccessMsg("บันทึกนโยบายพื้นที่จัดเก็บไฟล์และ GPS เรียบร้อยแล้ว");
        }
        setReason("");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกการตั้งค่าได้"
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center gap-2 flex-wrap text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSubTab("maps")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "maps"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <MapPin className="w-3.5 h-3.5" />
          แผนที่และพิกัด (Maps)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("ai")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "ai"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Gemini AI อ่านเอกสาร
        </button>
        <button
          type="button"
          onClick={() => setSubTab("storage")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "storage"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <HardDrive className="w-3.5 h-3.5" />
          พื้นที่จัดเก็บไฟล์และ GPS
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Sub-Tab 1: Maps (DB + Live Preview) */}
      {subTab === "maps" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0D255B]">
                  การตั้งค่าแผนที่ระดับระบบ (บันทึกลงฐานข้อมูล)
                </h3>
                <p className="text-[11px] text-gray-500">
                  มีผลกับผู้ใช้ทุกคนทั้ง Desktop และ Mobile (/api/maps-config)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMapsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-50"
              >
                <KeyRound className="w-3.5 h-3.5" />
                ทดสอบ Session Key
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setMapsForm({ ...mapsForm, provider: "osm" })}
                className={cn(
                  "p-3.5 rounded-xl border text-left transition",
                  mapsForm.provider === "osm"
                    ? "border-emerald-400 bg-emerald-50/70"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                )}
              >
                <div className="font-bold text-[#0D255B]">
                  OpenStreetMap (Leaflet)
                </div>
                <div className="text-[11px] text-gray-600 mt-0.5">
                  ฟรี 100% ไม่ต้องใช้ Billing / API Key
                </div>
              </button>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setMapsForm({ ...mapsForm, provider: "google" })}
                className={cn(
                  "p-3.5 rounded-xl border text-left transition",
                  mapsForm.provider === "google"
                    ? "border-[#075DD8] bg-blue-50/70"
                    : "border-gray-200 bg-white hover:bg-gray-50"
                )}
              >
                <div className="font-bold text-[#0D255B]">
                  Google Maps JS API
                </div>
                <div className="text-[11px] text-gray-600 mt-0.5">
                  ต้องมี Google Cloud Billing และ API Key
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Google Maps Browser API Key (เว้นว่างเพื่อใช้ค่า .env)
                </label>
                <input
                  type="password"
                  disabled={!canEdit}
                  placeholder={
                    envStatus.hasMapsEnvKey
                      ? "มีการตั้งค่าใน .env.local แล้ว"
                      : "AIza..."
                  }
                  value={mapsForm.googleMapsApiKey}
                  onChange={(e) =>
                    setMapsForm({
                      ...mapsForm,
                      googleMapsApiKey: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Google Map ID
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={mapsForm.googleMapId}
                  onChange={(e) =>
                    setMapsForm({ ...mapsForm, googleMapId: e.target.value })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อจุดเริ่มต้นโรงงาน / คลังหลัก
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={mapsForm.defaultOriginLabel}
                  onChange={(e) =>
                    setMapsForm({
                      ...mapsForm,
                      defaultOriginLabel: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Origin Lat
                </label>
                <input
                  type="number"
                  step="0.0001"
                  disabled={!canEdit}
                  value={mapsForm.defaultOriginLat}
                  onChange={(e) =>
                    setMapsForm({
                      ...mapsForm,
                      defaultOriginLat: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Origin Lng
                </label>
                <input
                  type="number"
                  step="0.0001"
                  disabled={!canEdit}
                  value={mapsForm.defaultOriginLng}
                  onChange={(e) =>
                    setMapsForm({
                      ...mapsForm,
                      defaultOriginLng: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono"
                />
              </div>
              <div className="flex items-end">
                <span className="text-[11px] text-gray-500">
                  สถานะ Active:{" "}
                  <b className="text-[#0D255B]">
                    {liveMapsConfig?.provider?.toUpperCase() || "OSM"}
                  </b>
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0D255B]">
              ทดสอบแสดงผลแผนที่จริง (Live Preview)
            </h3>
            <CompactRouteMap
              originLabel={mapsForm.defaultOriginLabel}
              destinationLabel="ไซต์งานบางปะอิน"
              height={240}
              showStatusCaption
            />
          </div>

          <GoogleMapsSetupModal
            open={mapsModalOpen}
            onClose={() => setMapsModalOpen(false)}
          />
        </div>
      )}

      {/* Sub-Tab 2: Gemini AI */}
      {subTab === "ai" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0D255B]">
                Gemini AI สำหรับอ่านเอกสารสร้างโครงการ (/projects/new)
              </h3>
              <p className="text-[11px] text-gray-500">
                ควบคุมการเปิดใช้ ขนาดไฟล์สูงสุด และรุ่นโมเดลที่อนุญาต
              </p>
            </div>
            <span
              className={cn(
                "px-2.5 py-1 rounded-full border text-[11px] font-semibold",
                envStatus.geminiConfigured
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-800 border-amber-200"
              )}
            >
              {envStatus.geminiConfigured
                ? "พบ GEMINI_API_KEY ในระบบแล้ว"
                : "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน .env"}
            </span>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-4 cursor-pointer">
            <div>
              <div className="font-bold text-[#0D255B]">
                เปิดใช้งานฟีเจอร์ AI อ่านเอกสารสร้างโครงการ
              </div>
              <div className="text-[11px] text-gray-500">
                เมื่อปิด ระบบจะบล็อก endpoint /api/projects/extract-document และซ่อนกล่องอัปโหลด AI
              </div>
            </div>
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={aiForm.enabled}
              onChange={(e) =>
                setAiForm({ ...aiForm, enabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#075DD8]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                โมเดล Gemini ที่ใช้งาน
              </label>
              <select
                disabled={!canEdit}
                value={aiForm.model}
                onChange={(e) =>
                  setAiForm({ ...aiForm, model: e.target.value })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
              >
                {GEMINI_MODEL_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ขนาดไฟล์เอกสารสูงสุดสำหรับ AI (MB)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                disabled={!canEdit}
                value={aiForm.maxFileSizeMb}
                onChange={(e) =>
                  setAiForm({
                    ...aiForm,
                    maxFileSizeMb: Math.min(
                      25,
                      Math.max(1, Number(e.target.value) || 8)
                    ),
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Storage & Camera Policy */}
      {subTab === "storage" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#0D255B]">
            นโยบายไฟล์แนบ เอกสาร และกล้องมือถือหน้างาน
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ขนาดไฟล์เอกสารสูงสุด (MB)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                disabled={!canEdit}
                value={storageForm.maxDocumentSizeMb}
                onChange={(e) =>
                  setStorageForm({
                    ...storageForm,
                    maxDocumentSizeMb: Math.max(
                      1,
                      Number(e.target.value) || 20
                    ),
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-gray-700 mb-1.5">
                ขนาดรูปถ่ายมือถือสูงสุด (MB)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={!canEdit}
                value={storageForm.maxMobilePhotoSizeMb}
                onChange={(e) =>
                  setStorageForm({
                    ...storageForm,
                    maxMobilePhotoSizeMb: Math.max(
                      1,
                      Number(e.target.value) || 8
                    ),
                  })
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={storageForm.requireGpsOnFieldPhoto}
                onChange={(e) =>
                  setStorageForm({
                    ...storageForm,
                    requireGpsOnFieldPhoto: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-[#075DD8]"
              />
              <div>
                <div className="font-bold text-[#0D255B]">
                  บังคับแนบพิกัด GPS เมื่อถ่ายรูปหน้างาน / ตรวจรับ
                </div>
                <div className="text-[11px] text-gray-500">
                  ตรวจสอบพิกัดสถานที่จริงแนบไปกับ EvidenceFile
                </div>
              </div>
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEdit}
                checked={storageForm.autoCompressMobilePhoto}
                onChange={(e) =>
                  setStorageForm({
                    ...storageForm,
                    autoCompressMobilePhoto: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-[#075DD8]"
              />
              <div>
                <div className="font-bold text-[#0D255B]">
                  บีบอัดรูปถ่ายมือถืออัตโนมัติก่อนอัปโหลด
                </div>
                <div className="text-[11px] text-gray-500">
                  ประหยัดแบนด์วิดท์หน้างานและพื้นที่จัดเก็บในเซิร์ฟเวอร์
                </div>
              </div>
            </label>
          </div>
        </div>
      )}

      {canEdit && isDirty && (
        <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            placeholder="ระบุเหตุผลการแก้ไข..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMapsForm(savedMaps);
                setAiForm(savedAi);
                setStorageForm(savedStorage);
                setReason("");
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              <Save className="w-3.5 h-3.5" />
              {isPending ? "กำลังบันทึก..." : "บันทึกการตั้งค่า"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
