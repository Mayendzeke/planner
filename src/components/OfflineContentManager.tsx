import { useCallback, useEffect, useState } from "react";
import { Download, RefreshCw, ShieldCheck, Trash2, WifiOff } from "lucide-react";
import { plannerDb, setPlannerDbUser, type CachedTeacherResource, type StudentResource } from "../data/db";
import { supabase } from "../lib/supabase";
import { listOfflineReadingBooks, removeOfflineReadingBook, type OfflineReadingBook } from "../lib/readingOfflineStore";

type DeviceStorage = { usage?: number; quota?: number };

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return (value / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1) + " " + units[index];
}

export default function OfflineContentManager() {
  const [teacherFiles, setTeacherFiles] = useState<CachedTeacherResource[]>([]);
  const [personalFiles, setPersonalFiles] = useState<StudentResource[]>([]);
  const [readingBooks, setReadingBooks] = useState<OfflineReadingBook[]>([]);
  const [storage, setStorage] = useState<DeviceStorage | null>(null);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      // Resolve the active account before touching the account-routed Dexie proxy.
      // This prevents a sign-in transition from briefly reading the previous
      // learner's personal files into the next learner's inventory.
      let currentOwner: string | null = null;
      if (supabase) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        currentOwner = data.session?.user?.id || null;
      }
      setPlannerDbUser(currentOwner);
      setOwnerId(currentOwner);

      const [personal, estimate] = await Promise.all([
        plannerDb.resources.toArray(),
        navigator.storage?.estimate ? navigator.storage.estimate() : Promise.resolve(null),
      ]);
      setPersonalFiles(personal);
      setStorage(estimate ? { usage: estimate.usage, quota: estimate.quota } : null);

      if (!currentOwner) {
        setTeacherFiles([]);
        setReadingBooks([]);
        return;
      }
      const [cached, savedBooks] = await Promise.all([
        plannerDb.teacherResources.where("ownerId").equals(currentOwner).toArray(),
        listOfflineReadingBooks(currentOwner),
      ]);
      setTeacherFiles(cached.sort((a, b) => b.cachedAt.localeCompare(a.cachedAt)));
      setReadingBooks(savedBooks);
    } catch (reason) {
      // Never leave an earlier account's inventory visible after a failed refresh.
      setOwnerId(null);
      setTeacherFiles([]);
      setPersonalFiles([]);
      setReadingBooks([]);
      setStorage(null);
      setMessage(reason instanceof Error ? reason.message : "Device storage details could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onStorageUpdated = () => void refresh();
    window.addEventListener("studyspace-storage-updated", onStorageUpdated);
    const client = supabase;
    const { data: { subscription } } = client?.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_OUT" && !(event === "SIGNED_IN" && session)) return;
      // Hide the previous learner's device inventory before loading another account.
      setOwnerId(null);
      setTeacherFiles([]);
      setPersonalFiles([]);
      setReadingBooks([]);
      setStorage(null);
      setMessage("");
      setLoading(event === "SIGNED_IN");
      if (event === "SIGNED_IN") window.setTimeout(() => { void refresh(); }, 0);
    }) ?? { data: { subscription: null } };
    return () => {
      window.removeEventListener("studyspace-storage-updated", onStorageUpdated);
      subscription?.unsubscribe();
    };
  }, [refresh]);

  async function removeReadingBook(item: OfflineReadingBook) {
    if (!ownerId || item.ownerId !== ownerId || removingId) return;
    if (!window.confirm("Remove the downloaded copy of this book from this device? Your cloud book and reading progress will not be deleted.")) return;
    setRemovingId(item.bookId);
    setMessage("");
    try {
      await removeOfflineReadingBook(ownerId, item.bookId);
      setReadingBooks(current => current.filter(book => book.bookId !== item.bookId));
      const estimate = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      setStorage(estimate ? { usage: estimate.usage, quota: estimate.quota } : null);
      setMessage("Downloaded book removed from this device. Your reading progress and cloud book were kept.");
      window.dispatchEvent(new Event("studyspace-storage-updated"));
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The downloaded book could not be removed.");
    } finally {
      setRemovingId(null);
    }
  }

  async function removeTeacherCache(item: CachedTeacherResource) {
    if (!ownerId || item.ownerId !== ownerId || removingId) return;
    if (!window.confirm("Remove this downloaded teacher file from this device? Your personal study work and the teacher's cloud copy will not be deleted.")) return;
    setRemovingId(item.id);
    setMessage("");
    try {
      await plannerDb.teacherResources.delete(item.id);
      setTeacherFiles(current => current.filter(file => file.id !== item.id));
      const estimate = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      setStorage(estimate ? { usage: estimate.usage, quota: estimate.quota } : null);
      setMessage("Downloaded copy removed from this device. Your saved study work was kept.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The downloaded copy could not be removed.");
    } finally {
      setRemovingId(null);
    }
  }

  const teacherBytes = teacherFiles.reduce((total, item) => total + (item.file?.size || item.file_size || 0), 0);
  const personalBytes = personalFiles.reduce((total, item) => total + (item.file?.size || item.size || 0), 0);
  const readingBytes = readingBooks.reduce((total, item) => total + new Blob([JSON.stringify(item.book)]).size, 0);
  const usagePercent = storage?.usage && storage?.quota ? Math.min(100, Math.round(storage.usage / storage.quota * 100)) : null;

  return <section className="glass-panel settings-card offline-content-manager" aria-labelledby="offline-content-title">
    <div className="section-heading">
      <div><h2 id="offline-content-title">Downloaded content on this device</h2>
        <p>Review saved learning files and manage removable teacher-resource downloads.</p>
      </div>
      <Download size={20}/>
    </div>
    <div className="offline-content-summary">
      <article><span>Browser storage used</span><strong>{storage?.usage != null ? formatBytes(storage.usage) : "Not available"}</strong>{usagePercent != null && <small>{usagePercent}% of the browser-reported quota</small>}</article>
      <article><span>Downloaded books</span><strong>{readingBooks.length} books · {formatBytes(readingBytes)}</strong><small>Selected books saved for offline reading</small></article>
      <article><span>Teacher downloads</span><strong>{teacherFiles.length} files · {formatBytes(teacherBytes)}</strong><small>Removable downloaded copies</small></article>
      <article><span>Personal study materials</span><strong>{personalFiles.length} files · {formatBytes(personalBytes)}</strong><small>Kept as saved student work</small></article>
    </div>
    {usagePercent != null && <div className="offline-storage-meter" role="progressbar" aria-label="Browser storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usagePercent}><span style={{ width: usagePercent + "%" }}/></div>}
    <div className="offline-content-toolbar">
      <span>{loading ? "Checking this device…" : navigator.onLine ? "Device storage checked" : "Offline · showing locally saved files"}</span>
      <button type="button" className="secondary-button" onClick={() => void refresh()} disabled={loading || !!removingId}><RefreshCw size={14}/> Refresh</button>
    </div>
    {!navigator.onLine && <p className="offline-readiness-note"><WifiOff size={14}/> You are offline. The list below comes from this device; cloud assignments cannot be refreshed until you reconnect.</p>}
    {message && <p className="inline-message" role="status">{message}</p>}
    <div className="offline-content-list">
      <div className="offline-content-list-heading"><strong>Teacher-assigned downloads</strong><span>{teacherFiles.length} saved</span></div>
      {loading ? <p className="offline-content-empty">Loading downloaded files…</p> : teacherFiles.length ? teacherFiles.map(item => <article className="offline-content-row" key={item.id}>
        <div><strong>{item.title}</strong><span>{item.subject_name} · {formatBytes(item.file?.size || item.file_size || 0)} · saved {new Date(item.cachedAt).toLocaleDateString()}</span></div>
        <button type="button" className="icon-button" aria-label={"Remove downloaded copy of " + item.title} title="Remove downloaded copy" onClick={() => void removeTeacherCache(item)} disabled={!!removingId || !ownerId || item.ownerId !== ownerId}>{removingId === item.id ? <RefreshCw size={15}/> : <Trash2 size={15}/>}</button>
      </article>) : <p className="offline-content-empty">No teacher-assigned files are currently saved for offline use.</p>}
    </div>
    <div className="offline-content-list">
      <div className="offline-content-list-heading"><strong>Books saved for offline reading</strong><span>{readingBooks.length} saved</span></div>
      {loading ? <p className="offline-content-empty">Loading downloaded books…</p> : readingBooks.length ? readingBooks.map(item => <article className="offline-content-row" key={item.bookId}>
        <div><strong>{item.title}</strong><span>{item.author} · {item.language} · {formatBytes(new Blob([JSON.stringify(item.book)]).size)} · saved {new Date(item.savedAt).toLocaleDateString()}</span></div>
        <button type="button" className="icon-button" aria-label={"Remove offline copy of " + item.title} title="Remove offline copy" onClick={() => void removeReadingBook(item)} disabled={!!removingId || !ownerId || item.ownerId !== ownerId}>{removingId === item.bookId ? <RefreshCw size={15}/> : <Trash2 size={15}/>}</button>
      </article>) : <p className="offline-content-empty">No books have been saved for offline reading. Choose Save offline on a book in the Reading Library while connected.</p>}
    </div>
    <div className="offline-content-list">
      <div className="offline-content-list-heading"><strong>Personal learning files</strong><span>{personalFiles.length} saved</span></div>
      {loading ? <p className="offline-content-empty">Loading personal files…</p> : personalFiles.length ? personalFiles.map(item => <article className="offline-content-row" key={item.id}>
        <div><strong>{item.name}</strong><span>{item.mimeType || "Personal file"} · {formatBytes(item.size || item.file?.size || 0)} · saved {new Date(item.createdAt).toLocaleDateString()}</span></div>
        <ShieldCheck size={16} aria-label="Saved student work is protected"/>
      </article>) : <p className="offline-content-empty">No personal learning files are saved on this device yet.</p>}
    </div>
    <div className="offline-content-preserved"><ShieldCheck size={16}/><p><strong>Personal work is protected.</strong> Personal library files, planner records, offline attempts and saved progress are not removed by this screen. Removing a teacher download removes only its local copy; it does not delete the teacher's cloud file.</p></div>
    <p className="offline-readiness-note">The browser controls the available storage quota and may clear site data under device pressure. The storage figure covers browser-managed data, not just Study Space. Only books you explicitly save from the Reading Library appear here. Removing a book copy does not delete your cloud reading progress.</p>
  </section>;
}
