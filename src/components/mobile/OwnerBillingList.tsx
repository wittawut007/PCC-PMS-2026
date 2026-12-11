"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Clock, X } from "lucide-react";
import type { OwnerMobileInstallmentItem } from "@/lib/mobile/owner-data";

interface OwnerBillingListProps {
  installments: OwnerMobileInstallmentItem[];
}

export function OwnerBillingList({ installments }: OwnerBillingListProps) {
  const [selected, setSelected] = useState<OwnerMobileInstallmentItem | null>(null);

  return (
    <>
      <div className="space-y-3">
        {installments.map((inst) => (
          <button
            key={inst.id}
            type="button"
            onClick={() => setSelected(inst)}
            className={`m-card w-full text-left cursor-pointer ${
              inst.settled ? "accent-green tint-green" : "accent-orange"
            } space-y-2`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {inst.settled ? (
                  <CheckCircle2 className="w-4 h-4 text-[#079B79] shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-[#C45F00] shrink-0" />
                )}
                <h3 className="text-[14px] font-bold text-[#0D2B62]">{inst.title}</h3>
              </div>
              <span className={`m-pill ${inst.statusTone}`}>{inst.statusLabel}</span>
            </div>

            <div className="text-xs text-[#64799B] flex justify-between gap-2">
              <span>ยอดเรียกเก็บ {inst.netAmount.toLocaleString("th-TH")} บาท</span>
              <span>กำหนด {inst.dueDateLabel}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div
                className={`text-xs font-extrabold ${
                  inst.settled ? "text-[#079B79]" : "text-[#C45F00]"
                }`}
              >
                {inst.settled
                  ? `รับชำระครบแล้ว ${inst.paidAmount.toLocaleString("th-TH")} บาท`
                  : `คงค้าง ${inst.balanceAmount.toLocaleString("th-TH")} บาท`}
              </div>
              <ArrowRight className="w-4 h-4 text-[#64799B] shrink-0" />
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
                <span className="text-[11px] font-bold text-[#0964DE]">รายละเอียดงวดเรียกเก็บ</span>
                <h2 className="text-[15px] font-extrabold text-[#0D2B62] mt-0.5">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="m-icon-btn"
                aria-label="ปิดรายละเอียดงวด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="space-y-2 text-xs bg-[#F8FAFD] border border-[#E3ECF7] rounded-xl p-3">
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">สถานะ</dt>
                <dd className="font-bold text-[#0D2B62]">{selected.statusLabel}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">ยอดเรียกเก็บสุทธิ</dt>
                <dd className="font-bold text-[#0D2B62]">
                  {selected.netAmount.toLocaleString("th-TH")} บาท
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">รับชำระแล้ว</dt>
                <dd className="font-bold text-[#079B79]">
                  {selected.paidAmount.toLocaleString("th-TH")} บาท
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">คงค้าง</dt>
                <dd className="font-bold text-[#C45F00]">
                  {selected.balanceAmount.toLocaleString("th-TH")} บาท
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[#64799B]">กำหนดชำระ</dt>
                <dd className="font-bold text-[#0D2B62]">{selected.dueDateLabel}</dd>
              </div>
            </dl>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0D2B62]">
                ประวัติการรับชำระ ({selected.payments.length} รายการ)
              </div>
              {selected.payments.length === 0 ? (
                <p className="text-xs text-[#64799B]">ยังไม่มีรายการยืนยันรับชำระในงวดนี้</p>
              ) : (
                selected.payments.map((pay) => (
                  <div
                    key={pay.id}
                    className="p-2.5 rounded-xl bg-[#F1FCF8] border border-[#C8EBDE] text-xs flex justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[#0D2B62]">{pay.reference}</div>
                      <div className="text-[11px] text-[#64799B]">{pay.paidAtLabel}</div>
                    </div>
                    <div className="font-extrabold text-[#079B79]">
                      {pay.amount.toLocaleString("th-TH")} บาท
                    </div>
                  </div>
                ))
              )}
            </div>

            <aside className="m-info !p-3">
              <h2 className="!text-xs">หมายเหตุ</h2>
              <p className="!text-[11px]">
                ยอดชำระอ้างอิงการยืนยันรับเงินจริง ไม่เปลี่ยนอัตโนมัติตามเปอร์เซ็นต์ความก้าวหน้า
              </p>
            </aside>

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
