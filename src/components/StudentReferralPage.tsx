import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Clock3, Copy, Gift, RefreshCw, Share2, ShieldCheck, Users, Zap, Crown, X } from "lucide-react";
import ReferralQRCode from "./ReferralQRCode";
import { supabase } from "../lib/supabase";
import "./StudentReferralPage.css";

type Referral = { id: string; status: string; created_at: string; qualified_at: string | null };
type Reward = { id: string; recipient_role: string; reward_type: string; reward_value: number; created_at: string };

function readPendingCode() {
  try {
    const fromStorage = localStorage.getItem("studyspace-pending-referral-code") || "";
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("ref") || params.get("referral") || "";
    const candidate = (fromUrl || fromStorage).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    return /^[A-Z0-9]{10}$/.test(candidate) ? candidate : "";
  } catch { /* Referral entry remains available manually. */ }
  return "";
}

function rewardLabel(reward: Reward) {
  return reward.reward_type === "access_days"
    ? reward.reward_value + " days of complimentary access"
    : reward.reward_value.toLocaleString() + " XP";
}

export default function StudentReferralPage() {
  const [code, setCode] = useState("");
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [codeInput, setCodeInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pendingClaimStarted = useRef(false);

  const stopScanner = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setScannerOpen(false);
  }, []);

  const refresh = useCallback(async (silent = false) => {
    if (!supabase) {
      setError("StudySpace is not connected. Reconnect and try again.");
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("Your student session has expired. Sign in again.");
      const [codeResult, referralResult, rewardResult] = await Promise.all([
        supabase.rpc("get_or_create_studyspace_referral_code"),
        supabase.from("student_referrals").select("id,status,created_at,qualified_at").eq("referrer_id", user.id).order("created_at", { ascending: false }).limit(100),
        supabase.from("student_referral_rewards").select("id,recipient_role,reward_type,reward_value,created_at").eq("learner_id", user.id).order("created_at", { ascending: false }).limit(50),
      ]);
      const failed = codeResult.error || referralResult.error || rewardResult.error;
      if (failed) throw failed;
      setCode(String(codeResult.data || ""));
      setReferrals((referralResult.data || []) as Referral[]);
      setRewards((rewardResult.data || []) as Reward[]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Referral details could not be loaded.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const claimCode = useCallback(async (candidate: string, automatic = false) => {
    if (!supabase || busy) return;
    const normalized = candidate.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    if (!/^[A-Z0-9]{10}$/.test(normalized)) {
      setNotice("Enter a valid 10-character invitation code.");
      return;
    }
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const { data, error: claimError } = await supabase.rpc("claim_studyspace_referral_code", { p_code: normalized });
      if (claimError) throw claimError;
      setNotice(data === "already_claimed"
        ? "A referral has already been linked to this account."
        : automatic
          ? "Your invitation was linked successfully. Your surprise reward will be issued when your academic profile qualifies."
          : "Invitation code accepted. Your surprise reward is issued when your academic profile qualifies.");
      setCodeInput("");
      try { localStorage.removeItem("studyspace-pending-referral-code"); } catch { /* Server has the referral. */ }
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That invitation code could not be claimed.");
    } finally {
      setBusy(false);
    }
  }, [busy, refresh]);

  async function startScanner() {
    const Detector = (window as Window & { BarcodeDetector?: new (options:{formats:string[]}) => { detect(source:CanvasImageSource):Promise<Array<{rawValue:string}>> } }).BarcodeDetector;
    if (!Detector) { setNotice("Camera QR scanning is not supported in this browser. You can still enter the 10-character code manually."); return; }
    if (!navigator.mediaDevices?.getUserMedia) { setError("Camera access is unavailable. Enter the invitation code manually."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      setScannerOpen(true);
      setError("");
      setNotice("Camera ready. Point it at the Study Space invitation QR code.");
    } catch {
      setError("Camera permission was not granted. You can still enter the invitation code manually.");
    }
  }

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    const interval = window.setInterval(syncWhenVisible, 60_000);
    window.addEventListener("focus", syncWhenVisible);
    document.addEventListener("visibilitychange", syncWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncWhenVisible);
      document.removeEventListener("visibilitychange", syncWhenVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (!scannerOpen) return;
    const Detector = (window as Window & { BarcodeDetector?: new (options:{formats:string[]}) => { detect(source:CanvasImageSource):Promise<Array<{rawValue:string}>> } }).BarcodeDetector;
    const video = videoRef.current;
    if (!Detector || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => setError("The camera preview could not start."));
    const detector = new Detector({ formats: ["qr_code"] });
    let frame = 0;
    let stopped = false;
    let detecting = false;
    const scan = async () => {
      if (stopped) return;
      if (!detecting && video.readyState >= 2) {
        detecting = true;
        try {
          const results = await detector.detect(video);
          const raw = results[0]?.rawValue;
          if (raw) {
            let candidate = raw;
            try { const url = new URL(raw); candidate = url.searchParams.get("ref") || url.searchParams.get("referral") || raw; } catch { /* A plain ten-character code is expected. */ }
            candidate = candidate.trim().toUpperCase();
            if (!/^[A-Z0-9]{10}$/.test(candidate)) {
              stopScanner();
              setError("That QR code is not a referral invitation. Award QR codes must be redeemed from your annual awards section.");
              return;
            }
            stopScanner();
            void claimCode(candidate, true);
            return;
          }
        } catch { /* Continue scanning; camera frames can be temporarily unreadable. */ }
        finally { detecting = false; }
      }
      if (!stopped) frame = window.requestAnimationFrame(() => { void scan(); });
    };
    frame = window.requestAnimationFrame(() => { void scan(); });
    return () => { stopped = true; window.cancelAnimationFrame(frame); };
  }, [scannerOpen, claimCode, stopScanner]);

  useEffect(() => () => stopScanner(), [stopScanner]);

  useEffect(() => {
    const pending = readPendingCode();
    if (!pending || pendingClaimStarted.current) return;
    pendingClaimStarted.current = true;
    setCodeInput(pending);
    try {
      localStorage.setItem("studyspace-pending-referral-code", pending);
      const url = new URL(window.location.href);
      url.searchParams.delete("ref");
      url.searchParams.delete("referral");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    } catch { /* The code remains available in the input for manual claiming. */ }
    void claimCode(pending, true);
  }, [claimCode]);

  async function copyText(value: string, success: string) {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else {
        const field = document.createElement("textarea");
        field.value = value;
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copiedText = document.execCommand("copy");
        field.remove();
        if (!copiedText) throw new Error("Clipboard unavailable");
      }
      setNotice(success);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setNotice("Copy is unavailable in this browser. Select and copy the code manually.");
    }
  }

  const shareUrl = code ? (() => {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin);
    url.searchParams.set("ref", code);
    return url.toString();
  })() : "";

  async function shareInvitation() {
    if (!code) return;
    const text = "Join me on Study Space and learn with us. Use my invitation code " + code + ".";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Study Space invitation", text, url: shareUrl });
      } else {
        await copyText(text + " " + shareUrl, "Invitation message copied.");
      }
    } catch (reason) {
      if (reason instanceof Error && reason.name !== "AbortError") setNotice("The invitation could not be shared from this device.");
    }
  }

  const qualified = referrals.filter(item => item.status === "qualified").length;
  const pending = referrals.filter(item => item.status === "pending").length;

  return <div className="student-referral-page">
    <section className="student-referral-hero glass-panel">
      <div className="student-referral-hero-copy">
        <span className="eyebrow"><Gift size={14}/> STUDYSPACE REWARDS</span>
        <h2>Invite a friend. Unlock a surprise.</h2>
        <p>Share your personal code with another learner. When their account is active and their academic profile is complete, the system automatically selects and records a reward for each of you.</p>
        <div className="student-referral-hero-actions">
          <button type="button" className="primary-button" onClick={() => void shareInvitation()} disabled={!code || loading}><Share2 size={15}/> Share invitation</button>
          <button type="button" className="secondary-button" onClick={() => void copyText(shareUrl, "Your invitation link is copied.")} disabled={!code || loading}><Copy size={15}/> Copy invitation link</button>
        </div>
      </div>
      <div className="student-referral-code-card">
        <span>YOUR PERSONAL CODE</span>
        <strong>{loading ? "Loading…" : code || "Unavailable"}</strong>
        <div className="student-referral-qr-card"><ReferralQRCode value={code} size={144}/><small>Scan this code inside Study Space to link your invitation.</small></div>
        <button type="button" className="secondary-button" onClick={() => void copyText(code, "Invitation code copied.")} disabled={!code || loading}><Copy size={14}/>{copied ? "Copied" : "Copy code"}</button>
      </div>
    </section>

    <section className="student-referral-stat-grid" aria-label="Referral totals">
      <article className="glass-panel"><Users size={18}/><span>INVITATIONS</span><strong>{referrals.length}</strong><small>People who used your code</small></article>
      <article className="glass-panel"><Clock3 size={18}/><span>IN PROGRESS</span><strong>{pending}</strong><small>Waiting for profile completion</small></article>
      <article className="glass-panel"><CheckCircle2 size={18}/><span>QUALIFIED</span><strong>{qualified}</strong><small>Successful referrals</small></article>
    </section>

    <section className="glass-panel student-referral-prize-panel">
      <div className="section-heading"><div><h3>Possible surprise rewards</h3><p>Each learner receives an independent, automatic reward draw.</p></div><Gift size={20}/></div>
      <div className="student-referral-prize-grid">
        <article><span><Crown size={19}/></span><strong>30 days</strong><small>Complimentary learning access · 10% chance</small></article>
        <article><span><Zap size={19}/></span><strong>300 XP</strong><small>Bonus experience points · 45% chance</small></article>
        <article><span><Zap size={19}/></span><strong>500 XP</strong><small>Bonus experience points · 30% chance</small></article>
        <article><span><Zap size={19}/></span><strong>1,000 XP</strong><small>Bonus experience points · 15% chance</small></article>
      </div>
      <p className="student-referral-security-note"><ShieldCheck size={14}/> Rewards are selected and issued by the secure StudySpace database. Each referral can qualify only once. Self-referrals and repeat claims are blocked.</p>
    </section>

    <section className="glass-panel student-referral-claim-panel">
      <div className="section-heading"><div><h3>Have an invitation code?</h3><p>Enter a code from another learner. If you opened their invitation link, we will fill it in automatically.</p></div><Users size={20}/></div>
      <div className="student-referral-scan-actions"><button type="button" className="secondary-button" onClick={() => void startScanner()} disabled={busy || scannerOpen}><Camera size={15}/> Scan QR code</button></div>
      {scannerOpen && <div className="student-referral-scanner"><video ref={videoRef} autoPlay playsInline muted/><div><span>Align the QR code within the camera view.</span><button type="button" className="secondary-button" onClick={stopScanner}><X size={14}/> Stop scanner</button></div></div>}
      <form onSubmit={event => { event.preventDefault(); void claimCode(codeInput); }}>
        <label htmlFor="student-referral-code-input">Invitation code</label>
        <div><input id="student-referral-code-input" value={codeInput} onChange={event => setCodeInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} placeholder="Enter 10-character code" maxLength={10} autoComplete="off"/><button type="submit" className="primary-button" disabled={busy || codeInput.length !== 10}>{busy ? "Applying…" : "Apply code"}</button></div>
      </form>
      {notice && <p className="student-referral-notice" role="status">{notice}</p>}
      {error && <p className="student-referral-error" role="alert">{error}</p>}
    </section>

    <section className="glass-panel student-referral-list-panel">
      <div className="section-heading"><div><h3>Your invitation activity</h3><p>Only the status of learners you invited is shown here.</p></div><button type="button" className="secondary-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/>{loading ? "Refreshing…" : "Refresh"}</button></div>
      {referrals.length ? <div className="student-referral-rows">{referrals.map(item => <article key={item.id}><span className={item.status === "qualified" ? "is-qualified" : "is-pending"}>{item.status === "qualified" ? <CheckCircle2 size={15}/> : <Clock3 size={15}/>}</span><div><strong>{item.status === "qualified" ? "Referral qualified" : item.status === "pending" ? "Waiting for profile completion" : "Referral not qualified"}</strong><small>{new Date(item.created_at).toLocaleDateString()}{item.qualified_at ? " · Qualified " + new Date(item.qualified_at).toLocaleDateString() : ""}</small></div><b>{item.status === "qualified" ? "Complete" : "Pending"}</b></article>)}</div> : <p className="student-referral-empty">No invitations yet. Share your code to invite your first study partner.</p>}
    </section>

    <section className="glass-panel student-referral-list-panel">
      <div className="section-heading"><div><h3>Your reward history</h3><p>Rewards already issued to this account.</p></div><Gift size={20}/></div>
      {rewards.length ? <div className="student-referral-rows">{rewards.map(item => <article key={item.id}><span className="is-qualified">{item.reward_type === "access_days" ? <Crown size={15}/> : <Zap size={15}/>}</span><div><strong>{rewardLabel(item)}</strong><small>{item.recipient_role === "referrer" ? "You invited a learner" : "You joined using an invitation"} · {new Date(item.created_at).toLocaleDateString()}</small></div><b>Issued</b></article>)}</div> : <p className="student-referral-empty">Your first surprise reward will appear here after a referral qualifies.</p>}
    </section>
  </div>;
}
