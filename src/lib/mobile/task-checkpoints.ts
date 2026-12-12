export function isApprovalCheckpointTask(task: {
  isGate?: boolean | null;
  code?: string | null;
  name?: string | null;
  type?: string | null;
}): boolean {
  if (task.isGate) return true;
  if (task.type && ["Milestone", "Hold Point"].includes(task.type)) return true;
  const code = (task.code || "").trim();
  if (/-AP\d*$/i.test(code)) return true;
  const name = (task.name || "").trim();
  if (name.includes("[อนุมัติจุดที่")) return true;
  return false;
}

export function isTaskCompletedForFlow(task: {
  status: string;
  isGate?: boolean | null;
  code?: string | null;
  name?: string | null;
}): boolean {
  if (isApprovalCheckpointTask(task)) {
    return task.status === "QC_PASSED" || task.status === "SKIPPED";
  }
  return (
    task.status === "DONE" ||
    task.status === "QC_PASSED" ||
    task.status === "SKIPPED"
  );
}
