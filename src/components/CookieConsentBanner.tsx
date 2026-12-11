import { useEffect, useState } from 'react'
import { Settings2, ShieldCheck } from 'lucide-react'

type Preferences = { necessary: true; analytics: boolean; marketing: boolean; savedAt: string; version: string }
const STORAGE_KEY = 'studyspace-student-cookie-preferences-v1'
const VERSION = '1.0'

function savePreferences(analytics: boolean, marketing: boolean) {
  const value: Preferences = { necessary: true, analytics, marketing, savedAt: new Date().toISOString(), version: VERSION }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)) } catch { /* Keep this session usable if storage is unavailable. */ }
  window.dispatchEvent(new CustomEvent('studyspace:consent-updated', { detail: value }))
  return value
}

export default function CookieConsentBanner() {
  const [choice, setChoice] = useState<Preferences | null>(null)
  const [visible, setVisible] = useState(false)
  const [manage, setManage] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [marketing, setMarketing] = useState(false)

  useEffect(() => {
    const reopen = () => { setManage(true); setVisible(true) }
    window.addEventListener('studyspace:open-cookie-settings', reopen)
    return () => window.removeEventListener('studyspace:open-cookie-settings', reopen)
  }, [])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved) {
        const parsed = JSON.parse(saved) as Preferences
        if (parsed.version === VERSION && parsed.necessary === true) { setChoice(parsed); setAnalytics(Boolean(parsed.analytics)); setMarketing(Boolean(parsed.marketing)); return }
      }
    } catch { /* Show controls if stored consent cannot be read. */ }
    setVisible(true)
  }, [])

  const commit = (allowAnalytics: boolean, allowMarketing: boolean) => {
    setChoice(savePreferences(allowAnalytics, allowMarketing))
    setVisible(false)
    setManage(false)
  }
  if (!visible && !choice) return null
  if (!visible && choice) return <button type="button" className="cookie-settings-reopen" onClick={() => { setAnalytics(choice.analytics); setMarketing(choice.marketing); setManage(true); setVisible(true) }}>Cookie settings</button>

  return <aside className="cookie-consent" aria-label="Cookie and storage choices">
    <div className="cookie-consent-copy">
      <span className="cookie-consent-icon"><ShieldCheck size={19}/></span>
      <div><strong>Your privacy choices</strong><p>Study Space uses essential storage for sign-in, security and app functionality. Optional analytics and marketing storage are off unless you choose to allow them. This choice is separate from any parent or guardian approval. The full privacy and local-storage notice is being prepared for publication.</p><a href="https://mayendzeke.github.io/studyspace-website/#contact" target="_blank" rel="noreferrer">Contact Study Space about privacy</a></div>
    </div>
    {manage && <div className="cookie-preference-panel">
      <label><input type="checkbox" checked readOnly disabled/> <span><b>Essential</b><small>Required for authentication, security and core app features.</small></span></label>
      <label><input type="checkbox" checked={analytics} onChange={e => setAnalytics(e.target.checked)}/> <span><b>Analytics</b><small>Optional measurement to understand product usage. No analytics provider is enabled by this control alone.</small></span></label>
      <label><input type="checkbox" checked={marketing} onChange={e => setMarketing(e.target.checked)}/> <span><b>Marketing</b><small>Optional marketing tags or communications, if introduced and separately configured.</small></span></label>
    </div>}
    <div className="cookie-consent-actions">
      <button type="button" className="cookie-manage-button" onClick={() => setManage(value => !value)}><Settings2 size={15}/>{manage ? 'Hide preferences' : 'Manage preferences'}</button>
      {manage && <button type="button" className="cookie-save-button" onClick={() => commit(analytics, marketing)}>Save choices</button>}
      <button type="button" className="cookie-reject-button" onClick={() => commit(false, false)}>Reject non-essential</button>
      <button type="button" className="cookie-accept-button" onClick={() => commit(true, true)}>Accept all</button>
    </div>
  </aside>
}
