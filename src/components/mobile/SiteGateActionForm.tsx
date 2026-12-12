"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { updateMobileApprovalGateAction } from "@/app/actions/mobile-site";
import { MobileReviewSheet } from "./MobileReviewSheet";

interface SiteGateActionFormProps {
  gateId: string;
  projectId: string;
  gateCode: string;
  title: string;
  status: string;
  initialTestResult: string;
  initialStandardRef: string;
  initialNotes: string;
  canRequest: boolean;
  canDecide: boolean;
  backHref?: string;
}

export function SiteGateActionForm({
  gateId,
  projectId,
  gateCode,
  title,
  status,
  initialTestResult,
  initialStandardRef,
  initialNotes,
  canRequest,
  canDecide,
  backHref,
}: SiteGateActionFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [testResult, setTestResult] = useState(initialTestResult);
  const [standardRef, setStandardRef] = useState(initialStandardRef);
  const [notes, setNotes] = useState(initialNotes);
  const [actionType, setActionType] = useState<"REQUEST" | "APPROVE" | "REJECT">(
    canDecide ? "APPROVE" : "REQUEST"
  );
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);
  const [doneStatus, setDoneStatus] = useState<string | null>(null);

  if (status === "APPROVED" || doneStatus) {
    return (
      <div className="space-y-3">
        <aside className="m-info green">
          <div className="flex items-center gap-2 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5" />
            <span>
              {doneStatus
                ? `อัปเดตประตูอนุมัติ ${gateCode} แล้ว (${doneStatus})`
                : `${gateCode} ได้รับการอนุมัติแล้ว`}
            </span>
          </div>
        </aside>
        <Link
          href={backHref || `/m/site/qc?projectId=${encodeURIComponent(projectId)}`}
          className="m-button secondary"
        >
          กลับหน้าตรวจงานและ Gate
        </Link>
      </div>
    );
  }

  if (!canRequest && !canDecide) return null;

  const handleReview = (nextType: "REQUEST" | "APPROVE" | "REJECT") => {
    setError(null);
    setActionType(nextType);
    setShowReview(true);
  };

  const handleConfirm = () => {
    setError(null);
    startTransition(async () => {
      try {
        const res = await updateMobileApprovalGateAction({
          gateId,
          actionType,
          testResult,
          standardRef,
          notes,
        });
        setShowReview(false);
        setDoneStatus(res.status);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "ไม่สามารถอัปเดต Gate ได้");
      }
    });
  };

  return (
    <div className="space-y-4">
      <section className="m-card space-y-3">
        <h3 className="text-xs font-bold text-[#0D2B62]">หลักฐานและผลทดสอบประกอบ Gate</h3>

        <label className="m-field">
          <span className="m-field-label">ผลทดสอบ / ผลการตรวจ</span>
          <input
            type="text"
            className="m-input"
            value={testResult}
            onChange={(e) => setTestResult(e.target.value)}
            placeholder="เช่น กำลังอัดคอนกรีต 280 ksc ผ่านเกณฑ์"
          />
        </label>

        <label className="m-field">
          <span className="m-field-label">เอกสารอ้างอิง / มาตรฐาน</span>
          <input
            type="text"
            className="m-input"
            value={standardRef}
            onChange={(e) => setStandardRef(e.target.value)}
            placeholder="เช่น SPEC-PT Rev.02 / ใบผลแล็บ"
          />
        </label>

        <label className="m-field">
          <span className="m-field-label">หมายเหตุ</span>
          <textarea
            className="m-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="รายละเอียดเพิ่มเติมสำหรับผู้พิจารณาอนุมัติ"
          />
        </label>
      </section>

      {error && (
        <div className="m-info red flex items-start gap-2 text-xs" role="alert">
          <AlertTriangle className="w-4 h-4 text-[#B72839] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-2">
        {canRequest && (
          <button
            type="button"
            onClick={() => handleReview("REQUEST")}
            className="m-button secondary"
          >
            ส่งคำขออนุมัติ Gate นี้
          </button>
        )}

        {canDecide && (
          <div className="m-action-grid">
            <button
              type="button"
              onClick={() => handleReview("APPROVE")}
              className="m-button"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>อนุมัติ Gate</span>
            </button>
            <button
              type="button"
              onClick={() => handleReview("REJECT")}
              className="m-button secondary !text-[#B72839] !border-[#FAD3D8]"
            >
              ไม่อนุมัติ / ส่งกลับ
            </button>
          </div>
        )}
      </div>

      <MobileReviewSheet
        open={showReview}
        title={`ยืนยันดำเนินการ ${gateCode}`}
        subtitle={title}
        rows={[
          {
            label: "คำสั่ง",
            value:
              actionType === "APPROVE"
                ? "อนุมัติปลดล็อกงาน"
                : actionType === "REJECT"
                ? "ไม่อนุมัติ / ส่งกลับแก้ไข"
                : "ส่งคำขออนุมัติ",
          },
          { label: "ผลทดสอบ", value: testResult || "—" },
          { label: "เอกสารอ้างอิง", value: standardRef || "—" },
          { label: "หมายเหตุ", value: notes || "—" },
        ]}
        busy={isPending}
        error={error}
        onConfirm={handleConfirm}
        onClose={() => setShowReview(false)}
      />
    </div>
  );
}
