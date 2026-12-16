import Dexie, { type EntityTable } from "dexie";

export type CloudSyncEntity = "subjects" | "tasks" | "sessions" | "academicPeriods" | "events" | "resources";
export type CloudTombstone = { entity: CloudSyncEntity; cloudId: string; deletedAt: string };
export type GameResultStatus = "pending" | "syncing" | "synced" | "failed";
export type LabActivityAttemptRecord = {
  id: string;
  activityId: string;
  studentId: string;
  answer: unknown;
  correct: boolean | null;
  hintsUsed: number;
  createdAt: string;
  status: "in_progress" | "submitted" | "abandoned";
  syncStatus: "local" | "syncing" | "synced" | "error";
  assessmentType: "personal_practice" | "assigned_practical";
  assignmentId?: string;
};
export type CachedGameCatalogItem = { game_key: string; title: string; description: string; game_mode: "scored" | "local_only"; content_language: string; has_approved_content?: boolean; cachedAt: string };
export type CachedGameChallenge = { id: string; sessionId: string; gameKey: string; challenge: Record<string, unknown>; expiresAt: string; createdAt: string };
export type OfflineGameResult = {
  id: string;
  sessionId: string;
  gameKey: string;
  answer: unknown;
  durationSeconds: number;
  status: GameResultStatus;
  attempts: number;
  createdAt: string;
  updatedAt: string;
  lastError?: string;
  score?: number;
  maxScore?: number;
  xpAwarded?: number;
  totalXp?: number;
  level?: number;
  newBadges?: string[];
  retryable?: boolean;
};
let activeOwnerId: string | null = null;
const cloudSyncPauseCounts = new Map<string, number>();
const accountDatabases = new Map<string, PlannerDatabase>();

function tombstoneStorageKey(ownerId: string | null = activeOwnerId) { return ownerId ? "studyspace:user-" + ownerId + ":cloud-deletions" : "studyspace:guest:cloud-deletions"; }
function ownerPauseKey(ownerId: string | null) { return ownerId || "guest"; }
function isCloudSyncPaused(ownerId: string | null) { return (cloudSyncPauseCounts.get(ownerPauseKey(ownerId)) || 0) > 0; }

