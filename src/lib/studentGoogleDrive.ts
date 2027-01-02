import { supabase, STUDENT_AUTH_REDIRECT_URL } from "./supabase";

export const STUDENT_GOOGLE_DRIVE_SCOPES = "openid email profile https://www.googleapis.com/auth/drive.file";
const PENDING_KEY = "studyspace-google-drive-oauth-pending";

type PendingDriveLink = { userId: string; createdAt: number };

function clearPending() {
  try { window.sessionStorage.removeItem(PENDING_KEY); } catch { /* Private browsing may block storage. */ }
}

export function getPendingGoogleDriveUserId(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const pending = JSON.parse(raw) as PendingDriveLink;
    if (!pending.userId || Date.now() - pending.createdAt > 15 * 60 * 1000) {
      clearPending();
      return null;
    }
    return pending.userId;
  } catch {
    clearPending();
    return null;
  }
}

export async function startGoogleDriveConnection(expectedUserId: string): Promise<void> {
  if (!supabase) throw new Error("Study Space sign-in is unavailable. Refresh the app and sign in again.");
  if (window.location.origin !== new URL(STUDENT_AUTH_REDIRECT_URL).origin) {
    throw new Error("Google Drive connection must be started from the published Study Space Student app.");
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user || data.user.id !== expectedUserId) {
    throw new Error("Your Study Space session could not be verified. Sign in again before connecting Google Drive.");
  }

  const pending: PendingDriveLink = { userId: expectedUserId, createdAt: Date.now() };
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    throw new Error("This browser could not start a secure Google Drive connection. Enable session storage and try again.");
  }

  const googleIdentity = data.user.identities?.find(identity => identity.provider === "google");
  const options = {
    redirectTo: STUDENT_AUTH_REDIRECT_URL,
    scopes: STUDENT_GOOGLE_DRIVE_SCOPES,
    queryParams: {
      access_type: "offline",
      prompt: "consent select_account",
      include_granted_scopes: "true",
      ...(typeof googleIdentity?.identity_data?.email === "string"
        ? { login_hint: googleIdentity.identity_data.email }
        : {}),
    },
  };
  const result = googleIdentity
    ? await supabase.auth.signInWithOAuth({ provider: "google", options })
    : await supabase.auth.linkIdentity({ provider: "google", options });
  if (result.error) {
    clearPending();
    throw result.error;
  }
  if (!result.data?.url) {
    clearPending();
    throw new Error("Google did not return an authorisation page. Try again.");
  }
  window.location.assign(result.data.url);
}

async function describeFunctionError(reason: unknown, fallback: string): Promise<string> {
  if (reason && typeof reason === "object" && "context" in reason) {
    const context = (reason as { context?: unknown }).context;
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json() as { error?: unknown; message?: unknown };
        if (typeof payload.error === "string") return payload.error;
        if (typeof payload.message === "string") return payload.message;
      } catch { /* Use the SDK error below. */ }
    }
  }
  return reason instanceof Error && reason.message ? reason.message : fallback;
}

export async function completePendingGoogleDriveConnection(expectedUserId: string): Promise<{
  handled: boolean; error?: string; accountEmail?: string; folderUrl?: string;
}> {
  const pendingUserId = getPendingGoogleDriveUserId();
  if (!pendingUserId) return { handled: false };
  if (!supabase) return { handled: false };
  if (pendingUserId !== expectedUserId) {
    clearPending();
    return { handled: true, error: "The Google connection returned to a different Study Space account. Sign in to the original learner account and connect Drive again." };
  }

  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (sessionError || !session || session.user.id !== expectedUserId) {
      throw new Error("Google returned to Study Space, but the original learner session could not be confirmed. Sign in again and reconnect Drive.");
    }
    const refreshToken = session.provider_refresh_token;
    if (typeof refreshToken !== "string" || refreshToken.length < 20) {
      throw new Error("Google did not return an offline Drive credential. Reconnect and approve the Drive permission when Google asks.");
    }

    const { data, error } = await supabase.functions.invoke("student-google-drive", {
      body: { action: "connect", refreshToken },
      headers: { Authorization: "Bearer " + session.access_token },
    });
    if (error) throw new Error(await describeFunctionError(error, "Study Space could not finish connecting Google Drive."));
    if (!data?.success || !data?.connection?.account_email) {
      throw new Error(typeof data?.error === "string" ? data.error : "Study Space could not verify the Google Drive connection.");
    }
    clearPending();
    window.dispatchEvent(new Event("studyspace-google-drive-updated"));
    return {
      handled: true,
      accountEmail: data.connection.account_email,
      folderUrl: typeof data.folder_url === "string" ? data.folder_url : undefined,
    };
  } catch (reason) {
    clearPending();
    window.dispatchEvent(new Event("studyspace-google-drive-updated"));
    return {
      handled: true,
      error: await describeFunctionError(reason, "Google Drive could not be connected. Try again from Settings → Account security."),
    };
  }
}
