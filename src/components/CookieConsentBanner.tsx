import { useEffect, useState } from "react";
import { Settings2, ShieldCheck } from "lucide-react";

type Preferences = { necessary: true; analytics: boolean; marketing: boolean; savedAt: string; version: string };
const STORAGE_KEY = "studyspace-student-storage-preferences-v1";
const VERSION = "1.0";

function savePreferences(analytics: boolean, marketing: boolean): Preferences {
  const value: Preferences = { necessary: true, analytics, marketing, savedAt: new Date().toISOString(), version: VERSION };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); } catch { /* App remains usable if storage is unavailable. */ }
  window.dispatchEvent(new CustomEvent("studyspace:storage-preferences-updated", { detail: value }));
  return value;
}

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [manage, setManage] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Preferences | null;
      if (saved?.version === VERSION && saved.necessary === true) {
        setAnalytics(Boolean(saved.analytics));
        setMarketing(Boolean(saved.marketing));
        return;
      }
    } catch { /* Ask again if saved preferences cannot be read. */ }
    setVisible(true);
  }, []);

  const commit = (allowAnalytics: boolean, allowMarketing: boolean) => {
    savePreferences(allowAnalytics, allowMarketing);
    setLeaving(true);
    setManage(false);
    window.setTimeout(() => {
      setVisible(false);
      setLeaving(false);
    }, 320);
  };

  useEffect(() => {
    const reopen = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Preferences | null;
        setAnalytics(Boolean(saved?.analytics));
        setMarketing(Boolean(saved?.marketing));
      } catch {
        setAnalytics(false);
        setMarketing(false);
      }
      setLeaving(false);
      setManage(true);
      setVisible(true);
    };
    window.addEventListener("studyspace:open-privacy-choices", reopen);
    return () => window.removeEventListener("studyspace:open-privacy-choices", reopen);
  }, []);

  if (!visible) return null;

  return <aside className={"cookie-consent" + (leaving ? " is-leaving" : "")} aria-label="Privacy and browser storage choices">
    <div className="cookie-consent-copy">
      <span className="cookie-consent-icon"><ShieldCheck size={19}/></span>
      <div>
        <strong>Your privacy choices</strong>
        <p>Essential storage supports sign-in, security and app functionality. Optional analytics and marketing providers are not currently enabled in this app. Saving a preference records your choice; it does not activate a third-party provider.</p>
        <a className="cookie-consent-policy-link" href="https://mayendzeke.github.io/studyspace-website/#contact" target="_blank" rel="noreferrer">Privacy questions? Contact Study Space. The full privacy and local-storage notice is being prepared.</a>
      </div>
    </div>
    {manage && <div className="cookie-preference-panel">
      <label><input type="checkbox" checked readOnly disabled/><span><b>Essential storage</b><small>Required for authentication, security and core app features.</small></span></label>
      <label><input type="checkbox" checked={analytics} onChange={event => setAnalytics(event.target.checked)}/><span><b>Optional analytics</b><small>Preference only. No analytics provider is currently connected.</small></span></label>
      <label><input type="checkbox" checked={marketing} onChange={event => setMarketing(event.target.checked)}/><span><b>Optional marketing storage</b><small>Preference only. No marketing tags are currently connected.</small></span></label>
    </div>}
    <div className="cookie-consent-actions">
      <button type="button" className="cookie-manage-button" onClick={() => setManage(value => !value)}><Settings2 size={15}/>{manage ? "Hide preferences" : "Manage preferences"}</button>
      {manage && <button type="button" className="cookie-save-button" onClick={() => commit(analytics, marketing)}>Save choices</button>}
      <button type="button" className="cookie-reject-button" onClick={() => commit(false, false)}>Reject non-essential</button>
      <button type="button" className="cookie-accept-button" onClick={() => commit(true, true)}>Accept all</button>
    </div>
  </aside>;
}
