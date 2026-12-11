"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type { ProjectForm } from "@/lib/project-form";
import {
  MAX_EXTRACTION_FILE_SIZE_MB,
  WORK_TYPE_NAMES,
  type DocumentExtractionMode,
  type ExtractedPackageSuggestion,
  type ExtractedProjectField,
  type ExtractedScalarFieldKey,
  type ProjectDocumentExtractionResult,
  type WorkTypeCode,
} from "@/lib/ai/project-document-types";

export interface ApplyExtractedSelection {
  fields: ExtractedProjectField[];
  includePackages: boolean;
  packages: ExtractedPackageSuggestion[];
  filename: string;
  mode: DocumentExtractionMode;
}

interface ProjectDocumentExtractorProps {
  currentForm: ProjectForm;
  isEdit?: boolean;
  hasMaterialLinkedPackages?: boolean;
  onApply: (selection: ApplyExtractedSelection) => void;
}

const ACCEPTED_FILE_EXTENSIONS = ".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp";
const ACCEPTED_FILE_REGEX = /\.(pdf|docx|txt|jpe?g|png|webp)$/i;
const MAX_BYTES = MAX_EXTRACTION_FILE_SIZE_MB * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 120_000;

function formatCurrentScalarValue(form: ProjectForm, key: ExtractedScalarFieldKey): string {
  const val = form[key];
  if (val === undefined || val === null || val === "") return "";
  if (key === "type" && typeof val === "string" && val in WORK_TYPE_NAMES) {
    return `${WORK_TYPE_NAMES[val as WorkTypeCode]} (${val})`;
  }
  if ((key === "value" || key === "budget") && typeof val === "number") {
    return `${val.toLocaleString("th-TH")} บาท`;
  }
  return String(val);
}

