import { Suspense, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, Sparkles } from "lucide-react";
import type { AgeBand, GameFinish, GameMeta } from "./types";
import { trackGameEvent } from "./analytics";
import { recordPracticeResult } from "./practiceHistory";
import { hashString } from "./engine";
type Phase = "intro" | "play" | "result";
export default function GameShell({ meta, band, seed, onExit }: { meta: GameMeta; band: AgeBand; seed?: number; onExit: () => void }) {
  const [phase,setPhase]=useState<Phase>("intro"); const [round,setRound]=useState(0); const [result,setResult]=useState<GameFinish|null>(null); const finishedRound=useRef(-1); const Game=meta.component;
  const [instanceSeed] = useState(() => seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff)));
  const roundSeed = hashString(`${instanceSeed}:round:${round}`);
  const handleFinish=(raw:GameFinish)=>{if(finishedRound.current===round)return;finishedRound.current=round;const finish={...raw,score:Math.max(0,Math.min(meta.maxScore,Math.round(raw.score)))};trackGameEvent("game_completed",meta.key);void recordPracticeResult({gameKey:meta.key,result:finish,band}).catch(()=>{});setResult(finish);setPhase("result");};
  const Icon=meta.icon;
  return <section className="gm-shell glass-panel" aria-labelledby="gm-title">
    <header className="gm-head"><button type="button" className="secondary-button compact-button" onClick={onExit}><ArrowLeft size={15}/> Games</button><h2 id="gm-title"><Icon size={18} aria-hidden="true"/> {meta.title}</h2></header>
    {phase==="intro"&&<div className="gm-intro"><p className="gm-lead">{meta.tagline}</p><div className="gm-practice-label"><Sparkles size={15} aria-hidden="true"/> Practice mode · no XP</div><h3>How to play</h3><ol>{meta.howTo.map(line=><li key={line}>{line}</li>)}</ol><p className="gm-muted">This round runs on your device. It does not change official XP, levels, badges, streaks or leaderboards.</p><button type="button" className="primary-button" onClick={()=>setPhase("play")}>Start practice</button></div>}
    {phase==="play"&&<Suspense fallback={<p role="status" className="gm-muted">Loading game…</p>}><Game key={round} band={band} seed={roundSeed} onFinish={handleFinish}/></Suspense>}
    {phase==="result"&&result&&<div className="gm-result" role="status" aria-live="polite"><p className="gm-big">{result.score} practice points</p><p className="gm-muted">Time: {Math.round(result.durationMs/1000)} seconds</p><p className="gm-practice-label">Practice complete · no XP awarded</p><div className="gm-actions"><button type="button" className="primary-button" onClick={()=>{setPhase("play");setResult(null);setRound(r=>r+1);}}><RotateCcw size={15}/> Play again</button><button type="button" className="secondary-button" onClick={onExit}>Back to games</button></div></div>}
  </section>;
}
