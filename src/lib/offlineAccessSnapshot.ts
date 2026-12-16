export type VerifiedOfflineAccessSnapshot = {
  version: 1;
  userId: string;
  studentId: string;
  role: "learner";
  accountStatus: "active";
  ageVerified: true;
  termsAccepted: boolean;
  termsVersion: string | null;
  subscriptionTier: string | null;
  subscriptionExpiresAt: string | null;
  trialStartedAt: string | null;
  trialExpiresAt: string | null;
  verifiedAt: string;
};

const SNAPSHOT_PREFIX = "studyspace:offline-access:v1:";

function isValidTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function offlineAccessSnapshotKey(userId: string): string {
  return SNAPSHOT_PREFIX + encodeURIComponent(userId);
}

export function saveVerifiedOfflineAccessSnapshot(snapshot: VerifiedOfflineAccessSnapshot): void {
  if (!snapshot.userId || !snapshot.studentId || snapshot.role !== "learner"
    || snapshot.accountStatus !== "active" || snapshot.ageVerified !== true
    || !isValidTimestamp(snapshot.verifiedAt)) {
    throw new Error("Only a successfully verified active learner can be cached for offline access.");
  }
  localStorage.setItem(offlineAccessSnapshotKey(snapshot.userId), JSON.stringify(snapshot));
}

export function readVerifiedOfflineAccessSnapshot(userId: string): VerifiedOfflineAccessSnapshot | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(offlineAccessSnapshotKey(userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<VerifiedOfflineAccessSnapshot>;
    if (value.version !== 1 || value.userId !== userId || !value.studentId
      || value.role !== "learner" || value.accountStatus !== "active"
      || value.ageVerified !== true || typeof value.termsAccepted !== "boolean"
      || typeof value.verifiedAt !== "string" || !isValidTimestamp(value.verifiedAt)
      || (value.subscriptionExpiresAt !== null && value.subscriptionExpiresAt !== undefined && !isValidTimestamp(value.subscriptionExpiresAt))
      || (value.trialStartedAt !== null && value.trialStartedAt !== undefined && !isValidTimestamp(value.trialStartedAt))
      || (value.trialExpiresAt !== null && value.trialExpiresAt !== undefined && !isValidTimestamp(value.trialExpiresAt))) {
      return null;
    }
    return value as VerifiedOfflineAccessSnapshot;
  } catch {
    return null;
  }
}

export function clearVerifiedOfflineAccessSnapshot(userId: string): void {
  if (!userId) return;
  try { localStorage.removeItem(offlineAccessSnapshotKey(userId)); } catch { /* Sign-out cleanup continues. */ }
}
