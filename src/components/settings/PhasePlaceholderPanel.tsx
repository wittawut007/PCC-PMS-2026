"use client";

import { useEffect, useState } from "react";
import {
  Info,
  KeyRound,
  Layers,
  MapPin,
  Shield,
  Sparkles,
} from "lucide-react";
import { CompactRouteMap } from "@/components/maps/CompactRouteMap";
import { GoogleMapsSetupModal } from "@/components/maps/GoogleMapsSetupModal";
import {
  getEffectiveMapsConfig,
  setSessionMapProvider,
  subscribeMapsConfig,
  type EffectiveMapsConfig,
} from "@/lib/maps/google-maps-client";
import type { SettingsMenuItemDef } from "@/lib/settings-defaults";

interface RolePermissionSummary {
  role: string;
  roleLabel: string;
  createPerms: string;
  approvePerms: string;
  scope: string;
}

interface PhasePlaceholderPanelProps {
  menuItem: SettingsMenuItemDef;
  rolePermissions?: RolePermissionSummary[];
  policyNotice?: string;
}

const PHASE_FEATURES: Record<string, string[]> = {
  menus: [
    "เปิด/ปิด เปลี่ยนชื่อ และเรียงลำดับเมนู Sidebar ทั้ง 13 เมนู",
    "ควบคุมการแสดงแท็บโครงการ 11 แท็บ และซ่อนแท็บการเงินตาม Role",
    "กำหนดสิทธิ์เข้าถึงโมดูลมือถือ 4 โมดูล และหน้าแรกหลังล็อกอิน (Landing Route)",
  ],
  roles: [
    "Permission Matrix รายบทบาท × โมดูล × การกระทำ (View/Create/Edit/Approve/Publish/Export)",
    "กฎ Segregation of Duties (SoD) ห้ามอนุมัติรายการตนเอง และวงเงินอนุมัติ",
    "ระบบมอบอำนาจชั่วคราว (Delegation Rule) แบบกำหนดวันเริ่ม–สิ้นสุด",
  ],
  projects: [
    "Admin Project Directory ค้นหา กรอง และเปลี่ยนสถานะโครงการ",
    "แก้ไขทีมงาน ProjectMember และแต่งตั้งผู้อนุมัติ Quality Gate (AP1–AP7) รายโครงการ",
    "ตั้งค่าเริ่มต้นของหน้าสร้างโครงการใหม่ (Project Wizard Defaults)",
  ],
  workflows: [
    "ตัวแก้ไขแม่แบบ WBS รายประเภทงาน (F, RW, RWF, PT) พร้อม Versioning",
    "แม่แบบจุดตรวจ QC Checklist และเกณฑ์ SLA ของข้อบกพร่อง NCR",
    "แม่แบบรายการส่งมอบโครงการ (Handover Checklist Template)",
  ],
  "master-data": [
    "Package Catalog และหน่วยนับมาตรฐาน",
    "ประเภทสัญญา เงื่อนไขการชำระเงิน และรหัสต้นทุน (Cost Codes)",
    "คลังสินค้า/โรงงานพร้อมพิกัด GPS ทะเบียนรถ/คนขับ และหมวดเอกสาร/รูปภาพ",
  ],
  numbering: [
    "รูปแบบ Prefix และเลขรันอัตโนมัติของ PCC, CTR, MR, PRD, TR, IR, NCR",
    "กำหนดรอบการรีเซ็ตเลข (รายปี / รายเดือน / ต่อเนื่อง)",
  ],
  "portal-alerts": [
    "นโยบายการเผยแพร่และวิดเจ็ตบนพอร์ทัลเจ้าของโครงการ (Owner Portal)",
    "กฎการแจ้งเตือนอัตโนมัติ (งบประมาณเกิน %, NCR/บิลเกินกำหนด)",
  ],
  maps: [
    "บันทึกการตั้งค่า OpenStreetMap / Google Maps ลงฐานข้อมูลกลางสำหรับทุกอุปกรณ์",
    "ตั้งค่า Gemini AI Document Extraction (เปิด/ปิด, เลือกโมเดล, ขนาดไฟล์)",
    "นโยบายขนาดไฟล์อัปโหลดและบังคับแนบพิกัด GPS สำหรับภาพถ่ายหน้างาน",
  ],
  security: [
    "นโยบายความซับซ้อนของรหัสผ่านและอายุ Session",
    "การล็อกบัญชีชั่วคราวเมื่อกรอกรหัสผ่านผิดเกินเกณฑ์",
    "เปิด/ปิดการใช้ Shorthand Login สำหรับสภาพแวดล้อม Production",
  ],
  "system-health": [
    "แดชบอร์ดตรวจสอบสถานะฐานข้อมูลและพื้นที่จัดเก็บไฟล์ .data/documents",
    "แถบประกาศแจ้งเตือนทั่วระบบ (Maintenance Banner / Maintenance Mode)",
    "ส่งออกและนำเข้าการตั้งค่าระบบทั้งหมดเป็นไฟล์ JSON",
  ],
};

