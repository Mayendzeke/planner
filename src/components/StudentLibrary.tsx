import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle, BookOpen, Brain, Download, Eye, FileSpreadsheet, FileText, FolderOpen,
  Image as ImageIcon, Maximize2, Minimize2, Plus, Presentation, Search, ShieldCheck, Trash2, Upload, X,
} from "lucide-react";
import ViewerTools from "./ViewerTools";
import PdfViewer from "./PdfViewer";
import { plannerDb, type CachedTeacherResource, type StudentResource, type Subject } from "../data/db";
import { supabase } from "../lib/supabase";
import { prepareAssignedTeacherStudyPacks } from "../lib/cloudSync";
import { readStudyMaterialPreview, type StudyMaterialPreview } from "../lib/studyMaterialPreview";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_BATCH_SIZE = 100 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".pptx", ".ppt", ".docx", ".doc", ".xlsx", ".xls", ".csv", ".jpg", ".jpeg", ".png", ".webp", ".txt", ".rtf"];
type ResourceType = NonNullable<StudentResource["resourceType"]>;
type LearnerStudyPack = {
  id:string; subject_name:string; topic?:string; file_name?:string; status:string;
  content:Record<string,any>; error_message?:string; updated_at:string; source_type:string;
  personal_resource_id?:string; learning_resource_id?:string;
};
type TeacherResource = {
  id: string; title: string; description: string; subject_name: string; topic?: string;
  resource_type?: string; storage_path: string; mime_type: string; file_size: number; created_at: string; updated_at?: string; metadata?: Record<string, any>;
  offlineFile?: Blob; cachedAt?: string;
};
type SubjectTopicGroup<T> = { subject: string; topic: string; items: T[] };
function groupBySubjectAndTopic<T>(items: T[], getSubject: (item: T) => string, getTopic: (item: T) => string | undefined): SubjectTopicGroup<T>[] {
  const groups = new Map<string, SubjectTopicGroup<T>>();
  for (const item of items) {
    const subject = getSubject(item).trim() || "General";
    const topic = getTopic(item)?.trim() || "General materials";
    const key = subject.toLocaleLowerCase() + "\\u0000" + topic.toLocaleLowerCase();
    const existing = groups.get(key);
    if (existing) existing.items.push(item);
    else groups.set(key, { subject, topic, items: [item] });
  }
  return Array.from(groups.values()).sort((a, b) =>
    a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic));
}

type PreviewState = StudyMaterialPreview | { kind: "loading" } | { kind: "pdf" } | { kind: "image" } | { kind: "powerpoint" } | { kind: "word" };
type StorageStatus = { used_bytes: number; quota_bytes: number; reserved_bytes: number; available_bytes: number; used_percent: number };
const resourceTypes: ResourceType[] = ["Study notes", "Revision notes", "Worksheet", "Past paper", "Reference", "Other"];
const PowerPointDocumentViewer = lazy(() => import("./PowerPointDocumentViewer"));
const DocxViewer = lazy(() => import("./DocxViewer"));
const SpreadsheetViewer = lazy(() => import("./SpreadsheetViewer"));

const MIME_EXTENSIONS: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.ms-excel": ".xls",
  "text/csv": ".csv",
  "text/plain": ".txt",
  "application/rtf": ".rtf",
  "text/rtf": ".rtf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};
