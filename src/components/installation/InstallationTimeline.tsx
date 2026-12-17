"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, ShieldCheck, Clock3, AlertTriangle, CheckCircle2, Search, ChevronDown, ListChecks, Printer } from "lucide-react";
import type { InstallationTimelineData } from "@/lib/installation-data";
import "./installation-timeline.css";

const labels: Record<string, string> = {
  NO_DECISION: "ยังไม่มีบันทึกผลอนุมัติ", PENDING: "รอดำเนินการ", READY: "พร้อมเริ่ม", IN_PROGRESS: "กำลังดำเนินการ", DONE: "ติดตั้งเสร็จ / รอ QC", QC_PASSED: "ผ่าน QC", SKIPPED: "ข้ามขั้นตอน", BLOCKED: "ติดเงื่อนไข", COMPLETED: "เสร็จสิ้น",
  PASSED: "อนุมัติแล้ว", APPROVED: "อนุมัติแล้ว", UNDER_REVIEW: "รอพิจารณา", SUBMITTED: "ส่งพิจารณาแล้ว", WAITING: "รอดำเนินการ", WAITING_PREV: "รอจุดอนุมัติก่อนหน้า", NOT_STARTED: "ยังไม่เริ่ม", REJECTED: "ไม่ผ่าน / ต้องแก้ไข", RE_INSPECT: "รอตรวจซ้ำ", DRAFT: "ฉบับร่าง", NOT_VERIFIED: "ยังไม่ตรวจสอบ", OPEN: "เปิดข้อบกพร่อง", PENDING_REVIEW: "รอตรวจการแก้ไข", CLOSED: "ปิดแล้ว",
};
const statusTones: Record<string, string> = {
  PENDING: "gray", NOT_STARTED: "gray", WAITING: "gray", DRAFT: "gray", SKIPPED: "gray", NO_DECISION: "gray",
  READY: "teal", IN_PROGRESS: "blue",
  DONE: "orange", NOT_VERIFIED: "orange", SUBMITTED: "orange", UNDER_REVIEW: "orange", RE_INSPECT: "orange", PENDING_REVIEW: "orange",
  WAITING_PREV: "purple",
  QC_PASSED: "green", APPROVED: "green", PASSED: "green", COMPLETED: "green", CLOSED: "green",
  BLOCKED: "red", REJECTED: "red", OPEN: "red",
};
const tone = (status: string, gateStep = false) => status === "DONE" && gateStep ? "blue" : statusTones[status] || "gray";
const checklistStatus = (value: string) => ({ passed: "QC_PASSED", approved: "APPROVED", failed: "REJECTED", rejected: "REJECTED", pending: "NOT_VERIFIED", "ผ่าน": "QC_PASSED", "ครบ": "QC_PASSED", "ไม่ผ่าน": "REJECTED", "รอตรวจ": "NOT_VERIFIED" }[value.toLowerCase()] || "PENDING");
const date = (value: string | null) => value ? new Date(value).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }) : "ยังไม่บันทึก";
const num = (value: number) => value.toLocaleString("th-TH", { maximumFractionDigits: 3 });
function Badge({ status, label, gateStep = false }: { status: string; label?: string; gateStep?: boolean }) { return <span className={`iq-badge iq-${tone(status, gateStep)}`}>{label ?? labels[status] ?? status}</span>; }
function Progress({ label, value, green = false }: { label: string; value: number; green?: boolean }) {
  return <div className={`iq-progress ${green ? "iq-qc" : ""}`}><div><span>{label}</span><b>{value}%</b></div><div className="iq-track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${value}%` }} /></div></div>;
}