export function PhasePlaceholderPanel({
  menuItem,
  rolePermissions = [],
  policyNotice = "",
}: PhasePlaceholderPanelProps) {
  const [mapsModalOpen, setMapsModalOpen] = useState(false);
  const [mapsConfig, setMapsConfig] = useState<EffectiveMapsConfig | null>(null);

  useEffect(() => {
    if (menuItem.id !== "maps") return;
    let active = true;
    const refresh = () => {
      getEffectiveMapsConfig().then((cfg) => {
        if (active) setMapsConfig(cfg);
      });
    };
    refresh();
    const unsub = subscribeMapsConfig(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, [menuItem.id]);

  const plannedItems = PHASE_FEATURES[menuItem.id] || [];

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0D255B]">
            <Sparkles className="w-4 h-4 text-[#075DD8]" />
            <span>
              {menuItem.code} {menuItem.label}
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-[#075DD8] border border-blue-200">
            เตรียมเปิดใช้งานในเฟส {menuItem.phase}
          </span>
        </div>
        <p className="text-xs text-gray-700">{menuItem.description}</p>
        {plannedItems.length > 0 && (
          <ul className="space-y-1.5 text-xs text-[#1E3A6D] pt-1">
            {plannedItems.map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <Layers className="w-3.5 h-3.5 text-[#075DD8] mt-0.5 flex-shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Preserve existing Role Overview Table in Phase 1 */}
      {menuItem.id === "roles" && rolePermissions.length > 0 && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50/50 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#0D255B] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#075DD8]" />
                  โครงสร้างบทบาทและขอบเขตสิทธิ์ปัจจุบัน (อ้างอิงก่อนปรับเฟส 2)
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  การแบ่งแยกหน้าที่ (Separation of Duties) ตามมาตรฐานบริหารโครงการ
                </p>
              </div>
              <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2.5 py-1 rounded">
                {rolePermissions.length} บทบาทหลัก
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">บทบาท</th>
                    <th className="py-3 px-4">สร้าง / บันทึก</th>
                    <th className="py-3 px-4">พิจารณา / อนุมัติ</th>
                    <th className="py-3 px-4">ขอบเขตข้อมูล</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {rolePermissions.map((rp, idx) => (
                    <tr key={idx} className="hover:bg-blue-50/20 transition">
                      <td className="py-3.5 px-4 font-bold text-[#0D255B]">
                        <span>{rp.role}</span>
                        <span className="text-[11px] text-gray-500 font-normal block mt-0.5">
                          {rp.roleLabel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-gray-700 font-medium">
                        {rp.createPerms}
                      </td>
                      <td className="py-3.5 px-4 text-emerald-700 font-semibold">
                        {rp.approvePerms}
                      </td>
                      <td className="py-3.5 px-4 text-gray-600">{rp.scope}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {policyNotice && (
            <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-start gap-3">
              <Info className="w-4 h-4 text-[#075DD8] mt-0.5 flex-shrink-0" />
              <div className="text-xs text-gray-700">{policyNotice}</div>
            </div>
          )}
        </div>
      )}

      {/* Preserve existing working Maps Switcher & Live Preview in Phase 1 */}
      {menuItem.id === "maps" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0D255B] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#075DD8]" />
                  ผู้ให้บริการแผนที่ (Map Provider — ใช้งานได้ทันที)
                </h3>
                <p className="text-gray-500 mt-0.5">
                  ใช้แสดงแผนที่ในหน้าภาพรวม ระบบขนส่ง รายละเอียดเที่ยวรถ และหน้าข้อมูลโครงการ
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSessionMapProvider("osm")}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                    mapsConfig?.provider !== "google"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  ใช้ OpenStreetMap (ฟรี)
                </button>
                <button
                  type="button"
                  onClick={() => setSessionMapProvider("google")}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                    mapsConfig?.provider === "google"
                      ? "bg-blue-50 border-blue-300 text-[#075DD8]"
                      : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  ทดสอบ Google Maps
                </button>
                <button
                  type="button"
                  onClick={() => setMapsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#075DD8] text-white font-semibold hover:bg-[#054AB0] transition"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  ตั้งค่า / API Key
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg border bg-gray-50">
                <span className="text-gray-500 block">ผู้ให้บริการที่ใช้งานอยู่</span>
                <span className="font-bold text-[#0D255B] mt-1 block">
                  {mapsConfig?.provider === "google"
                    ? "Google Maps JS API"
                    : "OpenStreetMap (Leaflet · ฟรี ไม่ต้องผูก Billing)"}
                </span>
              </div>
              <div className="p-3.5 rounded-lg border bg-gray-50">
                <span className="text-gray-500 block">ค่าเริ่มต้นระบบ (.env.local)</span>
                <span className="font-bold text-[#0D255B] mt-1 block">
                  {mapsConfig?.systemProvider === "google"
                    ? 'MAP_PROVIDER="google"'
                    : 'MAP_PROVIDER="osm" (Leaflet)'}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#0D255B]">
              ทดสอบแสดงผลแผนที่จริง (Live Preview)
            </h3>
            <CompactRouteMap
              originLabel="โรงงาน PCC (ตัวอย่าง)"
              destinationLabel="ไซต์งานบางปะอิน"
              height={200}
              showStatusCaption
            />
          </div>

          <GoogleMapsSetupModal
            open={mapsModalOpen}
            onClose={() => setMapsModalOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