export function ProjectDocumentExtractor({
  currentForm,
  isEdit = false,
  hasMaterialLinkedPackages = false,
  onApply,
}: ProjectDocumentExtractorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [activeFilename, setActiveFilename] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    tone: "info" | "success" | "error";
  } | null>(null);

  const [extractionResult, setExtractionResult] =
    useState<ProjectDocumentExtractionResult | null>(null);
  const [selectedFieldKeys, setSelectedFieldKeys] = useState<Set<ExtractedScalarFieldKey>>(
    new Set()
  );
  const [includePackages, setIncludePackages] = useState<boolean>(true);

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCancelUpload = () => {
    abortControllerRef.current?.abort();
  };

  const handleClearResult = () => {
    setExtractionResult(null);
    setSelectedFieldKeys(new Set());
    setIncludePackages(true);
    setStatusMessage(null);
    resetFileInput();
  };

  const handleUpload = async (file: File) => {
    if (!file || loading) return;

    if (!ACCEPTED_FILE_REGEX.test(file.name)) {
      setStatusMessage({
        text: "รองรับเฉพาะไฟล์ PDF, Word (.docx), TXT และรูปภาพ (JPG, PNG, WebP) เท่านั้น",
        tone: "error",
      });
      resetFileInput();
      return;
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      setStatusMessage({
        text: `กรุณาเลือกไฟล์ที่มีข้อมูลและขนาดไม่เกิน ${MAX_EXTRACTION_FILE_SIZE_MB} MB`,
        tone: "error",
      });
      resetFileInput();
      return;
    }

    setLoading(true);
    setActiveFilename(file.name);
    setExtractionResult(null);
    setStatusMessage({
      text: `กำลังวิเคราะห์เอกสาร "${file.name}" กรุณารอสักครู่...`,
      tone: "info",
    });

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/projects/extract-document", {
        method: "POST",
        body: formData,
        credentials: "same-origin",
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.error || "ไม่สามารถอ่านเอกสารได้ กรุณาลองใหม่อีกครั้ง");
      }

      const result = payload as ProjectDocumentExtractionResult;
      const totalItems = result.fields.length + (result.packages.length > 0 ? 1 : 0);

      setExtractionResult(result);
      setSelectedFieldKeys(new Set(result.fields.map((f) => f.key)));
      setIncludePackages(result.packages.length > 0);

      if (totalItems > 0) {
        setStatusMessage({
          text: `อ่านข้อมูลจาก "${result.filename}" สำเร็จ พบข้อมูล ${result.fields.length} ช่อง${
            result.packages.length > 0 ? ` และชุดงาน/ปริมาณงาน ${result.packages.length} ชุด` : ""
          } — ตรวจสอบและเลือกข้อมูลที่ต้องการเติมด้านล่าง`,
          tone: "info",
        });
      } else {
        setStatusMessage({
          text: `อ่าน "${result.filename}" แล้ว แต่ไม่พบข้อมูลโครงการที่ระบุชัดเจน กรุณากรอกข้อมูลในฟอร์มด้านล่าง`,
          tone: "info",
        });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setStatusMessage({
          text: "ยกเลิกการอ่านเอกสารหรือใช้เวลานานเกินไป กรุณาลองไฟล์ที่เล็กลง หรือกรอกข้อมูลเอง",
          tone: "error",
        });
      } else {
        setStatusMessage({
          text:
            error instanceof Error
              ? error.message
              : "เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
          tone: "error",
        });
      }
    } finally {
      clearTimeout(timeoutId);
      abortControllerRef.current = null;
      setLoading(false);
      setActiveFilename("");
      resetFileInput();
    }
  };

  // Drag & Drop handlers with depth tracking so child hover never flickers state
  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (!loading) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = loading ? "none" : "copy";
    }
    if (!loading && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);

    if (loading) return;

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    if (files.length > 1) {
      setStatusMessage({
        text: "กรุณาเลือกหรือลากวางเอกสารครั้งละ 1 ไฟล์",
        tone: "error",
      });
      return;
    }

    void handleUpload(files[0]);
  };

  const toggleField = (key: ExtractedScalarFieldKey) => {
    setSelectedFieldKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (!extractionResult) return;
    setSelectedFieldKeys(new Set(extractionResult.fields.map((f) => f.key)));
    setIncludePackages(extractionResult.packages.length > 0);
  };

  const handleDeselectAll = () => {
    setSelectedFieldKeys(new Set());
    setIncludePackages(false);
  };

  const selectedCount =
    selectedFieldKeys.size +
    (includePackages && extractionResult && extractionResult.packages.length > 0 ? 1 : 0);

  const handleApplySelected = () => {
    if (!extractionResult) return;
    const chosenFields = extractionResult.fields.filter((f) => selectedFieldKeys.has(f.key));
    const applyPackages = includePackages && extractionResult.packages.length > 0;

    if (chosenFields.length === 0 && !applyPackages) {
      setStatusMessage({
        text: "กรุณาเลือกรายการที่ต้องการเติมอย่างน้อย 1 รายการ",
        tone: "error",
      });
      return;
    }

    onApply({
      fields: chosenFields,
      includePackages: applyPackages,
      packages: applyPackages ? extractionResult.packages : [],
      filename: extractionResult.filename,
      mode: extractionResult.mode,
    });

    const step1Applied = chosenFields.filter((f) => f.section === "general").length;
    const step2Applied =
      chosenFields.filter((f) => f.section === "site").length + (applyPackages ? 1 : 0);

    setStatusMessage({
      text: `เติมข้อมูลจาก "${extractionResult.filename}" ลงฟอร์มแล้ว (Step 1: ${step1Applied} รายการ${
        step2Applied > 0 ? `, Step 2: ${step2Applied} ส่วน` : ""
      }) — กรุณาตรวจสอบข้อมูลที่ไฮไลต์สีเขียวก่อนดำเนินการต่อ`,
      tone: "success",
    });
    setExtractionResult(null);
    setSelectedFieldKeys(new Set());
    setIncludePackages(true);
  };

  const step1Fields = extractionResult?.fields.filter((f) => f.section === "general") ?? [];
  const step2Fields = extractionResult?.fields.filter((f) => f.section === "site") ?? [];
  const hasPackages = Boolean(extractionResult && extractionResult.packages.length > 0);

  return (
    <section className="project-document" aria-labelledby="project-document-title">
      <div className="project-document-heading">
        <span className="project-document-icon">
          <Sparkles className="w-5 h-5" />
        </span>
        <div>
          <h3 id="project-document-title">กรอกข้อมูลเบื้องต้นจากเอกสารโครงการด้วย AI</h3>
          <p>
            ลากวางหรืออัปโหลดสัญญา ใบสั่งซื้อ (PO) ใบเสนอราคา หรือรูปถ่ายเอกสาร เพื่อให้ระบบอ่านและช่วยเติมข้อมูล Step 1–2
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#E0EDFF] text-[#075DD8] whitespace-nowrap">
          AI ตัวช่วยกรอกข้อมูล
        </span>
      </div>

      {/* Drag & Drop Zone */}
      <div
        role="button"
        tabIndex={0}
        aria-label="ลากเอกสารมาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์"
        onClick={() => {
          if (!loading) fileInputRef.current?.click();
        }}
        onKeyDown={(e) => {
          if (!loading && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`project-document-drop cursor-pointer select-none ${
          isDragging ? "dragging" : ""
        } ${loading ? "loading cursor-wait" : ""}`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              isDragging
                ? "bg-[#075DD8] text-white"
                : "bg-[#F0F6FF] text-[#075DD8] border border-[#DCE8FA]"
            }`}
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Upload className="w-5 h-5" />
            )}
          </span>
          <div className="min-w-0">
            <strong>
              {loading
                ? `กำลังอ่านข้อมูลจาก ${activeFilename}...`
                : isDragging
                ? "ปล่อยไฟล์เพื่อเริ่มอ่านข้อมูลด้วย AI"
                : "ลากเอกสารมาวางที่นี่ หรือคลิกเลือกไฟล์"}
            </strong>
            <small>
              รองรับ PDF (ทั้งข้อความและสแกน), Word (.docx), TXT, JPG, PNG, WebP · สูงสุด{" "}
              {MAX_EXTRACTION_FILE_SIZE_MB} MB
            </small>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {loading ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCancelUpload();
              }}
              className="px-3.5 py-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2] flex items-center gap-1.5 transition-colors"
            >
              <X className="w-4 h-4" />
              <span>ยกเลิก</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="px-3.5 py-2 rounded-lg border border-[#D0DDEC] bg-white text-xs font-semibold text-[#075DD8] hover:bg-[#F5F8FD] flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>เลือกเอกสาร</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          id="project-doc-input"
          type="file"
          accept={ACCEPTED_FILE_EXTENSIONS}
          disabled={loading}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void handleUpload(file);
            }
          }}
        />
      </div>

      <p className="project-document-help">
        ตรวจสอบข้อมูลที่อ่านได้ก่อนกดยืนยันเติมลงฟอร์ม · ไฟล์ใช้สำหรับอ่านและสกัดข้อมูลเท่านั้น ยังไม่แนบเก็บเป็นเอกสารโครงการ
      </p>

      {/* Status Notice */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-3 p-3 rounded-xl text-xs flex items-start gap-2.5 ${
            statusMessage.tone === "error"
              ? "bg-[#FFF0F1] text-[#B72839] border border-[#FDDCE1]"
              : statusMessage.tone === "success"
              ? "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]"
              : "bg-[#EDF5FF] text-[#075DD8] border border-[#D8E6F8]"
          }`}
        >
          {statusMessage.tone === "error" ? (
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          ) : statusMessage.tone === "success" ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{statusMessage.text}</span>
        </div>
      )}

      {/* Extraction Preview & Checklist */}
      {extractionResult && (
        <div className="mt-4 pt-4 border-t border-[#D8E7F9] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                  extractionResult.mode === "ai"
                    ? "bg-[#EEF2FF] text-[#4338CA] border border-[#C7D2FE]"
                    : "bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]"
                }`}
              >
                {extractionResult.mode === "ai" ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Gemini AI{extractionResult.model ? ` · ${extractionResult.model}` : ""}</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    <span>โหมดอ่านข้อความพื้นฐานสำรอง</span>
                  </>
                )}
              </span>
              <span className="text-xs font-medium text-[#284669] truncate max-w-[260px]">
                {extractionResult.filename}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-[#075DD8] hover:underline font-semibold cursor-pointer"
              >
                เลือกทั้งหมด
              </button>
              <span className="text-[#CBD5E1]">|</span>
              <button
                type="button"
                onClick={handleDeselectAll}
                className="text-[#596780] hover:underline font-medium cursor-pointer"
              >
                ยกเลิกทั้งหมด
              </button>
              <span className="text-[#CBD5E1]">|</span>
              <button
                type="button"
                onClick={handleClearResult}
                className="text-[#B72839] hover:underline font-medium cursor-pointer"
              >
                ล้างผลลัพธ์
              </button>
            </div>
          </div>

          {extractionResult.summary && (
            <div className="bg-white/90 border border-[#DCE8FA] rounded-xl px-3.5 py-2.5 text-xs text-[#284669]">
              <strong className="text-[#0D255B]">สรุปเอกสาร: </strong>
              <span>{extractionResult.summary}</span>
            </div>
          )}

          {extractionResult.warnings.length > 0 && (
            <div className="space-y-1">
              {extractionResult.warnings.map((warning, idx) => (
                <p key={idx} className="project-document-warning flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{warning}</span>
                </p>
              ))}
            </div>
          )}

          {/* Step 1 Fields */}
          {step1Fields.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0D255B]">
                ข้อมูลทั่วไปและสัญญา (Step 1)
              </div>
              <div className="project-document-preview">
                {step1Fields.map((field) => {
                  const checked = selectedFieldKeys.has(field.key);
                  const currentVal = formatCurrentScalarValue(currentForm, field.key);
                  const willOverwrite =
                    Boolean(currentVal) &&
                    String(currentForm[field.key]) !== String(field.value);

                  return (
                    <label
                      key={field.key}
                      className={`project-document-field ${
                        checked ? "border-[#70A5F9] bg-white" : "opacity-75 bg-[#F8FAFC]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleField(field.key)}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2">
                          <b>{field.label}</b>
                          {field.confidence === "low" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                              ควรตรวจสอบ
                            </span>
                          )}
                        </span>
                        <strong>{field.displayValue}</strong>
                        <small>ข้อความในเอกสาร: {field.source}</small>
                        {willOverwrite && (
                          <small className="project-document-warning">
                            จะแทนที่ค่าเดิม: {currentVal}
                          </small>
                        )}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2 Fields & Packages */}
          {(step2Fields.length > 0 || hasPackages) && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#0D255B]">
                ข้อมูลหน้างาน ชุดงาน และปริมาณงาน (Step 2)
              </div>
              <div className="project-document-preview">
                {step2Fields.map((field) => {
                  const checked = selectedFieldKeys.has(field.key);
                  const currentVal = formatCurrentScalarValue(currentForm, field.key);
                  const willOverwrite =
                    Boolean(currentVal) &&
                    String(currentForm[field.key]) !== String(field.value);

                  return (
                    <label
                      key={field.key}
                      className={`project-document-field ${
                        checked ? "border-[#70A5F9] bg-white" : "opacity-75 bg-[#F8FAFC]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleField(field.key)}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2">
                          <b>{field.label}</b>
                          {field.confidence === "low" && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                              ควรตรวจสอบ
                            </span>
                          )}
                        </span>
                        <strong>{field.displayValue}</strong>
                        <small>ข้อความในเอกสาร: {field.source}</small>
                        {willOverwrite && (
                          <small className="project-document-warning">
                            จะแทนที่ค่าเดิม: {currentVal}
                          </small>
                        )}
                      </span>
                    </label>
                  );
                })}

                {hasPackages && extractionResult.packages && (
                  <label
                    className={`project-document-field sm:col-span-2 ${
                      includePackages ? "border-[#70A5F9] bg-white" : "opacity-75 bg-[#F8FAFC]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={includePackages}
                      onChange={(e) => setIncludePackages(e.target.checked)}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center justify-between gap-2">
                        <b>ชุดงานและรายการปริมาณงาน (Step 2 · {extractionResult.packages.length} ชุดงาน)</b>
                      </span>
                      <div className="mt-1.5 space-y-2">
                        {extractionResult.packages.map((pkg, pIdx) => (
                          <div
                            key={pIdx}
                            className="p-2.5 rounded-lg bg-[#F8FAFD] border border-[#E4EAF4] text-xs"
                          >
                            <div className="font-bold text-[#0D255B]">
                              {pIdx + 1}. {pkg.name} ({pkg.zone} · น้ำหนัก {pkg.weight}%)
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {pkg.quantities.map((q, qIdx) => (
                                <span
                                  key={qIdx}
                                  className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] bg-white border border-[#DCE8FA] text-[#173B68]"
                                >
                                  {q.name}: {q.qty.toLocaleString("th-TH")} {q.unit}
                                  {q.primary ? " (หลัก)" : ""}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      <small className="mt-1.5">
                        ข้อความอ้างอิง: {extractionResult.packages.map((p) => p.source).join(" · ")}
                      </small>
                      <small className="project-document-warning">
                        {isEdit && hasMaterialLinkedPackages
                          ? "จะปรับปรุงชุดงานและปริมาณงานใน Step 2 โดยคงชุดงานเดิมที่ผูกคำขอเบิกวัสดุไว้"
                          : "จะปรับปรุงชุดงานและรายการปริมาณงานใน Step 2 ตามข้อมูลจากเอกสาร"}
                      </small>
                    </span>
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Action Bar */}
          {(extractionResult.fields.length > 0 || hasPackages) && (
            <div className="project-document-actions">
              <small className="text-[#596780]">
                ติ๊กเลือกรายการที่ต้องการใช้ สามารถแก้ไขรายละเอียดเพิ่มเติมในฟอร์มได้ทุกช่อง
              </small>
              <button
                type="button"
                onClick={handleApplySelected}
                disabled={selectedCount === 0}
                className="px-4 py-2.5 rounded-xl bg-[#075DD8] hover:bg-[#064EB8] disabled:bg-[#94A3B8] disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>เติมข้อมูลที่เลือกลงฟอร์ม ({selectedCount} รายการ)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
