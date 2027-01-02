import { useCallback, useEffect, useRef, useState } from "react";
import { Cloud, ExternalLink, FileDown, FileText, FolderOpen, Link2, LoaderCircle, RefreshCw, ShieldCheck, Trash2, Upload } from "lucide-react";
import { startGoogleDriveConnection } from "../lib/studentGoogleDrive";
import { supabase } from "../lib/supabase";
import "./student-google-drive.css";

type DriveConnection = {
  account_email?: string;
  drive_folder_id?: string;
  connection_status?: "connected" | "reauthorization_required" | "error" | "disconnected";
  last_verified_at?: string | null;
};
type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string | number;
  modifiedTime?: string;
  webViewLink?: string;
};

async function verifiedSession(expectedUserId: string) {
  if (!supabase) throw new Error("Study Space is not connected. Sign in again.");
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const session = sessionData.session;
  if (sessionError || !session) throw new Error("Your Study Space session has expired. Sign in again.");
  const { data: userData, error: userError } = await supabase.auth.getUser(session.access_token);
  if (userError || !userData.user || userData.user.id !== expectedUserId) {
    throw new Error("The signed-in learner account could not be verified. Sign in again.");
  }
  return session;
}
async function invokeDrive<T = any>(expectedUserId: string, body: Record<string, unknown>): Promise<T> {
  const session = await verifiedSession(expectedUserId);
  const { data, error } = await supabase!.functions.invoke("student-google-drive", {
    body,
    headers: { Authorization: "Bearer " + session.access_token },
  });
  if (error) {
    if (error.context instanceof Response) {
      try {
        const detail = await error.context.clone().json() as { error?: unknown };
        if (typeof detail.error === "string") throw new Error(detail.error);
      } catch (reason) {
        if (reason instanceof Error && reason.message && reason.message !== "Unexpected end of JSON input") throw reason;
      }
    }
    throw error;
  }
  if (data?.success === false) throw new Error(typeof data.error === "string" ? data.error : "Google Drive request failed.");
  return data as T;
}
function sizeLabel(value?: string | number) {
  const bytes = Number(value ?? 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  return bytes < 1024 * 1024 ? Math.max(1, Math.round(bytes / 1024)) + " KB" : (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}
function fromBase64(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export default function StudentGoogleDriveStorage({ expectedUserId }: { expectedUserId?: string }) {
  const [connection, setConnection] = useState<DriveConnection | null>(null);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!expectedUserId || !supabase) { setLoading(false); return; }
    try {
      const result = await invokeDrive<{ connection?: DriveConnection; success: boolean }>(expectedUserId, { action: "status" });
      const next = result.connection ?? null;
      setConnection(next);
      if (next?.connection_status === "connected") {
        const fileResult = await invokeDrive<{ files?: DriveFile[] }>(expectedUserId, { action: "files" });
        setFiles(Array.isArray(fileResult.files) ? fileResult.files : []);
      } else {
        setFiles([]);
      }
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Personal Google Drive status could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [expectedUserId]);

  useEffect(() => {
    void refresh();
    const onUpdate = () => void refresh();
    window.addEventListener("studyspace-google-drive-updated", onUpdate);
    const subscription = supabase?.auth.onAuthStateChange(() => { window.setTimeout(() => void refresh(), 0); }).data.subscription;
    return () => {
      window.removeEventListener("studyspace-google-drive-updated", onUpdate);
      subscription?.unsubscribe();
    };
  }, [refresh]);

  async function connect() {
    if (!expectedUserId || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await startGoogleDriveConnection(expectedUserId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google Drive connection could not be started.");
      setBusy(false);
    }
  }

  async function check() {
    if (!expectedUserId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await invokeDrive<{ success: boolean; check?: { message?: string }; folder_url?: string }>(expectedUserId, { action: "check" });
      if (result.success) {
        setNotice("Google Drive access is verified.");
        await refresh();
      } else {
        throw new Error(result.check?.message || "Google Drive access could not be verified. Reconnect the account.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google Drive check failed.");
      await refresh();
    } finally { setBusy(false); }
  }

  async function disconnect() {
    if (!expectedUserId || busy || !window.confirm("Disconnect Google Drive from Study Space? Files in your Google Drive will not be deleted.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await invokeDrive(expectedUserId, { action: "disconnect" });
      setConnection(null); setFiles([]);
      setNotice("Google Drive has been disconnected. Your Drive files remain in your Google account.");
      window.dispatchEvent(new Event("studyspace-google-drive-updated"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google Drive could not be disconnected.");
    } finally { setBusy(false); }
  }

  async function uploadFile(file?: File) {
    if (!file || !expectedUserId || busy) return;
    if (file.size > 8 * 1024 * 1024) {
      setError("Choose a file up to 8 MB for this Drive upload.");
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      await invokeDrive(expectedUserId, {
        action: "upload",
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        contentBase64: toBase64(await file.arrayBuffer()),
      });
      setNotice("File saved to your personal Study Space folder in Google Drive.");
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The file could not be uploaded to Google Drive.");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function downloadFile(file: DriveFile) {
    if (!expectedUserId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await invokeDrive<{ fileName: string; mimeType: string; contentBase64: string }>(expectedUserId, {
        action: "download", fileId: file.id,
      });
      const blob = new Blob([fromBase64(result.contentBase64)], { type: result.mimeType || file.mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.fileName || file.name;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setNotice("Your file download has started.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The file could not be downloaded.");
    } finally { setBusy(false); }
  }

  const connected = connection?.connection_status === "connected";
  const folderUrl = connection?.drive_folder_id
    ? "https://drive.google.com/drive/folders/" + encodeURIComponent(connection.drive_folder_id)
    : "";

  return <section className="student-drive-card" aria-labelledby="student-drive-heading">
    <div className="student-drive-heading">
      <span className="student-drive-icon"><Cloud size={18}/></span>
      <div><h3 id="student-drive-heading">Personal Google Drive</h3><p>Your own Drive folder for Study Space files.</p></div>
      <span className={"student-drive-status " + (connected ? "is-connected" : "")}>{loading ? "Checking" : connected ? "Connected" : "Not connected"}</span>
    </div>
    <p className="student-drive-description">Study Space can save and retrieve files in its own folder in your Google Drive. It cannot browse your entire Drive or access unrelated personal files.</p>
    {connected ? <>
      <div className="student-drive-account"><ShieldCheck size={15}/><span>{connection?.account_email}</span></div>
      <div className="student-drive-actions">
        <a className="secondary-button" href={folderUrl} target="_blank" rel="noreferrer"><FolderOpen size={15}/> Open Drive folder <ExternalLink size={13}/></a>
        <button type="button" className="secondary-button" onClick={() => void check()} disabled={busy}><RefreshCw size={14}/> Verify</button>
        <button type="button" className="secondary-button student-drive-disconnect" onClick={() => void disconnect()} disabled={busy}><Trash2 size={14}/> Disconnect</button>
      </div>
      <div className="student-drive-file-heading"><strong>Your Study Space files</strong><label className="secondary-button student-drive-upload"><Upload size={14}/>{busy ? "Working…" : "Add file"}<input ref={fileInput} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.jpg,.jpeg,.png,.webp" disabled={busy} onChange={event => void uploadFile(event.target.files?.[0])}/></label></div>
      {files.length ? <div className="student-drive-files">{files.map(file => <div className="student-drive-file" key={file.id}><FileText size={15}/><span className="student-drive-file-name" title={file.name}>{file.name}</span><small>{sizeLabel(file.size)}</small><button type="button" className="icon-button" aria-label={"Download " + file.name} title="Download" disabled={busy} onClick={() => void downloadFile(file)}><FileDown size={15}/></button></div>)}</div> : <p className="student-drive-empty">Your Study Space folder is ready. Files you add here will appear in this list.</p>}
    </> : <>
      <button type="button" className="primary-button student-drive-connect" onClick={() => void connect()} disabled={busy || loading}><Link2 size={15}/>{busy ? "Opening Google…" : "Connect Google + Drive"}</button>
    </>}
    {error && <p className="student-drive-message is-error" role="alert">{error}</p>}
    {notice && <p className="student-drive-message" role="status">{notice}</p>}
    {busy && <span className="student-drive-busy"><LoaderCircle size={13}/> Working securely with Google Drive…</span>}
    <p className="student-drive-footnote">Access is limited to files created in the Study Space folder or files you explicitly select for Study Space. Disconnecting removes Study Space's saved access; it does not delete your files.</p>
  </section>;
}
