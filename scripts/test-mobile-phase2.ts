import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  getCompletedTransportSteps,
  getNextTransportStepKey,
  parseTripTimeline,
  validateTransportStepSubmission,
} from "../src/lib/mobile/transport-workflow";
import { validateReceivingQuantities } from "../src/lib/mobile/site-validation";

describe("Transport 5-Step State Machine", () => {
  it("progresses sequentially from SCHEDULED -> accepted -> LOADING -> IN_TRANSIT -> ARRIVED -> COMPLETED", () => {
    const emptyTimeline = parseTripTimeline([]);
    assert.equal(getCompletedTransportSteps("SCHEDULED", emptyTimeline), 0);
    assert.equal(getNextTransportStepKey("SCHEDULED", emptyTimeline), "accepted");

    const acceptedTimeline = parseTripTimeline([
      {
        id: "1",
        type: "STEP",
        stepKey: "accepted",
        title: "ยืนยันรับเที่ยวงาน",
        at: "2026-12-11T08:00:00Z",
        recordedAt: "2026-12-11T08:00:00Z",
        by: "พนักงานขนส่ง",
        note: "",
        photos: ["/api/projects/p1/documents/f1?inline=1"],
      },
    ]);
    assert.equal(getCompletedTransportSteps("SCHEDULED", acceptedTimeline), 1);
    assert.equal(getNextTransportStepKey("SCHEDULED", acceptedTimeline), "ready");

    assert.equal(getCompletedTransportSteps("LOADING", acceptedTimeline), 2);
    assert.equal(getNextTransportStepKey("LOADING", acceptedTimeline), "in_transit");

    assert.equal(getCompletedTransportSteps("IN_TRANSIT", acceptedTimeline), 3);
    assert.equal(getNextTransportStepKey("IN_TRANSIT", acceptedTimeline), "arrived");

    assert.equal(getCompletedTransportSteps("ARRIVED", acceptedTimeline), 4);
    assert.equal(getNextTransportStepKey("ARRIVED", acceptedTimeline), "completed");

    assert.equal(getCompletedTransportSteps("COMPLETED", acceptedTimeline), 5);
    assert.equal(getNextTransportStepKey("COMPLETED", acceptedTimeline), null);
  });

  it("rejects out-of-order steps, missing photos, incomplete checklist, and missing delivery recipient", () => {
    const empty = parseTripTimeline([]);

    const skipped = validateTransportStepSubmission({
      currentStatus: "SCHEDULED",
      timeline: empty,
      requestedStepKey: "in_transit",
      eventAt: "2026-12-11T08:00:00Z",
      photos: ["/api/p1/f1"],
    });
    assert.equal(skipped.ok, false);

    const noPhoto = validateTransportStepSubmission({
      currentStatus: "SCHEDULED",
      timeline: empty,
      requestedStepKey: "accepted",
      eventAt: "2026-12-11T08:00:00Z",
      photos: [],
    });
    assert.equal(noPhoto.ok, false);

    const accepted = parseTripTimeline([
      { id: "1", type: "STEP", stepKey: "accepted", photos: ["/p1"] },
    ]);
    const incompleteChecklist = validateTransportStepSubmission({
      currentStatus: "SCHEDULED",
      timeline: accepted,
      requestedStepKey: "ready",
      eventAt: "2026-12-11T09:00:00Z",
      photos: ["/p2"],
      checks: { documents: true, cargo: true, vehicle: false },
      loadedQty: 100,
    });
    assert.equal(incompleteChecklist.ok, false);

    const missingRecipient = validateTransportStepSubmission({
      currentStatus: "ARRIVED",
      timeline: accepted,
      requestedStepKey: "completed",
      eventAt: "2026-12-11T12:00:00Z",
      photos: ["/p5"],
      recipient: "",
      documentNo: "DN-001",
    });
    assert.equal(missingRecipient.ok, false);

    const validCompleted = validateTransportStepSubmission({
      currentStatus: "ARRIVED",
      timeline: accepted,
      requestedStepKey: "completed",
      eventAt: "2026-12-11T12:00:00Z",
      photos: ["/p5"],
      recipient: "สมชาย หน้างาน",
      documentNo: "DN-001",
    });
    assert.equal(validCompleted.ok, true);
  });
});

describe("Site Receiving Quantity Validation", () => {
  it("requires total > 0 and mandatory damageNotes when bad or missing > 0", () => {
    assert.equal(
      validateReceivingQuantities({ goodQty: 0, badQty: 0, missingQty: 0, damageNotes: "" }).ok,
      false
    );

    assert.equal(
      validateReceivingQuantities({ goodQty: 98, badQty: 2, missingQty: 0, damageNotes: "" }).ok,
      false
    );

    const partialOk = validateReceivingQuantities({
      goodQty: 98,
      badQty: 2,
      missingQty: 0,
      damageNotes: "แผ่นรั้ว 2 แผ่นขอบบิ่น",
    });
    assert.equal(partialOk.ok, true);
    if (partialOk.ok) {
      assert.equal(partialOk.status, "PARTIAL");
      assert.equal(partialOk.total, 100);
    }

    const completeOk = validateReceivingQuantities({
      goodQty: 100,
      badQty: 0,
      missingQty: 0,
      damageNotes: "",
    });
    assert.equal(completeOk.ok, true);
    if (completeOk.ok) {
      assert.equal(completeOk.status, "COMPLETE");
    }
  });
});
