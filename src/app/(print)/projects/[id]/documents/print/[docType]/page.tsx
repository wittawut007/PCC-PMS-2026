import React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ShieldAlert, Lock } from "lucide-react";
import { auth } from "@/auth";
import {
  GROUP1_DOCUMENTS,
  GROUP6_DOCUMENTS,
  GROUP7_DOCUMENTS,
  isGroup1DocType,
  isGroup2DocType,
  isGroup3DocType,
  isGroup4DocType,
  isGroup5DocType,
  isGroup6DocType,
  isPrintDocType,
} from "@/lib/pdf/document-config";
import { getGroup1DocumentData } from "@/lib/pdf/group1-data";
import { getGroup2DocumentData } from "@/lib/pdf/group2-data";
import { getGroup3DocumentData } from "@/lib/pdf/group3-data";
import { getGroup4DocumentData } from "@/lib/pdf/group4-data";
import { getGroup5DocumentData } from "@/lib/pdf/group5-data";
import { getGroup6DocumentData } from "@/lib/pdf/group6-data";
import { getGroup7DocumentData } from "@/lib/pdf/group7-data";
import { DocumentPrintToolbar } from "@/components/pdf/DocumentPrintToolbar";
import { ProjectCharterDoc } from "@/components/pdf/group1/ProjectCharterDoc";
import { DrawingBomDoc } from "@/components/pdf/group1/DrawingBomDoc";
import { BaselinePlanDoc } from "@/components/pdf/group1/BaselinePlanDoc";
import { BaselineBudgetDoc } from "@/components/pdf/group1/BaselineBudgetDoc";
import { MaterialRequestDoc } from "@/components/pdf/group2/MaterialRequestDoc";
import { MaterialOverBomDoc } from "@/components/pdf/group2/MaterialOverBomDoc";
import { WarehouseConfirmDoc } from "@/components/pdf/group2/WarehouseConfirmDoc";
import { ProductionOrderDoc } from "@/components/pdf/group2/ProductionOrderDoc";
import { FactoryQcCertDoc } from "@/components/pdf/group2/FactoryQcCertDoc";
import { MaterialTransferReturnDoc } from "@/components/pdf/group2/MaterialTransferReturnDoc";
import { TripDispatchDoc } from "@/components/pdf/group3/TripDispatchDoc";
import { DeliveryNoteDoc } from "@/components/pdf/group3/DeliveryNoteDoc";
import { ReceivingMrrDoc } from "@/components/pdf/group3/ReceivingMrrDoc";
import { TransportDamageDoc } from "@/components/pdf/group3/TransportDamageDoc";
import { DailySiteLogDoc } from "@/components/pdf/group4/DailySiteLogDoc";
import { SurveyFoundationLogDoc } from "@/components/pdf/group4/SurveyFoundationLogDoc";
import { InstallationTraceabilityDoc } from "@/components/pdf/group4/InstallationTraceabilityDoc";
import { PtConcretePouringDoc } from "@/components/pdf/group4/PtConcretePouringDoc";
import { PtStressingReportDoc } from "@/components/pdf/group4/PtStressingReportDoc";
import { PtGroutingRecordDoc } from "@/components/pdf/group4/PtGroutingRecordDoc";
import { QcInspectionDoc } from "@/components/pdf/group5/QcInspectionDoc";
import { ApprovalGateDoc } from "@/components/pdf/group5/ApprovalGateDoc";
import { NcrReportDoc } from "@/components/pdf/group5/NcrReportDoc";
import { PtPrePourDoc } from "@/components/pdf/group5/PtPrePourDoc";
import { ShoringStrippingPermitDoc } from "@/components/pdf/group5/ShoringStrippingPermitDoc";
import { ExpenseApprovalDoc } from "@/components/pdf/group6/ExpenseApprovalDoc";
import { PettyCashAdvanceDoc } from "@/components/pdf/group6/PettyCashAdvanceDoc";
import { VendorPaymentVoucherDoc } from "@/components/pdf/group6/VendorPaymentVoucherDoc";
import { BudgetVariationDoc } from "@/components/pdf/group6/BudgetVariationDoc";
import { ProgressBillingDoc } from "@/components/pdf/group6/ProgressBillingDoc";
import { PaymentConfirmationDoc } from "@/components/pdf/group6/PaymentConfirmationDoc";
import { InternalProgressReportDoc } from "@/components/pdf/group7/InternalProgressReportDoc";
import { OwnerProgressReportDoc } from "@/components/pdf/group7/OwnerProgressReportDoc";
import { FinalPunchListDoc } from "@/components/pdf/group7/FinalPunchListDoc";
import { HandoverDossierDoc } from "@/components/pdf/group7/HandoverDossierDoc";
import { HandoverCertificateDoc } from "@/components/pdf/group7/HandoverCertificateDoc";
import { ProjectCloseoutDoc } from "@/components/pdf/group7/ProjectCloseoutDoc";

