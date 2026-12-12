import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { documentApiError } from "@/lib/document-api";
import { DocumentError, storeManagedMobileImage } from "@/lib/document-files";
import { documentCategories } from "@/lib/document-library-config";

export const runtime = "nodejs";

const ALLOWED_UPLOAD_ROLES = new Set([
  "SITE_ENGINEER",
  "QC_INSPECTOR",
  "TRANSPORT",
  "PM",
  "SYSTEM_ADMIN",
  "ENGINEER",
  "WAREHOUSE",
]);

const ALLOWED_CATEGORIES = new Set(["installation", "qc", "ncr", "transport", "general"]);

function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const url = new URL(request.url);
  const allowed = new Set([url.origin]);
  const host = request.headers.get("host");
  if (host) {
    try {
      allowed.add(new URL(`${url.protocol}//${host}`).origin);
    } catch {
      // ignore
    }
  }
  const configuredUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (configuredUrl) {
    try {
      allowed.add(new URL(configuredUrl).origin);
    } catch {
      // ignore
    }
  }
  return allowed.has(origin);
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new DocumentError("กรุณาเข้าสู่ระบบก่อนอัปโหลดภาพ", 401);
    }
    if (!ALLOWED_UPLOAD_ROLES.has(session.user.role)) {
      throw new DocumentError("บัญชีของคุณไม่มีสิทธิ์อัปโหลดภาพหลักฐาน", 403);
    }
    if (!isAllowedOrigin(request)) {
      throw new DocumentError("ไม่สามารถดำเนินการจากแหล่งที่มาภายนอกได้", 403);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const projectId = String(formData.get("projectId") || "").trim();
    const rawCategory = String(formData.get("category") || "general").trim();
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : "general";
    const reference = String(formData.get("reference") || "").trim().slice(0, 200) || null;
    const caption = String(formData.get("caption") || "").trim().slice(0, 500) || null;

    const num = (key: string) => {
      const raw = formData.get(key);
      if (raw === null || raw === "") return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };
    const latitude = num("latitude");
    const longitude = num("longitude");
    const gpsAccuracy = num("gpsAccuracy");
    const originalSizeBytes = num("originalSizeBytes");
    const capturedAtRaw = String(formData.get("capturedAt") || "").trim();
    const capturedAtDate = capturedAtRaw ? new Date(capturedAtRaw) : null;
    const capturedAt =
      capturedAtDate && !Number.isNaN(capturedAtDate.getTime()) ? capturedAtDate : null;
    const rawSource = String(formData.get("captureSource") || "").trim();
    const captureSource =
      rawSource === "camera"
        ? "camera"
        : rawSource === "dev_test" && process.env.NODE_ENV === "development"
        ? "dev_test"
        : rawSource
        ? "upload"
        : null;

    if (latitude !== null && (latitude < -90 || latitude > 90)) {
      throw new DocumentError("พิกัดละติจูดไม่ถูกต้อง", 400);
    }
    if (longitude !== null && (longitude < -180 || longitude > 180)) {
      throw new DocumentError("พิกัดลองจิจูดไม่ถูกต้อง", 400);
    }

    if (!(file instanceof File)) {
      throw new DocumentError("กรุณาเลือกไฟล์รูปภาพ", 400);
    }
    if (!projectId) {
      throw new DocumentError("ไม่พบรหัสโครงการสำหรับการแนบภาพ", 400);
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
    if (!project) {
      throw new DocumentError("ไม่พบโครงการที่ระบุ", 404);
    }

    const stored = await storeManagedMobileImage(file);
    const folder = documentCategories.find((c) => c.id === category)?.name || "เอกสารทั่วไป";

    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.evidenceFile.create({
        data: {
          projectId,
          createdById: session.user.id,
          category,
          folder,
          title: caption || stored.filename,
          reference,
          description: caption,
          filename: stored.filename,
          storagePath: stored.storagePath,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          capturedAt,
          latitude,
          longitude,
          gpsAccuracy,
          captureSource,
          originalSizeBytes:
            originalSizeBytes !== null ? Math.max(0, Math.round(originalSizeBytes)) : null,
        },
      });
      await tx.auditLog.create({
        data: {
          projectId,
          userId: session.user.id,
          action: "MOBILE_PHOTO_UPLOADED",
          entityId: created.id,
          data: {
            filename: created.filename,
            category: created.category,
            reference: created.reference,
            capturedAt: capturedAt?.toISOString() ?? null,
            latitude,
            longitude,
            captureSource,
          },
        },
      });
      return created;
    });

    const url = `/api/projects/${encodeURIComponent(projectId)}/documents/${encodeURIComponent(
      row.id
    )}?inline=1`;

    return Response.json(
      {
        id: row.id,
        filename: row.filename,
        storagePath: row.storagePath,
        url,
        sizeBytes: row.sizeBytes,
        capturedAt: row.capturedAt?.toISOString() ?? null,
        latitude: row.latitude,
        longitude: row.longitude,
        gpsAccuracy: row.gpsAccuracy,
      },
      { status: 201 }
    );
  } catch (error) {
    return documentApiError(error);
  }
}