export function InstallationTimeline({ data, projectId = "", allProjects = [], embedded = false, canCreateSiteActions = true }: { data: InstallationTimelineData; projectId?: string; allProjects?: { id: string; code: string; name: string }[]; embedded?: boolean; canCreateSiteActions?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [packageId, setPackageId] = useState("");
  const [section, setSection] = useState("installation");
  const q = query.trim().toLowerCase();
  const matches = (...values: (string | null | undefined)[]) => !q || values.join(" ").toLowerCase().includes(q);
  const packages = data.workPackages.filter(p => (!packageId || p.id === packageId) && matches(p.code, p.name, p.zone, p.projectCode, ...p.tasks.map(t => t.name)));
  const gates = data.gates.filter(g => (!packageId || !g.packageId || g.packageId === packageId) && matches(g.code, g.title, g.approver, g.responsible, g.projectCode, g.packageCode));
  const inspections = data.inspections.filter(i => (!packageId || i.packageId === packageId) && matches(i.code, i.scope, i.notes, i.packageCode, i.projectCode));
  const logs = data.logs.filter(l => (!packageId || l.packageId === packageId) && matches(l.activity, l.description, l.projectCode, l.location));
  const events = [...logs.map(l => ({ kind: "log" as const, at: l.date, id: l.id, record: l })), ...inspections.map(i => ({ kind: "qc" as const, at: i.inspectedAt ?? i.createdAt, id: i.id, record: i }))].sort((a, b) => (a.at ?? "").localeCompare(b.at ?? "") || a.id.localeCompare(b.id));
  const ncrs = data.ncrs.filter(n => matches(n.code, n.description, n.projectCode));
  const metrics = [
    { label: "ความก้าวหน้าติดตั้ง", value: `${data.stats.donePct}%`, note: "ตามขั้นตอนงาน · ถ่วงน้ำหนักชุดงาน", color: "blue", Icon: BarChart3 },
    { label: "ผลงานผ่าน QC", value: `${data.stats.qcPct}%`, note: "เฉพาะขั้นตอนที่บันทึกผ่าน QC", color: "green", Icon: ShieldCheck },
    { label: "จุดอนุมัติรอพิจารณา", value: num(data.stats.pendingGates), note: `อนุมัติแล้ว ${data.stats.approvedGates} / ${data.stats.totalGates} จุด${data.stats.unrecordedGates ? ` · ยังไม่มีผล ${data.stats.unrecordedGates} จุด` : ""}`, color: "orange", Icon: Clock3 },
    { label: "NCR ที่ยังไม่ปิด", value: num(data.stats.openNcrs), note: "รวมกำลังแก้ไขและรอตรวจซ้ำ", color: "red", Icon: AlertTriangle },
  ];
  const tabs = [{ id: "installation", label: "ลำดับการติดตั้ง", count: data.workPackages.length }, { id: "approval", label: "จุดตรวจและอนุมัติ", count: data.gates.length }, { id: "history", label: "บันทึกงานและผล QC", count: data.logs.length + data.inspections.length }, { id: "ncr", label: "ข้อบกพร่อง NCR", count: data.ncrs.length }];
  const activePrintProject = projectId || allProjects[0]?.id || data.workPackages[0]?.projectCode || "";
  return <section className="installation-timeline" data-installation-project={projectId || "all"}>
    {!embedded && <header className="iq-heading"><div><span className="iq-eyebrow">INSTALLATION & QUALITY CONTROL</span><h1>การติดตั้งและตรวจคุณภาพ</h1><p>ติดตามงานติดตั้ง ผลตรวจ QC และจุดอนุมัติในแต่ละส่วน</p></div>
      <label className="iq-project-picker">โครงการ<select aria-label="เลือกโครงการ" value={projectId} onChange={e => router.push(e.target.value ? `/installation?projectId=${e.target.value}` : "/installation")}><option value="">ทุกโครงการ</option>{allProjects.map(p => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></label>
    </header>}
    <div className="iq-kpis">{metrics.map(({ label, value, note, color, Icon }) => <div key={label} className={`iq-kpi iq-kpi-${color}`}><span className="iq-symbol"><Icon size={21} /></span><span className="iq-label">{label}</span><strong>{value}</strong><small title={note}>{note}</small><svg className="iq-wave" viewBox="0 0 260 36" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30 Q50 38 90 18 T180 15 T260 6 V36 H0Z" /></svg></div>)}</div>
    <div className="iq-controls">{canCreateSiteActions && (projectId || allProjects[0]?.id) && <><Link className="iq-add-log" href={`/installation/daily-log/new?projectId=${encodeURIComponent(projectId || allProjects[0].id)}`}>+ บันทึกงานประจำวัน</Link><Link className="iq-add-log iq-add-qc" href={`/installation/inspection/new?projectId=${encodeURIComponent(projectId || allProjects[0].id)}`}>+ ส่งคำขอตรวจ QC</Link></>}<label className="iq-search"><Search size={18} /><input type="search" aria-label="ค้นหางานติดตั้งและ QC" placeholder="ค้นหาชุดงาน ขั้นตอน หรือเลขเอกสาร…" value={query} onChange={e => setQuery(e.target.value)} /></label>{section !== "ncr" && <select aria-label="กรองชุดงานติดตั้ง" value={packageId} onChange={e => setPackageId(e.target.value)}><option value="">ทุกชุดงาน</option>{data.workPackages.map(p => <option key={p.id} value={p.id}>{p.projectCode} · {p.code} · {p.name}</option>)}</select>}</div>
    {activePrintProject && (
      <div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
        <span className="text-[#647fa5] font-semibold">พิมพ์เอกสารหน้างานและคุณภาพ:</span>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/daily-site-log`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />บันทึกประจำวัน (DOC-OPS-01)
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/survey-foundation-log`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />สำรวจ/ฐานราก (DOC-OPS-02)
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/installation-traceability`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />ติดตั้ง/Traceability (DOC-OPS-03)
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/qc-inspection`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />ใบตรวจ QC (IR)
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/approval-gate`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />ใบรับรอง Gate AP1–AP7
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/ncr-report`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />รายงาน NCR
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/pt-pre-pour`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />FM-PTC-PRD-07 (ก่อนเท PT)
        </Link>
        <Link href={`/projects/${encodeURIComponent(activePrintProject)}/documents/print/shoring-stripping-permit`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#d5e0ef] bg-white text-[#173263] font-semibold hover:bg-[#f4f8ff]">
          <Printer className="w-3.5 h-3.5 text-[#1675ff]" />อนุญาตถอดค้ำยัน (AP7)
        </Link>
      </div>
    )}
    <nav className="iq-tabs" aria-label="รายละเอียดการติดตั้งและตรวจคุณภาพ">{tabs.map(t => <button key={t.id} type="button" className={section === t.id ? "iq-active" : ""} aria-pressed={section === t.id} onClick={() => setSection(t.id)}>{t.label}<span>{t.count}</span></button>)}</nav>

    {section === "installation" && <div className="iq-packages">
      <div className="iq-section-title"><div><h3>ความก้าวหน้าในแต่ละส่วน</h3><p>เรียงตามลำดับขั้นตอนงาน แยกการติดตั้งเสร็จและการตรวจผ่าน QC</p></div><span>{packages.length} ชุดงาน</span></div>
      {packages.map((p, index) => <details className="iq-package" key={p.id} open={index === 0} data-installation-package={p.id}><summary><div className="iq-package-name"><span className="iq-eyebrow">{p.projectCode} · {p.code}</span><h4>{p.name}</h4><p>{p.zone || "ยังไม่ระบุพื้นที่"} · เป้าหมาย {num(p.target)} {p.unit}</p><Badge status={p.status} /></div><div className="iq-package-progress"><Progress label="ติดตั้งเสร็จ" value={p.donePct} /><Progress label="ผ่าน QC" value={p.qcPct} green /><small>{p.done} / {p.total} ขั้นตอนติดตั้ง · ผ่าน QC {p.qc} ขั้นตอน</small></div><ChevronDown className="iq-chevron" size={20} /></summary>
        <div className="iq-package-body"><ol className="iq-timeline">{p.tasks.map(t => <li className={`iq-entry iq-entry-${tone(t.status, t.isGate)}`} key={t.id} data-installation-task={t.id}><span className="iq-node">{t.status === "QC_PASSED" ? <CheckCircle2 size={18} /> : t.step}</span><article><div className="iq-entry-heading"><div><span className="iq-code">{t.code}{t.isGate ? ` · จุดตรวจ ${t.gateCode || ""}` : ""}</span><h4>{t.name}</h4></div><Badge status={t.status} gateStep={t.isGate} label={t.isGate && t.status === "DONE" ? "บันทึกขั้นตอนเสร็จ" : undefined} /></div><div className="iq-dates"><span>แผน: {date(t.plannedStart)} – {date(t.plannedEnd)}</span><span>เริ่มจริง: {date(t.actualStart)}</span><span>เสร็จจริง: {date(t.actualEnd)}</span></div>{t.responsible && <p className="iq-muted">ผู้รับผิดชอบ: {t.responsible}</p>}{t.isGate && <p className="iq-muted">ผลอนุมัติ {t.gateCode || ""}: {data.gates.find(g => g.code === t.gateCode && g.projectCode === p.projectCode && (!g.packageId || g.packageId === p.id)) ? labels[data.gates.find(g => g.code === t.gateCode && g.projectCode === p.projectCode && (!g.packageId || g.packageId === p.id))!.status] || "ดูที่จุดตรวจและอนุมัติ" : "ยังไม่มีผลอนุมัติที่บันทึกแยกไว้"}</p>}{t.notes && <p>{t.notes}</p>}{data.logs.filter(l => l.taskId === t.id).map(l => <div className="iq-task-log" key={l.id}>บันทึก {date(l.date)} · {l.quantity !== null ? `${num(l.quantity)} ${l.unit || ""}` : "ไม่ระบุปริมาณ"} · <Badge status={l.status} /> · QC: <Badge status={l.qcStatus} />{l.description && <p>{l.description}</p>}</div>)}</article></li>)}</ol>{!p.tasks.length && <Empty>ยังไม่มีขั้นตอนติดตั้งของชุดงานนี้</Empty>}</div>
      </details>)}
      {!packages.length && <Empty>ไม่พบชุดงานติดตั้งในขอบเขตที่เลือก</Empty>}
      <p className="iq-footnote">เปอร์เซ็นต์คำนวณจากจำนวนขั้นตอนติดตั้ง โดยไม่นับจุดอนุมัติและขั้นตอนที่ข้าม ไม่ใช่เปอร์เซ็นต์ปริมาณวัสดุ · การติดตั้งเสร็จไม่ได้หมายถึงผ่าน QC หรืออนุมัติแล้ว</p>
    </div>}

    {section === "approval" && <div className="iq-panel"><div className="iq-section-title"><div><h3>Timeline จุดตรวจและอนุมัติ</h3><p>รวมจุดตรวจจากแผนงานแต่ละชุดงาน และผลอนุมัติที่บันทึกไว้ โดยแยกแหล่งข้อมูลชัดเจน</p></div><span>{gates.length} จุด</span></div><ol className="iq-timeline">{gates.map(g => <li key={g.id} className={`iq-entry iq-entry-${tone(g.source === "plan" && g.taskStatus ? g.taskStatus : g.status, g.source === "plan")}`} data-installation-gate={g.id} data-gate-source={g.source}><span className="iq-node"><ShieldCheck size={18} /></span><article><div className="iq-entry-heading"><div><span className="iq-code">{g.projectCode} · {g.packageCode || "ระดับโครงการ"} · {g.code}</span><h4>{g.title}</h4><span className="iq-source">{g.source === "plan" ? "จุดตรวจตามแผนงาน" : "บันทึกผลอนุมัติ"}</span></div><div className="iq-gate-statuses">{g.source === "plan" && g.taskStatus && <div><span>ขั้นตอนงาน</span><Badge status={g.taskStatus} gateStep label={g.taskStatus === "DONE" ? "บันทึกขั้นตอนเสร็จ" : undefined} /></div>}<div><span>ผลอนุมัติ</span><Badge status={g.status} /></div></div></div><div className="iq-facts"><span>พื้นที่: <b>{g.zone || "ยังไม่ระบุ"}</b></span><span>ผู้พิจารณา: <b>{g.approver || "ยังไม่ระบุ"}</b></span></div>{g.source === "plan" && <><div className="iq-dates"><span>แผนตรวจ: {date(g.plannedStart)} – {date(g.plannedEnd)}</span><span>ผู้รับผิดชอบตามแผน: {g.responsible || "ยังไม่ระบุ"}</span></div><p className="iq-muted">สถานะขั้นตอน: {g.taskStatus === "DONE" ? "บันทึกขั้นตอนเสร็จ" : labels[g.taskStatus || ""] || g.taskStatus || "ยังไม่ระบุ"} · ต้องมีบันทึกผลอนุมัติเพื่อยืนยันการอนุมัติ</p></>}<div className="iq-condition"><ListChecks size={18} /><div><b>{g.source === "plan" ? "ขั้นตอนถัดไปที่เชื่อมกับจุดตรวจตามแผน" : "งานที่ดำเนินการต่อได้เมื่ออนุมัติ"}</b><p>{g.action}</p></div></div>{g.notes && <p>{g.notes}</p>}{(g.testResult || g.standardRef) && <p className="iq-muted">ผลทดสอบ: {g.testResult || "—"} · มาตรฐาน: {g.standardRef || "—"}</p>}{g.source === "record" && <small className="iq-muted">ปรับปรุงข้อมูลล่าสุด {date(g.updatedAt)} · ระบบยังไม่มีวันที่อนุมัติแยกต่างหาก</small>}</article></li>)}</ol>{!gates.length && <Empty>ยังไม่มีจุดตรวจและอนุมัติที่บันทึกในขอบเขตนี้</Empty>}</div>}

    {section === "history" && <div className="iq-panel"><div className="iq-section-title"><div><h3>Timeline บันทึกงานและผลตรวจ QC</h3><p>เรียงจากอดีตถึงล่าสุด ตามวันที่บันทึกงานหรือวันที่ตรวจจริง</p></div><span>{events.length} รายการ</span></div><ol className="iq-timeline">{events.map(event => <li key={`${event.kind}-${event.id}`} className={`iq-entry iq-entry-${tone(event.record.status)}`}><span className="iq-node">{event.kind === "qc" ? <ShieldCheck size={18} /> : <BarChart3 size={18} />}</span><article>{event.kind === "qc" ? <><div className="iq-entry-heading"><div><span className="iq-code">{date(event.at)} · {event.record.projectCode} · {event.record.packageCode || "ระดับโครงการ"}</span><h4>{event.record.code} · ตรวจคุณภาพ {event.record.scope || ""}</h4></div><Badge status={event.record.status} /></div><p>ผู้ตรวจ: {event.record.inspector || "ยังไม่ระบุ"} · แบบอ้างอิง: {event.record.drawingRef || "ยังไม่ระบุ"}</p>{!event.record.inspectedAt && <p className="iq-muted">ยังไม่มีวันที่ตรวจจริง · แสดงวันที่สร้างคำขอตรวจ</p>}{event.record.notes && <p>{event.record.notes}</p>}{event.record.checklist.length > 0 && <ul className="iq-checklist">{event.record.checklist.map((c, i) => <li key={i}><span>{c.item}{c.ref && <small>{c.ref}</small>}</span><Badge status={checklistStatus(c.status)} label={c.status} /></li>)}</ul>}<div className="iq-actions"><Link href={`/installation/inspection/${event.record.code}`}>เปิดใบตรวจ {event.record.code} ↗</Link><Link href={`/projects/${encodeURIComponent(event.record.projectCode || activePrintProject)}/documents/print/qc-inspection?refId=${encodeURIComponent(event.record.code)}`} target="_blank" rel="noopener noreferrer">พิมพ์ IR (PDF)</Link>{event.record.ncrCode && <Link href={`/installation/ncr/${event.record.ncrCode}`}>{event.record.ncrCode} ↗</Link>}</div></> : <><div className="iq-entry-heading"><div><span className="iq-code">{date(event.at)} · {event.record.projectCode} · บันทึกงานประจำวัน</span><h4>{event.record.activity || "บันทึกการติดตั้ง"}</h4></div><Badge status={event.record.status} /></div><p>{event.record.description || "ยังไม่มีรายละเอียด"}</p><div className="iq-facts"><span>ปริมาณ: <b>{event.record.quantity === null ? "ยังไม่ระบุ" : `${num(event.record.quantity)} ${event.record.unit || ""}`}</b></span><span>พื้นที่: <b>{event.record.location || "ยังไม่ระบุ"}</b></span><span>ผู้บันทึก: <b>{event.record.by || "ยังไม่ระบุ"}</b></span><span>QC: <Badge status={event.record.qcStatus} /></span></div>{event.record.issues && <p className="iq-issue">สิ่งที่ต้องติดตาม: {event.record.issues}</p>}<div className="iq-actions"><Link href={`/projects/${encodeURIComponent(event.record.projectCode || activePrintProject)}/documents/print/daily-site-log?refId=${encodeURIComponent(event.record.id)}`} target="_blank" rel="noopener noreferrer">พิมพ์บันทึกประจำวัน (PDF)</Link></div></>}</article></li>)}</ol>{!events.length && <Empty>ยังไม่มีบันทึกงานหรือผลตรวจ QC ในขอบเขตนี้</Empty>}</div>}
    {section === "ncr" && <div className="iq-panel"><div className="iq-section-title"><div><h3>ข้อบกพร่องและการติดตามแก้ไข</h3><p>แสดงข้อบกพร่องระดับโครงการ พร้อมผู้รับผิดชอบและกำหนดแก้ไข</p></div></div>{ncrs.map(n => <article className="iq-ncr" key={n.id}><div className="iq-entry-heading"><div><span className="iq-code">{n.projectCode} · {n.code}</span><h4>{n.description}</h4></div><Badge status={n.status} /></div><p>พื้นที่: {n.location || "ยังไม่ระบุ"} · ผู้รับผิดชอบ: {n.assignedTo || "ยังไม่ระบุ"} · กำหนดแก้ไข: {date(n.dueDate)}</p>{n.correctiveAction && <p>แนวทางแก้ไข: {n.correctiveAction}</p>}{n.referenceDoc && <p>เอกสารอ้างอิง: {n.referenceDoc}</p>}<div className="iq-actions"><Link className="iq-link" href={`/installation/ncr/${n.code}`}>เปิดรายละเอียด {n.code} ↗</Link><Link className="iq-link" href={`/projects/${encodeURIComponent(n.projectCode || activePrintProject)}/documents/print/ncr-report?refId=${encodeURIComponent(n.code)}`} target="_blank" rel="noopener noreferrer">พิมพ์ NCR (PDF)</Link></div></article>)}{!ncrs.length && <Empty>ไม่พบข้อบกพร่อง NCR ในขอบเขตนี้</Empty>}</div>}
  </section>;
}
function Empty({ children }: { children: React.ReactNode }) { return <div className="iq-empty" role="status">{children}</div>; }
