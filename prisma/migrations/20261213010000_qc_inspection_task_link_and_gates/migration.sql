ALTER TABLE "qc_inspections" ADD COLUMN "task_id" TEXT;
CREATE INDEX "qc_inspections_task_id_idx" ON "qc_inspections"("task_id");
ALTER TABLE "qc_inspections"
  ADD CONSTRAINT "qc_inspections_task_id_fkey"
  FOREIGN KEY ("task_id") REFERENCES "tasks"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill existing approval checkpoint tasks (e.g. F-AP1..F-AP4, RW-AP*, RWF-AP*)
UPDATE "tasks"
SET "is_gate" = true,
    "gate_code" = COALESCE("gate_code", "code")
WHERE "is_gate" = false
  AND ("code" ~* '-AP[0-9]*$' OR "name" LIKE '[อนุมัติจุดที่%');

-- Promote already-completed legacy gate tasks from DONE to QC_PASSED so prior completed checkpoints stay unlocked
UPDATE "tasks"
SET "status" = 'QC_PASSED'
WHERE "is_gate" = true AND "status" = 'DONE';
