import React from "react";
import { PccPostTensionLogo } from "./PccPostTensionLogo";
import {
  DOC_BRAND_PRIMARY,
  DOC_BRAND_SECONDARY,
  DOC_BRAND_TH,
  DOC_BRAND_SUBTITLE,
  type DocumentClassification,
} from "@/lib/pdf/document-config";
import type { OrganizationSettings } from "@/lib/settings-defaults";
import "./pcc-document.css";

export interface PccProjectContext {
  code: string;
  name: string;
  workType: "F" | "RW" | "RWF" | "PT" | string;
  workTypeLabel: string;
  clientName: string;
  contractNo?: string | null;
  siteAddress?: string | null;
}

export interface PccSignatureSlot {
  roleLabel: string;
  name?: string | null;
  dateText?: string | null;
}

interface PccDocumentLayoutProps {
  docCodeLabel: string;
  docNumber: string;
  revision?: string;
  createdAtText: string;
  printedAtText: string;
  classification: DocumentClassification;
  headerMode?: "compact" | "formal";
  orgSettings?: OrganizationSettings;
  titleTh: string;
  titleEn: string;
  subtitle?: string;
  projectContext: PccProjectContext;
  signatures: PccSignatureSlot[];
  footerRef?: string;
  children: React.ReactNode;
}

const CLASSIFICATION_LABEL: Record<DocumentClassification, string> = {
  INTERNAL: "ภายในองค์กร",
  CONFIDENTIAL: "ลับเฉพาะภายใน",
  EXTERNAL: "เผยแพร่ภายนอกได้",
};

const CLASSIFICATION_CLASS: Record<DocumentClassification, string> = {
  INTERNAL: "is-internal",
  CONFIDENTIAL: "is-confidential",
  EXTERNAL: "is-external",
};

