import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import "./DailyXpRewardToast.css";

type DailyReward = { points: number; totalXp: number };

export default function DailyXpRewardToast({ learnerId, enabled }: { learnerId: string | null; enabled: boolean }) {
  const [reward,setReward] = useState<DailyReward|null>(null);

  useEffect(()=>{
    const client=supabase;
    if(!enabled||!learnerId||!client)return;
    let active=true;
    void (async()=>{
      try{
        const {data,error}=await client.rpc("claim_studyspace_daily_login_reward");
        if(!active)return;
        if(error){console.error("[StudySpace XP] Daily reward could not be claimed:",error.message);return;}
        const row=(Array.isArray(data)?data[0]:data) as {awarded?:boolean;points?:number;total_xp?:number}|null;
        if(row?.awarded===true&&Number(row.points)>0){
          setReward({points:Number(row.points),totalXp:Number(row.total_xp||0)});
          window.dispatchEvent(new CustomEvent("studyspace:xp-awarded",{detail:{points:Number(row.points),totalXp:Number(row.total_xp||0)}}));
        }
      }catch(reason){
        if(active)console.error("[StudySpace XP] Daily reward request failed:",reason);
      }
    })();
    return()=>{active=false;};
  },[learnerId,enabled]);

  useEffect(()=>{
    if(!reward)return;
    const timer=window.setTimeout(()=>setReward(null),7200);
    return()=>window.clearTimeout(timer);
  },[reward]);

  if(!reward)return null;
  return <aside className="daily-xp-toast" role="status" aria-live="polite" aria-label={"Daily login reward: "+reward.points+" experience points"}>
    <div className="daily-xp-art" aria-hidden="true">
      <span className="daily-xp-orbit daily-xp-orbit-one"/>
      <span className="daily-xp-orbit daily-xp-orbit-two"/>
      <span className="daily-xp-spark daily-xp-spark-one">✦</span>
      <span className="daily-xp-spark daily-xp-spark-two">✧</span>
      <div className="daily-xp-core"><Sparkles size={25}/></div>
    </div>
    <div className="daily-xp-copy">
      <span className="daily-xp-kicker">STUDYSPACE · DAILY SPARK</span>
      <strong>+{reward.points} XP</strong>
      <span>Your daily learning reward is yours. Keep making room for progress.</span>
    </div>
    <button type="button" className="daily-xp-dismiss" aria-label="Dismiss daily XP reward" onClick={()=>setReward(null)}><X size={16}/></button>
    <span className="daily-xp-progress" aria-hidden="true"/>
  </aside>;
}
