import { auth } from "@/auth";
import { canManageProjects } from "@/lib/project-form";
import {
  DocumentReadError,
  getMaxExtractionFileSizeBytes,
} from "@/lib/ai/document-reader";
import { extractProjectFromDocument } from "@/lib/ai/project-document-extractor";
import { getAiIntegrationSettings } from "@/lib/settings-phase34-store";

export const runtime = "nodejs";
export const maxDuration = 120;

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  const url = new URL(request.url);
  const allowed = new Set<string>([url.origin]);

  const host = request.headers.get("host");
  if (host) {
    try {
      allowed.add(new URL(`${url.protocol}//${host}`).origin);
    } catch {
      // Ignore malformed host header
    }
  }

  const configuredUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (configuredUrl) {
    try {
      allowed.add(new URL(configuredUrl).origin);
    } catch {
      // Ignore malformed configured URL
    }
  }

  return allowed.has(origin);
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: "กรุณาเข้าสู่ระบบก่อนใช้งาน" }, { status: 401 });
    }

    if (!canManageProjects(session.user.role)) {
      return Response.json(
        { error: "คุณไม่มีสิทธิ์ใช้งานตัวช่วยสร้างโครงการ" },
        { status: 403 }
      );
    }

    if (!isAllowedOrigin(request)) {
      return Response.json(
        { error: "ไม่สามารถดำเนินการจากแหล่งที่มาภายนอกได้" },
        { status: 403 }
      );
    }

    const aiSettings = await getAiIntegrationSettings();
    if (!aiSettings.enabled) {
      return Response.json(
        { error: "ฟีเจอร์ AI อ่านเอกสารสร้างโครงการถูกปิดใช้งานโดยผู้ดูแลระบบ" },
        { status: 403 }
      );
    }

    const defaultMaxBytes = getMaxExtractionFileSizeBytes();
    const configuredMaxBytes = aiSettings.maxFileSizeMb * 1024 * 1024;
    const maxBytes = Math.min(defaultMaxBytes, configuredMaxBytes) || configuredMaxBytes;
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > maxBytes + 131_072) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      return Response.json(
        { error: `ขนาดไฟล์ต้องไม่เกิน ${maxMb} MB` },
        { status: 413 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "กรุณาเลือกไฟล์เอกสาร" }, { status: 400 });
    }

    const result = await extractProjectFromDocument(file);
    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof DocumentReadError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return Response.json({ error: "ข้อมูลไฟล์ไม่ถูกต้อง กรุณาลองใหม่" }, { status: 400 });
    }
    console.error("[POST /api/projects/extract-document] Unexpected failure");
    return Response.json(
      { error: "ไม่สามารถอ่านเอกสารได้ กรุณาลองใหม่อีกครั้งหรือกรอกข้อมูลเอง" },
      { status: 500 }
    );
  }
}
