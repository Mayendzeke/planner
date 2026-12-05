import { useCallback, useEffect, useState } from "react";
import { Award, BookOpen, Calculator, Crown, Flame, Medal, RefreshCw, Rocket, ShieldCheck, Star, Trophy, Zap, Atom, Target } from "lucide-react";
import { supabase } from "../lib/supabase";
import "./StudentGamificationPage.css";

type Summary = {
  total_xp: number;
  level: number;
  level_title: string;
  xp_into_level: number;
  xp_for_next_level: number;
  current_streak: number;
  longest_streak: number;
};
type Badge = { badge_key: string; display_name: string; description: string; awarded_at: string };
type LeaderboardRow = { rank: number; display_name: string; institution: string; total_xp: number; level: number };

function badgeVisual(badge:Badge):{tone:string;icon:typeof Award;label:string}{\n  const key=(badge.badge_key+" "+badge.display_name).toLowerCase();\n  if(/streak|daily|consistent|week/.test(key))return {tone:"fire",icon:Flame,label:"Consistency"};\n  if(/first|start|welcome|begin/.test(key))return {tone:"blue",icon:Rocket,label:"First steps"};\n  if(/math|number|calcul/.test(key))return {tone:"amber",icon:Calculator,label:"Mathematics"};\n  if(/science|lab|experiment/.test(key))return {tone:"teal",icon:Atom,label:"Science"};\n  if(/book|read|language|word/.test(key))return {tone:"indigo",icon:BookOpen,label:"Reading"};\n  if(/perfect|accuracy|master|excellent/.test(key))return {tone:"violet",icon:Star,label:"Mastery"};\n  if(/level|crown|leader|top/.test(key))return {tone:"gold",icon:Crown,label:"Achievement"};\n  if(/target|goal|task|complete/.test(key))return {tone:"green",icon:Target,label:"Milestone"};\n  if(/speed|quick|fast|xp/.test(key))return {tone:"coral",icon:Zap,label:"Momentum"};\n  if(/competition|trophy|champion|rank/.test(key))return {tone:"gold",icon:Trophy,label:"Champion"};\n  return {tone:"silver",icon:Medal,label:"Achievement"};\n}\n\nfunction BadgeIcon({badge}:{badge:Badge}){const Icon=badgeVisual(badge).icon;return <Icon size={22} strokeWidth={2.2} aria-hidden="true"/>;}\n\nfunction firstRow<T>(value: T[] | T | null): T | null {
  return Array.isArray(value) ? value[0] ?? null : value;
}