function extensionOf(name: string, mimeType = "") {
  const match = name.toLowerCase().match(/\.[a-z0-9]{1,8}$/);
  if (match) return match[0];
  const mime = mimeType.split(";")[0].trim().toLowerCase();
  return MIME_EXTENSIONS[mime] || "";
}
function teacherResourceFileName(resource: TeacherResource, blob?: Blob) {
  const title = resource.title?.trim() || "Study material";
  if (extensionOf(title)) return title;
  const metadataName = String(resource.metadata?.original_file_name || resource.metadata?.file_name || resource.metadata?.filename || "").trim();
  const pathName = resource.storage_path.split("/").filter(Boolean).pop() || "";
  const extension = extensionOf(metadataName) || extensionOf(pathName) || extensionOf(title, resource.mime_type || blob?.type || "");
  return extension ? title + extension : title;
}
async function detectFileExtension(file: Blob, name: string, mimeType = ""): Promise<string> {
  const known = extensionOf(name, mimeType || file.type);
  if (known) return known;
  try {
    const bytes = new Uint8Array(await file.slice(0, 128 * 1024).arrayBuffer());
    const ascii = new TextDecoder("latin1").decode(bytes);
    if (ascii.startsWith("%PDF-")) return ".pdf";
    if (bytes[0] === 0x89 && ascii.slice(1, 4) === "PNG") return ".png";
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return ".jpg";
    if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return ".gif";
    if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return ".webp";
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      if (ascii.includes("word/document.xml")) return ".docx";
      if (ascii.includes("ppt/presentation.xml")) return ".pptx";
      if (ascii.includes("xl/workbook.xml")) return ".xlsx";
    }
    if (bytes.length && !bytes.slice(0, Math.min(bytes.length, 4096)).includes(0)) return ".txt";
  } catch {
    // An unreadable signature must not prevent the original from being downloaded.
  }
  return "";
}
function formatSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "File size unavailable";
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
function formatStorage(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  return bytes >= 1024 * 1024 * 1024
    ? (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB"
    : (bytes / (1024 * 1024)).toFixed(0) + " MB";
}
function fileType(name: string, mimeType = "") { return (extensionOf(name, mimeType) || "").replace(".", "").toUpperCase() || "FILE"; }
function formatCategory(value?: string) {
  if (value === "Notes") return "Study notes";
  if (value === "Revision") return "Revision notes";
  return value || "Study notes";
}
function subjectName(resource: StudentResource, subjects: Subject[]) {
  return resource.subjectId == null ? "Personal / unassigned" : subjects.find(subject => subject.id === resource.subjectId)?.name || "Personal / unassigned";
}
function downloadFile(resource: Pick<StudentResource, "file" | "name">) {
  const url = URL.createObjectURL(resource.file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = resource.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

const MIA_ATTACHMENT_LIMIT = 4 * 1024 * 1024;
const MIA_STUDY_PROMPT = "Please turn this material into a clear study guide for my level and curriculum. Explain the key ideas in simple language, highlight important definitions or formulas, include one worked example, then create five practice questions and let me answer them one at a time.";

function canStudyWithMia(name: string, size: number, mimeType = "") {
  const extension = extensionOf(name, mimeType);
  return size > 0 && size <= MIA_ATTACHMENT_LIMIT
    && [".pdf", ".txt", ".md", ".csv", ".json", ".xml", ".html", ".docx", ".pptx", ".xlsx", ".jpg", ".jpeg", ".png", ".webp"].includes(extension);
}

export default function StudentLibrary({ subjects = [], onAskMia, initialSearchTerm = "", subscriptionExpired = false }: { subjects?: Subject[]; onAskMia: (file: File, prompt: string) => void; initialSearchTerm?: string; subscriptionExpired?: boolean }) {
  const [files, setFiles] = useState<StudentResource[]>([]);
  const [teacherFiles, setTeacherFiles] = useState<TeacherResource[]>([]);
  const [teacherOwnerId, setTeacherOwnerId] = useState("");
  const [studyPacks, setStudyPacks] = useState<LearnerStudyPack[]>([]);
  const [studyPacksLoading, setStudyPacksLoading] = useState(true);
  const [selectedStudyPack, setSelectedStudyPack] = useState<LearnerStudyPack | null>(null);
  const [teacherLoading, setTeacherLoading] = useState(true);
  const [teacherBusyId, setTeacherBusyId] = useState("");
  const [teacherDownloadProgress, setTeacherDownloadProgress] = useState<{ resourceId: string; loaded: number; total: number | null; phase: "downloading" | "saving" } | null>(null);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [subjectId, setSubjectId] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>("Study notes");
  const [topic, setTopic] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  useEffect(() => { setSearchTerm(initialSearchTerm); }, [initialSearchTerm]);
  const [filterSubject, setFilterSubject] = useState("All");
  const [filterTopic, setFilterTopic] = useState("All");
  const [filterType, setFilterType] = useState("All");
  const [filterSource, setFilterSource] = useState("All");
  const [viewing, setViewing] = useState<StudentResource | null>(null);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [landscapeFallback, setLandscapeFallback] = useState(false);
  const viewerDialogRef = useRef<HTMLElement | null>(null);
  const teacherDownloadController = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<PreviewState>({ kind: "loading" });
  const [previewImageUrl, setPreviewImageUrl] = useState("");
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [storageLoading, setStorageLoading] = useState(true);
  const [storageError, setStorageError] = useState("");

  async function refresh() {
    try {
      const stored = await plannerDb.resources.orderBy("createdAt").reverse().toArray();
      setFiles(stored);
    } catch {
      setMessage("Your personal library could not be read from this device.");
      setMessageIsError(true);
    }
  }

  async function refreshStorageStatus() {
    if (!supabase) { setStorageLoading(false); return; }
    setStorageLoading(true);
    const { data, error } = await supabase.rpc("get_studyspace_storage_status");
    if (error) {
      setStorageError("Cloud storage usage is unavailable. Sync your account or contact your teacher.");
      setStorageStatus(null);
    } else {
      setStorageError("");
      setStorageStatus(data as StorageStatus);
    }
    setStorageLoading(false);
  }

  async function refreshTeacherFiles() {
    if (!supabase) { setTeacherLoading(false); return; }
    let cachedRows: CachedTeacherResource[] = [];
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      const ownerId = sessionData.session?.user?.id;
      if (sessionError || !ownerId) throw new Error("Sign in again to load your assigned resources.");
      setTeacherOwnerId(ownerId);
      cachedRows = await plannerDb.teacherResources.where("ownerId").equals(ownerId).toArray();
      const cachedByResource = new Map(cachedRows.map(row => [row.resourceId, row]));
      setTeacherFiles(cachedRows.map(row => ({
        id: row.resourceId, title: row.title, description: row.description, subject_name: row.subject_name,
        topic: row.topic, resource_type: row.resource_type, storage_path: row.storage_path,
        mime_type: row.mime_type, file_size: row.file_size, created_at: row.created_at,
        updated_at: row.updated_at, metadata: row.metadata, offlineFile: row.file, cachedAt: row.cachedAt,
      })));
      if (!navigator.onLine) return;
      const { data: assignments, error: assignmentError } = await supabase
        .from("resource_assignments").select("resource_id").eq("learner_id", ownerId);
      if (assignmentError) throw assignmentError;
      const ids = (assignments ?? []).map(row => row.resource_id).filter(Boolean);
      if (!ids.length) {
        await plannerDb.teacherResources.where("ownerId").equals(ownerId).delete();
        setTeacherFiles([]);
        return;
      }
      const { data, error } = await supabase.from("learning_resources")
        .select("id,title,description,subject_name,topic,resource_type,storage_path,mime_type,file_size,created_at,updated_at,metadata")
        .in("id", ids).order("created_at", { ascending: false });
      if (error) throw error;
      const assignedIds = new Set((data ?? []).map(row => String(row.id)));
      const staleCache = cachedRows.filter(row => !assignedIds.has(row.resourceId));
      if (staleCache.length) await plannerDb.teacherResources.bulkDelete(staleCache.map(row => row.id));
      setTeacherFiles((data ?? []).map(row => {
        const cached = cachedByResource.get(String(row.id));
        return { ...(row as TeacherResource), offlineFile: cached?.file, cachedAt: cached?.cachedAt };
      }));
      void prepareAssignedTeacherStudyPacks();
    } catch (reason) {
      if (!cachedRows.length) {
        setMessage(reason instanceof Error ? reason.message : "Teacher resources could not be loaded.");
        setMessageIsError(true);
      }
    } finally { setTeacherLoading(false); }
  }

  async function getTeacherResourceFile(resource: TeacherResource, signal?: AbortSignal, onProgress?: (loaded: number, total: number | null) => void, onSaving?: () => void): Promise<Blob> {
    if (resource.offlineFile && (!navigator.onLine || subscriptionExpired)) return resource.offlineFile;
    if (subscriptionExpired) throw new Error("Your subscription has expired. Renew to download new teacher-assigned materials.");
    if (!navigator.onLine || !supabase) throw new Error("This material has not been saved for offline use yet. Connect to the internet to download it.");
    if (!teacherOwnerId) throw new Error("Your student account could not be confirmed for offline storage.");

    // A short-lived authenticated Storage URL lets us stream real byte progress.
    const bucket = resource.metadata?.storage_bucket || "studyspace-resources";
    const { data: signedData, error: signedError } = await supabase.storage.from(bucket).createSignedUrl(resource.storage_path, 120);
    if (signedError) throw signedError;
    if (!signedData?.signedUrl) throw new Error("A secure download link could not be created. Please try again.");
    const response = await fetch(signedData.signedUrl, { signal });
    if (!response.ok) throw new Error("The material download failed (HTTP " + response.status + ").");
    const headerLength = Number(response.headers.get("content-length") || 0);
    const declaredSize = Number(resource.file_size) || 0;
    const total = headerLength > 0 ? headerLength : declaredSize > 0 ? declaredSize : null;
    const chunks: BlobPart[] = [];
    let loaded = 0;
    if (response.body) {
      const reader = response.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
          chunks.push(value);
          loaded += value.byteLength;
          onProgress?.(loaded, total);
        }
      } catch (reason) {
        try { await reader.cancel(reason); } catch { /* Fetch may already have aborted. */ }
        throw reason;
      }
    } else {
      const fallback = await response.blob();
      chunks.push(fallback);
      loaded = fallback.size;
      onProgress?.(loaded, total || fallback.size);
    }
    if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
    const data = new Blob(chunks, { type: response.headers.get("content-type") || resource.mime_type || "application/octet-stream" });
    if (!data.size) throw new Error("The downloaded file was empty. Please try again.");

    if (navigator.storage?.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        const quota = Number(estimate.quota || 0), usage = Number(estimate.usage || 0);
        if (quota > 0 && usage + data.size > quota * 0.85) throw new Error("There is not enough safe device storage to save this material offline. Free up space and try again.");
      } catch (reason) {
        if (reason instanceof Error && reason.message.includes("not enough safe device storage")) throw reason;
        // Estimates are advisory; IndexedDB remains authoritative.
      }
    }
    if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
    if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
    onSaving?.();
    const cachedAt = new Date().toISOString();
    try {
      await plannerDb.teacherResources.put({
        id: "teacher:" + resource.id, resourceId: resource.id, ownerId: teacherOwnerId,
        title: resource.title, description: resource.description || "", subject_name: resource.subject_name || "General",
        topic: resource.topic, resource_type: resource.resource_type, storage_path: resource.storage_path,
        mime_type: resource.mime_type || data.type || "application/octet-stream", file_size: Number(resource.file_size) || data.size,
        created_at: resource.created_at, updated_at: resource.updated_at, metadata: resource.metadata, file: data, cachedAt,
      });
    } catch (reason) {
      const storageError = reason as { name?: string; message?: string };
      if (storageError?.name === "QuotaExceededError" || /quota|storage.*full|disk.*full/i.test(storageError?.message || "")) {
        throw new Error("This device is running low on browser storage, so the file was not saved offline. Your existing downloads and personal study work have been left untouched. Free up device storage and try again.");
      }
      throw reason;
    }
    setTeacherFiles(current => current.map(item => item.id === resource.id ? { ...item, offlineFile: data, cachedAt } : item));
    window.dispatchEvent(new Event("studyspace-storage-updated"));
    return data;
  }

  async function downloadTeacherResource(resource: TeacherResource) {
    if (teacherBusyId) return;
    if (subscriptionExpired && !resource.offlineFile) {
      setMessage("Your subscription has expired. Renew to download new teacher-assigned files.");
      setMessageIsError(true);
      return;
    }
    const controller = new AbortController();
    teacherDownloadController.current = controller;
    setTeacherBusyId(resource.id);
    setTeacherDownloadProgress({ resourceId: resource.id, loaded: 0, total: Number(resource.file_size) || null, phase: "downloading" });
    setMessage(""); setMessageIsError(false);
    try {
      const data = await getTeacherResourceFile(resource, controller.signal, (loaded, total) => setTeacherDownloadProgress({ resourceId: resource.id, loaded, total, phase: "downloading" }), () => setTeacherDownloadProgress(current => current?.resourceId === resource.id ? { ...current, phase: "saving" } : current));
      downloadFile({ file: data, name: teacherResourceFileName(resource, data) });
      setMessage("Downloaded and saved for offline use: " + resource.title);
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") {
        setMessage("Download cancelled. No incomplete file was saved; your existing downloads and personal study work were kept.");
      } else {
        setMessage(reason instanceof Error ? reason.message : "The file could not be downloaded.");
        setMessageIsError(true);
      }
    } finally {
      if (teacherDownloadController.current === controller) teacherDownloadController.current = null;
      setTeacherDownloadProgress(null); setTeacherBusyId("");
    }
  }

  function cancelTeacherDownload(resourceId: string) {
    if (teacherDownloadProgress?.resourceId === resourceId && teacherDownloadProgress.phase === "downloading") teacherDownloadController.current?.abort();
  }

  async function removeTeacherOfflineCopy(resource: TeacherResource) {
    if (!teacherOwnerId || teacherBusyId) return;
    setTeacherBusyId(resource.id);
    try {
      await plannerDb.teacherResources.delete("teacher:" + resource.id);
      setTeacherFiles(current => current.map(item => item.id === resource.id ? { ...item, offlineFile: undefined, cachedAt: undefined } : item));
      setMessage("The offline copy was removed from this device. The teacher's original is unchanged.");
      setMessageIsError(false);
      window.dispatchEvent(new Event("studyspace-storage-updated"));
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The offline copy could not be removed.");
      setMessageIsError(true);
    } finally {
      setTeacherBusyId("");
    }
  }

    async function refreshStudyPacks() {
    if (!supabase) { setStudyPacksLoading(false); return; }
    try {
      const { data: authState, error: authError } = await supabase.auth.getUser();
      if (authError || !authState.user) { setStudyPacks([]); return; }
      const { data, error } = await supabase.from("learner_study_packs")
        .select("id,subject_name,topic,file_name,status,content,error_message,updated_at,source_type,personal_resource_id,learning_resource_id")
        .eq("learner_id", authState.user.id)
        .neq("status", "superseded")
        .order("updated_at", { ascending: false }).limit(100);
      if (error) throw error;
      setStudyPacks((data ?? []) as LearnerStudyPack[]);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Generated study packs could not be loaded.");
      setMessageIsError(true);
    } finally { setStudyPacksLoading(false); }
  }

  useEffect(() => {
    void refresh();
    void refreshTeacherFiles();
    void refreshStorageStatus();
    void refreshStudyPacks();
    const interval = window.setInterval(() => { void refresh(); void refreshTeacherFiles(); void refreshStorageStatus(); void refreshStudyPacks(); }, 60000);
    const onVisible = () => { if (document.visibilityState === "visible") { void refresh(); void refreshTeacherFiles(); void refreshStorageStatus(); void refreshStudyPacks(); } };
    const onStorageUpdated = () => void refreshStorageStatus();
    window.addEventListener("focus", onVisible);
    window.addEventListener("studyspace-storage-updated", onStorageUpdated);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", onVisible); window.removeEventListener("studyspace-storage-updated", onStorageUpdated); };
  }, []);

  useEffect(() => {
    if (!viewing) { setPreview({ kind: "loading" }); setPreviewImageUrl(""); return; }
    setPreview({ kind: "loading" });
    let active = true;
    let imageUrl = "";
    if (viewing.file.size > MAX_FILE_SIZE) {
      setPreview({
        kind: "unsupported",
        message: "This file is larger than the 25 MB in-app preview limit. Download the original to open it in a compatible app.",
      });
      return () => { active = false; };
    }
    const prepare = async () => {
      const extension = await detectFileExtension(viewing.file, viewing.name, viewing.mimeType || viewing.file.type);
      if (!active) return;
      if (extension === ".pdf") {
        if (active) setPreview({ kind: "pdf" });
      } else if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(extension)) {
        imageUrl = URL.createObjectURL(viewing.file);
        if (active) { setPreviewImageUrl(imageUrl); setPreview({ kind: "image" }); }
      } else if (extension === ".pptx" || extension === ".ppt") {
        // The presentation viewer accepts both Open XML and legacy PowerPoint
        // files. Do not route .ppt into the text-extraction fallback.
        if (active) setPreview({ kind: "powerpoint" });
      } else if (extension === ".docx") {
        if (active) setPreview({ kind: "word" });
      } else {
        const result = await readStudyMaterialPreview(viewing.file, viewing.name, viewing.mimeType || viewing.file.type);
        if (active) setPreview(result);
      }
    };
    void prepare().catch(() => {
      if (active) setPreview({ kind: "unsupported", message: "This file could not be previewed. You can still download the original." });
    });
    return () => {
      active = false;
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [viewing]);

  function unlockPresentationOrientation() {
    try {
      const orientation = window.screen.orientation as ScreenOrientation & { unlock?: () => void };
      orientation.unlock?.();
    } catch {
      // Orientation unlocking is not implemented by every mobile browser.
    }
  }

  function exitPresentationFullscreen() {
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => undefined);
    }
    unlockPresentationOrientation();
    setFullscreenPreview(false);
    setLandscapeFallback(false);
  }

  function closePreview() {
    exitPresentationFullscreen();
    setViewing(null);
  }

  async function togglePresentationFullscreen() {
    if (fullscreenPreview) {
      exitPresentationFullscreen();
      return;
    }

    const target = viewerDialogRef.current;
    let enteredNativeFullscreen = false;
    if (target?.requestFullscreen) {
      try {
        await target.requestFullscreen({ navigationUI: "hide" });
        enteredNativeFullscreen = true;
      } catch {
        // Continue with the in-app full-screen layout when the browser blocks this API.
      }
    }

    setFullscreenPreview(true);
    let orientationLocked = false;
    if (enteredNativeFullscreen) {
      try {
        const orientation = window.screen.orientation as ScreenOrientation & {
          lock?: (value: "landscape") => Promise<void>;
        };
        if (orientation.lock) {
          await orientation.lock("landscape");
          orientationLocked = true;
        }
      } catch {
        // The CSS landscape fallback below is used when the browser denies the orientation lock.
      }
    }

    const isTouchPortrait = window.matchMedia("(pointer: coarse)").matches && window.innerHeight > window.innerWidth;
    setLandscapeFallback(isTouchPortrait && !orientationLocked);
  }

  useEffect(() => {
    if (!viewing) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (fullscreenPreview) exitPresentationFullscreen();
      else closePreview();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [viewing, fullscreenPreview]);

  useEffect(() => {
    const syncFullscreenState = () => {
      if (!document.fullscreenElement && fullscreenPreview) {
        unlockPresentationOrientation();
        setFullscreenPreview(false);
        setLandscapeFallback(false);
      }
    };
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, [fullscreenPreview]);

  useEffect(() => {
    if (!viewing) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [viewing]);

  useEffect(() => {
    if (!fullscreenPreview) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [fullscreenPreview]);

  function queueFiles(incoming: FileList | File[]) {
    const selected = Array.from(incoming);
    if (!selected.length) return;
    const next = [...pendingFiles];
    const skipped: string[] = [];
    let added = 0;
    for (const file of selected) {
      const extension = extensionOf(file.name);
      if (!ALLOWED_EXTENSIONS.includes(extension)) { skipped.push(file.name + " — unsupported format"); continue; }
      if (file.size > MAX_FILE_SIZE) { skipped.push(file.name + " — over the 25 MB per-file limit"); continue; }
      if (next.some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
        skipped.push(file.name + " — already in this upload batch"); continue;
      }
      const total = next.reduce((sum, item) => sum + item.size, 0);
      if (total + file.size > MAX_BATCH_SIZE) { skipped.push(file.name + " — the batch limit is 100 MB"); continue; }
      next.push(file);
      added++;
    }
    setPendingFiles(next);
    setMessageIsError(skipped.length > 0);
    setMessage(skipped.length ? skipped.slice(0, 3).join("; ") + (skipped.length > 3 ? "; and " + (skipped.length - 3) + " more." : ".") : added ? added + " file(s) ready to add." : "");
  }

  function onFileInput(event: ChangeEvent<HTMLInputElement>) {
    queueFiles(event.target.files ?? []);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    queueFiles(event.dataTransfer.files);
  }

  async function savePendingFiles() {
    if (!pendingFiles.length || busy) return;
    setBusy(true);
    setMessage("");
    setMessageIsError(false);
    try {
      const usedIds = new Set(files.map(item => item.id));
      let firstId = Date.now();
      while (pendingFiles.some((_, index) => usedIds.has(firstId + index))) firstId++;
      const createdAt = new Date().toISOString();
      const records: StudentResource[] = pendingFiles.map((file, index) => ({
        id: firstId + index,
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
        file,
        createdAt,
        subjectId: subjectId ? Number(subjectId) : undefined,
        resourceType,
        topic: topic.trim() || undefined,
      }));
      await plannerDb.resources.bulkAdd(records);
      await refresh();
      setPendingFiles([]);
      setMessage(records.length + " material(s) saved. They will sync privately to your StudySpace account when you are online.");
    } catch {
      setMessage("The upload batch could not be saved. Check available device storage and try a smaller batch.");
      setMessageIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function studyTeacherFileWithMia(resource: TeacherResource) {
    if (subscriptionExpired) { setMessage("Your subscription has expired. Renew to download or open new teacher-assigned files; materials already saved in your personal library remain available."); setMessageIsError(true); return; }
    if (!supabase || !navigator.onLine || teacherBusyId) { setMessage("MIΛ needs an internet connection to work with this material."); setMessageIsError(true); return; }
    setTeacherBusyId(resource.id);
    setMessage("");
    setMessageIsError(false);
    try {
      const data = await getTeacherResourceFile(resource);
      const file = new File([data], resource.title, { type: resource.mime_type || data.type || "application/octet-stream" });
      onAskMia(file, MIA_STUDY_PROMPT);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "This material could not be attached to MIΛ.");
      setMessageIsError(true);
    } finally { setTeacherBusyId(""); }
  }

  async function viewTeacherFile(resource: TeacherResource) {
    if (subscriptionExpired && !resource.offlineFile) { setMessage("Your subscription has expired. Only teacher materials saved on this device before expiry can be opened."); setMessageIsError(true); return; }
    if (teacherBusyId) return;
    setTeacherBusyId(resource.id);
    setMessage("");
    try {
      const data = await getTeacherResourceFile(resource);
      setViewing({
        id: Date.now(), cloudId: "teacher:" + resource.id, name: teacherResourceFileName(resource, data),
        mimeType: resource.mime_type || data.type || "application/octet-stream",
        size: data.size, file: data, createdAt: resource.created_at,
        resourceType: "Other", topic: resource.topic || "",
      });
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "The teacher's file could not be opened.");
      setMessageIsError(true);
    } finally { setTeacherBusyId(""); }
  }

    async function removeFile(resource: StudentResource) {
    if (!window.confirm("Remove " + resource.name + " from your personal library? It will also be removed from your synced personal library.")) return;
    try {
      await plannerDb.resources.delete(resource.id);
      await refresh();
      setMessage("The material was removed from your personal library.");
      setMessageIsError(false);
    } catch {
      setMessage("The material could not be removed. Try again.");
      setMessageIsError(true);
    }
  }

  const subjectsForFilter = Array.from(new Set([
    ...subjects.map(item => item.name),
    ...teacherFiles.map(item => item.subject_name || "General"),
    ...studyPacks.map(item => item.subject_name || "General"),
  ])).filter(Boolean).sort((a,b)=>a.localeCompare(b));

  const topicsForFilter = Array.from(new Set([
    ...teacherFiles.map(item => item.topic || ""),
    ...files.map(item => item.topic || ""),
    ...studyPacks.map(item => item.topic || ""),
  ])).map(value => value.trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b));
  const matchesFilters = (name: string, subject: string, category: string, topicValue = "") => {
    const search = searchTerm.trim().toLocaleLowerCase();
    const matchesSearch = !search || [name, subject, category, topicValue].some(value => value.toLocaleLowerCase().includes(search));
    return matchesSearch && (filterSubject === "All" || subject === filterSubject)
      && (filterTopic === "All" || topicValue.trim() === filterTopic)
      && (filterType === "All" || fileType(name) === filterType);
  };
  const visibleTeacherFiles = filterSource === "Personal" ? [] : teacherFiles.filter(item =>
    matchesFilters(item.title, item.subject_name || "General", item.resource_type || "Other", item.topic || ""));
  const visibleStudyPacks = studyPacks.filter(pack =>
    (filterSource === "All" || (filterSource === "Personal" && pack.source_type === "uploaded_resource") || (filterSource === "Teacher" && pack.source_type === "teacher_resource"))
    && matchesFilters(pack.content?.title || pack.subject_name + " study pack", pack.subject_name || "General", "Study pack", pack.topic || ""));
  const visiblePersonalFiles = filterSource === "Teacher" ? [] : files.filter(item =>
    matchesFilters(item.name, subjectName(item, subjects), item.resourceType || "Study notes", item.topic || ""));
  const teacherGroups = groupBySubjectAndTopic(visibleTeacherFiles, item => item.subject_name || "General", item => item.topic);
  const studyPackGroups = groupBySubjectAndTopic(visibleStudyPacks, item => item.subject_name || "General", item => item.topic);
  const personalGroups = groupBySubjectAndTopic(visiblePersonalFiles, item => subjectName(item, subjects), item => item.topic);

  function downloadResource(resource: StudentResource) { downloadFile(resource); }

  return (
    <section className="library-page">
      <section className="library-hero">
        <div className="library-hero-copy">
          <span className="library-hero-kicker"><BookOpen size={13}/> YOUR STUDY MATERIALS</span>
          <h2>Everything you need to learn, in one place.</h2>
          <p>Keep teacher-assigned resources and your own school files together. Study Space turns readable uploads into summaries, key terms, flashcards, worked examples and practice questions.</p>
          <div className="library-hero-stats">
            <span><strong>{teacherFiles.length}</strong> teacher resources</span>
            <span><strong>{files.length}</strong> personal materials</span>
            <span><strong>{studyPacks.filter(pack=>pack.status==="ready").length}</strong> generated study packs</span>
            <span><ShieldCheck size={12}/> Private to your account</span>
          </div>
        </div>
        <div className="library-hero-art" aria-hidden="true"><div className="library-hero-art-mark"><BookOpen size={34}/></div><strong>YOUR LIBRARY</strong><small>Organised. Private. Ready.</small></div>
      </section>

      <section className="glass-panel library-storage-card" aria-label="Personal cloud storage">
        <div className="library-storage-heading">
          <div><span className="eyebrow">YOUR PERSONAL STORAGE</span><h3>Cloud storage allowance</h3><p>Personal study files sync privately to your StudySpace account. Teacher-assigned materials use the shared school library and do not reduce this allowance.</p></div>
          <div className="library-storage-total"><strong>{storageLoading ? "…" : storageStatus ? formatStorage(storageStatus.used_bytes) : "—"}</strong><span>USED</span></div>
        </div>
        {storageStatus ? <>
          <div className="library-storage-track" role="progressbar" aria-label="Personal cloud storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,storageStatus.used_percent)}><span style={{width:Math.min(100,Math.max(0,storageStatus.used_percent))+"%"}}/></div>
          <div className="library-storage-meta"><strong>{formatStorage(storageStatus.used_bytes + storageStatus.reserved_bytes)} of {formatStorage(storageStatus.quota_bytes)} used</strong><span>{formatStorage(storageStatus.available_bytes)} available</span></div>
        </> : <p className="library-storage-error">{storageError || "Checking your cloud storage…"}</p>}
        {files.some(file=>!file.cloudId)&&<small className="library-storage-pending">{files.filter(file=>!file.cloudId).length} personal file(s) are saved on this device and waiting to sync.</small>}
      </section>

      <section className="glass-panel library-upload-panel">
        <div className="library-section-heading">
          <div><h3>Add your study materials</h3><p>Choose files or drag them into the upload area. Add several at once and organise the whole batch together.</p></div>
          <Upload size={20}/>
        </div>
        <div className={"library-dropzone" + (dragging ? " is-dragging" : "")}
          onDragEnter={event=>{event.preventDefault();setDragging(true);}}
          onDragOver={event=>{event.preventDefault();setDragging(true);}}
          onDragLeave={()=>setDragging(false)}
          onDrop={onDrop}>
          <FolderOpen size={27}/>
          <strong>Drop your files here</strong>
          <p>PDF, PowerPoint, Word, Excel, CSV, images and text files. Up to 25 MB per file and 100 MB per upload batch.</p>
          <label className="primary-button library-browse"><Plus size={15}/> Browse files<input type="file" multiple accept={ALLOWED_EXTENSIONS.join(",")} onChange={onFileInput}/></label>
          <div className="library-format-list">{["PDF","PPTX","PPT","DOCX","DOC","XLSX","XLS","CSV","JPG","PNG","WEBP","TXT","RTF"].map(format=><span key={format}>{format}</span>)}</div>
        </div>
        <div className="library-upload-meta">
          <label>Subject
            <select value={subjectId} onChange={event=>setSubjectId(event.target.value)}>
              <option value="">Personal / unassigned</option>
              {subjects.map(subject=><option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </select>
          </label>
          <label>Material type
            <select value={resourceType} onChange={event=>setResourceType(event.target.value as ResourceType)}>
              {resourceTypes.map(type=><option key={type}>{type}</option>)}
            </select>
          </label>
          <label>Topic or chapter (optional)
            <input value={topic} onChange={event=>setTopic(event.target.value)} maxLength={120} placeholder="e.g. Algebra, photosynthesis"/>
          </label>
        </div>
        {pendingFiles.length>0&&<div className="library-queue">
          <div className="library-queue-head"><strong>Upload batch · {pendingFiles.length} file(s)</strong><span>{formatSize(pendingFiles.reduce((sum,file)=>sum+file.size,0))} selected</span></div>
          <div className="library-queue-list">{pendingFiles.map((file,index)=><div className="library-queue-item" key={file.name+"-"+file.size+"-"+file.lastModified}>
            <FileText size={15}/><span>{file.name}</span><small>{formatSize(file.size)}</small>
            <button type="button" aria-label={"Remove "+file.name+" from upload batch"} onClick={()=>setPendingFiles(current=>current.filter((_,i)=>i!==index))}><X size={14}/></button>
          </div>)}</div>
          <div className="library-upload-actions">
            <span>All selected files will use the subject and material type chosen above.</span>
            <button type="button" className="primary-button" onClick={()=>void savePendingFiles()} disabled={busy}>{busy?"Saving materials…":"Save " + pendingFiles.length + " material(s)"}</button>
          </div>
        </div>}
      </section>

      <div className="library-privacy"><ShieldCheck size={15}/><span>Your personal materials are saved on this device and synchronise privately to your StudySpace account when online. The offline copy lets you keep working without a connection.</span></div>
      <div className="library-privacy"><BookOpen size={15}/><span>Teacher-assigned materials appear below. Only resources assigned to your signed-in student account can be opened.</span></div>
      {message&&<p className={"library-message"+(messageIsError?" is-error":"")} role={messageIsError?"alert":"status"}>{message}</p>}

      <section className="glass-panel library-list">
        <div className="library-section-heading"><div><h3>Find a material</h3><p>Search by title, subject or file format. Filters update immediately.</p></div><Search size={19}/></div>
        <div className="library-toolbar">
          <label className="library-search"><Search size={15}/><input value={searchTerm} onChange={event=>setSearchTerm(event.target.value)} placeholder="Search materials…"/></label>
          <select aria-label="Filter by source" value={filterSource} onChange={event=>setFilterSource(event.target.value)}><option>All</option><option>Teacher</option><option>Personal</option></select>
          <select aria-label="Filter by subject" value={filterSubject} onChange={event=>setFilterSubject(event.target.value)}><option>All</option>{subjectsForFilter.map(subject=><option key={subject}>{subject}</option>)}</select>
          <select aria-label="Filter by topic or chapter" value={filterTopic} onChange={event=>setFilterTopic(event.target.value)}><option value="All">All topics</option>{topicsForFilter.map(value=><option key={value} value={value}>{value}</option>)}</select>
          <select aria-label="Filter by file format" value={filterType} onChange={event=>setFilterType(event.target.value)}><option>All</option>{["PDF","PPTX","PPT","DOCX","DOC","XLSX","XLS","CSV","JPG","JPEG","PNG","WEBP","TXT","RTF"].map(type=><option key={type}>{type}</option>)}</select>
        </div>
      </section>

      {(filterSource==="All"||filterSource==="Teacher")&&<section className="glass-panel library-list">
        <div className="library-section-heading"><div><h3>From your teacher</h3><p>{visibleTeacherFiles.length} assigned resource(s) shown · opens only for your account</p></div><BookOpen size={19}/></div>
        {teacherLoading?<div className="library-empty"><strong>Loading assigned materials…</strong></div>:visibleTeacherFiles.length?<div className="library-files">{teacherGroups.map(group=><div className="library-subject-topic-group" key={group.subject+"-"+group.topic}><div className="library-subject-topic-heading"><strong>{group.subject}</strong><span>{group.topic}</span><span>{group.items.length} material(s)</span></div>{group.items.map(file=><article className="library-file" key={file.id}>
          <span className="library-file-icon"><FileText size={18}/></span>
          <div className="library-file-copy"><strong>{file.title}</strong><span>{file.subject_name||"General"} · {formatCategory(file.resource_type)} · {fileType(teacherResourceFileName(file, file.offlineFile), file.mime_type)} · {formatSize(Number(file.file_size) || file.offlineFile?.size || 0)}</span>{file.topic&&<span>Topic · {file.topic}</span>}{file.description&&<span>{file.description}</span>}{file.cachedAt&&<span className="library-offline-ready">Saved on this device · available offline</span>}{teacherDownloadProgress?.resourceId===file.id&&<span role="status">{teacherDownloadProgress.phase === "saving" ? "Saving for offline use…" : "Downloading · "+formatSize(teacherDownloadProgress.loaded)+(teacherDownloadProgress.total?" of "+formatSize(teacherDownloadProgress.total):" downloaded")}</span>}</div>
          <div className="library-file-actions">
            {teacherDownloadProgress?.resourceId === file.id && teacherDownloadProgress.phase === "downloading" ? <button type="button" className="icon-button" aria-label={"Cancel download of "+file.title} title="Cancel download" onClick={()=>cancelTeacherDownload(file.id)}><X size={15}/></button> : <button type="button" className="icon-button" aria-label={"Download "+file.title} title="Save offline and download original file" disabled={(!file.offlineFile&&subscriptionExpired)||!!teacherBusyId} onClick={()=>void downloadTeacherResource(file)}><Download size={15}/></button>}
            {canStudyWithMia(teacherResourceFileName(file, file.offlineFile), Number(file.file_size) || file.offlineFile?.size || 0, file.mime_type)&&<button type="button" className="icon-button" aria-label={"Study "+file.title+" with MIΛ"} title="Study with MIΛ · summarise, explain and practise" disabled={subscriptionExpired||teacherBusyId===file.id} onClick={()=>void studyTeacherFileWithMia(file)}><Brain size={15}/></button>}
            <button type="button" className="icon-button" aria-label={"Preview "+file.title} title="Preview material" disabled={(!file.offlineFile&&subscriptionExpired)||teacherBusyId===file.id} onClick={()=>void viewTeacherFile(file)}><Eye size={15}/></button>
            {file.cachedAt&&<button type="button" className="icon-button" aria-label={"Remove offline copy of "+file.title} title="Remove saved copy from this device" disabled={teacherBusyId===file.id} onClick={()=>void removeTeacherOfflineCopy(file)}><Trash2 size={15}/></button>}
          </div>
        </article>)}</div>)}</div>:<div className="library-empty"><div><BookOpen size={23}/></div><strong>No teacher materials match</strong><p>When your teacher assigns materials, they will appear here. Try changing the filters if you expected to see a file.</p></div>}
      </section>}

      {(filterSource==="All"||filterSource==="Personal"||filterSource==="Teacher")&&<section className="glass-panel library-list study-packs-list">
        <div className="library-section-heading"><div><h3>Study packs prepared from your files</h3><p>Generated privately from your uploaded or teacher-assigned school materials.</p></div><Brain size={19}/></div>
        {studyPacksLoading?<div className="library-empty"><strong>Loading your study packs…</strong></div>:visibleStudyPacks.length?<div className="library-files">{studyPackGroups.map(group=><div className="library-subject-topic-group" key={group.subject+"-"+group.topic}><div className="library-subject-topic-heading"><strong>{group.subject}</strong><span>{group.topic}</span><span>{group.items.length} material(s)</span></div>{group.items.map(pack=><article className="library-file study-pack-row" key={pack.id}>
          <span className="library-file-icon"><BookOpen size={18}/></span>
          <div className="library-file-copy"><strong>{pack.content?.title||pack.subject_name+" study pack"}</strong><span>{pack.subject_name} · {pack.file_name||"School material"}{pack.topic?" · "+pack.topic:""}</span><span>{pack.status==="ready"?"Summary, concepts, flashcards and practice questions are ready.":pack.status==="generating"?"Study Space is preparing this pack.":pack.status==="needs_ocr"?"This file appears scanned; readable text is needed.":pack.status==="failed"?"The pack could not be prepared yet; it will retry on a later sync.":"This file format cannot be converted into a study pack yet."}</span></div>
          <div className="library-file-actions">{pack.status==="ready"?<button type="button" className="secondary-button" onClick={()=>setSelectedStudyPack(pack)}>Open pack</button>:<span className={"library-study-status status-"+pack.status}>{pack.status==="generating"?"Preparing":pack.status==="needs_ocr"?"Needs readable text":pack.status==="failed"?"Retry pending":"Unsupported"}</span>}</div>
        </article>)}</div>)}</div>:<div className="library-empty"><div><Brain size={23}/></div><strong>Your first study pack will appear here</strong><p>Upload your school notes or open an assigned school resource. If a subject has no readable material, Study Space requests a curriculum-based guide for Monitor approval; once approved, the guide appears here automatically.</p></div>}
      </section>}

      {(filterSource==="All"||filterSource==="Personal")&&<section className="glass-panel library-list">
        <div className="library-section-heading"><div><h3>My personal materials</h3><p>{visiblePersonalFiles.length} of {files.length} personal file(s) shown · available offline after sync</p></div><FileText size={19}/></div>
        {visiblePersonalFiles.length?<div className="library-files">{personalGroups.map(group=><div className="library-subject-topic-group" key={group.subject+"-"+group.topic}><div className="library-subject-topic-heading"><strong>{group.subject}</strong><span>{group.topic}</span><span>{group.items.length} material(s)</span></div>{group.items.map(file=><article className="library-file" key={file.id}>
          <span className="library-file-icon">{[".jpg",".jpeg",".png",".webp"].includes(extensionOf(file.name))?<ImageIcon size={18}/>:[".pptx",".ppt"].includes(extensionOf(file.name))?<Presentation size={18}/>:extensionOf(file.name)===".xlsx"||extensionOf(file.name)===".xls"?<FileSpreadsheet size={18}/>:<FileText size={18}/>}</span>
          <div className="library-file-copy"><strong>{file.name}</strong><span>{subjectName(file,subjects)} · {file.resourceType||"Study notes"} · {fileType(file.name)} · {formatSize(file.size)}</span>{file.topic&&<span>{file.topic}</span>}</div>
          <div className="library-file-actions">
            <button type="button" className="icon-button" aria-label={"Download "+file.name} title="Download original file" onClick={()=>downloadResource(file)}><Download size={15}/></button>
            {canStudyWithMia(file.name, file.size)&&<button type="button" className="icon-button" aria-label={"Study "+file.name+" with MIΛ"} title="Study with MIΛ · summarise, explain and practise" onClick={()=>onAskMia(new File([file.file],file.name,{type:file.mimeType||file.file.type||"application/octet-stream"}),MIA_STUDY_PROMPT)}><Brain size={15}/></button>}
            <button type="button" className="icon-button" aria-label={"Preview "+file.name} title="Preview material" onClick={()=>setViewing(file)}><Eye size={15}/></button>
            <button type="button" className="icon-button" aria-label={"Remove "+file.name} title="Remove from personal library" onClick={()=>void removeFile(file)}><Trash2 size={15}/></button>
          </div>
        </article>)}</div>)}</div>:<div className="library-empty"><div><FolderOpen size={23}/></div><strong>Your personal library is ready</strong><p>Save notes, presentations, worksheets, images and spreadsheets here. Choose files above to begin building your own study collection.</p></div>}
      </section>}

      {selectedStudyPack&&<div className="modal-backdrop study-pack-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)setSelectedStudyPack(null);}}>
        <section className="study-pack-viewer" role="dialog" aria-modal="true" aria-label={selectedStudyPack.content?.title||"Study pack"}>
          <header className="study-pack-viewer-header"><div><span>STUDYSPACE STUDY PACK</span><h2>{selectedStudyPack.content?.title||selectedStudyPack.subject_name+" study pack"}</h2><p>{selectedStudyPack.subject_name} · {selectedStudyPack.file_name||"School material"} · {selectedStudyPack.content?.estimated_minutes||30} minute study guide</p></div><button type="button" className="icon-button" aria-label="Close study pack" onClick={()=>setSelectedStudyPack(null)}><X size={18}/></button></header>
          <div className="study-pack-viewer-content">
            <section><h3>Overview</h3><p>{selectedStudyPack.content?.summary}</p></section>
            {Array.isArray(selectedStudyPack.content?.learning_objectives)&&<section><h3>What you should learn</h3><ul>{selectedStudyPack.content.learning_objectives.map((item:string,index:number)=><li key={index}>{item}</li>)}</ul></section>}
            {Array.isArray(selectedStudyPack.content?.key_terms)&&<section><h3>Key terms</h3><dl>{selectedStudyPack.content.key_terms.map((item:any,index:number)=><div key={index}><dt>{item.term}</dt><dd>{item.definition}</dd></div>)}</dl></section>}
            {Array.isArray(selectedStudyPack.content?.concept_sections)&&<section><h3>Learn the concepts</h3>{selectedStudyPack.content.concept_sections.map((item:any,index:number)=><article className="study-pack-concept" key={index}><h4>{item.heading}</h4><p>{item.explanation}</p>{item.example&&<blockquote>{item.example}</blockquote>}</article>)}</section>}
            {Array.isArray(selectedStudyPack.content?.worked_examples)&&selectedStudyPack.content.worked_examples.length>0&&<section><h3>Worked examples</h3>{selectedStudyPack.content.worked_examples.map((item:any,index:number)=><article className="study-pack-example" key={index}><h4>{item.title}</h4><p>{item.problem}</p>{Array.isArray(item.steps)&&<ol>{item.steps.map((step:string,stepIndex:number)=><li key={stepIndex}>{step}</li>)}</ol>}<details><summary>Show final answer</summary><p>{item.answer}</p></details></article>)}</section>}
            {Array.isArray(selectedStudyPack.content?.common_mistakes)&&selectedStudyPack.content.common_mistakes.length>0&&<section><h3>Common mistakes to avoid</h3><ul>{selectedStudyPack.content.common_mistakes.map((item:any,index:number)=><li key={index}><strong>{item.mistake}</strong><p>{item.correction}</p></li>)}</ul></section>}
            {Array.isArray(selectedStudyPack.content?.flashcards)&&<section><h3>Flashcards</h3>{selectedStudyPack.content.flashcards.map((item:any,index:number)=><details className="study-pack-flashcard" key={index}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</section>}
            {Array.isArray(selectedStudyPack.content?.practice_questions)&&<section><h3>Practice questions</h3>{selectedStudyPack.content.practice_questions.map((item:any,index:number)=><article className="study-pack-question" key={index}><strong>{index+1}. {item.prompt}</strong>{Array.isArray(item.options)&&<ol type="A">{item.options.map((option:string,optionIndex:number)=><li key={optionIndex}>{option}</li>)}</ol>}<details><summary>Reveal answer and explanation</summary><p><strong>Answer:</strong> {item.correct_answer}</p><p>{item.explanation}</p></details></article>)}</section>}
          </div>
        </section>
      </div>}

      {viewing&&createPortal(<div className={"modal-backdrop library-viewer-backdrop" + (fullscreenPreview ? " is-fullscreen" : "")} onMouseDown={event=>{if(event.target===event.currentTarget)closePreview();}}>
        <section ref={viewerDialogRef} className={"library-viewer" + (fullscreenPreview ? " is-fullscreen" : "") + (landscapeFallback ? " is-landscape-fallback" : "")} role="dialog" aria-modal="true" aria-label={"Previewing "+viewing.name}>
          <header className="library-viewer-header"><div><span>STUDYSPACE MATERIAL PREVIEW</span><strong>{viewing.name}</strong></div>
            <div className="library-viewer-header-actions">{preview.kind!=="loading"&&preview.kind!=="unsupported"&&<button type="button" className="secondary-button library-fullscreen-toggle" aria-pressed={fullscreenPreview} onClick={()=>void togglePresentationFullscreen()} aria-label={fullscreenPreview?"Exit landscape full screen":"Open landscape full screen"}>{fullscreenPreview?<Minimize2 size={15}/>:<Maximize2 size={15}/>}<span>{fullscreenPreview?"Exit full screen":"Landscape · Full screen"}</span></button>}{preview.kind==="powerpoint"&&canStudyWithMia(viewing.name,viewing.file.size)&&<button type="button" className="icon-button" aria-label="Ask MIΛ about this presentation" title="Ask MIΛ about these slides" onClick={()=>onAskMia(new File([viewing.file],viewing.name,{type:viewing.file.type||"application/vnd.openxmlformats-officedocument.presentationml.presentation"}),"Please guide me through this presentation slide by slide. Explain the main idea, unpack any diagrams and images, define unfamiliar terms, connect ideas to my level and curriculum, and pause for a short question after each important section. Do not skip slide visuals.")}><Brain size={16}/></button>}<button type="button" className="icon-button" aria-label="Download original file" title="Download original file" onClick={()=>downloadResource(viewing)}><Download size={16}/></button><button type="button" className="icon-button" aria-label="Close preview" onClick={closePreview}><X size={18}/></button></div>
          </header>
          <div className="library-viewer-content">
            <ViewerTools kind={preview.kind} title={viewing.name} resumeKey={viewing.cloudId ? String(viewing.cloudId) : "personal:"+viewing.name+":"+viewing.createdAt}>
            {preview.kind==="loading"&&<div className="library-empty"><strong>Preparing preview…</strong></div>}
            {preview.kind==="pdf"&&<PdfViewer file={viewing.file} fileName={viewing.name} resourceKey={viewing.cloudId ? viewing.cloudId : "personal:"+viewing.name+":"+viewing.createdAt}/>}
            {preview.kind==="word"&&<Suspense fallback={<div className="library-viewer-unsupported"><strong>Preparing Word document…</strong><p>Rendering page layout, tables and images.</p></div>}><DocxViewer file={viewing.file}/></Suspense>}
            {preview.kind==="workbook"&&<SpreadsheetViewer sheets={preview.sheets}/>}
            {preview.kind==="table"&&<><div className="library-preview-note"><FileSpreadsheet size={14}/><span>CSV preview · showing a sample of the rows. Download the original for the full file.</span></div><div className="library-preview-table-wrap"><table className="library-preview-table"><tbody>{preview.rows.map((row,index)=><tr key={index}>{row.map((cell,cellIndex)=><td key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div></>}
            {preview.kind==="image"&&previewImageUrl&&<img src={previewImageUrl} alt={viewing.name} style={{display:"block",maxWidth:"100%",maxHeight:"100%",margin:"0 auto",objectFit:"contain"}}/>}
            {preview.kind==="powerpoint"&&<Suspense fallback={<div className="library-viewer-unsupported"><strong>Preparing your presentation…</strong><p>The slides are being opened securely in this browser.</p></div>}><PowerPointDocumentViewer key={String(viewing.id)+"-"+viewing.name+"-"+viewing.file.size} file={viewing.file} resourceKey={viewing.cloudId ? String(viewing.cloudId) : "personal:"+viewing.name+":"+viewing.createdAt}/></Suspense>}
            {preview.kind==="text"&&<pre className="library-preview-text">{preview.text||"No readable text was found in this file."}</pre>}
            {preview.kind==="slides"&&<><div className="library-preview-note"><Presentation size={14}/><span>Slide text preview. The original presentation remains available to download; embedded graphics and exact slide layout are not shown in this preview.</span></div><div className="library-preview-slides">{preview.slides.map(slide=><article className="library-preview-slide" key={slide.number}><div className="library-preview-slide-head"><span>SLIDE {String(slide.number).padStart(2,"0")}</span><span>POWERPOINT</span></div><h4>{slide.title}</h4>{slide.body&&<p>{slide.body}</p>}</article>)}</div></>}
            
            {preview.kind==="unsupported"&&<div className="library-empty"><div><AlertCircle size={24}/></div><strong>Preview not available</strong><p>{preview.message}</p><button type="button" className="primary-button" onClick={()=>downloadResource(viewing)}><Download size={15}/> Download original file</button></div>}
            </ViewerTools>
          </div>
          <footer className="library-viewer-footer">Private StudySpace file · Original file download remains available</footer>
        </section>
      </div>, document.body)}
    </section>
  );
}
