import path from "node:path";
import {
  ALLOWED_EXTRACTION_EXTENSIONS,
  MAX_EXTRACTION_FILE_SIZE_MB,
  type AllowedExtractionExtension,
} from "./project-document-types";

export class DocumentReadError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "DocumentReadError";
    this.status = status;
  }
}

export type PreparedDocumentMimeType =
  | "application/pdf"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  | "text/plain"
  | "image/jpeg"
  | "image/png"
  | "image/webp";

export type PreparedDocumentKind = "pdf" | "image" | "docx" | "txt";

export interface PreparedDocument {
  filename: string;
  ext: AllowedExtractionExtension;
  mimeType: PreparedDocumentMimeType;
  kind: PreparedDocumentKind;
  buffer: Buffer;
  size: number;
}

const MIME_BY_EXT: Record<
  AllowedExtractionExtension,
  { mimeType: PreparedDocumentMimeType; kind: PreparedDocumentKind }
> = {
  ".pdf": { mimeType: "application/pdf", kind: "pdf" },
  ".docx": {
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    kind: "docx",
  },
  ".txt": { mimeType: "text/plain", kind: "txt" },
  ".jpg": { mimeType: "image/jpeg", kind: "image" },
  ".jpeg": { mimeType: "image/jpeg", kind: "image" },
  ".png": { mimeType: "image/png", kind: "image" },
  ".webp": { mimeType: "image/webp", kind: "image" },
};

/** Returns configured maximum file size in bytes (clamped between 1 and 20 MB). */
export function getMaxExtractionFileSizeBytes(): number {
  const configured = Number(process.env.MAX_FILE_SIZE_MB);
  const mb =
    Number.isFinite(configured) && configured >= 1 && configured <= 20
      ? configured
      : MAX_EXTRACTION_FILE_SIZE_MB;
  return mb * 1024 * 1024;
}

function isAllowedExtension(ext: string): ext is AllowedExtractionExtension {
  return (ALLOWED_EXTRACTION_EXTENSIONS as readonly string[]).includes(ext);
}

function assertMagicBytes(ext: AllowedExtractionExtension, buffer: Buffer): void {
  if (ext === ".pdf") {
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new DocumentReadError("ไฟล์ PDF ไม่ถูกต้องหรือเสียหาย", 400);
    }
    return;
  }

  if (ext === ".docx") {
    if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      throw new DocumentReadError("ไฟล์ Word (.docx) ไม่ถูกต้องหรือเสียหาย", 400);
    }
    return;
  }

  if (ext === ".txt") {
    if (buffer.includes(0)) {
      throw new DocumentReadError("ไฟล์ข้อความ (.txt) ต้องเป็น UTF-8 ที่ไม่มีข้อมูลไบนารี", 400);
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
      throw new DocumentReadError("ไฟล์ข้อความ (.txt) ต้องเข้ารหัสแบบ UTF-8", 400);
    }
    return;
  }

  if (ext === ".jpg" || ext === ".jpeg") {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      throw new DocumentReadError("ไฟล์รูปภาพ JPG ไม่ถูกต้องหรือเสียหาย", 400);
    }
    return;
  }

  if (ext === ".png") {
    if (
      buffer.length < 8 ||
      buffer[0] !== 0x89 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x4e ||
      buffer[3] !== 0x47
    ) {
      throw new DocumentReadError("ไฟล์รูปภาพ PNG ไม่ถูกต้องหรือเสียหาย", 400);
    }
    return;
  }

  if (ext === ".webp") {
    if (
      buffer.length < 12 ||
      buffer.subarray(0, 4).toString("ascii") !== "RIFF" ||
      buffer.subarray(8, 12).toString("ascii") !== "WEBP"
    ) {
      throw new DocumentReadError("ไฟล์รูปภาพ WebP ไม่ถูกต้องหรือเสียหาย", 400);
    }
  }
}