export default function StudentGamificationPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(true);
  const [leaderboardBusy, setLeaderboardBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!supabase) {
      setError("Study Space cloud services are not configured.");
      setBusy(false);
      return;
    }
    setBusy(true);
    setError("");
    const [summaryResult, badgeResult, visibilityResult] = await Promise.all([
      supabase.rpc("get_studyspace_gamification_summary"),
      supabase.rpc("get_studyspace_my_badges"),
      supabase.rpc("get_studyspace_leaderboard_visibility"),
    ]);
    const failed = [summaryResult.error, badgeResult.error, visibilityResult.error].find(Boolean);
    if (failed) {
      setError(failed.message || "Your gamification information could not be loaded.");
    } else {
      setSummary(firstRow(summaryResult.data as Summary[] | Summary | null));
      setBadges((badgeResult.data ?? []) as Badge[]);
      setVisible(Boolean(visibilityResult.data));
    }
    setBusy(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const updateVisibility = async (next: boolean) => {
    if (!supabase) return;
    setNotice("");
    setError("");
    const { data, error: updateError } = await supabase.rpc("set_studyspace_leaderboard_visibility", {
      p_is_visible: next,
    });
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setVisible(Boolean(data));
    setNotice(next
      ? "Your display name, school, level and XP can now appear on the learner leaderboard."
      : "Your profile is hidden from the learner leaderboard.");
    if (!next) setLeaderboard([]);
  };

  const loadLeaderboard = async () => {
    if (!supabase) return;
    setLeaderboardBusy(true);
    setError("");
    const { data, error: loadError } = await supabase.rpc("get_studyspace_leaderboard");
    if (loadError) setError(loadError.message);
    else setLeaderboard((data ?? []) as LeaderboardRow[]);
    setLeaderboardBusy(false);
  };

  const progress = summary && summary.xp_for_next_level > 0
    ? Math.max(0, Math.min(100, summary.xp_into_level / summary.xp_for_next_level * 100))
    : 0;
  const xpRemaining = summary ? Math.max(0, summary.xp_for_next_level - summary.xp_into_level) : 0;

  return <div className="gamification-page">
    <section className="glass-panel gamification-level-card">
      <div className="gamification-card-heading">
        <div><span className="eyebrow">YOUR LEARNING JOURNEY</span><h2>My level</h2></div>
        <Crown aria-hidden="true" size={25}/>
      </div>
      {busy ? <p role="status">Loading your progress…</p> : summary ? <>
        <div className="gamification-level-main">
          <div className="gamification-level-number">{summary.level}</div>
          <div><h3>{summary.level_title}</h3><p>{summary.total_xp.toLocaleString()} total XP</p></div>
        </div>
        <div className="gamification-progress-track" role="progressbar" aria-label="Progress to next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <span style={{ width: progress + "%" }}/>
        </div>
        <div className="gamification-progress-caption">
          <span>{summary.xp_into_level.toLocaleString()} XP in this level</span>
          <span>{xpRemaining.toLocaleString()} XP to next level</span>
        </div>
        <div className="gamification-stats">
          <div><strong>{summary.current_streak}</strong><span>Current streak</span></div>
          <div><strong>{summary.longest_streak}</strong><span>Longest streak</span></div>
        </div>
      </> : <p>Your level information is not available yet.</p>}
    </section>

    <section className="glass-panel gamification-badges-card">
      <div className="gamification-card-heading">
        <div><span className="eyebrow">MILESTONES</span><h2>Badges</h2></div>
        <Award aria-hidden="true" size={24}/>
      </div>
      {busy ? <p>Loading badges…</p> : badges.length ? <div className="gamification-badge-grid">
        {badges.map(badge => <article className="gamification-badge" key={badge.badge_key}>
          <span className={"gamification-badge-icon badge-tone-"+badgeVisual(badge).tone} aria-label={badgeVisual(badge).label}><BadgeIcon badge={badge}/></span>
          <div><h3>{badge.display_name}</h3><p>{badge.description}</p><small>Earned {new Date(badge.awarded_at).toLocaleDateString()}</small></div>
        </article>)}
      </div> : <p className="gamification-empty">Your badges will appear here as you reach learning milestones.</p>}
    </section>

    <section className="glass-panel gamification-leaderboard-card">
      <div className="gamification-card-heading">
        <div><span className="eyebrow">LEARNER COMMUNITY</span><h2>Leaderboard</h2></div>
        <Trophy aria-hidden="true" size={24}/>
      </div>
      <p className="gamification-privacy-copy"><ShieldCheck size={16}/> Leaderboard participation is off by default. Learners aged 18 or older may opt in themselves. Learners under 18 need a separate, recorded guardian permission specifically for leaderboard display; peer-chat or general account consent does not count. Only display name, school, level and XP are shown. Student IDs and account identifiers are never displayed.</p>
      <label className="gamification-visibility-toggle">
        <input type="checkbox" checked={visible} onChange={event => void updateVisibility(event.target.checked)} disabled={busy}/>
        <span>Show my profile on the learner leaderboard</span>
      </label>
      <button className="secondary-button" type="button" onClick={() => void loadLeaderboard()} disabled={leaderboardBusy || busy}>
        <RefreshCw size={15}/> {leaderboardBusy ? "Loading…" : "View leaderboard"}
      </button>
      {leaderboard.length > 0 && <div className="gamification-leaderboard-list">
        {leaderboard.map(row => <div className="gamification-leaderboard-row" key={row.rank}>
          <strong className="gamification-rank">#{row.rank}</strong>
          <div><b>{row.display_name}</b><small>{row.institution}</small></div>
          <span>Level {row.level} · {row.total_xp.toLocaleString()} XP</span>
        </div>)}
      </div>}
      {leaderboard.length === 0 && <p className="gamification-empty">Select “View leaderboard” to load learners who have chosen to participate.</p>}
    </section>
    {error && <p className="alert error-alert" role="alert">{error}</p>}
    {notice && <p className="alert success-alert" role="status">{notice}</p>}
  </div>;
}