export function PccDocumentLayout({
  docCodeLabel,
  docNumber,
  revision = "01",
  createdAtText,
  printedAtText,
  classification,
  headerMode = "compact",
  orgSettings,
  titleTh,
  titleEn,
  subtitle,
  projectContext,
  signatures,
  footerRef = "SYS-AUTO-GEN",
  children,
}: PccDocumentLayoutProps) {
  const sigCount = Math.min(4, Math.max(2, signatures.length));
  const formalDetails =
    headerMode === "formal" && orgSettings
      ? [
          orgSettings.address,
          orgSettings.phone ? `โทร. ${orgSettings.phone}` : "",
          orgSettings.taxId ? `เลขประจำตัวผู้เสียภาษี ${orgSettings.taxId}` : "",
        ]
          .filter(Boolean)
          .join(" • ")
      : "";

  return (
    <div className="pcc-doc-stage">
      <article className="pcc-doc-sheet">
        <table className="pcc-print-frame">
          <thead className="pcc-print-frame-head">
            <tr>
              <td className="pcc-print-frame-head-cell">
                {/* Zone 1: Letterhead (repeats on every printed page) */}
                <header className="pcc-doc-header">
                  <div className="pcc-doc-brand">
                    <div className="pcc-doc-brand-logo">
                      <PccPostTensionLogo size={48} />
                    </div>
                    <div className="pcc-doc-brand-text">
                      <div className="pcc-doc-brand-name">
                        <span className="pcc-doc-brand-primary">{DOC_BRAND_PRIMARY}</span>{" "}
                        <span className="pcc-doc-brand-secondary">{DOC_BRAND_SECONDARY}</span>
                      </div>
                      <div className="pcc-doc-brand-th">{DOC_BRAND_TH}</div>
                      <div className="pcc-doc-brand-subtitle">{DOC_BRAND_SUBTITLE}</div>
                      {formalDetails && (
                        <div className="pcc-doc-brand-formal">{formalDetails}</div>
                      )}
                    </div>
                  </div>

                  <div className="pcc-doc-meta-right">
                    <div className="pcc-doc-code-label-row">
                      <span className="pcc-doc-code-label">{docCodeLabel}</span>
                      <span
                        className={`pcc-doc-class-badge ${CLASSIFICATION_CLASS[classification]}`}
                      >
                        {CLASSIFICATION_LABEL[classification]}
                      </span>
                    </div>
                    <div className="pcc-doc-number">{docNumber}</div>
                    <div className="pcc-doc-rev-date">
                      Rev. {revision} · วันที่สร้าง: {createdAtText}
                    </div>
                  </div>
                </header>
              </td>
            </tr>
          </thead>

          <tbody className="pcc-print-frame-body">
            <tr>
              <td className="pcc-print-frame-body-cell">
                {/* Zone 2: Title */}
                <div className="pcc-doc-title-block">
                  <h1 className="pcc-doc-title">
                    {titleTh} ({titleEn})
                  </h1>
                  {subtitle && <p className="pcc-doc-subtitle">{subtitle}</p>}
                </div>

                {/* Zone 3A: Project Context Bar */}
                <div className="pcc-doc-context-bar">
                  <div className="pcc-doc-context-main">
                    <span className="pcc-doc-context-item">
                      <span>โครงการ:</span>
                      <strong>
                        {projectContext.code} · {projectContext.name}
                      </strong>
                    </span>
                    <span
                      className={`pcc-worktype-badge pcc-worktype-${projectContext.workType}`}
                    >
                      {projectContext.workType} · {projectContext.workTypeLabel}
                    </span>
                  </div>
                  <div className="pcc-doc-context-main">
                    <span className="pcc-doc-context-item">
                      <span>ผู้ว่าจ้าง:</span>
                      <strong>{projectContext.clientName}</strong>
                    </span>
                    {projectContext.contractNo && (
                      <span className="pcc-doc-context-item">
                        <span>สัญญา/PO:</span>
                        <strong>{projectContext.contractNo}</strong>
                      </span>
                    )}
                  </div>
                </div>

                {children}

                {/* Zone 6: Footer & Signatures */}
                <footer
                  className={`pcc-doc-footer ${sigCount >= 4 ? "pcc-doc-footer-stacked" : ""}`}
                >
                  {sigCount < 4 && (
                    <div className="pcc-doc-footer-meta">
                      <div>เอกสารนี้สร้างโดยระบบ PCC POST-TENSION PMS อัตโนมัติ</div>
                      <div>
                        พิมพ์เมื่อ: {printedAtText} | Ref: {footerRef}
                      </div>
                      {classification !== "EXTERNAL" && (
                        <span className="pcc-doc-footer-class">
                          {classification === "CONFIDENTIAL"
                            ? "เอกสารลับเฉพาะภายในองค์กร · ห้ามเผยแพร่ภายนอก"
                            : "เอกสารควบคุมภายในโครงการ · PCC PMS 2026"}
                        </span>
                      )}
                    </div>
                  )}

                  <div className={`pcc-doc-signatures cols-${sigCount}`}>
                    {signatures.slice(0, 4).map((sig, idx) => {
                      const hasName = Boolean(
                        sig.name && sig.name.trim() && sig.name.trim() !== "—"
                      );
                      return (
                        <div key={`${sig.roleLabel}-${idx}`} className="pcc-sig-box">
                          <div className="pcc-sig-space" aria-hidden="true" />
                          <div className="pcc-sig-name">
                            {hasName ? (
                              <span>( {sig.name!.trim()} )</span>
                            ) : (
                              <span className="pcc-sig-blank">
                                <span>(</span>
                                <span className="pcc-sig-blank-dots" aria-hidden="true" />
                                <span>)</span>
                              </span>
                            )}
                          </div>
                          <div className="pcc-sig-role">{sig.roleLabel}</div>
                          <div className="pcc-sig-date">
                            วันที่ {sig.dateText || "......./......./......."}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {sigCount >= 4 && (
                    <div className="pcc-doc-footer-meta">
                      <div>
                        เอกสารนี้สร้างโดยระบบ PCC POST-TENSION PMS อัตโนมัติ · พิมพ์เมื่อ:{" "}
                        {printedAtText} | Ref: {footerRef}
                      </div>
                      {classification !== "EXTERNAL" && (
                        <span className="pcc-doc-footer-class">
                          {classification === "CONFIDENTIAL"
                            ? "เอกสารลับเฉพาะภายในองค์กร · ห้ามเผยแพร่ภายนอก"
                            : "เอกสารควบคุมภายในโครงการ · PCC PMS 2026"}
                        </span>
                      )}
                    </div>
                  )}
                </footer>
              </td>
            </tr>
          </tbody>
        </table>
      </article>
    </div>
  );
}

export function PccDocSection({
  title,
  meta,
  keepTogether = false,
  children,
}: {
  title: string;
  meta?: string;
  keepTogether?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`pcc-doc-section ${keepTogether ? "pcc-keep-together" : ""}`}
    >
      <div className="pcc-doc-section-title">
        <span className="pcc-doc-section-heading">{title}</span>
        {meta && <span className="pcc-doc-section-meta">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export interface PccSummaryStripItem {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "blue" | "green" | "amber" | "red" | "muted";
}

export function PccSummaryStrip({ items }: { items: PccSummaryStripItem[] }) {
  return (
    <section className="pcc-summary-strip" aria-label="สรุปข้อมูลเอกสาร">
      {items.slice(0, 4).map((item, idx) => (
        <div key={`${item.label}-${idx}`} className="pcc-summary-cell">
          <div className="pcc-summary-label">{item.label}</div>
          <div
            className={`pcc-summary-value ${
              item.tone && item.tone !== "default" ? `is-${item.tone}` : ""
            }`}
          >
            {item.value}
          </div>
          {item.sub && <div className="pcc-summary-sub">{item.sub}</div>}
        </div>
      ))}
    </section>
  );
}

export interface PccKpiCardItem {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  tone: "blue" | "amber" | "slate" | "green" | "red";
}

export function PccKpiGrid({ items }: { items: PccKpiCardItem[] }) {
  return (
    <section className="pcc-kpi-grid" aria-label="ตัวชี้วัดสรุป">
      {items.slice(0, 4).map((item, idx) => (
        <div key={`${item.label}-${idx}`} className={`pcc-kpi-card tone-${item.tone}`}>
          <div className="pcc-kpi-label">{item.label}</div>
          <div className="pcc-kpi-value">
            {item.value}
            {item.unit && <span className="pcc-kpi-unit">{item.unit}</span>}
          </div>
          {item.sub && <div className="pcc-kpi-sub">{item.sub}</div>}
        </div>
      ))}
    </section>
  );
}

export function PccQrCard({
  title,
  docNumber,
  url,
  svgMarkup,
  instruction,
}: {
  title: string;
  docNumber: string;
  url: string;
  svgMarkup: string;
  instruction: string;
}) {
  return (
    <section className="pcc-doc-qr-card" aria-label={title}>
      <div
        className="pcc-doc-qr-box"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
      <div className="pcc-doc-qr-info">
        <div className="pcc-doc-qr-title">{title}</div>
        <div className="pcc-doc-qr-code">{docNumber}</div>
        <div className="pcc-doc-qr-url">URL: {url}</div>
        <div className="pcc-doc-qr-tip">วิธีใช้: {instruction}</div>
      </div>
    </section>
  );
}

export function PccNoteBox({
  title = "หมายเหตุ:",
  items,
}: {
  title?: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="pcc-doc-note-box">
      <div className="pcc-doc-note-title">{title}</div>
      <ul className="pcc-doc-note-list">
        {items.map((text, idx) => (
          <li key={idx}>{text}</li>
        ))}
      </ul>
    </section>
  );
}

export interface PccPhotoEvidenceItem {
  id: string;
  title: string;
  filename: string;
  url?: string | null;
  isImage?: boolean;
  caption?: string | null;
  meta?: string | null;
}

function getEvidenceExtLabel(filename: string): string {
  const parts = filename.trim().split(".");
  const ext = parts.length > 1 ? parts[parts.length - 1]?.toUpperCase() : "";
  return ext ? ext.slice(0, 5) : "FILE";
}

export function PccPhotoGrid({
  items,
  emptyText = "ยังไม่มีรูปถ่ายหรือไฟล์หลักฐานแนบสำหรับรายการนี้",
}: {
  items: PccPhotoEvidenceItem[];
  emptyText?: string;
}) {
  if (items.length === 0) {
    return <div className="pcc-empty-box">{emptyText}</div>;
  }

  return (
    <div className="pcc-photo-grid">
      {items.map((item) => {
        const showImg = Boolean(item.url && item.isImage);
        const extLabel = getEvidenceExtLabel(item.filename || item.title);
        return (
          <figure key={item.id} className="pcc-photo-card">
            {showImg ? (
              <div className="pcc-photo-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url!}
                  alt={item.title}
                  className="pcc-photo-thumb"
                />
              </div>
            ) : (
              <div className="pcc-photo-placeholder">
                <span className="pcc-photo-ext">{extLabel}</span>
                <span className="pcc-photo-filename">{item.filename}</span>
              </div>
            )}
            <figcaption className="pcc-photo-caption">
              <div className="pcc-photo-title">{item.title}</div>
              {(item.caption || item.meta) && (
                <div className="pcc-photo-meta">
                  {[item.caption, item.meta].filter(Boolean).join(" · ")}
                </div>
              )}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