interface PrintDocumentPageProps {
  params: Promise<{ id: string; docType: string }>;
  searchParams?: Promise<{ drawingId?: string; refId?: string; embed?: string }>;
}

function AccessDeniedView({ projectCode }: { projectCode: string }) {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">
          ไม่มีสิทธิ์เข้าถึงเอกสารโครงการนี้ (403)
        </h1>
        <p className="text-sm text-slate-600 mt-2">
          บัญชีของคุณไม่ได้รับมอบหมายให้เข้าถึงโครงการ {projectCode}
        </p>
        <Link
          href="/projects"
          className="inline-flex items-center justify-center mt-5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
        >
          กลับหน้ารายการโครงการ
        </Link>
      </div>
    </main>
  );
}

export default async function PrintDocumentPage({
  params,
  searchParams,
}: PrintDocumentPageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id, docType } = await params;
  if (!isPrintDocType(docType)) {
    notFound();
  }

  const search = searchParams ? await searchParams : undefined;
  const isEmbed = search?.embed === "1";

  if (isGroup1DocType(docType)) {
    const headerList = await headers();
    const host = headerList.get("x-forwarded-host") || headerList.get("host");
    const proto = headerList.get("x-forwarded-proto") || "http";
    const baseUrl = host ? `${proto}://${host}` : "http://localhost:3002";

    const data = await getGroup1DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        drawingId: search?.drawingId,
        baseUrl,
      }
    );

    if (!data) {
      notFound();
    }

    if (!data.access.read) {
      return <AccessDeniedView projectCode={data.project.code} />;
    }

    if (docType === "baseline-budget" && !data.access.canViewBudget) {
      return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              เอกสารงบประมาณฐานเป็นความลับเฉพาะภายใน
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              เอกสาร {GROUP1_DOCUMENTS["baseline-budget"].code} แสดงต้นทุนและกำไรภายในองค์กร
              สิทธิ์ปัจจุบันของคุณไม่สามารถเปิดดูเอกสารฉบับนี้ได้
            </p>
            <Link
              href={`/projects/${data.project.id}?tab=documents`}
              className="inline-flex items-center justify-center mt-5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              กลับคลังเอกสารโครงการ
            </Link>
          </div>
        </main>
      );
    }

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={data.project.id}
            projectCode={data.project.code}
            activeDocType={docType}
            canViewBudget={data.access.canViewBudget}
            recordOptions={
              docType === "drawing-bom"
                ? data.drawings.map((d) => ({
                    id: d.id,
                    label: `${d.code} (Rev.${d.revision}) · ${d.title}`,
                  }))
                : []
            }
            selectedRecordId={data.selectedDrawingId || undefined}
            recordParamName="drawingId"
            recordAriaLabel="เลือกแบบก่อสร้าง"
            allOptionLabel={
              docType === "drawing-bom" && data.drawings.length > 1
                ? `รวมแบบทั้งหมด (${data.drawings.length} ฉบับ)`
                : undefined
            }
          />
        )}

        {docType === "charter" && <ProjectCharterDoc data={data} />}
        {docType === "drawing-bom" && <DrawingBomDoc data={data} />}
        {docType === "baseline-plan" && <BaselinePlanDoc data={data} />}
        {docType === "baseline-budget" && <BaselineBudgetDoc data={data} />}
      </div>
    );
  }

  // Group 2 documents
  if (isGroup2DocType(docType)) {
    const g2Data = await getGroup2DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        refId: search?.refId,
      }
    );

    if (!g2Data) {
      notFound();
    }

    if (!g2Data.access.read) {
      return <AccessDeniedView projectCode={g2Data.project.code} />;
    }

    const isRequestPicker =
      docType === "material-request" || docType === "warehouse-confirm";
    const isOrderPicker = docType === "production-order";

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={g2Data.project.id}
            projectCode={g2Data.project.code}
            activeDocType={docType}
            canViewBudget={g2Data.access.canViewBudget}
            recordOptions={
              isRequestPicker
                ? g2Data.materialRequests.map((r) => ({
                    id: r.id,
                    label: `${r.requestNo} · ${r.packageCode} (${r.statusLabel})`,
                  }))
                : isOrderPicker
                  ? g2Data.productionOrders.map((o) => ({
                      id: o.id,
                      label: `${o.orderNo} · ${o.itemName} (${o.quantity} ${o.unit})`,
                    }))
                  : []
            }
            selectedRecordId={
              isRequestPicker
                ? g2Data.selectedRequestId || undefined
                : isOrderPicker
                  ? g2Data.selectedOrderId || undefined
                  : undefined
            }
            recordParamName="refId"
            recordAriaLabel={
              isRequestPicker
                ? "เลือกใบขอเบิกวัสดุ"
                : isOrderPicker
                  ? "เลือกใบสั่งผลิต"
                  : "เลือกรายการ"
            }
            allOptionLabel={
              isOrderPicker && g2Data.productionOrders.length > 1
                ? `รวมคำสั่งผลิตทั้งหมด (${g2Data.productionOrders.length} ใบ)`
                : undefined
            }
          />
        )}

        {docType === "material-request" && <MaterialRequestDoc data={g2Data} />}
        {docType === "material-over-bom" && <MaterialOverBomDoc data={g2Data} />}
        {docType === "warehouse-confirm" && <WarehouseConfirmDoc data={g2Data} />}
        {docType === "production-order" && <ProductionOrderDoc data={g2Data} />}
        {docType === "factory-qc-cert" && <FactoryQcCertDoc data={g2Data} />}
        {docType === "material-transfer-return" && (
          <MaterialTransferReturnDoc data={g2Data} />
        )}
      </div>
    );
  }

  // Group 3 documents
  if (isGroup3DocType(docType)) {
    const g3Data = await getGroup3DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        refId: search?.refId,
      }
    );

    if (!g3Data) {
      notFound();
    }

    if (!g3Data.access.read) {
      return <AccessDeniedView projectCode={g3Data.project.code} />;
    }

    const isDamageDoc = docType === "transport-damage";

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={g3Data.project.id}
            projectCode={g3Data.project.code}
            activeDocType={docType}
            canViewBudget={g3Data.access.canViewBudget}
            recordOptions={g3Data.trips.map((t) => ({
              id: t.id,
              label: `${t.tripNo} (${t.deliveryNoteNo}) · ${t.destination}`,
            }))}
            selectedRecordId={
              isDamageDoc
                ? g3Data.selectedTripId || undefined
                : g3Data.selectedTripId || g3Data.trips[0]?.id || undefined
            }
            recordParamName="refId"
            recordAriaLabel="เลือกเที่ยวขนส่ง"
            allOptionLabel={
              isDamageDoc && g3Data.trips.length > 1
                ? `รวมทุกเที่ยวขนส่ง (${g3Data.trips.length} เที่ยว)`
                : undefined
            }
          />
        )}

        {docType === "trip-dispatch" && <TripDispatchDoc data={g3Data} />}
        {docType === "delivery-note" && <DeliveryNoteDoc data={g3Data} />}
        {docType === "receiving-mrr" && <ReceivingMrrDoc data={g3Data} />}
        {docType === "transport-damage" && <TransportDamageDoc data={g3Data} />}
      </div>
    );
  }

  // Group 4 documents
  if (isGroup4DocType(docType)) {
    const g4Data = await getGroup4DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        refId: search?.refId,
      }
    );

    if (!g4Data) {
      notFound();
    }

    if (!g4Data.access.read) {
      return <AccessDeniedView projectCode={g4Data.project.code} />;
    }

    const isDailyLog = docType === "daily-site-log";

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={g4Data.project.id}
            projectCode={g4Data.project.code}
            activeDocType={docType}
            canViewBudget={g4Data.access.canViewBudget}
            recordOptions={
              isDailyLog
                ? g4Data.dailyLogs.map((l) => ({
                    id: l.id,
                    label: `${l.logDateShortText} · ${l.activity} (${l.location})`,
                  }))
                : []
            }
            selectedRecordId={
              isDailyLog ? g4Data.selectedLogId || "" : undefined
            }
            recordParamName="refId"
            recordAriaLabel="เลือกบันทึกงานประจำวัน"
            allOptionLabel={
              isDailyLog && g4Data.dailyLogs.length > 0
                ? `รวมทุกบันทึกประจำวัน (${g4Data.dailyLogs.length} รายการ)`
                : undefined
            }
          />
        )}

        {docType === "daily-site-log" && <DailySiteLogDoc data={g4Data} />}
        {docType === "survey-foundation-log" && (
          <SurveyFoundationLogDoc data={g4Data} />
        )}
        {docType === "installation-traceability" && (
          <InstallationTraceabilityDoc data={g4Data} />
        )}
        {docType === "pt-concrete-pouring" && (
          <PtConcretePouringDoc data={g4Data} />
        )}
        {docType === "pt-stressing-report" && (
          <PtStressingReportDoc data={g4Data} />
        )}
        {docType === "pt-grouting-record" && (
          <PtGroutingRecordDoc data={g4Data} />
        )}
      </div>
    );
  }

  // Group 5 documents
  if (isGroup5DocType(docType)) {
    const g5Data = await getGroup5DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        refId: search?.refId,
      }
    );

    if (!g5Data) {
      notFound();
    }

    if (!g5Data.access.read) {
      return <AccessDeniedView projectCode={g5Data.project.code} />;
    }

    const isQcIr = docType === "qc-inspection";
    const isGateCert = docType === "approval-gate";
    const isNcr = docType === "ncr-report";

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={g5Data.project.id}
            projectCode={g5Data.project.code}
            activeDocType={docType}
            canViewBudget={g5Data.access.canViewBudget}
            recordOptions={
              isQcIr
                ? g5Data.inspections.map((i) => ({
                    id: i.id,
                    label: `${i.inspectionNo} · ${i.packageCode} (${i.statusLabel})`,
                  }))
                : isGateCert
                  ? g5Data.gates.map((g) => ({
                      id: g.id,
                      label: `${g.title} (${g.statusLabel})`,
                    }))
                  : isNcr
                    ? g5Data.ncrs.map((n) => ({
                        id: n.id,
                        label: `${n.code} · ${n.location} (${n.statusLabel})`,
                      }))
                    : []
            }
            selectedRecordId={
              isQcIr
                ? g5Data.selectedInspectionId || g5Data.inspections[0]?.id || undefined
                : isGateCert
                  ? g5Data.selectedGateId || undefined
                  : isNcr
                    ? g5Data.selectedNcrId || g5Data.ncrs[0]?.id || undefined
                    : undefined
            }
            recordParamName="refId"
            recordAriaLabel={
              isQcIr
                ? "เลือกใบตรวจคุณภาพ IR"
                : isGateCert
                  ? "เลือกจุดอนุมัติ Gate"
                  : isNcr
                    ? "เลือกรายงาน NCR"
                    : "เลือกรายการ"
            }
            allOptionLabel={
              isGateCert && g5Data.gates.length > 1
                ? `รวมทุกจุดอนุมัติ (${g5Data.gates.length} จุด)`
                : undefined
            }
          />
        )}

        {docType === "qc-inspection" && <QcInspectionDoc data={g5Data} />}
        {docType === "approval-gate" && <ApprovalGateDoc data={g5Data} />}
        {docType === "ncr-report" && <NcrReportDoc data={g5Data} />}
        {docType === "pt-pre-pour" && <PtPrePourDoc data={g5Data} />}
        {docType === "shoring-stripping-permit" && (
          <ShoringStrippingPermitDoc data={g5Data} />
        )}
      </div>
    );
  }

  // Group 6 documents
  if (isGroup6DocType(docType)) {
    const g6Data = await getGroup6DocumentData(
      id,
      session.user.id,
      session.user.role,
      {
        refId: search?.refId,
      }
    );

    if (!g6Data) {
      notFound();
    }

    if (!g6Data.access.read) {
      return <AccessDeniedView projectCode={g6Data.project.code} />;
    }

    const docMeta = GROUP6_DOCUMENTS[docType];
    if (docMeta.restrictedBudget && !g6Data.access.canViewBudget) {
      return (
        <main className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
          <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              เอกสารการเงินและการเบิกจ่ายเป็นความลับเฉพาะภายใน
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              เอกสาร {docMeta.code} แสดงข้อมูลต้นทุน งบประมาณ และการอนุมัติจ่ายภายในองค์กร
              สิทธิ์ปัจจุบันของคุณไม่สามารถเปิดดูเอกสารฉบับนี้ได้
            </p>
            <Link
              href={`/projects/${g6Data.project.id}?tab=documents`}
              className="inline-flex items-center justify-center mt-5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
            >
              กลับคลังเอกสารโครงการ
            </Link>
          </div>
        </main>
      );
    }

    const isBudgetVar = docType === "budget-variation";
    const isBilling = docType === "progress-billing";
    const isPayment = docType === "payment-confirmation";

    return (
      <div className={isEmbed ? "pcc-doc-embed" : undefined}>
        {!isEmbed && (
          <DocumentPrintToolbar
            projectId={g6Data.project.id}
            projectCode={g6Data.project.code}
            activeDocType={docType}
            canViewBudget={g6Data.access.canViewBudget}
            recordOptions={
              isBudgetVar
                ? g6Data.budgetApprovals.map((a) => ({
                    id: a.id,
                    label: `${a.requestCode} · ${a.title} (${a.statusLabel})`,
                  }))
                : isBilling
                  ? g6Data.finance.periods.map((p) => ({
                      id: p.id,
                      label: `งวดที่ ${p.periodNo} · ${p.contractNo}`,
                    }))
                  : isPayment
                    ? g6Data.payments.map((pay) => ({
                        id: pay.id,
                        label: `งวดที่ ${pay.periodNo} · ${pay.paidAtShortText}`,
                      }))
                    : []
            }
            selectedRecordId={
              isBudgetVar
                ? g6Data.selectedApprovalId || g6Data.budgetApprovals[0]?.id || undefined
                : isBilling
                  ? g6Data.selectedPeriodId || ""
                  : isPayment
                    ? g6Data.selectedPaymentId || ""
                    : undefined
            }
            recordParamName="refId"
            recordAriaLabel={
              isBudgetVar
                ? "เลือกคำขอปรับงบ / VO"
                : isBilling
                  ? "เลือกงวดเรียกเก็บ"
                  : isPayment
                    ? "เลือกรายการรับชำระ"
                    : "เลือกรายการ"
            }
            allOptionLabel={
              isBilling && g6Data.finance.periods.length > 0
                ? `สรุปทุกงวดตามสัญญา (${g6Data.finance.periods.length} งวด)`
                : isPayment && g6Data.payments.length > 0
                  ? `รวมทุกรายการรับชำระ (${g6Data.payments.length} รายการ)`
                  : undefined
            }
          />
        )}

        {docType === "expense-approval" && <ExpenseApprovalDoc data={g6Data} />}
        {docType === "petty-cash-advance" && (
          <PettyCashAdvanceDoc data={g6Data} />
        )}
        {docType === "vendor-payment-voucher" && (
          <VendorPaymentVoucherDoc data={g6Data} />
        )}
        {docType === "budget-variation" && <BudgetVariationDoc data={g6Data} />}
        {docType === "progress-billing" && <ProgressBillingDoc data={g6Data} />}
        {docType === "payment-confirmation" && (
          <PaymentConfirmationDoc data={g6Data} />
        )}
      </div>
    );
  }

  // Group 7 documents
  const g7Data = await getGroup7DocumentData(
    id,
    session.user.id,
    session.user.role
  );

  if (!g7Data) {
    notFound();
  }

  if (!g7Data.access.read) {
    return <AccessDeniedView projectCode={g7Data.project.code} />;
  }

  if (
    (docType === "internal-progress" || docType === "project-closeout") &&
    !g7Data.access.canViewBudget
  ) {
    const docMeta = GROUP7_DOCUMENTS[docType];
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-100">
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            เอกสารต้นทุนและการปิดโครงการเป็นความลับเฉพาะภายใน
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            เอกสาร {docMeta.code} แสดงข้อมูลต้นทุนและงบประมาณภายในองค์กร
            สิทธิ์ปัจจุบันของคุณไม่สามารถเปิดดูเอกสารฉบับนี้ได้
          </p>
          <Link
            href={`/projects/${g7Data.project.id}?tab=documents`}
            className="inline-flex items-center justify-center mt-5 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            กลับคลังเอกสารโครงการ
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className={isEmbed ? "pcc-doc-embed" : undefined}>
      {!isEmbed && (
        <DocumentPrintToolbar
          projectId={g7Data.project.id}
          projectCode={g7Data.project.code}
          activeDocType={docType}
          canViewBudget={g7Data.access.canViewBudget}
        />
      )}

      {docType === "internal-progress" && (
        <InternalProgressReportDoc data={g7Data} />
      )}
      {docType === "owner-progress" && (
        <OwnerProgressReportDoc data={g7Data} />
      )}
      {docType === "final-punch-list" && <FinalPunchListDoc data={g7Data} />}
      {docType === "handover-dossier" && <HandoverDossierDoc data={g7Data} />}
      {docType === "handover-certificate" && (
        <HandoverCertificateDoc data={g7Data} />
      )}
      {docType === "project-closeout" && <ProjectCloseoutDoc data={g7Data} />}
    </div>
  );
}
