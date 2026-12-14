"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  X,
} from "lucide-react";
import {
  adminInitializeProjectGatesAction,
  adminSyncProjectMembersAction,
  adminUpdateProjectDetailsAction,
  adminUpsertProjectGateAction,
  saveProjectWizardDefaultsAction,
} from "@/app/actions/settings-phase2";
import type { SettingsUserRow } from "@/app/actions/settings";
import {
  CONTRACT_TYPES,
  PAYMENT_TERMS_LIST,
} from "@/lib/ai/project-document-types";
import type {
  AdminProjectGateRow,
  AdminProjectRow,
  ProjectWizardDefaults,
} from "@/lib/settings-phase2-defaults";
import {
  cn,
  projectStatusLabel,
  userRoleLabel,
  workTypeLabel,
} from "@/lib/utils";
import type { ProjectMemberRole, ProjectStatus } from "@prisma/client";

interface ProjectAdminPanelProps {
  projects: AdminProjectRow[];
  users: SettingsUserRow[];
  initialWizardDefaults: ProjectWizardDefaults;
  canEdit: boolean;
  requireStatusReason: boolean;
  requireSettingsReason: boolean;
}

const PROJECT_STATUSES: ProjectStatus[] = [
  "DRAFT",
  "ACTIVE",
  "ON_HOLD",
  "COMPLETED",
  "CLOSED",
];

const PROJECT_MEMBER_ROLES: Array<{ code: ProjectMemberRole; label: string }> = [
  { code: "PM", label: "ผู้จัดการโครงการ (PM)" },
  { code: "ENGINEER", label: "วิศวกรโครงการ" },
  { code: "SITE_ENGINEER", label: "วิศวกรหน้างาน" },
  { code: "QC_INSPECTOR", label: "เจ้าหน้าที่ QC" },
  { code: "WAREHOUSE", label: "คลังและวัสดุ" },
  { code: "TRANSPORT", label: "ขนส่ง" },
  { code: "COST_CONTROLLER", label: "ควบคุมต้นทุน" },
  { code: "OBSERVER", label: "ผู้สังเกตการณ์" },
];