/** Validates file metadata, size, extension, and magic bytes before extraction. */
export async function validateAndPrepareDocument(file: File): Promise<PreparedDocument> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new DocumentReadError("กรุณาเลือกไฟล์เอกสาร", 400);
  }

  const maxBytes = getMaxExtractionFileSizeBytes();
  const maxMb = Math.round(maxBytes / (1024 * 1024));

  if (file.size <= 0) {
    throw new DocumentReadError("ไฟล์เอกสารว่างเปล่า กรุณาเลือกไฟล์ที่มีข้อมูล", 400);
  }
  if (file.size > maxBytes) {
    throw new DocumentReadError(`ขนาดไฟล์ต้องไม่เกิน ${maxMb} MB`, 413);
  }

  const filename = path.basename(file.name || "document");
  const ext = path.extname(filename).toLowerCase();
  if (!isAllowedExtension(ext)) {
    throw new DocumentReadError(
      "รองรับเฉพาะไฟล์ PDF, Word (.docx), TXT และรูปภาพ (JPG, PNG, WebP) เท่านั้น",
      400
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length <= 0) {
    throw new DocumentReadError("ไฟล์เอกสารว่างเปล่า กรุณาเลือกไฟล์ที่มีข้อมูล", 400);
  }
  if (buffer.length > maxBytes) {
    throw new DocumentReadError(`ขนาดไฟล์ต้องไม่เกิน ${maxMb} MB`, 413);
  }

  assertMagicBytes(ext, buffer);

  const meta = MIME_BY_EXT[ext];
  return {
    filename,
    ext,
    mimeType: meta.mimeType,
    kind: meta.kind,
    buffer,
    size: buffer.length,
  };
}

const MAX_PDF_PAGES = 80;
const MAX_EXTRACTED_CHARS = 500_000;

/** Extracts plain text locally from TXT, DOCX, or text-layer PDFs. */
export async function extractLocalText(
  doc: PreparedDocument
): Promise<{ text: string; pageCount?: number }> {
  if (doc.kind === "image") {
    return { text: "" };
  }

  if (doc.kind === "txt") {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(doc.buffer);
    if (text.length > MAX_EXTRACTED_CHARS) {
      throw new DocumentReadError("ข้อความในเอกสารยาวเกินขีดจำกัดที่รองรับ", 400);
    }
    return { text };
  }

  if (doc.kind === "docx") {
    try {
      const { default: mammoth } = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer: doc.buffer });
      const text = result.value || "";
      if (text.length > MAX_EXTRACTED_CHARS) {
        throw new DocumentReadError("ข้อความในเอกสารยาวเกินขีดจำกัดที่รองรับ", 400);
      }
      return { text };
    } catch (error) {
      if (error instanceof DocumentReadError) throw error;
      throw new DocumentReadError(
        "ไม่สามารถอ่านไฟล์ Word (.docx) ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหายและไม่ติดรหัสผ่าน",
        400
      );
    }
  }

  // PDF text extraction via pdfjs-dist legacy Node build
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: new Uint8Array(doc.buffer),
    useSystemFonts: true,
  });

  try {
    const pdfDoc = await task.promise;
    const numPages = pdfDoc.numPages;
    if (numPages > MAX_PDF_PAGES) {
      throw new DocumentReadError(`เอกสาร PDF ต้องไม่เกิน ${MAX_PDF_PAGES} หน้า`, 400);
    }

    let text = "";
    for (let i = 1; i <= numPages; i++) {
      const page = await pdfDoc.getPage(i);
      const content = await page.getTextContent();
      let previousY: number | undefined;

      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = Array.isArray(item.transform) ? item.transform[5] : undefined;
        if (previousY !== undefined && typeof y === "number" && Math.abs(y - previousY) > 3) {
          text += "\n";
        }
        text += item.str + (item.hasEOL ? "\n" : " ");
        previousY = item.hasEOL ? undefined : y;
      }

      text += "\n";
      if (text.length > MAX_EXTRACTED_CHARS) {
        throw new DocumentReadError("ข้อความในเอกสารยาวเกินขีดจำกัดที่รองรับ", 400);
      }
    }

    return { text, pageCount: numPages };
  } catch (error) {
    if (error instanceof DocumentReadError) throw error;
    throw new DocumentReadError(
      "ไม่สามารถอ่านไฟล์ PDF ได้ กรุณาตรวจสอบว่าไฟล์ไม่เสียหายและไม่ติดรหัสผ่าน",
      400
    );
  } finally {
    await task.destroy();
  }
}
