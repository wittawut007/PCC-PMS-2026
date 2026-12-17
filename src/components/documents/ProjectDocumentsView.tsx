"use client";

import { useRouter } from "next/navigation";
import { DocumentFileManager, type DocumentManagerMode } from "./DocumentFileManager";
import { useEffect, useRef, useState } from "react";
import {
  Folder,
  FileText,
  Search,
  CheckCircle2,
  Clock3,
  Paperclip,
  ChevronRight,
  X,
  ExternalLink,
  ShieldCheck,
  Plus,
  MoreVertical,
  Printer,
  Eye,
  Info,
} from "lucide-react";
import type {
  ProjectDocument,
  ProjectDocumentPrintLink,
  ProjectDocumentsData,
} from "@/lib/project-documents";
import {
  GROUP1_DOC_LIST,
  GROUP2_DOC_LIST,
  GROUP3_DOC_LIST,
  GROUP4_DOC_LIST,
  GROUP5_DOC_LIST,
  GROUP6_DOC_LIST,
  GROUP7_DOC_LIST,
  type DocumentTypeDefinition,
} from "@/lib/pdf/document-config";
import "./project-documents.css";

const labels: Record<string, string> = {
  APPROVED: "อนุมัติแล้ว",
  PASSED: "อนุมัติแล้ว",
  CONFIRMED: "ยืนยันแล้ว",
  COMPLETED: "เสร็จสิ้น",
  PUBLISHED: "เผยแพร่แล้ว",
  CLOSED: "ปิดแล้ว",
  DRAFT: "ฉบับร่าง",
  SUBMITTED: "ส่งพิจารณาแล้ว",
  UNDER_REVIEW: "รอพิจารณา",
  PENDING: "รอดำเนินการ",
  WAITING: "รอดำเนินการ",
  WAITING_PREV: "รอจุดอนุมัติก่อนหน้า",
  NOT_STARTED: "ยังไม่เริ่ม",
  REJECTED: "ไม่ผ่าน / ต้องแก้ไข",
  RE_INSPECT: "รอตรวจซ้ำ",
  OPEN: "เปิดข้อบกพร่อง",
  IN_PROGRESS: "กำลังดำเนินการ",
  PENDING_REVIEW: "รอตรวจการแก้ไข",
  RECORDED: "บันทึกแล้ว",
  PRODUCING: "กำลังผลิต",
  READY: "พร้อมส่ง",
  SCHEDULED: "วางแผนขนส่ง",
  LOADING: "กำลังโหลด",
  IN_TRANSIT: "กำลังขนส่ง",
  ARRIVED: "ถึงหน้างาน",
  CANCELLED: "ยกเลิก",
  PARTIAL: "รับบางส่วน",
  INVOICED: "ออกเรียกเก็บแล้ว",
  PARTIALLY_PAID: "รับชำระบางส่วน",
  PAID: "บันทึกชำระครบ",
  DISPUTED: "มีข้อโต้แย้ง",
};

const approved = (status: string) =>
  ["APPROVED", "PASSED", "CONFIRMED", "COMPLETED", "PUBLISHED", "CLOSED", "PAID"].includes(status);
const pending = (status: string) =>
  ["SUBMITTED", "UNDER_REVIEW", "PENDING_REVIEW", "RE_INSPECT", "WAITING", "PENDING"].includes(status);
const tone = (status: string) =>
  approved(status)
    ? "green"
    : ["OPEN", "REJECTED", "DISPUTED"].includes(status)
      ? "red"
      : pending(status) || ["PARTIAL", "PARTIALLY_PAID"].includes(status)
        ? "orange"
        : ["DRAFT", "NOT_STARTED", "CANCELLED"].includes(status)
          ? "gray"
          : status === "WAITING_PREV"
            ? "purple"
            : "blue";
const date = (value: string) =>
  new Date(value).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });
const bytes = (size: number | null) =>
  size === null
    ? "ยังไม่ระบุขนาด"
    : size < 1024
      ? `${size} B`
      : size < 1024 * 1024
        ? `${(size / 1024).toFixed(1)} KB`
        : `${(size / 1024 / 1024).toFixed(1)} MB`;

