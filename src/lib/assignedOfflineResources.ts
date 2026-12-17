import Dexie, { type EntityTable } from "dexie";

export type AssignedOfflineResource = {
  id: string;
  ownerId: string;
  resourceId: string;
  title: string;
  mimeType: string;
  size: number;
  file: Blob;
  savedAt: string;
  updatedAt: string;
  resource: { id: string; title: string; description: string; subject_name: string; topic?: string; resource_type?: string; storage_path: string; mime_type: string; file_size: number; created_at: string; updated_at?: string; metadata?: Record<string, unknown> };
};

class AssignedOfflineDatabase extends Dexie {
  resources!: EntityTable<AssignedOfflineResource, "id">;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      resources: "&id, ownerId, resourceId, savedAt",
    });
  }
}

const databases = new Map<string, AssignedOfflineDatabase>();

function databaseFor(ownerId: string): AssignedOfflineDatabase {
  if (!ownerId || ownerId.length > 128) throw new Error("A valid signed-in student account is required.");
  let database = databases.get(ownerId);
  if (!database) {
    const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, "_");
    database = new AssignedOfflineDatabase("studyspace-assigned-offline-" + safeOwner);
    databases.set(ownerId, database);
  }
  return database;
}

function recordId(resourceId: string): string {
  if (!resourceId || resourceId.length > 128) throw new Error("The assigned resource identifier is invalid.");
  return resourceId;
}

export async function listAssignedOfflineResources(ownerId: string): Promise<AssignedOfflineResource[]> {
  const rows = await databaseFor(ownerId).resources.toArray();
  return rows.filter(row => row.ownerId === ownerId);
}

export async function listAssignedOfflineResourceIds(ownerId: string): Promise<string[]> {
  return (await listAssignedOfflineResources(ownerId)).map(row => row.resourceId);
}

export async function getAssignedOfflineResource(ownerId: string, resourceId: string): Promise<AssignedOfflineResource | undefined> {
  const row = await databaseFor(ownerId).resources.get(recordId(resourceId));
  return row?.ownerId === ownerId ? row : undefined;
}

/** Store the complete Blob and its metadata in one IndexedDB transaction. */
export async function saveAssignedOfflineResource(
  ownerId: string,
  resource: { id: string; title: string; description: string; subject_name: string; topic?: string; resource_type?: string; storage_path: string; mime_type: string; file_size: number; created_at: string; updated_at?: string; metadata?: Record<string, unknown> },
  file: Blob,
): Promise<boolean> {
  const db = databaseFor(ownerId);
  const id = recordId(resource.id);
  const existing = await db.resources.get(id);
  if (existing?.ownerId === ownerId) return false;
  if (!file || file.size <= 0) throw new Error("The downloaded file is empty and cannot be saved offline.");

  try {
    const estimate = await navigator.storage?.estimate?.();
    if (typeof estimate?.quota === "number" && typeof estimate.usage === "number") {
      const available = Math.max(0, estimate.quota - estimate.usage);
      if (file.size > available) {
        throw new Error("There is not enough device storage for this file. Free up space and try again.");
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes("not enough device storage")) throw error;
    // Storage estimates are advisory; the IndexedDB write remains authoritative.
  }

  const savedAt = new Date().toISOString();
  const record: AssignedOfflineResource = {
    id,
    ownerId,
    resourceId: resource.id,
    title: resource.title,
    mimeType: resource.mime_type || file.type || "application/octet-stream",
    size: file.size,
    file,
    savedAt,
    updatedAt: resource.updated_at || savedAt,
    resource,
  };
  await db.transaction("rw", db.resources, async () => {
    await db.resources.put(record);
  });
  try {
    await navigator.storage?.persist?.();
  } catch {
    // Persistent storage may be denied; the saved copy remains usable but can be evicted by the browser.
  }
  return true;
}

/** Removes only this device's cached copy; the teacher's cloud original is untouched. */
export async function removeAssignedOfflineResource(ownerId: string, resourceId: string): Promise<void> {
  const db = databaseFor(ownerId);
  const id = recordId(resourceId);
  await db.transaction("rw", db.resources, async () => {
    const row = await db.resources.get(id);
    if (row?.ownerId === ownerId) await db.resources.delete(id);
  });
}
