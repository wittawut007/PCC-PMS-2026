"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteMasterDataItemAction,
  seedMasterDataCategoryAction,
  upsertMasterDataItemAction,
} from "@/app/actions/settings-phase34";
import {
  MASTER_DATA_CATEGORIES,
  type MasterDataCategoryCode,
  type MasterDataItemRow,
} from "@/lib/settings-phase34-defaults";
import { cn } from "@/lib/utils";

interface MasterDataPanelProps {
  items: MasterDataItemRow[];
  canEdit: boolean;
}

export function MasterDataPanel({ items, canEdit }: MasterDataPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedCategory, setSelectedCategory] =
    useState<MasterDataCategoryCode>("UNIT");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [formCode, setFormCode] = useState("");
  const [formLabel, setFormLabel] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSortOrder, setFormSortOrder] = useState(1);
  const [formActive, setFormActive] = useState(true);
  const [formMetaJson, setFormMetaJson] = useState("");
  const [formReason, setFormReason] = useState("");

  const activeCategoryDef = useMemo(
    () =>
      MASTER_DATA_CATEGORIES.find((c) => c.code === selectedCategory) ||
      MASTER_DATA_CATEGORIES[0],
    [selectedCategory]
  );

  const categoryItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => i.category === selectedCategory)
      .filter(
        (i) =>
          !q ||
          i.code.toLowerCase().includes(q) ||
          i.label.toLowerCase().includes(q) ||
          (i.description || "").toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [items, selectedCategory, search]);

  const isUsingVirtualDefaults = categoryItems.some((i) =>
    i.id.startsWith("default-")
  );

  const openCreate = () => {
    setEditId(undefined);
    setFormCode("");
    setFormLabel("");
    setFormDescription("");
    setFormSortOrder(categoryItems.length + 1);
    setFormActive(true);
    setFormMetaJson("");
    setFormReason("");
    setModalOpen(true);
    setError(null);
  };

  const openEdit = (item: MasterDataItemRow) => {
    setEditId(item.id);
    setFormCode(item.code);
    setFormLabel(item.label);
    setFormDescription(item.description || "");
    setFormSortOrder(item.sortOrder);
    setFormActive(item.isActive);
    setFormMetaJson(
      item.metadata ? JSON.stringify(item.metadata, null, 2) : ""
    );
    setFormReason("");
    setModalOpen(true);
    setError(null);
  };

  const handleSave = () => {
    setError(null);
    setSuccessMsg(null);
    let metadata: Record<string, unknown> | null = null;
    if (formMetaJson.trim()) {
      try {
        metadata = JSON.parse(formMetaJson);
      } catch {
        setError("รูปแบบ Metadata JSON ไม่ถูกต้อง");
        return;
      }
    }

    startTransition(async () => {
      try {
        await upsertMasterDataItemAction(
          {
            id: editId,
            category: selectedCategory,
            code: formCode,
            label: formLabel,
            description: formDescription || null,
            metadata,
            sortOrder: formSortOrder,
            isActive: formActive,
          },
          formReason
        );
        setModalOpen(false);
        setSuccessMsg(`บันทึกข้อมูลหลัก ${formCode} เรียบร้อยแล้ว`);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึก Master Data ได้"
        );
      }
    });
  };

  const handleSeedCategory = () => {
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        const res = await seedMasterDataCategoryAction(selectedCategory);
        setSuccessMsg(
          `นำเข้าค่ามาตรฐานหมวด ${activeCategoryDef.label} จำนวน ${res.createdCount} รายการเข้าฐานข้อมูลแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถนำเข้าข้อมูลได้");
      }
    });
  };

  const handleDelete = (item: MasterDataItemRow) => {
    setError(null);
    setSuccessMsg(null);
    startTransition(async () => {
      try {
        await deleteMasterDataItemAction(item.id, "ลบจากหน้าตั้งค่าข้อมูลหลัก");
        setSuccessMsg(`ลบรายการ ${item.code} เรียบร้อยแล้ว`);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถลบรายการได้");
      }
    });
  };

  return (
    <div className="space-y-4">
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

      {/* Category Pills */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-2.5">
        <div className="text-xs font-bold text-[#0D255B] flex items-center gap-2">
          <Database className="w-4 h-4 text-[#075DD8]" />
          <span>หมวดหมู่ข้อมูลหลัก (Master Data Catalog · 9 หมวด)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MASTER_DATA_CATEGORIES.map((cat) => {
            const count = items.filter((i) => i.category === cat.code).length;
            return (
              <button
                key={cat.code}
                type="button"
                onClick={() => setSelectedCategory(cat.code)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold border transition",
                  selectedCategory === cat.code
                    ? "bg-[#075DD8] text-white border-[#075DD8]"
                    : "bg-white text-[#0D255B] border-gray-200 hover:bg-blue-50"
                )}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-500">
          {activeCategoryDef.description}
        </p>
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ค้นหารหัสหรือชื่อรายการ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-300"
          />
        </div>

        {canEdit && (
          <div className="flex items-center gap-2 flex-wrap">
            {isUsingVirtualDefaults && (
              <button
                type="button"
                disabled={isPending}
                onClick={handleSeedCategory}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
              >
                <Sparkles className="w-3.5 h-3.5" />
                บันทึกค่าเริ่มต้นหมวดนี้ลงฐานข้อมูล
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              <Plus className="w-3.5 h-3.5" />
              เพิ่มรายการใหม่
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
              <tr>
                <th className="py-3 px-4 w-16">ลำดับ</th>
                <th className="py-3 px-4">รหัส (Code)</th>
                <th className="py-3 px-4">ชื่อแสดงผล (Label)</th>
                <th className="py-3 px-4">รายละเอียด / ข้อมูลเสริม</th>
                <th className="py-3 px-4">สถานะ</th>
                {canEdit && <th className="py-3 px-4 text-right">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {categoryItems.map((item) => (
                <tr key={item.id} className="hover:bg-blue-50/20">
                  <td className="py-3 px-4 font-mono text-gray-500">
                    {item.sortOrder}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-[#0D255B]">
                    {item.code}
                  </td>
                  <td className="py-3 px-4 font-semibold text-gray-900">
                    <div className="flex items-center gap-2">
                      {typeof item.metadata?.color === "string" && (
                        <span
                          className="w-3 h-3 rounded-full inline-block border border-gray-200"
                          style={{ backgroundColor: item.metadata.color }}
                        />
                      )}
                      <span>{item.label}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[11px] text-gray-600">
                    <div>{item.description || "—"}</div>
                    {item.metadata && (
                      <div className="font-mono text-[10px] text-gray-400 mt-0.5">
                        {JSON.stringify(item.metadata)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full border text-[10px] font-semibold",
                        item.isActive
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-gray-100 text-gray-500 border-gray-200"
                      )}
                    >
                      {item.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg text-gray-600 hover:text-[#075DD8] hover:bg-blue-50"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {!item.id.startsWith("default-") && (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                {editId ? `แก้ไขข้อมูลหลัก: ${formCode}` : `เพิ่มข้อมูลหลัก (${activeCategoryDef.label})`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    รหัส (Code) *
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ลำดับแสดงผล
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อแสดงผล (Label) *
                </label>
                <input
                  type="text"
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  คำอธิบาย
                </label>
                <input
                  type="text"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Metadata JSON (เช่น lat/lng, color, plateNo)
                </label>
                <textarea
                  rows={3}
                  placeholder='{"lat": 14.239, "lng": 100.605}'
                  value={formMetaJson}
                  onChange={(e) => setFormMetaJson(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-[11px]"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formActive}
                  onChange={(e) => setFormActive(e.target.checked)}
                  className="h-4 w-4 accent-[#075DD8]"
                />
                <span>เปิดใช้งานรายการนี้ในตัวเลือกของระบบ</span>
              </label>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผล (สำหรับ Activity Log)
                </label>
                <input
                  type="text"
                  value={formReason}
                  onChange={(e) => setFormReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSave}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
              >
                {isPending ? "กำลังบันทึก..." : "บันทึกข้อมูลหลัก"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
