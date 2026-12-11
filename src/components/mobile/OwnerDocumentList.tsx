"use client";

import React, { useState } from "react";
import { ArrowRight, Download, ExternalLink, FileText, X } from "lucide-react";
import type { OwnerMobileDocumentItem } from "@/lib/mobile/owner-data";

interface OwnerDocumentListProps {
  documents: OwnerMobileDocumentItem[];
}

export function OwnerDocumentList({ documents }: OwnerDocumentListProps) {
  const [selected, setSelected] = useState<OwnerMobileDocumentItem | null>(null);

  return (
    <>
      <div className="space-y-3">
        {documents.map((doc) => (
          <button
            key={doc.id}
            type="button"
            onClick={() => setSelected(doc)}
            className="m-card accent-green w-full text-left space-y-2 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#EAF8F4] text-[#079B79] grid place-items-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#64799B]">
                    {doc.categoryName}
                  </div>
                  <h3 className="text-[13.5px] font-bold text-[#0D2B62] leading-snug">
                    {doc.title}
                  </h3>
                </div>
              </div>
              <span className="m-pill green">Rev.{doc.revision}</span>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#64799B]">
              <span>เผยแพร่เมื่อ {doc.dateLabel}</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#0964DE]">
                <span>รายละเอียด</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="m-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          onClick={() => setSelected(null)}
        >
          <div className="m-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E3ECF7]">
              <div>
                <span className="text-[11px] font-bold text-[#079B79]">เอกสารที่เผยแพร่แล้ว</span>
                <h2 className="text-[15px] font-extrabold text-[#0D2B62] mt-0.5">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="m-icon-btn"
                aria-label="ปิดรายละเอียดเอกสาร"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="space-y-2 text-xs bg-[#F8FAFD] border border-[#E3ECF7] rounded-xl p-3">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">หมวดหมู่</dt>
                <dd className="font-bold text-[#0D2B62]">{selected.categoryName}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">Revision</dt>
                <dd className="font-bold text-[#0D2B62]">Rev.{selected.revision}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">วันที่เผยแพร่</dt>
                <dd className="font-bold text-[#0D2B62]">{selected.dateLabel}</dd>
              </div>
            </dl>

            {selected.fileUrl ? (
              <div className="space-y-2">
                <a
                  href={selected.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m-button"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>เปิดดูเอกสาร</span>
                </a>
                <a href={selected.fileUrl} download className="m-button secondary">
                  <Download className="w-4 h-4" />
                  <span>ดาวน์โหลดเอกสาร</span>
                </a>
              </div>
            ) : (
              <aside className="m-info">
                <h2>เอกสารอ้างอิงในระบบ</h2>
                <p>รายการนี้เป็นบันทึกอ้างอิงฉบับอนุมัติที่ไม่มีไฟล์แนบแยกต่างหาก</p>
              </aside>
            )}

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="m-button secondary"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      )}
    </>
  );
}
