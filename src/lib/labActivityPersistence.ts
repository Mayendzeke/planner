import { getPlannerDatabaseForUser, type LabActivityAttemptRecord } from "../data/db";

/**
 * Offline-first persistence for the newer activity-based Lab engine.
 * Each learner already has a separate Dexie database; the explicit studentId
 * check prevents a stale screen from writing after an account switch.
 */
function tableFor(studentId: string) {
  const id = String(studentId ?? "").trim();
  if (!id) throw new Error("A signed-in learner is required to save a Lab attempt.");
  return getPlannerDatabaseForUser(id).labActivityAttempts;
}

export async function saveLabActivityAttempt(record: LabActivityAttemptRecord): Promise<void> {
  if (!record.id || !record.activityId || !record.studentId) {
    throw new Error("A Lab attempt must include its id, activity and learner.");
  }
  if (record.assessmentType !== "personal_practice" && record.assessmentType !== "assigned_practical") {
    throw new Error("Unsupported Lab assessment type.");
  }
  await tableFor(record.studentId).put({ ...record, syncStatus: "local" });
}

export async function listLabActivityAttempts(studentId: string, activityId?: string): Promise<LabActivityAttemptRecord[]> {
  const table = tableFor(studentId);
  const rows = activityId
    ? await table.where("activityId").equals(activityId).toArray()
    : await table.where("studentId").equals(studentId).toArray();
  return rows.filter(row => row.studentId === studentId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listPendingLabActivityAttempts(studentId: string): Promise<LabActivityAttemptRecord[]> {
  const rows = await tableFor(studentId).where("syncStatus").anyOf("local", "error", "syncing").toArray();
  return rows.filter(row => row.studentId === studentId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function setLabActivityAttemptSyncStatus(
  studentId: string,
  attemptId: string,
  syncStatus: LabActivityAttemptRecord["syncStatus"],
  expectedAnswer?: unknown,
): Promise<void> {
  const table = tableFor(studentId);
  const existing = await table.get(attemptId);
  if (!existing || existing.studentId !== studentId) {
    throw new Error("The Lab attempt does not belong to the active learner.");
  }
  // Do not acknowledge an older network snapshot if a newer offline edit was saved.
  if (expectedAnswer !== undefined && JSON.stringify(existing.answer) !== JSON.stringify(expectedAnswer)) return;
  await table.update(attemptId, { syncStatus });
}

export async function deleteLabActivityAttempt(studentId: string, attemptId: string): Promise<void> {
  const table = tableFor(studentId);
  const existing = await table.get(attemptId);
  if (!existing || existing.studentId !== studentId) return;
  await table.delete(attemptId);
}
