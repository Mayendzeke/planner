import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Cloud, CloudOff, RefreshCw, ShieldCheck, Trophy } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getPlannerDatabaseForUser } from "../data/db";
import { getGameQueueSummary, queueGameResult, retryFailedGameResults, syncPendingGameResults, type GameQueueSummary } from "../lib/gameResultQueue";
import type { GameMeta } from "./types";
import { VERIFIED_GAME_KEY_BY_LOCAL } from "./verifiedGameKeys";
import "./games.css";

type Challenge = {
  answer_type: string;
  prompt?: string;
  instruction?: string;
  sentence?: string;
  word?: string;
  hint?: string;
  options?: string[];
  sequence?: Array<number | null>;
  clues?: string[];
  items?: string[];
  left?: string[];
  categories?: string[];
  right?: string[];
  pairs?: Array<{ value: string }>;
  cards?: string[];
  numbers?: number[];
  target?: number;
  hour_hand?: number;
  minute_hand?: number;
  word_length?: number;
};
type Session = { session_id: string; game_key: string; challenge: Challenge; expires_at: string };
type ServerRow = Session | Session[];
type GuessRow = { masked_word: string; incorrect_guesses: number; remaining_attempts: number; is_solved: boolean; is_failed: boolean };
type Result = { score: number; max_score: number; xp_awarded: number; total_xp?: number; level?: number; new_badges?: string[] };

