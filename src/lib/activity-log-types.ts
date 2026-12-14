export const ACTIVITY_MODULES: Record<string, string> = {
  AUTH: "การเข้า-ออกระบบ",
  USER: "บัญชีผู้ใช้",
  PERMISSION: "บทบาทและสิทธิ์",
  MENU: "เมนูและการแสดงผล",
  SETTINGS: "ตั้งค่าระบบ",
  PROJECT: "โครงการ",
  PLANNING: "แผนงานและปฏิทิน",
  MATERIALS: "วัสดุและคลัง",
  PRODUCTION: "ติดตามการผลิต",
  TRANSPORT: "ขนส่งและตรวจรับ",
  INSTALLATION: "ติดตั้งหน้างาน",
  QC: "ตรวจคุณภาพ (QC)",
  NCR: "ข้อบกพร่อง (NCR)",
  FINANCE: "งบประมาณและการเงิน",
  DOCUMENT: "เอกสารและรูปภาพ",
  OWNER_PORTAL: "พอร์ทัลเจ้าของ",
  HANDOVER: "ส่งมอบโครงการ",
  SYSTEM: "ระบบกลาง",
};

export const ACTIVITY_ACTION_KINDS: Record<string, string> = {
  CREATE: "สร้างรายการ",
  UPDATE: "แก้ไขข้อมูล",
  DELETE: "ลบ / ยกเลิก",
  APPROVE: "อนุมัติ",
  REJECT: "ส่งกลับ / ปฏิเสธ",
  PUBLISH: "เผยแพร่",
  LOGIN: "เข้าสู่ระบบ",
  LOGOUT: "ออกจากระบบ",
  EXPORT: "ส่งออกข้อมูล",
  VIEW_SENSITIVE: "ดูข้อมูลสำคัญ",
  SECURITY: "ความปลอดภัย",
};

export const ACTIVITY_STATUSES: Record<string, string> = {
  SUCCESS: "สำเร็จ",
  FAILED: "ล้มเหลว",
  DENIED: "ถูกปฏิเสธสิทธิ์",
};

export const ACTIVITY_SEVERITIES: Record<string, string> = {
  INFO: "ปกติ",
  WARNING: "ควรตรวจสอบ",
  CRITICAL: "สำคัญมาก",
  SECURITY: "ความปลอดภัย",
};

