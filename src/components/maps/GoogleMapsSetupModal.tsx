"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  KeyRound,
  ExternalLink,
  RotateCcw,
  PowerOff,
  Map as MapIcon,
} from "lucide-react";
import {
  disableMapsForSession,
  getEffectiveMapsConfig,
  resetMapsToSystem,
  saveSessionMapsConfig,
  setSessionMapProvider,
  useSystemMapsConfig,
  type EffectiveMapsConfig,
} from "@/lib/maps/google-maps-client";

interface GoogleMapsSetupModalProps {
  open: boolean;
  onClose: () => void;
  onConfigUpdated?: () => void;
}

export function GoogleMapsSetupModal({
  open,
  onClose,
  onConfigUpdated,
}: GoogleMapsSetupModalProps) {
  const [config, setConfig] = useState<EffectiveMapsConfig | null>(null);
  const [mapsKey, setMapsKey] = useState("");
  const [mapId, setMapId] = useState("DEMO_MAP_ID");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    setErrorMsg("");
    setMapsKey("");
    getEffectiveMapsConfig().then((cfg) => {
      if (!active) return;
      setConfig(cfg);
      setMapId(cfg.mapId || "DEMO_MAP_ID");
    });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleSelectOsm = () => {
    setSessionMapProvider("osm");
    onConfigUpdated?.();
    onClose();
  };

  const handleSelectGoogle = () => {
    setSessionMapProvider("google");
    onConfigUpdated?.();
    onClose();
  };

  const handleResetToSystem = () => {
    resetMapsToSystem();
    onConfigUpdated?.();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const key = mapsKey.trim();
    if (!key) {
      setErrorMsg("กรุณาระบุ Google Maps Browser API Key ก่อนบันทึก");
      return;
    }
    saveSessionMapsConfig(key, mapId);
    onConfigUpdated?.();
    onClose();
  };

  const handleUseSystemKey = () => {
    setSessionMapProvider("google");
    useSystemMapsConfig();
    onConfigUpdated?.();
    onClose();
  };

  const handleDisable = () => {
    disableMapsForSession();
    onConfigUpdated?.();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-maps-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#E4EAF4] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#EDF4FF] text-[#075DD8] grid place-items-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div>
              <h3
                id="google-maps-modal-title"
                className="text-base font-bold text-[#0D255B]"
              >
                ตั้งค่าผู้ให้บริการแผนที่ (OpenStreetMap / Google Maps)
              </h3>
              <p className="text-xs text-[#64799B]">
                เลือกใช้งาน OpenStreetMap (ฟรี) หรือ Google Maps JS API
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg text-[#64799B] hover:bg-[#F3F6FB] hover:text-[#0D255B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Provider Switcher */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#0D255B]">
            เลือกโหมดแผนที่สำหรับแท็บนี้
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSelectOsm}
              className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition ${
                config?.provider === "osm"
                  ? "border-[#075DD8] bg-[#EDF4FF] text-[#075DD8]"
                  : "border-[#D4DFEE] bg-white text-[#0D255B] hover:bg-[#F5F8FD]"
              }`}
            >
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <MapIcon className="w-3.5 h-3.5" />
                OpenStreetMap (Leaflet)
              </span>
              <span className="text-[10px] opacity-80">
                ฟรี 100% · ไม่ต้องผูก Billing
              </span>
            </button>

            <button
              type="button"
              onClick={handleSelectGoogle}
              className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2.5 text-left transition ${
                config?.provider === "google"
                  ? "border-[#075DD8] bg-[#EDF4FF] text-[#075DD8]"
                  : "border-[#D4DFEE] bg-white text-[#0D255B] hover:bg-[#F5F8FD]"
              }`}
            >
              <span className="text-xs font-bold inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                Google Maps JS API
              </span>
              <span className="text-[10px] opacity-80">
                สำหรับ Production (ต้องเปิด Billing)
              </span>
            </button>
          </div>
        </div>

        {config && (
          <div className="rounded-xl bg-[#F6F9FE] border border-[#DCE6F5] px-3.5 py-2.5 text-xs text-[#1E3A6D]">
            {config.provider === "osm" && (
              <span>
                กำลังใช้งาน: <b>OpenStreetMap (Leaflet)</b> · แสดงแผนที่ หมุด และเส้นทางฟรีโดยไม่เรียก Google Maps API
              </span>
            )}
            {config.provider === "google" && config.source === "disabled" && (
              <span>สถานะแท็บนี้: ปิดการใช้งาน Google Maps ชั่วคราว</span>
            )}
            {config.provider === "google" && config.source === "session" && (
              <span>
                สถานะแท็บนี้: ใช้ Google Maps API Key ที่ระบุ (Map ID: {config.mapId})
              </span>
            )}
            {config.provider === "google" && config.source === "system" && (
              <span>
                สถานะระบบ: ใช้ Google Maps API Key จาก .env.local (Map ID: {config.mapId})
              </span>
            )}
            {config.provider === "google" && config.source === "none" && (
              <span>สถานะระบบ: ยังไม่ได้ตั้งค่า API Key ใน .env.local</span>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 border-t border-[#E4EAF4] pt-3">
          <div>
            <label
              htmlFor="gmaps-key-input"
              className="block text-xs font-semibold text-[#0D255B] mb-1"
            >
              Google Maps Browser API Key (กรณีทดสอบ Google Maps)
            </label>
            <input
              id="gmaps-key-input"
              type="password"
              autoComplete="off"
              value={mapsKey}
              onChange={(e) => {
                setMapsKey(e.target.value);
                setErrorMsg("");
              }}
              placeholder="กรอกเพื่อใช้คีย์อื่นและสลับเป็น Google Maps เฉพาะแท็บนี้"
              className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs text-[#0D255B] focus:outline-none focus:ring-2 focus:ring-[#1675FF]/30 focus:border-[#1675FF]"
            />
          </div>

          <div>
            <label
              htmlFor="gmaps-id-input"
              className="block text-xs font-semibold text-[#0D255B] mb-1"
            >
              Map ID (ไม่ระบุใช้ DEMO_MAP_ID)
            </label>
            <input
              id="gmaps-id-input"
              type="text"
              value={mapId}
              onChange={(e) => setMapId(e.target.value)}
              placeholder="DEMO_MAP_ID"
              className="w-full rounded-lg border border-[#D4DFEE] px-3 py-2 text-xs text-[#0D255B] focus:outline-none focus:ring-2 focus:ring-[#1675FF]/30 focus:border-[#1675FF]"
            />
          </div>

          <div className="rounded-xl bg-[#F8FAFD] border border-[#E4EAF4] p-3 text-[11px] text-[#596780] space-y-1 leading-relaxed">
            <p>
              • เมื่อนำขึ้น Production Server สามารถเปลี่ยนทั้งระบบเป็น Google Maps ได้ทันทีโดยตั้ง{" "}
              <code className="bg-white px-1 py-0.5 rounded border border-[#E2E8F0]">
                MAP_PROVIDER=&quot;google&quot;
              </code>{" "}
              ในไฟล์{" "}
              <code className="bg-white px-1 py-0.5 rounded border border-[#E2E8F0]">
                .env.local
              </code>
            </p>
            <p>
              • สำหรับ Google Maps ต้องเปิด <b>Maps JavaScript API</b>, <b>Routes API</b>, ผูก <b>Billing</b> และจำกัด HTTP referrer
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0] transition"
            >
              ใช้คีย์ Google Maps นี้
            </button>
            {config?.hasSystemKey && (
              <button
                type="button"
                onClick={handleUseSystemKey}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DFEE] bg-white text-xs font-semibold text-[#0D255B] hover:bg-[#F5F8FD] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ทดสอบ Google Maps จากระบบ
              </button>
            )}
            <button
              type="button"
              onClick={handleResetToSystem}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DFEE] bg-white text-xs font-semibold text-[#596780] hover:bg-[#F5F8FD] transition"
            >
              กลับไปใช้ค่าตั้งต้นระบบ
            </button>
            {config?.provider === "google" && (
              <button
                type="button"
                onClick={handleDisable}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
              >
                <PowerOff className="w-3.5 h-3.5" />
                ปิด Google Maps
              </button>
            )}
          </div>
        </form>

        <div className="pt-2 border-t border-[#E4EAF4] flex items-center justify-between text-xs">
          <a
            href="https://developers.google.com/maps/documentation/javascript/get-api-key"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#075DD8] font-medium hover:underline"
          >
            วิธีเตรียม Google Maps API Key <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-[#596780] hover:text-[#0D255B]"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
}
