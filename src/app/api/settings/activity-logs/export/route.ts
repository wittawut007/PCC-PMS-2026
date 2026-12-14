import { auth } from "@/auth";
import {
  formatActivityLogsCsv,
  queryActivityLogs,
  recordActivityLog,
  type ActivityLogFilter,
} from "@/lib/activity-log";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!["SYSTEM_ADMIN", "EXECUTIVE"].includes(session.user.role)) {
    await recordActivityLog({
      action: "PERMISSION_DENIED",
      module: "SETTINGS",
      actionKind: "SECURITY",
      status: "DENIED",
      severity: "WARNING",
      userId: session.user.id,
      actorName: session.user.name ?? null,
      actorEmail: session.user.email ?? null,
      actorRole: session.user.role,
      summary: "ถูกปฏิเสธสิทธิ์ส่งออกประวัติการทำงาน (Activity Log)",
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const format = sp.get("format") === "json" ? "json" : "csv";

  const filters: ActivityLogFilter = {
    search: sp.get("search") || undefined,
    dateFrom: sp.get("dateFrom") || undefined,
    dateTo: sp.get("dateTo") || undefined,
    userId: sp.get("userId") || undefined,
    actorRole: sp.get("actorRole") || undefined,
    projectId: sp.get("projectId") || undefined,
    module: sp.get("module") || undefined,
    actionKind: sp.get("actionKind") || undefined,
    channel: sp.get("channel") || undefined,
    status: sp.get("status") || undefined,
    severity: sp.get("severity") || undefined,
    page: 1,
    pageSize: 5000,
  };

  const result = await queryActivityLogs(filters);

  await recordActivityLog({
    action: "ACTIVITY_LOG_EXPORTED",
    module: "SETTINGS",
    actionKind: "EXPORT",
    entityType: "AuditLog",
    entityLabel: `Activity Logs (${format.toUpperCase()})`,
    userId: session.user.id,
    actorName: session.user.name ?? null,
    actorEmail: session.user.email ?? null,
    actorRole: session.user.role,
    summary: `ส่งออกประวัติการทำงาน ${result.items.length} รายการ (รูปแบบ ${format.toUpperCase()})`,
    severity: "WARNING",
    data: {
      format,
      exportedCount: result.items.length,
      filters,
    },
  });

  const dateTag = new Date()
    .toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });

  if (format === "json") {
    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          exportedBy: session.user.email,
          total: result.items.length,
          items: result.items,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="pcc-activity-logs-${dateTag}.json"`,
        },
      }
    );
  }

  const csv = formatActivityLogsCsv(result.items);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pcc-activity-logs-${dateTag}.csv"`,
    },
  });
}
