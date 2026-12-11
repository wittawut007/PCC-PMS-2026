"use client";

import React, { useState } from "react";
import { Calendar, X } from "lucide-react";
import type { OwnerMobilePhotoItem } from "@/lib/mobile/owner-data";

interface OwnerPhotoGalleryProps {
  photos: OwnerMobilePhotoItem[];
}

export function OwnerPhotoGallery({ photos }: OwnerPhotoGalleryProps) {
  const [activePhoto, setActivePhoto] = useState<OwnerMobilePhotoItem | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {photos.map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setActivePhoto(photo)}
            className="m-card !p-2 text-left space-y-1.5 cursor-pointer"
          >
            <img
              src={photo.imageUrl}
              alt={photo.title}
              className="w-full h-28 object-cover rounded-xl bg-[#EDF4FF]"
            />
            <div className="text-[11.5px] font-semibold text-[#0D2B62] truncate">
              {photo.title}
            </div>
            <div className="text-[10.5px] text-[#64799B]">{photo.dateLabel}</div>
          </button>
        ))}
      </div>

      {activePhoto && (
        <div
          className="m-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
          onClick={() => setActivePhoto(null)}
        >
          <div className="m-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold text-[#0964DE]">ภาพความคืบหน้าโครงการ</span>
                <h2 className="text-[15px] font-extrabold text-[#0D2B62] mt-0.5">
                  {activePhoto.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActivePhoto(null)}
                className="m-icon-btn"
                aria-label="ปิดภาพ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src={activePhoto.imageUrl}
              alt={activePhoto.title}
              className="w-full max-h-[56dvh] object-contain rounded-xl bg-[#EDF4FF]"
            />

            <div className="flex items-center gap-1.5 text-xs text-[#64799B]">
              <Calendar className="w-3.5 h-3.5" />
              <span>วันที่บันทึก/เผยแพร่: {activePhoto.dateLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => setActivePhoto(null)}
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