export const ACTIVITY_CHANNELS: Record<string, string> = {
  DESKTOP: "Desktop Web",
  MOBILE_SITE: "Mobile หน้างาน",
  MOBILE_QC: "Mobile QC",
  MOBILE_TRANSPORT: "Mobile ขนส่ง",
  MOBILE_OWNER: "Mobile เจ้าของ",
  API: "API / ระบบ",
  SYSTEM: "เบื้องหลังระบบ",
};

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "เข้าสู่ระบบสำเร็จ",
  LOGIN_FAILED: "เข้าสู่ระบบไม่สำเร็จ",
  LOGIN_BLOCKED_INACTIVE: "บัญชีถูกระงับพยายามเข้าสู่ระบบ",
  LOGOUT: "ออกจากระบบ",
  USER_CREATED: "สร้างบัญชีผู้ใช้ใหม่",
  USER_UPDATED: "แก้ไขข้อมูลบัญชีผู้ใช้",
  USER_ROLE_CHANGED: "เปลี่ยนบทบาทผู้ใช้งาน",
  USER_PASSWORD_RESET: "รีเซ็ตรหัสผ่านผู้ใช้",
  USER_SUSPENDED: "ระงับการใช้งานบัญชีผู้ใช้",
  USER_REACTIVATED: "เปิดใช้งานบัญชีผู้ใช้อีกครั้ง",
  ORG_SETTINGS_UPDATED: "แก้ไขข้อมูลองค์กรและระบบ",
  ACTIVITY_LOG_POLICY_UPDATED: "แก้ไขนโยบายการเก็บประวัติ",
  ACTIVITY_LOG_EXPORTED: "ส่งออกประวัติการทำงาน",
  PERMISSION_DENIED: "ถูกปฏิเสธการเข้าถึงสิทธิ์",
  PROJECT_CREATED: "สร้างโครงการใหม่",
  PROJECT_UPDATED: "แก้ไขรายละเอียดโครงการ",
  PROJECT_DELETED: "ลบโครงการ",
  PLAN_UPDATED: "ปรับปรุงแผนงาน",
  PLAN_RESET: "คืนค่าแผนงานมาตรฐาน",
  MATERIAL_REQUEST_CREATED: "สร้างคำขอเบิกวัสดุ",
  WAREHOUSE_CONFIRMED: "ยืนยันการจัดสรรจากคลัง",
  RECEIVING_RECORDED: "บันทึกผลตรวจรับวัสดุ",
  DAILY_LOG_CREATED: "บันทึกผลงานประจำวัน",
  QC_DECIDED: "พิจารณาผลตรวจคุณภาพ (QC)",
  NCR_UPDATED: "อัปเดตบันทึกข้อบกพร่อง (NCR)",
  DOCUMENT_UPLOADED: "อัปโหลดเอกสาร / รูปภาพ",
  DOCUMENT_UPDATED: "แก้ไขรายละเอียดเอกสาร",
  DOCUMENT_DELETED: "ลบไฟล์เอกสาร",
  APPROVE_TASK: "อนุมัติรายการ",
  REJECT_TASK: "ส่งกลับแก้ไขรายการ",
  HANDOVER_UPDATED: "อัปเดตสถานะส่งมอบโครงการ",
  MENU_CONFIG_UPDATED: "ปรับปรุงการตั้งค่าเมนูและหน้าจอ",
  MENU_CONFIG_RESET: "คืนค่าเมนูและหน้าจอเริ่มต้น",
  ROLE_ROUTING_UPDATED: "ปรับปรุงหน้าแรกและโหมดมือถือรายบทบาท",
  ROLE_PERMISSIONS_UPDATED: "แก้ไขตารางสิทธิ์ตามบทบาท",
  INTERNAL_CONTROL_UPDATED: "แก้ไขกฎควบคุมภายใน (SoD / วงเงิน)",
  DELEGATION_CREATED: "สร้างการมอบอำนาจชั่วคราว",
  DELEGATION_UPDATED: "อัปเดตสถานะการมอบอำนาจชั่วคราว",
  PROJECT_ADMIN_UPDATED: "แก้ไขข้อมูล/สถานะโครงการ (Admin)",
  PROJECT_MEMBERS_UPDATED: "แก้ไขทีมงานประจำโครงการ (Admin)",
  PROJECT_GATE_ASSIGNED: "แต่งตั้งผู้อนุมัติ Quality Gate",
  PROJECT_GATES_INITIALIZED: "สร้าง Quality Gate มาตรฐานโครงการ",
  PROJECT_WIZARD_DEFAULTS_UPDATED: "แก้ไขค่าเริ่มต้นหน้าสร้างโครงการใหม่",
  SOD_VIOLATION_BLOCKED: "บล็อกการอนุมัติรายการตนเอง (SoD)",
  WORKFLOW_TEMPLATE_SAVED: "บันทึกแม่แบบ Workflow / QC / ส่งมอบ",
  NCR_POLICY_UPDATED: "แก้ไขเกณฑ์ข้อบกพร่อง NCR & SLA",
  MASTER_DATA_CREATED: "เพิ่มข้อมูลหลัก (Master Data)",
  MASTER_DATA_UPDATED: "แก้ไขข้อมูลหลัก (Master Data)",
  MASTER_DATA_DELETED: "ลบข้อมูลหลัก (Master Data)",
  MASTER_DATA_SEEDED: "นำเข้าค่ามาตรฐาน Master Data",
  NUMBERING_SETTINGS_UPDATED: "ปรับปรุงรูปแบบรหัสเอกสารอัตโนมัติ",
  OWNER_PORTAL_POLICY_UPDATED: "แก้ไขนโยบายพอร์ทัลเจ้าของโครงการ",
  NOTIFICATION_POLICY_UPDATED: "แก้ไขกฎการแจ้งเตือนอัตโนมัติ",
  MAPS_SETTINGS_UPDATED: "แก้ไขการตั้งค่าผู้ให้บริการแผนที่",
  AI_SETTINGS_UPDATED: "แก้ไขการตั้งค่า AI อ่านเอกสาร",
  STORAGE_POLICY_UPDATED: "แก้ไขนโยบายไฟล์แนบและกล้องหน้างาน",
  SECURITY_POLICY_UPDATED: "แก้ไขนโยบายความปลอดภัยระบบ",
  MAINTENANCE_POLICY_UPDATED: "แก้ไขประกาศระบบ / โหมดปรับปรุง",
  SETTINGS_CONFIG_EXPORTED: "สำรองไฟล์การตั้งค่าระบบ (Backup)",
  SETTINGS_CONFIG_IMPORTED: "นำเข้าไฟล์การตั้งค่าระบบ (Restore)",
};

export interface ActivityLogItem {
  id: string;
  createdAt: string;
  userId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
  module: string;
  action: string;
  actionLabel: string;
  actionKind: string;
  entityType: string | null;
  entityId: string | null;
  entityLabel: string | null;
  summary: string;
  changedFields: string[];
  beforeData: unknown;
  afterData: unknown;
  reason: string | null;
  status: string;
  severity: string;
  channel: string;
  ipAddress: string | null;
  userAgent: string | null;
  requestPath: string | null;
  data: unknown;
}

export interface ActivityLogFilter {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  userId?: string;
  actorRole?: string;
  projectId?: string;
  module?: string;
  actionKind?: string;
  channel?: string;
  status?: string;
  severity?: string;
  page?: number;
  pageSize?: number;
}

export interface ActivityLogQueryResult {
  items: ActivityLogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  kpis: {
    todayCount: number;
    approvalCount: number;
    adminSettingsCount: number;
    alertCount: number;
  };
}