function firstRow<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value as T;
}
function normaliseAnswer(value: string, type: string): unknown {
  if (type === "number") {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error("Enter a valid number.");
    return number;
  }
  if (type === "mapping") {
    try { return JSON.parse(value || "{}") as Record<string, string>; }
    catch { throw new Error("Complete the matching exercise before submitting."); }
  }
  if (type === "accepted_expression") return value.trim().replace(/×/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-").replace(/\s+/g, "");
  return value.trim();
}

export default function VerifiedGameShell({ meta, ownerId, onExit }: { meta: GameMeta; ownerId: string | null; onExit: () => void }) {
  const gameKey = VERIFIED_GAME_KEY_BY_LOCAL[meta.key];
  const [session, setSession] = useState<Session | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [startedAt, setStartedAt] = useState(Date.now());
  const [rescuePattern, setRescuePattern] = useState("");
  const [rescueGuesses, setRescueGuesses] = useState<string[]>([]);
  const [rescueWrong, setRescueWrong] = useState(0);
  const [rescueFailed, setRescueFailed] = useState(false);
  const [queue, setQueue] = useState<GameQueueSummary>({ pending: 0, syncing: 0, synced: 0, failed: 0 });
  const [revealed, setRevealed] = useState(false);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? false : navigator.onLine);

  const refreshQueue = useCallback(async () => {
    if (!ownerId) return;
    try { setQueue(await getGameQueueSummary(ownerId)); } catch { /* local queue remains safe */ }
  }, [ownerId]);

  useEffect(() => {
    let active = true;
    const start = async () => {
      setLoading(true); setError(""); setNotice("");
      if (!ownerId || !supabase || !gameKey) {
        if (active) { setError("Verified challenges are not available for this game or account."); setLoading(false); }
        return;
      }
      if (!navigator.onLine) {
        if (active) { setError("A verified challenge needs an internet connection. You can still play offline practice."); setLoading(false); }
        return;
      }
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || authData.user?.id !== ownerId) throw new Error("Your learner session could not be verified. Sign in again.");
        const { data, error: rpcError } = await supabase.rpc("start_studyspace_game", {
          p_game_key: gameKey,
          p_client_request_id: crypto.randomUUID()
        });
        if (rpcError) throw rpcError;
        const row = firstRow(data as ServerRow | null);
        if (!row) throw new Error("The server did not return a verified challenge.");
        const db = getPlannerDatabaseForUser(ownerId);
        await db.gameChallenges.put({
          id: row.session_id, sessionId: row.session_id, gameKey: row.game_key,
          challenge: row.challenge as unknown as Record<string, unknown>,
          expiresAt: row.expires_at, createdAt: new Date().toISOString()
        });
        if (active) {
          setSession(row); setStartedAt(Date.now()); setAnswer("");
          setRescuePattern("_ ".repeat(row.challenge.word_length ?? 0).trim());
          setRescueGuesses([]); setRescueWrong(0); setRescueFailed(false);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not start a verified challenge.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void start();
    return () => { active = false; };
  }, [ownerId, gameKey]);

  useEffect(() => {
    if (!ownerId) return;
    void refreshQueue();
    const onOnline = async () => {
      setOnline(true);
      try {
        await syncPendingGameResults(ownerId, 10);
        if (session) {
          const saved = await getPlannerDatabaseForUser(ownerId).gameResults.get(session.session_id);
          if (saved?.status === "synced") {
            setResult({ score: saved.score ?? 0, max_score: saved.maxScore ?? 100, xp_awarded: saved.xpAwarded ?? 0, total_xp: saved.totalXp, level: saved.level, new_badges: saved.newBadges });
            setNotice("Your saved answer has now been verified and your XP has been updated.");
          }
        }
      } catch { /* queued result remains available for another retry */ }
      await refreshQueue();
    };
    const onOffline = () => { setOnline(false); void refreshQueue(); };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    if (navigator.onLine) void onOnline();
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, [ownerId, refreshQueue, session]);

  useEffect(() => {
    if (!session || session.challenge.answer_type !== "mapping" || !session.challenge.cards) return;
    setRevealed(true);
    const timer = window.setTimeout(() => setRevealed(false), 5000);
    return () => window.clearTimeout(timer);
  }, [session?.session_id]);

  const mappingItems = useMemo(() => session?.challenge.items ?? session?.challenge.left ?? session?.challenge.cards ?? [], [session]);
  const mappingCategories = useMemo(() => session?.challenge.categories ?? session?.challenge.right ?? session?.challenge.pairs?.map(pair => pair.value) ?? [], [session]);
  const mappingValue = () => { try { return JSON.parse(answer || "{}") as Record<string, string>; } catch { return {}; } };
  const setMapping = (key: string, value: string) => setAnswer(JSON.stringify({ ...mappingValue(), [key]: value }));

  const guessLetter = async (letter: string) => {
    if (!ownerId || !session || !supabase || !online || rescueGuesses.includes(letter) || rescueFailed) return;
    setBusy(true); setError("");
    try {
      const { data, error: rpcError } = await supabase.rpc("guess_studyspace_game_letter", { p_session_id: session.session_id, p_letter: letter });
      if (rpcError) throw rpcError;
      const row = firstRow(data as GuessRow | GuessRow[] | null);
      if (!row) throw new Error("The server did not return the letter result.");
      setRescueGuesses(items => [...items, letter]); setRescuePattern(row.masked_word);
      setRescueWrong(row.incorrect_guesses);
      if (row.is_solved) { setAnswer(row.masked_word.replace(/\s/g, "")); setNotice("Word solved. Submit your answer to receive the verified result."); }
      if (row.is_failed) { setRescueFailed(true); setResult({ score: 0, max_score: 100, xp_awarded: 0 }); setNotice("The word challenge is complete. No XP was awarded for this round."); }
    } catch (e) { setError(e instanceof Error ? e.message : "The letter could not be checked."); }
    finally { setBusy(false); }
  };

  const submit = async () => {
    if (!ownerId || !session) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const durationSeconds = Math.max(1, Math.min(3600, Math.round((Date.now() - startedAt) / 1000)));
      const value = normaliseAnswer(answer, session.challenge.answer_type);
      await queueGameResult(ownerId, { sessionId: session.session_id, gameKey: session.game_key, answer: value, durationSeconds });
      if (online && supabase) {
        const synced = await syncPendingGameResults(ownerId, 5);
        const saved = await getPlannerDatabaseForUser(ownerId).gameResults.get(session.session_id);
        if (saved?.status === "synced") {
          setResult({ score: saved.score ?? 0, max_score: saved.maxScore ?? 100, xp_awarded: saved.xpAwarded ?? 0, total_xp: saved.totalXp, level: saved.level, new_badges: saved.newBadges });
          setNotice("Your answer has been verified and your XP has been updated.");
        } else if (synced.failed) {
          setNotice("Your result is safely saved on this device. It will be retried when you reconnect, provided the challenge has not expired.");
        } else {
          setNotice("Your result is queued securely and will sync when the connection is ready.");
        }
      } else {
        setNotice("Your result is saved on this device. Reconnect before the challenge expires to verify your score and XP.");
      }
      await refreshQueue();
    } catch (e) { setError(e instanceof Error ? e.message : "Your answer could not be saved."); }
    finally { setBusy(false); }
  };

  const retry = async () => {
    if (!ownerId) return;
    setBusy(true); setError("");
    try {
      const retried = await retryFailedGameResults(ownerId);
      await syncPendingGameResults(ownerId, 20);
      await refreshQueue();
      setNotice(retried ? "Saved game results have been checked for synchronisation." : "No retryable results were found. Expired challenges cannot be scored; start a new verified round.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not retry saved results."); }
    finally { setBusy(false); }
  };

  const renderChallenge = () => {
    if (!session) return null;
    const c = session.challenge;
    return <div className="gm-verified-question">
      {c.prompt && <h3>{c.prompt}</h3>}
      {session.game_key === "time_anchor" && typeof c.hour_hand === "number" && typeof c.minute_hand === "number" && <div className="gm-clock" aria-label="Analogue clock challenge"><svg viewBox="0 0 120 120" role="img" aria-label="Clock showing a time to read"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="3" opacity=".65"/>{Array.from({ length: 12 }, (_, i) => <line key={i} x1="60" y1="12" x2="60" y2="18" stroke="currentColor" strokeWidth="2" transform={`rotate(${i * 30} 60 60)`}/>)}<line x1="60" y1="60" x2="60" y2="34" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform={`rotate(${c.hour_hand * 30 + c.minute_hand * 0.5} 60 60)`}/><line x1="60" y1="60" x2="60" y2="18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" transform={`rotate(${c.minute_hand * 30} 60 60)`}/><circle cx="60" cy="60" r="4" fill="currentColor"/></svg></div>}
      {c.sentence && <p>{c.sentence}</p>}
      {c.word && <p className="gm-prompt">{c.word}</p>}
      {c.hint && <p className="gm-muted">Hint: {c.hint}</p>}
      {c.sequence && <div className="gm-row">{c.sequence.map((n, i) => <span className="gm-practice-label" key={i}>{n ?? "?"}</span>)}</div>}
      {c.clues && <ol className="gm-clues">{c.clues.map((clue, i) => <li key={i}>{clue}</li>)}</ol>}
      {c.numbers && <div className="gm-row">{c.numbers.map((n, i) => <span className="gm-practice-label" key={i}>{n}</span>)}<span className="gm-practice-label">Target {c.target ?? 24}</span></div>}
      {(c.answer_type === "choice" || c.answer_type === "multiple_choice") && <div className="gm-row">{(c.options ?? []).map(option => <button type="button" className={answer === option ? "gm-choice selected" : "gm-choice"} key={option} onClick={() => setAnswer(option)}>{option}</button>)}</div>}
      {c.answer_type === "mapping" && <div className="gm-verified-mapping">{mappingItems.map(item => <label key={item}>{item}<select value={mappingValue()[item] ?? ""} onChange={e => setMapping(item, e.target.value)}><option value="">Choose match</option>{mappingCategories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>)}</div>}
      {c.answer_type === "accepted_expression" && <label className="gm-verified-field">Your expression<input className="gm-input" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Use +, −, × or ÷"/></label>}
      {c.answer_type === "letter_guess" && <div className="gm-verified-rescue"><p className="gm-prompt" aria-live="polite">{rescuePattern}</p><p className="gm-muted">Incorrect guesses: {rescueWrong} / 6</p><div className="gm-keyboard">{"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(letter => <button type="button" className="gm-key" key={letter} disabled={busy || rescueGuesses.includes(letter.toLowerCase()) || rescueFailed || Boolean(answer)} onClick={() => void guessLetter(letter.toLowerCase())}>{letter}</button>)}</div>{rescueFailed && <p className="gm-warn">No attempts remain. Start another round to try again.</p>}</div>}
      {["number", "text", "time"].includes(c.answer_type) && <label className="gm-verified-field">{c.answer_type === "number" ? "Your answer" : c.answer_type === "time" ? "Time (HH:MM)" : "Your word"}<input className="gm-input" type={c.answer_type === "number" ? "number" : c.answer_type === "time" ? "time" : "text"} value={answer} onChange={e => setAnswer(e.target.value)} autoComplete="off"/></label>}
      {c.answer_type === "mapping" && c.cards && <p className="gm-muted">{revealed ? "Memorise the matches. They will hide shortly." : "The sequence is hidden. Use your memory to complete the matches."}</p>}
      {c.answer_type === "mapping" && c.cards && revealed && <div className="gm-row">{(c.categories ?? []).map((value, i) => <span className="gm-practice-label" key={i}>{value}</span>)}</div>}
      {c.instruction && <p className="gm-muted">{c.instruction}</p>}
      <button type="button" className="primary-button" onClick={() => void submit()} disabled={busy || !answer.trim() || rescueFailed}>{busy ? "Saving…" : "Submit verified answer"}</button>
    </div>;
  };

  if (loading) return <section className="gm-shell glass-panel"><p role="status">Preparing your verified challenge…</p></section>;
  return <section className="gm-shell glass-panel">
    <div className="gm-head"><button type="button" className="secondary-button" onClick={onExit}><ArrowLeft size={15}/> All games</button><span className="gm-practice-label"><ShieldCheck size={14}/> VERIFIED · XP ENABLED</span></div>
    <h2>{meta.title}</h2>
    <p className="gm-lead">This round is checked by Study Space. Only server-verified results can award official XP.</p>
    <div className="gm-stats"><span><Cloud size={14}/> {online ? "Connected" : "Offline"}</span><span><CheckCircle2 size={14}/> {queue.synced} synced</span><span>{queue.pending + queue.syncing} waiting</span>{queue.failed > 0 && <button type="button" className="secondary-button" onClick={() => void retry()} disabled={busy}><RefreshCw size={13}/> Retry {queue.failed}</button>}</div>
    {session && <p className="gm-muted">Challenge expires {new Date(session.expires_at).toLocaleString()}.</p>}
    {result ? <div className="gm-result"><Trophy size={34}/><p className="gm-big">{result.score} / {result.max_score}</p><p className="gm-xp">+{result.xp_awarded} XP</p>{typeof result.total_xp === "number" && <p className="gm-muted">Total XP: {result.total_xp} · Level {result.level ?? 1}</p>}{(result.new_badges ?? []).length > 0 && <p className="gm-practice-label">New badges: {result.new_badges!.join(", ")}</p>}<button type="button" className="primary-button" onClick={onExit}>Back to games</button></div> : session ? renderChallenge() : null}
    {notice && <p className="gm-feedback" role="status">{notice}</p>}
    {error && <p className="gm-warn" role="alert">{error}</p>}
    <p className="gm-muted"><CloudOff size={13}/> Offline practice remains available from the game cards. A verified round must be submitted before its expiry to earn XP.</p>
  </section>;
}
