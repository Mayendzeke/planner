import { useEffect, useState, type ReactNode } from "react";
import { LockKeyhole, ShieldCheck, WifiOff } from "lucide-react";
import {
  hasPlatformDeviceUnlock,
  disableOfflineDeviceUnlock,
  isOfflineDeviceUnlockDisabled,
  readOfflineDeviceUnlock,
  registerOfflineDeviceUnlock,
  verifyOfflineDeviceUnlock,
  type StudySpaceOfflineApp,
} from "../lib/offlineDeviceUnlock";
import "./offline-device-lock.css";

type Props = {
  appId: StudySpaceOfflineApp;
  userId: string | null;
  displayName?: string;
  theme?: "dark" | "light";
  children: ReactNode;
};

export function OfflineDeviceLockSetup({
  appId,
  userId,
  displayName = "Study Space user",
  theme = "dark",
}: Omit<Props, "children">) {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(() => Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
  const [disabled, setDisabled] = useState(() => isOfflineDeviceUnlockDisabled(appId, userId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const updateCredential = () => {
      setEnabled(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
      setDisabled(isOfflineDeviceUnlockDisabled(appId, userId));
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("studyspace:offline-device-unlock-updated", updateCredential);
    void hasPlatformDeviceUnlock().then(setAvailable);
    updateCredential();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("studyspace:offline-device-unlock-updated", updateCredential);
    };
  }, [appId, userId]);

  const enable = async () => {
    if (!userId || busy) return;
    if (!navigator.onLine) {
      setError("Reconnect before setting up offline device unlock.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await registerOfflineDeviceUnlock(appId, userId, displayName);
      setEnabled(true);
      setDisabled(false);
      setNotice("Device unlock is enabled for this account on this device. Study Space will ask for the device's own screen lock when it opens offline.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Device unlock could not be enabled.");
    } finally {
      setBusy(false);
    }
  };

  const disable = () => {
    if (!userId || busy || !online) return;
    const confirmed = window.confirm(
      "Turn off offline screen lock for this account on this device? Offline sessions in this browser profile will no longer ask the device to verify you. Anyone with access to this browser profile may be able to open its cached Student workspace. Your Study Space account sign-in and online security will not change."
    );
    if (!confirmed) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      disableOfflineDeviceUnlock(appId, userId);
      setEnabled(false);
      setDisabled(true);
      setNotice("Offline screen lock is off on this device. Cached learning remains subject to your existing offline access rules. You can turn the lock on again while connected.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The offline screen lock could not be turned off.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="offline-device-setup" data-theme={theme} aria-labelledby={appId + "-offline-device-title"}>
      <div className="offline-device-setup-mark"><LockKeyhole size={19}/></div>
      <div className="offline-device-setup-copy">
        <strong id={appId + "-offline-device-title"}>Offline screen lock</strong>
        <p id={appId + "-offline-device-description"}>
          {disabled
            ? "Off on this device. Offline access will not ask for device verification. Anyone with access to this browser profile may open its cached Student workspace."
            : enabled
              ? "On for this device. Offline access will ask for its configured screen-unlock method before opening your cached workspace."
              : !online
                ? "Reconnect first, then turn on device verification here before using the app offline."
                : "Use the screen lock already set on this phone or computer. Study Space never sees or stores your device password, PIN, pattern or biometric."}
        </p>
        <small className="offline-device-setup-security-note">
          This setting affects only the device-unlock prompt. Your Study Space account sign-in, online security and existing offline access limits remain unchanged.
        </small>
        {available === false && !enabled && <small>This browser has not reported a supported built-in device authenticator.</small>}
        {error && <span className="offline-device-error" role="alert">{error}</span>}
        {notice && <span className="offline-device-notice" role="status">{notice}</span>}
      </div>
      <div className="offline-device-setup-action">
        <div className="offline-device-toggle-wrap">
          <span className={"offline-device-toggle-state " + (enabled ? "is-on" : "is-off")}>
            {enabled ? "ON" : "OFF"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Require device screen lock for offline access"
            aria-describedby={appId + "-offline-device-description " + appId + "-offline-device-setting-note"}
            className={"offline-device-switch " + (enabled ? "is-on" : "is-off")}
            onClick={() => enabled ? disable() : void enable()}
            disabled={!online || !userId || busy || (!enabled && available === false)}
          >
            <span className="offline-device-switch-thumb" aria-hidden="true"/>
          </button>
        </div>
        <small id={appId + "-offline-device-setting-note"} className="offline-device-toggle-hint">
          {busy
            ? "Updating this device…"
            : !online
              ? "Reconnect to change this setting."
              : enabled
                ? "Turn off to skip device verification offline."
                : available === false
                  ? "This browser does not report a supported device authenticator."
                  : disabled
                    ? "Turn on to set up device verification again."
                    : "Turn on to protect offline access."}
        </small>
      </div>
    </section>
  );
}

export default function OfflineDeviceLock({
  appId,
  userId,
  displayName = "Study Space user",
  theme = "dark",
  children,
}: Props) {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const [locked, setLocked] = useState(() => typeof navigator !== "undefined" && !navigator.onLine && !isOfflineDeviceUnlockDisabled(appId, userId));
  const [credentialReady, setCredentialReady] = useState(() => Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const refreshCredential = (event?: Event) => {
      if (event instanceof CustomEvent) {
        const detail = event.detail as { appId?: string; userId?: string } | undefined;
        if (detail && (detail.appId !== appId || detail.userId !== userId)) return;
      }
      setCredentialReady(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
      if (!navigator.onLine && isOfflineDeviceUnlockDisabled(appId, userId)) {
        setLocked(false);
        setError("");
      } else if (!navigator.onLine) {
        setLocked(true);
      }
    };
    const handleOffline = () => {
      setOffline(true);
      setLocked(!isOfflineDeviceUnlockDisabled(appId, userId));
      setError("");
    };
    const handleOnline = () => {
      setOffline(false);
      // If offline access was blocked only because no device key existed,
      // allow the now-online, server-verified workspace to reopen for setup.
      if (!credentialReady) setLocked(false);
    };
    const handleVisibility = () => {
      if (!navigator.onLine && !isOfflineDeviceUnlockDisabled(appId, userId) && document.visibilityState === "hidden") {
        setLocked(true);
        setError("");
      }
    };
    const handlePageHide = () => {
      if (!navigator.onLine && !isOfflineDeviceUnlockDisabled(appId, userId)) {
        setLocked(true);
        setError("");
      }
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("studyspace:offline-device-unlock-updated", refreshCredential);
    document.addEventListener("visibilitychange", handleVisibility);
    refreshCredential();
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("studyspace:offline-device-unlock-updated", refreshCredential);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [appId, userId, credentialReady]);

  useEffect(() => {
    setCredentialReady(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
    if (!navigator.onLine) setLocked(!isOfflineDeviceUnlockDisabled(appId, userId));
  }, [appId, userId]);

  const unlock = async () => {
    if (!userId || !credentialReady || busy) return;
    setBusy(true);
    setError("");
    try {
      await verifyOfflineDeviceUnlock(appId, userId);
      setLocked(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The device could not verify your identity.");
    } finally {
      setBusy(false);
    }
  };

  if (!locked) return <>{children}</>;

  const missingIdentity = !userId;
  return (
    <main className="offline-device-lock" data-theme={theme} role="dialog" aria-modal="true" aria-labelledby="offline-device-lock-title">
      <section className="offline-device-lock-card">
        <div className="offline-device-lock-brand">
          <img src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/>
          <span>STUDY SPACE</span>
        </div>
        <div className="offline-device-lock-icon">{offline ? <WifiOff size={25}/> : <LockKeyhole size={25}/>}</div>
        <span className="offline-device-lock-eyebrow">{appId === "student" ? "STUDENT WORKSPACE" : "MONITOR WORKSPACE"}</span>
        {displayName.trim() && <span className="offline-device-lock-account">{displayName.trim()}</span>}
        <h1 id="offline-device-lock-title">
          {missingIdentity ? "Offline access is not verified" : credentialReady ? "Unlock your Study Space" : "Set up offline device unlock"}
        </h1>
        <p>
          {missingIdentity
            ? "This device has no verified account identity for offline access. Reconnect and sign in again."
            : credentialReady
              ? "Study Space is locked while disconnected. Use the screen-unlock method configured on this phone or computer. Your device verifies you locally; Study Space never receives your password, PIN, pattern or biometric."
              : "Offline access has not been protected on this device yet. Reconnect, sign in and enable Offline screen lock in Settings before disconnecting."}
        </p>
        {error && <div className="offline-device-error" role="alert">{error}</div>}
        {credentialReady && <button type="button" className="primary-button offline-device-unlock-button" onClick={() => void unlock()} disabled={busy || !userId}>
          <LockKeyhole size={17}/>{busy ? "Checking device…" : "Unlock with device screen lock"}
        </button>}
        {!credentialReady && <div className="offline-device-lock-help"><ShieldCheck size={16}/><span>For security, the lock can only be registered while you are online and signed in. If this is your first offline visit, reconnect once to enable it.</span></div>}
        <small className="offline-device-lock-footnote">The app stores a public verification key only. The private key and screen-lock secret stay with your device. Device unlock protects the app screen; it is not a substitute for encrypted device storage.</small>
      </section>
    </main>
  );
}