export function ProjectAdminPanel({
  projects,
  users,
  initialWizardDefaults,
  canEdit,
  requireStatusReason,
  requireSettingsReason,
}: ProjectAdminPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subTab, setSubTab] = useState<"directory" | "wizard-defaults">(
    "directory"
  );

  // Filters
  const [search, setSearch] = useState("");
  const [workTypeFilter, setWorkTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Edit Project Modal
  const [editProject, setEditProject] = useState<AdminProjectRow | null>(null);
  const [pName, setPName] = useState("");
  const [pStatus, setPStatus] = useState<ProjectStatus>("ACTIVE");
  const [pClient, setPClient] = useState("");
  const [pContractNo, setPContractNo] = useState("");
  const [pSiteAddress, setPSiteAddress] = useState("");
  const [pStartDate, setPStartDate] = useState("");
  const [pTargetDate, setPTargetDate] = useState("");
  const [pNotes, setPNotes] = useState("");
  const [pReason, setPReason] = useState("");

  // Members Modal
  const [membersProject, setMembersProject] =
    useState<AdminProjectRow | null>(null);
  const [membersList, setMembersList] = useState<
    Array<{ userId: string; roleInProject: ProjectMemberRole }>
  >([]);
  const [pickUserId, setPickUserId] = useState("");
  const [pickMemberRole, setPickMemberRole] =
    useState<ProjectMemberRole>("ENGINEER");
  const [membersReason, setMembersReason] = useState("");

  // Gates Modal
  const [gatesProject, setGatesProject] = useState<AdminProjectRow | null>(
    null
  );
  const [gateForm, setGateForm] = useState({
    gateCode: "",
    title: "",
    unlockedAction: "",
    status: "WAITING",
    pourZone: "",
    standardRef: "",
    approver: "",
    notes: "",
  });
  const [gateReason, setGateReason] = useState("");

  // Wizard Defaults state
  const [savedDefaults, setSavedDefaults] = useState(initialWizardDefaults);
  const [defaultsForm, setDefaultsForm] = useState(initialWizardDefaults);
  const [defaultsReason, setDefaultsReason] = useState("");

  const isDefaultsDirty =
    JSON.stringify(defaultsForm) !== JSON.stringify(savedDefaults);

  const activeUsers = useMemo(() => users.filter((u) => u.isActive), [users]);

  const kpis = useMemo(() => {
    const active = projects.filter((p) => p.status === "ACTIVE").length;
    const draftHold = projects.filter(
      (p) => p.status === "DRAFT" || p.status === "ON_HOLD"
    ).length;
    const closed = projects.filter(
      (p) => p.status === "COMPLETED" || p.status === "CLOSED"
    ).length;
    return { total: projects.length, active, draftHold, closed };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (workTypeFilter !== "ALL" && p.workType !== workTypeFilter)
        return false;
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q)
      );
    });
  }, [projects, search, workTypeFilter, statusFilter]);

  const openEditProject = (p: AdminProjectRow) => {
    setEditProject(p);
    setPName(p.name);
    setPStatus(p.status);
    setPClient(p.clientName);
    setPContractNo(p.contractNo || "");
    setPSiteAddress(p.siteAddress || "");
    setPStartDate(p.startDate || "");
    setPTargetDate(p.targetDate || "");
    setPNotes(p.notes || "");
    setPReason("");
    setError(null);
  };

  const handleSaveProject = () => {
    if (!editProject) return;
    setError(null);
    setSuccessMsg(null);
    if (
      requireStatusReason &&
      editProject.status !== pStatus &&
      !pReason.trim()
    ) {
      setError("กรุณาระบุเหตุผลการเปลี่ยนสถานะโครงการ");
      return;
    }

    startTransition(async () => {
      try {
        await adminUpdateProjectDetailsAction(
          editProject.id,
          {
            name: pName,
            status: pStatus,
            clientName: pClient,
            contractNo: pContractNo || null,
            siteAddress: pSiteAddress || null,
            startDate: pStartDate || null,
            targetDate: pTargetDate || null,
            notes: pNotes || null,
          },
          pReason
        );
        setEditProject(null);
        setSuccessMsg(`บันทึกข้อมูลโครงการ ${editProject.code} เรียบร้อยแล้ว`);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกข้อมูลโครงการได้"
        );
      }
    });
  };

  const openMembersModal = (p: AdminProjectRow) => {
    setMembersProject(p);
    setMembersList(
      p.members.map((m) => ({
        userId: m.userId,
        roleInProject: m.roleInProject,
      }))
    );
    setPickUserId(activeUsers[0]?.id || "");
    setPickMemberRole("ENGINEER");
    setMembersReason("");
    setError(null);
  };

  const handleSaveMembers = () => {
    if (!membersProject) return;
    setError(null);
    setSuccessMsg(null);

    startTransition(async () => {
      try {
        await adminSyncProjectMembersAction(
          membersProject.id,
          membersList,
          membersReason
        );
        setMembersProject(null);
        setSuccessMsg(
          `อัปเดตทีมงานโครงการ ${membersProject.code} เรียบร้อยแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถอัปเดตทีมงานโครงการได้"
        );
      }
    });
  };

  const openGatesModal = (p: AdminProjectRow) => {
    setGatesProject(p);
    const firstGate = p.gates[0];
    setGateForm({
      gateCode: firstGate?.gateCode || "",
      title: firstGate?.title || "",
      unlockedAction: firstGate?.unlockedAction || "",
      status: firstGate?.status || "WAITING",
      pourZone: firstGate?.pourZone || "",
      standardRef: firstGate?.standardRef || "",
      approver: firstGate?.approver || "",
      notes: firstGate?.notes || "",
    });
    setGateReason("");
    setError(null);
  };

  const selectGateRow = (g: AdminProjectGateRow) => {
    setGateForm({
      gateCode: g.gateCode,
      title: g.title,
      unlockedAction: g.unlockedAction,
      status: g.status,
      pourZone: g.pourZone || "",
      standardRef: g.standardRef || "",
      approver: g.approver || "",
      notes: g.notes || "",
    });
  };

  const handleInitStandardGates = () => {
    if (!gatesProject) return;
    setError(null);
    startTransition(async () => {
      try {
        const res = await adminInitializeProjectGatesAction(gatesProject.id);
        setGatesProject(null);
        setSuccessMsg(
          res.createdCount > 0
            ? `สร้าง Quality Gate มาตรฐาน ${res.createdCount} จุด สำหรับ ${gatesProject.code} แล้ว`
            : `โครงการ ${gatesProject.code} มี Gate มาตรฐานครบแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถสร้าง Gate มาตรฐานได้"
        );
      }
    });
  };

  const handleSaveGate = () => {
    if (!gatesProject) return;
    setError(null);
    startTransition(async () => {
      try {
        await adminUpsertProjectGateAction(
          gatesProject.id,
          {
            gateCode: gateForm.gateCode,
            title: gateForm.title,
            unlockedAction: gateForm.unlockedAction,
            status: gateForm.status,
            pourZone: gateForm.pourZone || null,
            standardRef: gateForm.standardRef || null,
            approver: gateForm.approver || null,
            notes: gateForm.notes || null,
          },
          gateReason
        );
        setGatesProject(null);
        setSuccessMsg(
          `บันทึกการตั้งค่า Gate ${gateForm.gateCode} เรียบร้อยแล้ว`
        );
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึก Quality Gate ได้"
        );
      }
    });
  };

  const handleSaveDefaults = () => {
    setError(null);
    setSuccessMsg(null);
    if (requireSettingsReason && !defaultsReason.trim()) {
      setError("กรุณาระบุเหตุผลการแก้ไขตามนโยบายการเก็บประวัติของระบบ");
      return;
    }

    startTransition(async () => {
      try {
        const res = await saveProjectWizardDefaultsAction(
          defaultsForm,
          defaultsReason
        );
        setSavedDefaults(res.data);
        setDefaultsForm(res.data);
        setDefaultsReason("");
        setSuccessMsg("บันทึกค่าเริ่มต้นหน้าสร้างโครงการใหม่เรียบร้อยแล้ว");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "ไม่สามารถบันทึกค่าเริ่มต้นได้"
        );
      }
    });
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs px-4 pt-3 flex items-center gap-2 flex-wrap text-xs font-semibold">
        <button
          type="button"
          onClick={() => setSubTab("directory")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "directory"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <FolderKanban className="w-3.5 h-3.5" />
          รายชื่อโครงการ ทีมงาน และ Gate ({projects.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("wizard-defaults")}
          className={cn(
            "inline-flex items-center gap-1.5 px-3.5 py-2.5 border-b-2 transition",
            subTab === "wizard-defaults"
              ? "border-[#075DD8] text-[#075DD8] font-bold"
              : "border-transparent text-gray-500 hover:text-gray-900"
          )}
        >
          <Wand2 className="w-3.5 h-3.5" />
          ค่าเริ่มต้นการสร้างโครงการใหม่
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Sub-Tab 1: Admin Project Directory */}
      {subTab === "directory" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">โครงการทั้งหมด</div>
              <div className="text-2xl font-extrabold text-[#0D255B] mt-1">
                {kpis.total}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">กำลังดำเนินงาน</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {kpis.active}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">ร่าง / พักงาน</div>
              <div className="text-2xl font-extrabold text-amber-700 mt-1">
                {kpis.draftHold}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs">
              <div className="text-xs text-gray-500">เสร็จสิ้น / ปิดโครงการ</div>
              <div className="text-2xl font-extrabold text-slate-700 mt-1">
                {kpis.closed}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ค้นหารหัส ชื่อโครงการ หรือลูกค้า..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-300 focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <select
                value={workTypeFilter}
                onChange={(e) => setWorkTypeFilter(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="ALL">ทุกประเภทงาน</option>
                <option value="F">F · งานเสารั้ว</option>
                <option value="RW">RW · งานกำแพงกันดิน</option>
                <option value="RWF">RWF · กำแพงกันดิน + เสารั้ว</option>
                <option value="PT">PT · พื้นโพสเทนชั่น</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="ALL">ทุกสถานะ</option>
                {PROJECT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {projectStatusLabel[st] || st}
                  </option>
                ))}
              </select>
            </div>
            <Link
              href="/projects/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
            >
              <Plus className="w-3.5 h-3.5" />
              สร้างโครงการใหม่
            </Link>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">โครงการ / ลูกค้า</th>
                    <th className="py-3 px-4">ประเภท / สถานะ</th>
                    <th className="py-3 px-4">ทีมงาน</th>
                    <th className="py-3 px-4">Quality Gates</th>
                    <th className="py-3 px-4 text-right">จัดการ (Admin)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-gray-500"
                      >
                        ไม่พบโครงการที่ตรงกับเงื่อนไข
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((p) => (
                      <tr key={p.id} className="hover:bg-blue-50/20">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#0D255B]">
                            {p.code} · {p.name}
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            {p.clientName}
                            {p.contractNo ? ` · สัญญา ${p.contractNo}` : ""}
                          </div>
                          <div className="text-[10px] text-gray-400 mt-0.5">
                            {p.packageCount} ชุดงาน · {p.taskCount} งาน · NCR ค้าง{" "}
                            {p.openNcrCount}
                          </div>
                        </td>
                        <td className="py-3 px-4 space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-[#075DD8] font-semibold text-[10px]">
                            {p.workType} · {workTypeLabel[p.workType]}
                          </span>
                          <div>
                            <span
                              className={cn(
                                "inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                                p.status === "ACTIVE"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : p.status === "ON_HOLD"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-gray-100 text-gray-700 border-gray-200"
                              )}
                            >
                              {projectStatusLabel[p.status] || p.status}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0D255B]">
                            {p.members.length} คน
                          </div>
                          <div className="text-[10px] text-gray-500 truncate max-w-[160px]">
                            {p.members.map((m) => m.userName).join(", ") ||
                              "ยังไม่กำหนด"}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#0D255B]">
                            {p.gates.length} จุดตรวจ
                          </div>
                          <div className="text-[10px] text-gray-500">
                            แต่งตั้งผู้อนุมัติแล้ว{" "}
                            {p.gates.filter((g) => g.approver).length} จุด
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditProject(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-[#075DD8] hover:text-[#075DD8]"
                                  title="แก้ไขข้อมูลและสถานะโครงการ"
                                >
                                  <Pencil className="w-3 h-3" />
                                  ข้อมูล
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openMembersModal(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-[#075DD8] hover:text-[#075DD8]"
                                  title="จัดการทีมงานโครงการ"
                                >
                                  <Users className="w-3 h-3" />
                                  ทีม
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openGatesModal(p)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 hover:border-emerald-600 hover:text-emerald-700"
                                  title="แต่งตั้งผู้อนุมัติ Quality Gate"
                                >
                                  <ShieldCheck className="w-3 h-3" />
                                  Gates
                                </button>
                              </>
                            )}
                            <Link
                              href={`/projects/${p.id}`}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-[#075DD8] hover:bg-blue-50"
                              title="เปิดหน้ารายละเอียดโครงการ"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Project Wizard Defaults */}
      {subTab === "wizard-defaults" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#0D255B]">
              ค่าเริ่มต้นสำหรับหน้าสร้างโครงการใหม่ (/projects/new)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  ประเภทงานเริ่มต้น
                </label>
                <select
                  disabled={!canEdit}
                  value={defaultsForm.defaultWorkType}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultWorkType: e.target.value as
                        | "F"
                        | "RW"
                        | "RWF"
                        | "PT",
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  <option value="F">F · งานเสารั้ว แผ่นรั้ว ทับหลัง</option>
                  <option value="RW">RW · งานกำแพงกันดิน</option>
                  <option value="RWF">RWF · กำแพงกันดินพร้อมรั้ว</option>
                  <option value="PT">PT · งานพื้นโพสเทนชั่น</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  ความพร้อมพื้นที่เริ่มต้น
                </label>
                <select
                  disabled={!canEdit}
                  value={defaultsForm.defaultSiteReadiness}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultSiteReadiness: e.target.value as
                        | "ready"
                        | "partial"
                        | "pending",
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  <option value="ready">พื้นที่พร้อม</option>
                  <option value="partial">พร้อมบางส่วน</option>
                  <option value="pending">ยังไม่พร้อม</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  ประเภทสัญญาเริ่มต้น
                </label>
                <select
                  disabled={!canEdit}
                  value={defaultsForm.defaultContractType}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultContractType: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  {CONTRACT_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  เงื่อนไขชำระเงินเริ่มต้น
                </label>
                <select
                  disabled={!canEdit}
                  value={defaultsForm.defaultPaymentTerms}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultPaymentTerms: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  {PAYMENT_TERMS_LIST.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold text-gray-700 mb-1.5">
                  สถานที่ตั้งโครงการเริ่มต้น
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={defaultsForm.defaultLocation}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultLocation: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  พิกัด Latitude เริ่มต้น (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="เช่น 14.204"
                  value={defaultsForm.defaultSiteLat}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultSiteLat: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1.5">
                  พิกัด Longitude เริ่มต้น (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  placeholder="เช่น 100.615"
                  value={defaultsForm.defaultSiteLng}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      defaultSiteLng: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
              <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={defaultsForm.enableAiExtraction}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      enableAiExtraction: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#075DD8]"
                />
                <div>
                  <div className="font-bold text-[#0D255B]">
                    เปิดใช้งานกล่อง AI อ่านเอกสารสร้างโครงการ
                  </div>
                  <div className="text-[11px] text-gray-500">
                    แสดงเครื่องมือสกัดข้อมูลจาก PDF/DOCX/รูปภาพ ใน Step 1
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={defaultsForm.autoCreateHandoverChecklist}
                  onChange={(e) =>
                    setDefaultsForm({
                      ...defaultsForm,
                      autoCreateHandoverChecklist: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[#075DD8]"
                />
                <div>
                  <div className="font-bold text-[#0D255B]">
                    สร้างรายการตรวจรับมอบ (Handover Checklist) อัตโนมัติ
                  </div>
                  <div className="text-[11px] text-gray-500">
                    สร้างรายการส่งมอบ 5 หมวดพื้นฐานทุกครั้งที่เปิดโครงการใหม่
                  </div>
                </div>
              </label>
            </div>
          </div>

          {canEdit && isDefaultsDirty && (
            <div className="sticky bottom-3 z-20 rounded-xl border border-blue-200 bg-white/95 backdrop-blur px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2">
                <span className="text-xs font-bold text-[#075DD8] whitespace-nowrap">
                  มีการแก้ไขค่าเริ่มต้นที่ยังไม่บันทึก
                </span>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการแก้ไข..."
                  value={defaultsReason}
                  onChange={(e) => setDefaultsReason(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs focus:border-[#075DD8] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setDefaultsForm(savedDefaults);
                    setDefaultsReason("");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSaveDefaults}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isPending ? "กำลังบันทึก..." : "บันทึกค่าเริ่มต้น"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal 1: Edit Project Details & Status */}
      {editProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                แก้ไขข้อมูลโครงการ: {editProject.code}
              </h3>
              <button
                type="button"
                onClick={() => setEditProject(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อโครงการ *
                </label>
                <input
                  type="text"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    สถานะโครงการ *
                  </label>
                  <select
                    value={pStatus}
                    onChange={(e) => setPStatus(e.target.value as ProjectStatus)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 bg-white"
                  >
                    {PROJECT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {projectStatusLabel[st] || st} ({st})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    เลขที่สัญญา
                  </label>
                  <input
                    type="text"
                    value={pContractNo}
                    onChange={(e) => setPContractNo(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อลูกค้า / เจ้าของโครงการ *
                </label>
                <input
                  type="text"
                  value={pClient}
                  onChange={(e) => setPClient(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ที่ตั้งไซต์งาน
                </label>
                <input
                  type="text"
                  value={pSiteAddress}
                  onChange={(e) => setPSiteAddress(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    วันเริ่มต้นสัญญา
                  </label>
                  <input
                    type="date"
                    value={pStartDate}
                    onChange={(e) => setPStartDate(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    วันเป้าหมายส่งมอบ
                  </label>
                  <input
                    type="date"
                    value={pTargetDate}
                    onChange={(e) => setPTargetDate(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  หมายเหตุ
                </label>
                <textarea
                  rows={2}
                  value={pNotes}
                  onChange={(e) => setPNotes(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการแก้ไข{" "}
                  {editProject.status !== pStatus && requireStatusReason
                    ? "(บังคับเมื่อเปลี่ยนสถานะ) *"
                    : ""}
                </label>
                <input
                  type="text"
                  placeholder="ระบุเหตุผลการแก้ไขข้อมูลหรือเปลี่ยนสถานะ..."
                  value={pReason}
                  onChange={(e) => setPReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-between items-center">
              <Link
                href={`/projects/${editProject.id}/edit`}
                className="text-xs font-semibold text-[#075DD8] hover:underline"
              >
                เปิดหน้าแก้ไขฉบับเต็ม (/edit)
              </Link>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditProject(null)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSaveProject}
                  className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
                >
                  {isPending ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Project Team Members */}
      {membersProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0D255B]">
                จัดการทีมงานโครงการ: {membersProject.code}
              </h3>
              <button
                type="button"
                onClick={() => setMembersProject(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={pickUserId}
                  onChange={(e) => setPickUserId(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({userRoleLabel[u.role] || u.role})
                    </option>
                  ))}
                </select>
                <select
                  value={pickMemberRole}
                  onChange={(e) =>
                    setPickMemberRole(e.target.value as ProjectMemberRole)
                  }
                  className="rounded-lg border border-gray-300 px-3 py-2 bg-white"
                >
                  {PROJECT_MEMBER_ROLES.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!pickUserId) return;
                    if (membersList.some((m) => m.userId === pickUserId)) return;
                    setMembersList((prev) => [
                      ...prev,
                      { userId: pickUserId, roleInProject: pickMemberRole },
                    ]);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#075DD8] text-white font-semibold"
                >
                  เพิ่ม
                </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {membersList.length === 0 ? (
                  <div className="text-gray-400 text-center py-6 border rounded-xl">
                    ยังไม่มีสมาชิกในโครงการนี้
                  </div>
                ) : (
                  membersList.map((m) => {
                    const u = users.find((x) => x.id === m.userId);
                    return (
                      <div
                        key={m.userId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"
                      >
                        <div className="truncate">
                          <span className="font-bold text-[#0D255B]">
                            {u?.name || m.userId}
                          </span>
                          <span className="ml-2 text-gray-500">{u?.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={m.roleInProject}
                            onChange={(e) =>
                              setMembersList((prev) =>
                                prev.map((item) =>
                                  item.userId === m.userId
                                    ? {
                                        ...item,
                                        roleInProject: e.target
                                          .value as ProjectMemberRole,
                                      }
                                    : item
                                )
                              )
                            }
                            className="rounded border border-gray-300 px-2 py-1 text-[11px] bg-white"
                          >
                            {PROJECT_MEMBER_ROLES.map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setMembersList((prev) =>
                                prev.filter((item) => item.userId !== m.userId)
                              )
                            }
                            className="p-1 text-rose-600 hover:text-rose-800"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เหตุผลการปรับปรุงทีมงาน
                </label>
                <input
                  type="text"
                  placeholder="ระบุเหตุผล (สำหรับ Activity Log)..."
                  value={membersReason}
                  onChange={(e) => setMembersReason(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMembersProject(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveMembers}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
              >
                {isPending ? "กำลังบันทึก..." : "บันทึกทีมงานโครงการ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Quality Gate Approver Assignment */}
      {gatesProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0D255B]">
                  แต่งตั้งผู้อนุมัติ Quality Gate: {gatesProject.code} (
                  {gatesProject.workType})
                </h3>
                <p className="text-[11px] text-gray-500">
                  แต่งตั้งรายบุคคลต่อ Gate ตามหลักการควบคุมสิทธิ์ทางวิศวกรรม
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGatesProject(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
              <div className="md:col-span-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0D255B]">
                    จุดตรวจทั้งหมด ({gatesProject.gates.length})
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleInitStandardGates}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold hover:bg-emerald-100"
                  >
                    <Sparkles className="w-3 h-3" />
                    สร้าง Gate มาตรฐาน
                  </button>
                </div>

                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {gatesProject.gates.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-300 p-4 text-center text-gray-500">
                      ยังไม่มี Quality Gate กด "สร้าง Gate มาตรฐาน" หรือกรอกเพิ่มด้านขวา
                    </div>
                  ) : (
                    gatesProject.gates.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => selectGateRow(g)}
                        className={cn(
                          "w-full text-left rounded-lg border p-2.5 transition",
                          gateForm.gateCode === g.gateCode
                            ? "border-[#075DD8] bg-blue-50/50"
                            : "border-gray-200 hover:bg-gray-50"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#0D255B]">
                            {g.gateCode}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">
                            {g.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-700 truncate mt-0.5">
                          {g.title}
                        </div>
                        <div className="text-[10px] text-emerald-700 mt-0.5">
                          ผู้อนุมัติ: {g.approver || "ยังไม่แต่งตั้ง"}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3 bg-gray-50 rounded-xl border border-gray-200 p-4">
                <div className="font-bold text-[#0D255B]">
                  เพิ่ม / แก้ไขจุดอนุมัติ Gate
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      รหัส Gate *
                    </label>
                    <input
                      type="text"
                      placeholder="เช่น AP1 หรือ F-AP1"
                      value={gateForm.gateCode}
                      onChange={(e) =>
                        setGateForm({ ...gateForm, gateCode: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      สถานะ Gate
                    </label>
                    <select
                      value={gateForm.status}
                      onChange={(e) =>
                        setGateForm({ ...gateForm, status: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                    >
                      <option value="WAITING">WAITING (รอตรวจ)</option>
                      <option value="PENDING">PENDING (ส่งตรวจแล้ว)</option>
                      <option value="APPROVED">APPROVED (อนุมัติแล้ว)</option>
                      <option value="REJECTED">REJECTED (ส่งกลับแก้)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ชื่อจุดอนุมัติ *
                  </label>
                  <input
                    type="text"
                    value={gateForm.title}
                    onChange={(e) =>
                      setGateForm({ ...gateForm, title: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    งานที่ปลดล็อกเมื่อผ่าน *
                  </label>
                  <input
                    type="text"
                    value={gateForm.unlockedAction}
                    onChange={(e) =>
                      setGateForm({
                        ...gateForm,
                        unlockedAction: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    แต่งตั้งผู้อนุมัติ (Approver)
                  </label>
                  <select
                    value={gateForm.approver}
                    onChange={(e) =>
                      setGateForm({ ...gateForm, approver: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                  >
                    <option value="">-- ยังไม่แต่งตั้ง --</option>
                    {activeUsers.map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.name} ({userRoleLabel[u.role] || u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      โซน / ชั้น (Pour Zone)
                    </label>
                    <input
                      type="text"
                      value={gateForm.pourZone}
                      onChange={(e) =>
                        setGateForm({ ...gateForm, pourZone: e.target.value })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      มาตรฐานอ้างอิง
                    </label>
                    <input
                      type="text"
                      value={gateForm.standardRef}
                      onChange={(e) =>
                        setGateForm({
                          ...gateForm,
                          standardRef: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    เหตุผลการแต่งตั้ง / แก้ไข Gate
                  </label>
                  <input
                    type="text"
                    value={gateReason}
                    onChange={(e) => setGateReason(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-1.5 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGatesProject(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 bg-white"
              >
                ปิด
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleSaveGate}
                className="px-4 py-2 rounded-lg bg-[#075DD8] text-white text-xs font-semibold hover:bg-[#054AB0]"
              >
                {isPending ? "กำลังบันทึก..." : "บันทึก Quality Gate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