function Badge({ status }: { status: string }) {
  return <span className={`pdcs-badge pdcs-${tone(status)}`}>{labels[status] || status}</span>;
}

function isImageFile(doc: Pick<ProjectDocument, "mimeType" | "filename" | "href">): boolean {
  if (doc.mimeType?.startsWith("image/")) return true;
  const candidate = (doc.filename || doc.href || "").toLowerCase();
  return /\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(candidate);
}

function isPdfFile(doc: Pick<ProjectDocument, "mimeType" | "filename" | "href">): boolean {
  if (doc.mimeType === "application/pdf") return true;
  const candidate = (doc.filename || doc.href || "").toLowerCase();
  return /\.pdf(\?|#|$)/i.test(candidate);
}

function appendQueryParam(url: string, key: string, value: string): string {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

interface PreviewState {
  mode: "document";
  document: ProjectDocument;
  initialTab: "preview" | "details";
}

interface TemplatePreviewState {
  mode: "template";
  template: DocumentTypeDefinition;
}

type ActivePreview = PreviewState | TemplatePreviewState;

export function ProjectDocumentsView({ data }: { data: ProjectDocumentsData }) {
  const router = useRouter();
  const [manager, setManager] = useState<{ mode: DocumentManagerMode; document: ProjectDocument | null } | null>(null);
  const [message, setMessage] = useState("");
  const manage = (document: ProjectDocument) => {
    setMessage("");
    setManager({ mode: "menu", document });
  };
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [preview, setPreview] = useState<ActivePreview | null>(null);
  const [printGroup, setPrintGroup] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1);

  const documents = data.documents;
  const categoryName = (id: string) => data.categories.find((c) => c.id === id)?.name || "เอกสารทั่วไป";
  const scoped = documents.filter((d) => category === "all" || d.category === category);
  const q = query.trim().toLowerCase();
  const rows = scoped.filter(
    (d) =>
      (!fromDate || new Date(d.date).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) >= fromDate) &&
      (!toDate || new Date(d.date).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) <= toDate) &&
      (!q ||
        `${d.title} ${d.reference} ${d.revision || ""} ${d.filename || ""} ${categoryName(d.category)} ${
          d.printLinks?.map((l) => `${l.docCode} ${l.label}`).join(" ") || ""
        }`
          .toLowerCase()
          .includes(q)) &&
      (kind === "all" || kind === d.kind || (kind === "available" && d.kind === "file" && d.href)) &&
      (status === "all" ||
        (status === "approved" && approved(d.status)) ||
        (status === "pending" && pending(d.status)) ||
        (status === "draft" && d.status === "DRAFT"))
  );

  const selectCategory = (id: string) => setCategory(id);
  const clear = () => {
    setQuery("");
    setKind("all");
    setStatus("all");
    setFromDate("");
    setToDate("");
  };
  const records = documents.filter((d) => d.kind === "record");
  const metrics = [
    {
      label: "เอกสารทั้งหมด",
      value: documents.length.toLocaleString("th-TH"),
      note: "ไฟล์และเอกสารจากรายการในระบบ",
      color: "blue",
      Icon: Folder,
    },
    {
      label: "เอกสารอนุมัติ / ยืนยันแล้ว",
      value: records.filter((d) => approved(d.status)).length.toLocaleString("th-TH"),
      note: "ตามสถานะรายการที่บันทึกจริง",
      color: "green",
      Icon: CheckCircle2,
    },
    {
      label: "รออนุมัติ / พิจารณา",
      value: records.filter((d) => pending(d.status)).length.toLocaleString("th-TH"),
      note: "รายการรอตรวจและพิจารณา",
      color: "orange",
      Icon: Clock3,
    },
    {
      label: "เอกสาร QC",
      value: documents.filter((d) => ["qc", "ncr"].includes(d.category)).length.toLocaleString("th-TH"),
      note: "IR / QC · จุดอนุมัติ · NCR",
      color: "blue",
      Icon: ShieldCheck,
    },
  ];

  const activeTemplates =
    printGroup === 1
      ? GROUP1_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget)
      : printGroup === 2
        ? GROUP2_DOC_LIST
        : printGroup === 3
          ? GROUP3_DOC_LIST
          : printGroup === 4
            ? GROUP4_DOC_LIST
            : printGroup === 5
              ? GROUP5_DOC_LIST
              : printGroup === 6
                ? GROUP6_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget)
                : GROUP7_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget);

  const hasLivePreview = (d: ProjectDocument) => {
    const filePreviewable = Boolean(d.kind === "file" && d.href && (isImageFile(d) || isPdfFile(d)));
    return filePreviewable || Boolean(d.printLinks && d.printLinks.length > 0);
  };

  return (
    <section className="project-documents" data-documents-project={data.projectId}>
      <div className="pdcs-kpis">
        {metrics.map(({ label, value, note, color, Icon }) => (
          <div key={label} className={`pdcs-kpi pdcs-kpi-${color}`}>
            <span className="pdcs-symbol">
              <Icon size={21} />
            </span>
            <span className="pdcs-label">{label}</span>
            <strong>{value}</strong>
            <small title={note}>{note}</small>
            <svg className="pdcs-wave" viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" />
            </svg>
          </div>
        ))}
      </div>

      <header className="pdcs-heading">
        <div className="pdcs-heading-actions">
          <span className="pdcs-total">{documents.length} รายการทั้งหมด</span>
          {data.canManage && (
            <button
              type="button"
              className="pdcs-upload-button"
              onClick={() => {
                setMessage("");
                setManager({ mode: "upload", document: null });
              }}
            >
              <Plus size={20} />
              อัปโหลดเอกสารใหม่
            </button>
          )}
        </div>
      </header>

      {message && (
        <div className="pdcs-success" role="status">
          {message}
        </div>
      )}

      <div className="pdcs-layout">
        <aside className="pdcs-sidebar">
          <h3>หมวดหมู่เอกสาร</h3>
          <nav aria-label="หมวดหมู่เอกสารโครงการ">
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => selectCategory("all")}
              className={category === "all" ? "pdcs-active" : ""}
            >
              <Folder size={19} />
              <span>
                เอกสารทั้งหมด<small>{documents.length} รายการ</small>
              </span>
            </button>
            {data.categories.map((c) => (
              <button
                type="button"
                key={c.id}
                aria-pressed={category === c.id}
                onClick={() => selectCategory(c.id)}
                className={category === c.id ? "pdcs-active" : ""}
              >
                <Folder size={19} />
                <span>
                  {c.name}
                  <small>{documents.filter((d) => d.category === c.id).length} รายการ</small>
                </span>
              </button>
            ))}
          </nav>
        </aside>

        <div className="pdcs-main">
          <div className="pdcs-breadcrumb">
            <button type="button" onClick={() => selectCategory("all")}>
              คลังเอกสาร
            </button>
            <ChevronRight size={14} />
            <span>{category === "all" ? "ทุกหมวดหมู่" : categoryName(category)}</span>
          </div>

          <section className="pdcs-print-banner" aria-label="ชุดเอกสารมาตรฐานระบบ">
            <div className="pdcs-print-banner-head">
              <div>
                <strong>
                  {printGroup === 1
                    ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 1: เปิดโครงการ / แผน / BOM)"
                    : printGroup === 2
                      ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 2: วัสดุ / คลัง / สั่งผลิต)"
                      : printGroup === 3
                        ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 3: ขนส่งและตรวจรับหน้างาน)"
                        : printGroup === 4
                          ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 4: การปฏิบัติงานหน้างานและงาน PT)"
                          : printGroup === 5
                            ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 5: ตรวจคุณภาพ QC / Gate / NCR)"
                            : printGroup === 6
                              ? "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 6: การเงิน การวางบิล และเบิกจ่าย)"
                              : "ชุดเอกสารมาตรฐานระบบ (PDF แนวตั้ง — กลุ่มที่ 7: รายงาน ส่งมอบ และปิดโครงการ)"}
                </strong>
                <p>คลิกการ์ดเพื่อแสดงตัวอย่างเอกสารจริง หรือกดไอคอนพิมพ์เพื่อเปิดหน้าพิมพ์ PDF</p>
              </div>
              <div className="pdcs-print-group-tabs" role="tablist" aria-label="เลือกกลุ่มชุดเอกสาร">
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 1}
                  onClick={() => setPrintGroup(1)}
                  className={printGroup === 1 ? "is-active" : ""}
                >
                  กลุ่มที่ 1: เปิดโครงการ (
                  {GROUP1_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget).length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 2}
                  onClick={() => setPrintGroup(2)}
                  className={printGroup === 2 ? "is-active" : ""}
                >
                  กลุ่มที่ 2: วัสดุและผลิต ({GROUP2_DOC_LIST.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 3}
                  onClick={() => setPrintGroup(3)}
                  className={printGroup === 3 ? "is-active" : ""}
                >
                  กลุ่มที่ 3: ขนส่งและตรวจรับ ({GROUP3_DOC_LIST.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 4}
                  onClick={() => setPrintGroup(4)}
                  className={printGroup === 4 ? "is-active" : ""}
                >
                  กลุ่มที่ 4: หน้างานและ PT ({GROUP4_DOC_LIST.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 5}
                  onClick={() => setPrintGroup(5)}
                  className={printGroup === 5 ? "is-active" : ""}
                >
                  กลุ่มที่ 5: QC / Gate / NCR ({GROUP5_DOC_LIST.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 6}
                  onClick={() => setPrintGroup(6)}
                  className={printGroup === 6 ? "is-active" : ""}
                >
                  กลุ่มที่ 6: การเงินและวางบิล (
                  {GROUP6_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget).length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={printGroup === 7}
                  onClick={() => setPrintGroup(7)}
                  className={printGroup === 7 ? "is-active" : ""}
                >
                  กลุ่มที่ 7: รายงานและปิดงาน (
                  {GROUP7_DOC_LIST.filter((doc) => !doc.restrictedBudget || data.canViewBudget).length})
                </button>
              </div>
            </div>
            <div className="pdcs-print-grid">
              {activeTemplates.map((doc) => (
                <div
                  key={doc.slug}
                  role="button"
                  tabIndex={0}
                  onClick={() => setPreview({ mode: "template", template: doc })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreview({ mode: "template", template: doc });
                    }
                  }}
                  className="pdcs-print-card"
                >
                  <div className="pdcs-print-card-top">
                    <span className="pdcs-print-code">{doc.code}</span>
                    <div className="pdcs-print-card-actions">
                      <span className="pdcs-print-preview-hint" title="แสดงตัวอย่างเอกสาร">
                        <Eye size={14} />
                      </span>
                      <a
                        href={`/projects/${data.projectId}/documents/print/${doc.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`เปิดหน้าพิมพ์ ${doc.code}`}
                        aria-label={`เปิดหน้าพิมพ์ ${doc.titleTh}`}
                        onClick={(e) => e.stopPropagation()}
                        className="pdcs-print-external"
                      >
                        <Printer size={14} />
                      </a>
                    </div>
                  </div>
                  <strong>{doc.titleTh}</strong>
                  <small>{doc.description}</small>
                </div>
              ))}
            </div>
          </section>

          <div className="pdcs-panel">
            <div className="pdcs-panel-title">
              <h3>คลังเอกสารโครงการ</h3>
              <span className="pdcs-muted">
                แสดง {rows.length} จาก {scoped.length} รายการ
              </span>
            </div>
            <div className="pdcs-controls">
              <label className="pdcs-search">
                <Search size={18} />
                <input
                  aria-label="ค้นหาเอกสารโครงการ"
                  type="search"
                  placeholder="ค้นหาชื่อเอกสาร เลขที่ หรือ Revision…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select aria-label="กรองรูปแบบเอกสาร" value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="all">ทุกรูปแบบ</option>
                <option value="record">เอกสารในระบบ</option>
                <option value="file">ไฟล์แนบ / อ้างอิง</option>
                <option value="available">มีไฟล์หรือลิงก์ให้เปิด</option>
              </select>
              <select aria-label="กรองสถานะเอกสาร" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="all">ทุกสถานะ</option>
                <option value="approved">อนุมัติ / ยืนยันแล้ว</option>
                <option value="pending">รอตรวจ / พิจารณา</option>
                <option value="draft">ฉบับร่าง</option>
              </select>
              <label className="pdcs-date-filter">
                ตั้งแต่
                <input
                  type="date"
                  aria-label="เอกสารตั้งแต่วันที่"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </label>
              <label className="pdcs-date-filter">
                ถึง
                <input
                  type="date"
                  aria-label="เอกสารถึงวันที่"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </label>
              <button type="button" className="pdcs-link" onClick={clear}>
                ล้างตัวกรอง
              </button>
            </div>
            <div className="pdcs-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ชื่อเอกสาร / เลขที่</th>
                    <th>หมวดหมู่ / Revision</th>
                    <th>วันที่ / ผู้บันทึก</th>
                    <th>สถานะ</th>
                    <th>รูปแบบ</th>
                    <th>ดำเนินการ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => {
                    const previewable = hasLivePreview(d);
                    const primaryDocCode = d.printLinks?.[0]?.docCode;
                    return (
                      <tr key={d.id} data-document-id={d.id}>
                        <td>
                          <div className="pdcs-file-title">
                            {d.kind === "file" ? <Paperclip size={18} /> : <FileText size={18} />}
                            <div>
                              <strong>{d.title}</strong>
                              <small>
                                {primaryDocCode ? `${primaryDocCode} · ` : ""}
                                {d.reference}
                              </small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span>{categoryName(d.category)}</span>
                          {d.revision && <small>Rev.{d.revision}</small>}
                        </td>
                        <td>
                          <span>{date(d.date)}</span>
                          <small>{d.by || "ยังไม่ระบุผู้บันทึก"}</small>
                        </td>
                        <td>
                          <Badge status={d.status} />
                        </td>
                        <td>
                          {d.kind === "record" ? "รายการในระบบ" : "ไฟล์แนบ"}
                          {d.kind === "file" && (
                            <small>
                              {d.href
                                ? "มีไฟล์จริงพร้อมแสดงตัวอย่าง"
                                : d.printLinks && d.printLinks.length > 0
                                  ? "แสดงตัวอย่างจากเอกสารระบบ"
                                  : "มีชื่ออ้างอิง ยังไม่มีไฟล์"}
                            </small>
                          )}
                        </td>
                        <td>
                          <div className="pdcs-row-actions">
                            {previewable && (
                              <button
                                type="button"
                                className="pdcs-open pdcs-preview-btn"
                                onClick={() =>
                                  setPreview({ mode: "document", document: d, initialTab: "preview" })
                                }
                              >
                                <Eye size={14} />
                                แสดงตัวอย่าง
                              </button>
                            )}
                            <button
                              type="button"
                              className="pdcs-open"
                              onClick={() =>
                                setPreview({
                                  mode: "document",
                                  document: d,
                                  initialTab: previewable ? "details" : "details",
                                })
                              }
                            >
                              ดูรายละเอียด
                            </button>
                            {data.canManage && d.kind === "file" && d.manage && (
                              <button
                                type="button"
                                className="pdcs-file-actions"
                                aria-label={`จัดการไฟล์ ${d.title}`}
                                onClick={() => manage(d)}
                              >
                                <MoreVertical size={19} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!rows.length && (
              <div className="pdcs-empty" role="status">
                ไม่พบเอกสารตามหมวดหมู่หรือตัวกรองที่เลือก
              </div>
            )}
            <p className="pdcs-note">
              คลิก “แสดงตัวอย่าง” เพื่อดูเอกสารมาตรฐานและไฟล์ภาพ/PDF จริงภายในหน้าต่างเดียว หรือกดเปิดเต็มหน้าเพื่อพิมพ์/บันทึกเป็น PDF
            </p>
          </div>
        </div>

        <aside className="pdcs-recent" aria-label="เอกสารล่าสุดของโครงการ">
          <h3>เอกสารล่าสุด</h3>
          {documents.slice(0, 6).map((d) => (
            <article key={d.id}>
              <button
                type="button"
                className="pdcs-recent-item"
                onClick={() =>
                  setPreview({
                    mode: "document",
                    document: d,
                    initialTab: hasLivePreview(d) ? "preview" : "details",
                  })
                }
              >
                {d.title}
              </button>
            </article>
          ))}
          {!documents.length && <p className="pdcs-muted">ยังไม่มีเอกสาร</p>}
        </aside>
      </div>

      {manager && (
        <DocumentFileManager
          key={`${manager.mode}-${manager.document?.id || "new"}`}
          mode={manager.mode}
          document={manager.document}
          projectId={data.projectId}
          category={category}
          close={() => setManager(null)}
          changeMode={(mode) => setManager({ ...manager, mode })}
          saved={(text) => {
            setManager(null);
            setMessage(text);
            router.refresh();
          }}
        />
      )}

      {preview && (
        <DocumentPreviewModal
          key={
            preview.mode === "template"
              ? `tpl-${preview.template.slug}`
              : `doc-${preview.document.id}-${preview.initialTab}`
          }
          preview={preview}
          projectId={data.projectId}
          categoryName={categoryName}
          close={() => setPreview(null)}
        />
      )}
    </section>
  );
}

function DocumentPreviewModal({
  preview,
  projectId,
  categoryName,
  close,
}: {
  preview: ActivePreview;
  projectId: string;
  categoryName: (id: string) => string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const printLinks: ProjectDocumentPrintLink[] =
    preview.mode === "template"
      ? [
          {
            docCode: preview.template.code,
            label: preview.template.titleTh,
            href: `/projects/${encodeURIComponent(projectId)}/documents/print/${preview.template.slug}`,
          },
        ]
      : preview.document.printLinks ?? [];

  const [selectedLinkIdx, setSelectedLinkIdx] = useState(0);
  const activePrintLink = printLinks[selectedLinkIdx] ?? printLinks[0] ?? null;

  const isDocFile = preview.mode === "document" && preview.document.kind === "file";
  const fileHref = preview.mode === "document" ? preview.document.href : null;
  const fileIsImage =
    isDocFile && Boolean(fileHref) && isImageFile(preview.document);
  const fileIsPdf =
    isDocFile && Boolean(fileHref) && isPdfFile(preview.document);
  const canShowPreviewTab =
    preview.mode === "template" || fileIsImage || fileIsPdf || Boolean(activePrintLink);

  const [activeTab, setActiveTab] = useState<"preview" | "details">(
    preview.mode === "template"
      ? "preview"
      : canShowPreviewTab && preview.initialTab === "preview"
        ? "preview"
        : "details"
  );

  const title =
    preview.mode === "template" ? preview.template.titleTh : preview.document.title;
  const subtitleText =
    preview.mode === "template"
      ? `${preview.template.code} · ${preview.template.titleEn}`
      : `${preview.document.reference}${preview.document.revision ? ` · Revision ${preview.document.revision}` : ""}`;
  const eyebrowText =
    preview.mode === "template"
      ? `แบบฟอร์มมาตรฐานกลุ่มที่ ${preview.template.group}`
      : categoryName(preview.document.category);

  const openFullUrl =
    fileIsImage || fileIsPdf
      ? appendQueryParam(fileHref!, "inline", "1")
      : activePrintLink
        ? activePrintLink.href
        : fileHref;

  const embedIframeUrl = fileIsPdf
    ? appendQueryParam(fileHref!, "inline", "1")
    : activePrintLink
      ? appendQueryParam(activePrintLink.href, "embed", "1")
      : null;

  const isFallbackSystemPreview =
    preview.mode === "document" &&
    preview.document.kind === "file" &&
    !fileHref &&
    Boolean(activePrintLink);

  return (
    <dialog
      ref={ref}
      className="pdcs-dialog pdcs-dialog-large"
      aria-labelledby="pdcs-document-title"
      onClose={close}
      onCancel={close}
    >
      <header>
        <div className="pdcs-dialog-head-info">
          <span>{eyebrowText}</span>
          <h3 id="pdcs-document-title">{title}</h3>
          <p>{subtitleText}</p>
        </div>

        <div className="pdcs-dialog-head-controls">
          {preview.mode === "document" && (
            <div className="pdcs-dialog-mode-tabs" role="tablist" aria-label="สลับมุมมองเอกสาร">
              {canShowPreviewTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "preview"}
                  className={activeTab === "preview" ? "is-active" : ""}
                  onClick={() => setActiveTab("preview")}
                >
                  <Eye size={14} />
                  ตัวอย่างเอกสาร
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "details"}
                className={activeTab === "details" ? "is-active" : ""}
                onClick={() => setActiveTab("details")}
              >
                <Info size={14} />
                ข้อมูลรายละเอียด
              </button>
            </div>
          )}

          {openFullUrl && (
            <a
              className="pdcs-download pdcs-download-compact"
              href={openFullUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {activePrintLink && !fileIsImage && !fileIsPdf ? (
                <>
                  <Printer size={15} />
                  เปิดเต็มหน้า / พิมพ์ PDF
                </>
              ) : (
                <>
                  <ExternalLink size={15} />
                  เปิดไฟล์ในแท็บใหม่
                </>
              )}
            </a>
          )}

          <button type="button" className="pdcs-close-btn" aria-label="ปิดหน้าต่างเอกสาร" onClick={close}>
            <X size={20} />
          </button>
        </div>
      </header>

      {printLinks.length > 1 && activeTab === "preview" && (
        <div className="pdcs-dialog-form-switcher" aria-label="เลือกแบบฟอร์มที่เชื่อมโยง">
          <span>แบบฟอร์มที่เกี่ยวข้อง:</span>
          {printLinks.map((link, idx) => (
            <button
              key={link.href}
              type="button"
              className={idx === selectedLinkIdx ? "is-active" : ""}
              onClick={() => setSelectedLinkIdx(idx)}
            >
              {link.docCode} · {link.label}
            </button>
          ))}
        </div>
      )}

      <div className="pdcs-dialog-body">
        {activeTab === "preview" && canShowPreviewTab ? (
          <div className="pdcs-preview-stage">
            {isFallbackSystemPreview && (
              <div className="pdcs-preview-notice">
                ไฟล์อ้างอิง “{preview.document.filename}” แสดงตัวอย่างจากเอกสารมาตรฐานในระบบ (
                {activePrintLink?.docCode}) ด้วยข้อมูลจริงของโครงการ
              </div>
            )}
            {fileIsImage && fileHref ? (
              <div className="pdcs-preview-image-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={appendQueryParam(fileHref, "inline", "1")}
                  alt={title}
                  className="pdcs-preview-img"
                />
              </div>
            ) : embedIframeUrl ? (
              <iframe
                key={embedIframeUrl}
                src={embedIframeUrl}
                title={`ตัวอย่างเอกสาร ${title}`}
                className="pdcs-preview-frame"
              />
            ) : null}
          </div>
        ) : preview.mode === "document" ? (
          <div className="pdcs-dialog-content">
            <Badge status={preview.document.status} />
            <dl className="pdcs-document-meta">
              <div>
                <dt>วันที่บันทึก / ปรับปรุง</dt>
                <dd>{date(preview.document.date)}</dd>
              </div>
              <div>
                <dt>ผู้บันทึก / ผู้รับผิดชอบ</dt>
                <dd>{preview.document.by || "ยังไม่ระบุ"}</dd>
              </div>
              <div>
                <dt>รูปแบบ</dt>
                <dd>
                  {preview.document.kind === "file"
                    ? `ไฟล์แนบ · ${bytes(preview.document.size)}`
                    : "เอกสารจากรายการในระบบ"}
                </dd>
              </div>
            </dl>
            {preview.document.description && (
              <p className="pdcs-description">{preview.document.description}</p>
            )}
            {preview.document.fields.length > 0 && (
              <dl className="pdcs-document-fields">
                {preview.document.fields.map((field, index) => (
                  <div key={index}>
                    <dt>{field.label}</dt>
                    <dd>{field.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {preview.document.kind === "file" &&
              !preview.document.href &&
              printLinks.length === 0 && (
                <div className="pdcs-file-unavailable">
                  มีชื่อไฟล์อ้างอิง “{preview.document.filename}” แต่ยังไม่มีไฟล์จัดเก็บที่เปิดได้ในระบบ
                </div>
              )}
            <div className="pdcs-dialog-links">
              {printLinks.map((link) => (
                <a
                  key={link.href}
                  className="pdcs-download"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Printer size={17} />
                  {link.docCode} · {link.label}
                </a>
              ))}
              {preview.document.href && (
                <a
                  className="pdcs-download"
                  href={preview.document.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink size={17} />
                  ดาวน์โหลด / เปิดไฟล์แนบ
                </a>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <footer>
        <button type="button" onClick={close}>
          ปิด
        </button>
      </footer>
    </dialog>
  );
}