function recordTombstone(entity: CloudSyncEntity, cloudId: string, ownerId: string | null) {
  try {
    const key = tombstoneStorageKey(ownerId);
    const current = JSON.parse(localStorage.getItem(key) || "[]") as CloudTombstone[];
    if (!current.some(item => item.entity === entity && item.cloudId === cloudId)) current.push({ entity, cloudId, deletedAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(current));
  } catch { /* The next full reconciliation still preserves all undeleted rows. */ }
}

export function readCloudTombstones(ownerId: string | null = activeOwnerId): CloudTombstone[] {
  try {
    const raw = JSON.parse(localStorage.getItem(tombstoneStorageKey(ownerId)) || "[]");
    return Array.isArray(raw) ? raw.filter((item): item is CloudTombstone => item && typeof item.cloudId === "string" && ["subjects","tasks","sessions","academicPeriods","events","resources"].includes(item.entity)) : [];
  } catch { return []; }
}

export function clearCloudTombstones(completed: CloudTombstone[], ownerId: string | null = activeOwnerId) {
  if (!completed.length) return;
  const key = tombstoneStorageKey(ownerId);
  const done = new Set(completed.map(item => item.entity + ":" + item.cloudId));
  try {
    const current = readCloudTombstones(ownerId);
    localStorage.setItem(key, JSON.stringify(current.filter(item => !done.has(item.entity + ":" + item.cloudId))));
  } catch { /* Retain pending deletions for the next sync attempt. */ }
}

export async function withCloudSyncPaused<T>(work: () => Promise<T>, ownerId: string | null = activeOwnerId): Promise<T> {
  const key = ownerPauseKey(ownerId);
  cloudSyncPauseCounts.set(key, (cloudSyncPauseCounts.get(key) || 0) + 1);
  try { return await work(); }
  finally {
    const remaining = (cloudSyncPauseCounts.get(key) || 1) - 1;
    if (remaining > 0) cloudSyncPauseCounts.set(key, remaining);
    else cloudSyncPauseCounts.delete(key);
  }
}

export type Subject = {
  id: number;
  name: string;
  color: string;
  createdAt: string;
  code?: string;
  description?: string;
  category?: string;
  targetMark?: number;
  difficultyLevel?: "very_low" | "low" | "moderate" | "high" | "very_high";
  subjectType?: "calculation" | "practical" | "essay" | "theory" | "memorisation" | "language" | "mixed";
  creditHours?: number;
  weeklyMinutesTarget?: number;
  periodIds?: number[];
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
};
export type PlannerTask = {
  id: number;
  title: string;
  subjectId: number | null;
  dueAt: string;
  minutes: number;
  priority: "High" | "Medium" | "Low";
  kind: "Study" | "Assignment" | "Exam" | "Reading" | "Other";
  notes: string;
  done: boolean;
  createdAt: string;
  completedAt: string | null;
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
};
export type StudySession = {
  id: number;
  subjectId: number | null;
  date: string;
  minutes: number;
  notes: string;
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
};
export type CachedTeacherResource = {
  id: string;
  resourceId: string;
  ownerId: string;
  title: string;
  description: string;
  subject_name: string;
  topic?: string;
  resource_type?: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  created_at: string;
  updated_at?: string;
  metadata?: Record<string, unknown>;
  file: Blob;
  cachedAt: string;
};

export type StudentResource = {
  id: number;
  name: string;
  mimeType: string;
  size: number;
  file: Blob;
  createdAt: string;
  subjectId?: number;
  resourceType?: "Study notes" | "Revision notes" | "Worksheet" | "Past paper" | "Reference" | "Other";
  topic?: string;
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
  studyPackHash?: string;
  studyPackStatus?: "generating" | "ready" | "failed" | "needs_ocr" | "unsupported";
  studyPackLastAttemptAt?: string;
};

export type CalendarEvent = {
  id: number;
  title: string;
  date: string;
  time: string;
  kind: "Test" | "School event" | "Personal" | "Other";
  notes: string;
  createdAt: string;
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
};

export type AcademicPeriod = {
  id: number;
  title: string;
  kind: "Term" | "Holiday" | "Examination" | "Other";
  startDate: string;
  endDate: string;
  notes: string;
  createdAt: string;
  cloudId?: string;
  localUpdatedAt?: string;
  cloudUpdatedAt?: string;
};

class PlannerDatabase extends Dexie {
  subjects!: EntityTable<Subject, "id">;
  tasks!: EntityTable<PlannerTask, "id">;
  sessions!: EntityTable<StudySession, "id">;
  academicPeriods!: EntityTable<AcademicPeriod, "id">;
  resources!: EntityTable<StudentResource, "id">;\n  teacherResources!: EntityTable<CachedTeacherResource, "id">;
  events!: EntityTable<CalendarEvent, "id">;
  gameResults!: EntityTable<OfflineGameResult, "id">;
  gameChallenges!: EntityTable<CachedGameChallenge, "id">;
  gameCatalog!: EntityTable<CachedGameCatalogItem, "game_key">;
    labActivityAttempts!: EntityTable<LabActivityAttemptRecord, "id">;

  constructor(name: string, private readonly ownerId: string | null) {
    super(name);
    this.version(1).stores({ tasks: "id, subject, due, priority, done" });
    this.version(2).stores({
      tasks: "id, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, name, createdAt",
      sessions: "id, subjectId, date"
    }).upgrade(async (tx) => {
      const oldTasks = await tx.table("tasks").toArray();
      await tx.table("tasks").clear();
      for (const old of oldTasks) {
        await tx.table("tasks").put({
          id: Number(old.id) || Date.now() + Math.random(),
          title: String(old.title ?? "Untitled task"),
          subjectId: null,
          dueAt: "",
          minutes: Number(old.minutes) || 30,
          priority: ["High", "Medium", "Low"].includes(old.priority) ? old.priority : "Medium",
          kind: "Study",
          notes: "",
          done: Boolean(old.done),
          createdAt: new Date().toISOString(),
          completedAt: old.done ? new Date().toISOString() : null
        });
      }
    });
    this.version(3).stores({
      tasks: "id, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, name, createdAt",
      sessions: "id, subjectId, date",
      academicPeriods: "id, kind, startDate, endDate"
    });
    this.version(4).stores({ tasks: "id, subjectId, dueAt, priority, kind, done, createdAt", subjects: "id, name, createdAt", sessions: "id, subjectId, date", academicPeriods: "id, kind, startDate, endDate" });
    this.version(5).stores({ tasks: "id, subjectId, dueAt, priority, kind, done, createdAt", subjects: "id, name, createdAt", sessions: "id, subjectId, date", academicPeriods: "id, kind, startDate, endDate", resources: "id, name, mimeType, createdAt" });
    this.version(6).stores({ tasks: "id, subjectId, dueAt, priority, kind, done, createdAt", subjects: "id, name, createdAt", sessions: "id, subjectId, date", academicPeriods: "id, kind, startDate, endDate", resources: "id, name, mimeType, createdAt", events: "id, date, kind, createdAt" });
    this.version(7).stores({
      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, cloudId, name, createdAt",
      sessions: "id, cloudId, subjectId, date",
      academicPeriods: "id, cloudId, kind, startDate, endDate",
      resources: "id, cloudId, name, mimeType, createdAt",
      events: "id, cloudId, date, kind, createdAt"
    });
    this.version(8).stores({
      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, cloudId, name, createdAt",
      sessions: "id, cloudId, subjectId, date",
      academicPeriods: "id, cloudId, kind, startDate, endDate",
      resources: "id, cloudId, name, mimeType, createdAt",
      events: "id, cloudId, date, kind, createdAt",
      gameResults: "id, sessionId, gameKey, status, createdAt"
    });
    this.version(9).stores({
      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, cloudId, name, createdAt",
      sessions: "id, cloudId, subjectId, date",
      academicPeriods: "id, cloudId, kind, startDate, endDate",
      resources: "id, cloudId, name, mimeType, createdAt",
      events: "id, cloudId, date, kind, createdAt",
      gameResults: "id, sessionId, gameKey, status, createdAt",
      gameChallenges: "id, sessionId, gameKey, expiresAt, createdAt"
    });
    this.version(10).stores({
      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, cloudId, name, createdAt",
      sessions: "id, cloudId, subjectId, date",
      academicPeriods: "id, cloudId, kind, startDate, endDate",
      resources: "id, cloudId, name, mimeType, createdAt",
      events: "id, cloudId, date, kind, createdAt",
      gameResults: "id, sessionId, gameKey, status, createdAt",
      gameChallenges: "id, sessionId, gameKey, expiresAt, createdAt",
      gameCatalog: "game_key, game_mode, cachedAt"
    });
    this.version(11).stores({
      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",
      subjects: "id, cloudId, name, createdAt",
      sessions: "id, cloudId, subjectId, date",
      academicPeriods: "id, cloudId, kind, startDate, endDate",
      resources: "id, cloudId, name, mimeType, createdAt",
      events: "id, cloudId, date, kind, createdAt",
      gameResults: "id, sessionId, gameKey, status, createdAt",
      gameChallenges: "id, sessionId, gameKey, expiresAt, createdAt",
      gameCatalog: "game_key, game_mode, cachedAt",
      labActivityAttempts: "id, studentId, activityId, status, syncStatus, createdAt"
    });
    this.version(12).stores({\n      tasks: "id, cloudId, subjectId, dueAt, priority, kind, done, createdAt",\n      subjects: "id, cloudId, name, createdAt",\n      sessions: "id, cloudId, subjectId, date",\n      academicPeriods: "id, cloudId, kind, startDate, endDate",\n      resources: "id, cloudId, name, mimeType, createdAt",\n      events: "id, cloudId, date, kind, createdAt",\n      gameResults: "id, sessionId, gameKey, status, createdAt",\n      gameChallenges: "id, sessionId, gameKey, expiresAt, createdAt",\n      gameCatalog: "game_key, game_mode, cachedAt",\n      labActivityAttempts: "id, studentId, activityId, status, syncStatus, createdAt",\n      teacherResources: "id, resourceId, ownerId, cachedAt"\n    });\n\n    // Stamp every local change and retain deletion tombstones until the server
    // confirms them. Sync imports are paused so server timestamps stay intact.
    const entities: CloudSyncEntity[] = ["subjects", "tasks", "sessions", "academicPeriods", "events", "resources"];
    for (const entity of entities) {
      const table = this.table(entity) as any;
      table.hook("creating").subscribe((_key: unknown, obj: Record<string, unknown>) => {
        if (isCloudSyncPaused(this.ownerId)) return;
        obj.cloudId = typeof obj.cloudId === "string" ? obj.cloudId : crypto.randomUUID();
        obj.localUpdatedAt = new Date().toISOString();
      });
      table.hook("updating").subscribe((changes: Record<string, unknown>, _key: unknown, obj: Record<string, unknown>) => {
        if (isCloudSyncPaused(this.ownerId)) return;
        changes.cloudId = typeof obj.cloudId === "string" ? obj.cloudId : crypto.randomUUID();
        changes.localUpdatedAt = new Date().toISOString();
      });
      table.hook("deleting").subscribe((_key: unknown, obj: Record<string, unknown>) => {
        if (isCloudSyncPaused(this.ownerId) || typeof obj.cloudId !== "string") return;
        recordTombstone(entity, obj.cloudId, this.ownerId);
      });
    }
  }
}

let activeDatabase = new PlannerDatabase("studyspace-local-guest", null);
accountDatabases.set("guest", activeDatabase);

// Route all database operations through the current authenticated student's
// own IndexedDB database. This prevents shared-device accounts from reading
// one another's offline planner records.
export const plannerDb = new Proxy({} as PlannerDatabase, {
  get(_target, property) {
    const value = Reflect.get(activeDatabase, property, activeDatabase);
    return typeof value === "function" ? value.bind(activeDatabase) : value;
  },
  set(_target, property, value) {
    return Reflect.set(activeDatabase, property, value, activeDatabase);
  },
});

export function setPlannerDbUser(userId: string | null) {
  const normalized = userId && /^[a-zA-Z0-9_-]{1,128}$/.test(userId) ? userId : null;
  const cacheKey = normalized || "guest";
  if (activeOwnerId === normalized && accountDatabases.has(cacheKey)) return;
  let next = accountDatabases.get(cacheKey);
  if (!next) {
    const nextName = normalized ? "studyspace-local-user-" + normalized : "studyspace-local-guest";
    next = new PlannerDatabase(nextName, normalized);
    accountDatabases.set(cacheKey, next);
  }
  // Keep the previous account's Dexie connection alive for any in-flight
  // operation that captured it. Never redirect that operation to the new user.
  activeOwnerId = normalized;
  activeDatabase = next;
}

export function getPlannerDatabaseForUser(userId: string): PlannerDatabase {
  if (activeOwnerId !== userId) throw new Error("The signed-in student changed before the workspace sync started.");
  return activeDatabase;
}
