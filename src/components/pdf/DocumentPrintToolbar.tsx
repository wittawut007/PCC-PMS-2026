"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import {
  ALL_PRINT_DOCUMENTS,
  PRINT_DOCUMENT_GROUPS,
  type PrintDocType,
} from "@/lib/pdf/document-config";

interface RecordOption {
  id: string;
  label: string;
}

interface DocumentPrintToolbarProps {
  projectId: string;
  projectCode: string;
  activeDocType: PrintDocType;
  canViewBudget: boolean;
  recordOptions?: RecordOption[];
  selectedRecordId?: string;
  recordParamName?: "drawingId" | "refId";
  recordAriaLabel?: string;
  allOptionLabel?: string;
}

export function DocumentPrintToolbar({
  projectId,
  projectCode,
  activeDocType,
  canViewBudget,
  recordOptions = [],
  selectedRecordId,
  recordParamName = "refId",
  recordAriaLabel = "เลือกรายการเอกสาร",
  allOptionLabel,
}: DocumentPrintToolbarProps) {
  const router = useRouter();
  const activeGroupNum = ALL_PRINT_DOCUMENTS[activeDocType].group;
  const activeGroup =
    PRINT_DOCUMENT_GROUPS.find((g) => g.group === activeGroupNum) ??
    PRINT_DOCUMENT_GROUPS[0];

  const visibleDocs = activeGroup.docs.filter(
    (doc) => !doc.restrictedBudget || canViewBudget
  );

  return (
    <div className="pcc-doc-toolbar">
      <div className="pcc-doc-toolbar-inner">
        <div className="pcc-doc-toolbar-left">
          <Link
            href={`/projects/${projectId}?tab=documents`}
            className="pcc-toolbar-back"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับคลังเอกสาร ({projectCode})</span>
          </Link>

          <div className="pcc-toolbar-groups" aria-label="สลับกลุ่มเอกสาร">
            {PRINT_DOCUMENT_GROUPS.map((g) => {
              const isCurrent = g.group === activeGroupNum;
              return (
                <Link
                  key={g.group}
                  href={`/projects/${projectId}/documents/print/${g.defaultSlug}`}
                  className={`pcc-toolbar-group-btn ${isCurrent ? "is-active" : ""}`}
                >
                  {g.shortTitle}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="pcc-doc-toolbar-right">
          {recordOptions.length > 0 &&
            (recordOptions.length > 1 || Boolean(allOptionLabel)) && (
              <select
                aria-label={recordAriaLabel}
                className="pcc-toolbar-select"
                value={selectedRecordId || ""}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const query = nextId
                    ? `?${recordParamName}=${encodeURIComponent(nextId)}`
                    : "";
                  router.push(
                    `/projects/${projectId}/documents/print/${activeDocType}${query}`
                  );
                }}
              >
                {allOptionLabel && <option value="">{allOptionLabel}</option>}
                {recordOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

          <button
            type="button"
            onClick={() => window.print()}
            className="pcc-toolbar-print-btn"
          >
            <Printer className="w-4 h-4" />
            <span>พิมพ์ / บันทึกเป็น PDF</span>
          </button>
        </div>

        <nav className="pcc-toolbar-tabs" aria-label="สลับเอกสารในกลุ่ม">
          {visibleDocs.map((doc) => {
            const isActive = doc.slug === activeDocType;
            return (
              <Link
                key={doc.slug}
                href={`/projects/${projectId}/documents/print/${doc.slug}`}
                className={`pcc-toolbar-tab ${isActive ? "is-active" : ""}`}
              >
                {doc.shortLabel}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
