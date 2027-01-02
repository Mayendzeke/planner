import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const APP_ORIGIN = Deno.env.get("APP_ORIGIN") ?? "https://mayendzeke.github.io";
const headers = {
  "Access-Control-Allow-Origin": APP_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });

function namedKey(variable: string): string {
  const raw = Deno.env.get(variable) ?? "";
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.default === "string" ? parsed.default : raw;
  } catch { return raw; }
}
function publishableKey() {
  return namedKey("SUPABASE_PUBLISHABLE_KEYS") || Deno.env.get("SUPABASE_ANON_KEY") || "";
}
function serviceKey() {
  return namedKey("SUPABASE_SECRET_KEYS") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
}
function adminClient() {
  const url = Deno.env.get("SUPABASE_URL")!;
  return createClient(url, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}
function safeName(value: string): string {
  return Array.from(value, character => { const code = character.charCodeAt(0); return character === "/" || character === String.fromCharCode(92) || code < 32 ? "_" : character; }).join("").trim().slice(0, 160);
}
function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
  }
  return btoa(binary);
}
async function authenticate(request: Request) {
  const authorization = request.headers.get("Authorization") ?? "";
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1]?.trim() ?? "";
  if (!token) throw new Response(JSON.stringify({ error: "Sign in is required." }), { status: 401, headers });
  const url = Deno.env.get("SUPABASE_URL");
  const key = publishableKey();
  if (!url || !key || !serviceKey()) throw new Error("The Study Space storage service is not configured.");
  const auth = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) throw new Response(JSON.stringify({ error: "Your Study Space session is invalid. Sign in again." }), { status: 401, headers });
  const admin = adminClient();
  const { data: profile, error: profileError } = await admin.from("profiles")
    .select("id,role,account_status")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError) throw new Error("Your learner account could not be verified.");
  if (!profile || profile.role !== "learner" || profile.account_status !== "active") {
    throw new Response(JSON.stringify({ error: "An active learner account is required to use personal Google Drive storage." }), { status: 403, headers });
  }
  return { user: data.user, learnerId: data.user.id, admin };
}
function linkedGoogleIdentity(user: any) {
  return Array.isArray(user.identities)
    ? user.identities.find((identity: any) => identity.provider === "google") ?? null
    : null;
}
async function refreshGoogleToken(refreshToken: string) {
  const clientId = Deno.env.get("GOOGLE_DRIVE_CLIENT_ID") ?? "";
  const clientSecret = Deno.env.get("GOOGLE_DRIVE_CLIENT_SECRET") ?? "";
  if (!clientId || !clientSecret) throw new Error("Google Drive OAuth credentials are missing from the server configuration.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || typeof payload.access_token !== "string") {
    const invalidGrant = payload.error === "invalid_grant";
    const invalidClient = payload.error === "invalid_client";
    throw new Error(invalidGrant
      ? "Google requires you to reconnect Drive access."
      : invalidClient
        ? "The Google Drive OAuth client configuration does not match the Google account connection."
        : "Google could not refresh the Drive access token.");
  }
  return { accessToken: payload.access_token as string, expiresIn: Number(payload.expires_in ?? 3600) };
}
async function tokenDetails(accessToken: string) {
  const url = new URL("https://oauth2.googleapis.com/tokeninfo");
  url.searchParams.set("access_token", accessToken);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Google could not verify the granted Drive permissions.");
  const scopes = String(payload.scope ?? "").split(" ").filter(Boolean);
  if (!scopes.includes(DRIVE_SCOPE)) throw new Error("Google did not grant the required Drive file permission. Reconnect and approve the requested Drive access.");
  const expectedAudience = Deno.env.get("GOOGLE_DRIVE_CLIENT_ID") ?? "";
  if (expectedAudience && payload.aud && payload.aud !== expectedAudience) {
    throw new Error("The Google sign-in and Drive OAuth clients do not match. The storage connection was not saved.");
  }
  return scopes;
}
async function googleUserInfo(accessToken: string) {
  const response = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: "Bearer " + accessToken, Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  const user = await response.json().catch(() => ({}));
  if (!response.ok || typeof user.sub !== "string" || typeof user.email !== "string" || user.email_verified !== true) {
    throw new Error("Google could not verify the account linked to this learner.");
  }
  return user as { sub: string; email: string; email_verified: boolean };
}
async function driveJson(accessToken: string, url: URL, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: "Bearer " + accessToken, Accept: "application/json", ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(25000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("Google Drive rejected the request (HTTP " + response.status + ").");
  return payload;
}
async function connectionRow(admin: any, learnerId: string) {
  const { data, error } = await admin.from("student_google_drive_connections")
    .select("learner_id,account_email,drive_folder_id,granted_scopes,connection_status,connected_at,last_verified_at,last_error_code")
    .eq("learner_id", learnerId).maybeSingle();
  if (error) throw new Error("Personal Drive connection status could not be loaded.");
  return data;
}
async function requireDriveAccess(admin: any, learnerId: string) {
  const { data: refreshToken, error } = await admin.rpc("student_get_google_drive_refresh_token", { p_learner_id: learnerId });
  if (error || typeof refreshToken !== "string" || refreshToken.length < 20) {
    throw new Error("Your secure Google Drive connection is unavailable. Reconnect Google Drive.");
  }
  const refreshed = await refreshGoogleToken(refreshToken);
  const scopes = await tokenDetails(refreshed.accessToken);
  const row = await connectionRow(admin, learnerId);
  if (!row?.drive_folder_id) throw new Error("Your personal Study Space Drive folder is not registered. Reconnect Google Drive.");
  return { accessToken: refreshed.accessToken, row, scopes };
}
async function connect(body: Record<string, unknown>, ctx: Awaited<ReturnType<typeof authenticate>>) {
  const refreshToken = typeof body.refreshToken === "string" ? body.refreshToken : "";
  if (refreshToken.length < 20 || refreshToken.length > 4096) {
    return json(400, { error: "Google did not return a secure offline Drive credential. Reconnect and approve the Drive permission." });
  }
  const googleIdentity = linkedGoogleIdentity(ctx.user);
  if (!googleIdentity) return json(403, { error: "Link your Google identity to this Study Space account before connecting Drive." });

  const refreshed = await refreshGoogleToken(refreshToken);
  const scopes = await tokenDetails(refreshed.accessToken);
  const identity = await googleUserInfo(refreshed.accessToken);
  const identityData = googleIdentity.identity_data && typeof googleIdentity.identity_data === "object" ? googleIdentity.identity_data : {};
  const linkedEmail = String(identityData.email ?? googleIdentity.email ?? "").trim().toLowerCase();
  if (!linkedEmail || linkedEmail !== identity.email.trim().toLowerCase()) {
    throw new Error("The Google Drive account does not match the Google identity linked to this Study Space learner account.");
  }
  const linkedSubject = typeof identityData.sub === "string" ? identityData.sub : "";
  if (linkedSubject && linkedSubject !== identity.sub) {
    throw new Error("The Google Drive account does not match the linked Google identity.");
  }

  const existing = await connectionRow(ctx.admin, ctx.learnerId);
  let folder: any = null;
  if (existing?.drive_folder_id) {
    const folderUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(existing.drive_folder_id));
    folderUrl.searchParams.set("fields", "id,name,mimeType,trashed");
    folder = await driveJson(refreshed.accessToken, folderUrl);
    if (folder.trashed === true || folder.mimeType !== FOLDER_MIME || folder.name !== "Study Space") folder = null;
  }
  if (!folder?.id) {
    const createUrl = new URL("https://www.googleapis.com/drive/v3/files");
    createUrl.searchParams.set("fields", "id,name,mimeType,webViewLink");
    folder = await driveJson(refreshed.accessToken, createUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Study Space", mimeType: FOLDER_MIME }),
    });
  }
  if (!folder?.id || folder.mimeType !== FOLDER_MIME) throw new Error("Google Drive did not create the private Study Space folder.");

  const { error: storeError } = await ctx.admin.rpc("student_store_google_drive_connection", {
    p_learner_id: ctx.learnerId,
    p_refresh_token: refreshToken,
    p_account_email: identity.email,
    p_provider_subject: identity.sub,
    p_drive_folder_id: folder.id,
    p_granted_scopes: scopes,
  });
  if (storeError) {
    console.error("[student-google-drive] Secure learner credential storage failed:", storeError.message);
    throw new Error("Google Drive connected, but Study Space could not securely save the connection. No files have been uploaded.");
  }
  const saved = await connectionRow(ctx.admin, ctx.learnerId);
  return json(200, {
    success: true,
    connection: saved,
    folder_url: folder.webViewLink ?? "https://drive.google.com/drive/folders/" + encodeURIComponent(folder.id),
  });
}
async function status(ctx: Awaited<ReturnType<typeof authenticate>>) {
  const connection = await connectionRow(ctx.admin, ctx.learnerId);
  return json(200, { success: true, connection: connection ?? { connection_status: "disconnected" } });
}
async function check(ctx: Awaited<ReturnType<typeof authenticate>>) {
  try {
    const { accessToken, row, scopes } = await requireDriveAccess(ctx.admin, ctx.learnerId);
    const folderUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(row.drive_folder_id));
    folderUrl.searchParams.set("fields", "id,name,mimeType,trashed,webViewLink");
    const folder = await driveJson(accessToken, folderUrl);
    if (folder.trashed === true || folder.mimeType !== FOLDER_MIME || folder.name !== "Study Space") {
      throw new Error("The Study Space folder could not be found in this Google Drive account.");
    }
    const checkedAt = new Date().toISOString();
    const { error } = await ctx.admin.from("student_google_drive_connections").update({
      connection_status: "connected", granted_scopes: scopes, last_verified_at: checkedAt,
      last_error_code: null, updated_at: checkedAt,
    }).eq("learner_id", ctx.learnerId);
    if (error) throw new Error("Google Drive responded, but the verified connection status could not be saved.");
    return json(200, { success: true, connection: { ...row, connection_status: "connected", last_verified_at: checkedAt }, folder_url: folder.webViewLink ?? "https://drive.google.com/drive/folders/" + encodeURIComponent(row.drive_folder_id) });
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "Google Drive could not be verified.";
    const status = /reconnect|credential|token|permission/i.test(message) ? "reauthorization_required" : "error";
    await ctx.admin.from("student_google_drive_connections").update({
      connection_status: status, last_error_code: status === "reauthorization_required" ? "GOOGLE_REAUTH_REQUIRED" : "DRIVE_CHECK_FAILED",
      updated_at: new Date().toISOString(),
    }).eq("learner_id", ctx.learnerId);
    return json(200, { success: false, error: message, check: { ok: false, message } });
  }
}
async function disconnect(ctx: Awaited<ReturnType<typeof authenticate>>) {
  const { data: refreshToken } = await ctx.admin.rpc("student_get_google_drive_refresh_token", { p_learner_id: ctx.learnerId });
  if (typeof refreshToken === "string" && refreshToken.length > 20) {
    try {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: refreshToken }),
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      // The local credential is still removed below; a future reauthorization is required.
    }
  }
  const { error } = await ctx.admin.rpc("student_delete_google_drive_connection", { p_learner_id: ctx.learnerId });
  if (error) throw new Error("Google Drive access could not be removed from Study Space.");
  return json(200, { success: true, message: "Google Drive access was disconnected. Files in your Google Drive were not deleted." });
}
async function listFiles(ctx: Awaited<ReturnType<typeof authenticate>>) {
  const { accessToken, row } = await requireDriveAccess(ctx.admin, ctx.learnerId);
  const url = new URL("https://www.googleapis.com/drive/v3/files");
  url.searchParams.set("q", "'" + row.drive_folder_id.replace(/'/g, "\\'") + "' in parents and trashed=false");
  url.searchParams.set("pageSize", "100");
  url.searchParams.set("orderBy", "modifiedTime desc");
  url.searchParams.set("fields", "files(id,name,mimeType,size,modifiedTime,webViewLink)");
  const result = await driveJson(accessToken, url);
  return json(200, { success: true, files: Array.isArray(result.files) ? result.files : [] });
}
async function upload(ctx: Awaited<ReturnType<typeof authenticate>>, body: Record<string, unknown>) {
  const fileName = safeName(typeof body.fileName === "string" ? body.fileName : "");
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const contentBase64 = typeof body.contentBase64 === "string" ? body.contentBase64 : "";
  if (!fileName || !ALLOWED_MIME_TYPES.has(mimeType) || !contentBase64 || contentBase64.length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 16) {
    return json(400, { error: "Choose a named file in a supported format, up to 8 MB." });
  }
  let bytes: Uint8Array;
  try {
    const binary = atob(contentBase64);
    bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  } catch { return json(400, { error: "The selected file could not be read." }); }
  if (bytes.length < 1 || bytes.length > MAX_FILE_BYTES) return json(400, { error: "Choose a file between 1 byte and 8 MB." });
  const { accessToken, row } = await requireDriveAccess(ctx.admin, ctx.learnerId);
  const createUrl = new URL("https://www.googleapis.com/drive/v3/files");
  createUrl.searchParams.set("fields", "id,name,mimeType,size,modifiedTime,webViewLink,parents");
  const file = await driveJson(accessToken, createUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: fileName, mimeType, parents: [row.drive_folder_id] }),
  });
  if (!file?.id) throw new Error("Google Drive did not create the file record.");
  try {
    const uploadUrl = new URL("https://www.googleapis.com/upload/drive/v3/files/" + encodeURIComponent(file.id));
    uploadUrl.searchParams.set("uploadType", "media");
    uploadUrl.searchParams.set("fields", "id,name,mimeType,size,modifiedTime,webViewLink,parents");
    const response = await fetch(uploadUrl, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": mimeType, Accept: "application/json" },
      body: (() => {
        const uploadBuffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(uploadBuffer).set(bytes);
        return uploadBuffer;
      })(),
      signal: AbortSignal.timeout(60000),
    });
    const uploaded = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error("Google Drive could not finish uploading the file.");
    return json(200, { success: true, file: uploaded });
  } catch (reason) {
    const deleteUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(file.id));
    try {
      await fetch(deleteUrl, { method: "DELETE", headers: { Authorization: "Bearer " + accessToken }, signal: AbortSignal.timeout(10000) });
    } catch { /* Leave the incomplete file visible to the learner for manual cleanup. */ }
    throw reason;
  }
}
async function download(ctx: Awaited<ReturnType<typeof authenticate>>, body: Record<string, unknown>) {
  const fileId = typeof body.fileId === "string" ? body.fileId.trim() : "";
  if (!/^[A-Za-z0-9_-]{8,256}$/.test(fileId)) return json(400, { error: "Choose a valid Study Space Drive file." });
  const { accessToken, row } = await requireDriveAccess(ctx.admin, ctx.learnerId);
  const metadataUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId));
  metadataUrl.searchParams.set("fields", "id,name,mimeType,size,parents,trashed");
  const metadata = await driveJson(accessToken, metadataUrl);
  if (metadata.trashed === true || !Array.isArray(metadata.parents) || !metadata.parents.includes(row.drive_folder_id)) {
    return json(404, { error: "That file is not in your Study Space Drive folder." });
  }
  const responseUrl = new URL("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(fileId));
  responseUrl.searchParams.set("alt", "media");
  const response = await fetch(responseUrl, {
    headers: { Authorization: "Bearer " + accessToken },
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error("Google Drive could not download the selected file.");
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.length > MAX_FILE_BYTES) return json(413, { error: "This file exceeds the 8 MB in-app download limit. Open it directly in Google Drive." });
  return json(200, {
    success: true,
    fileName: metadata.name,
    mimeType: metadata.mimeType,
    contentBase64: toBase64(buffer),
  });
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  if (request.headers.get("Origin") !== APP_ORIGIN) return json(403, { error: "This application origin is not allowed." });
  try {
    const ctx = await authenticate(request);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return json(400, { error: "Invalid request body." });
    switch (String(body.action ?? "status")) {
      case "connect": return await connect(body, ctx);
      case "status": return await status(ctx);
      case "check": return await check(ctx);
      case "disconnect": return await disconnect(ctx);
      case "files": return await listFiles(ctx);
      case "upload": return await upload(ctx, body);
      case "download": return await download(ctx, body);
      default: return json(400, { error: "Unsupported Google Drive action." });
    }
  } catch (reason) {
    if (reason instanceof Response) return new Response(await reason.text(), { status: reason.status, headers });
    console.error("[student-google-drive] Request failed:", reason instanceof Error ? reason.message : "unknown");
    return json(500, { error: reason instanceof Error ? reason.message : "Google Drive could not complete the request." });
  }
});
