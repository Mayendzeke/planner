import { useCallback, useEffect, useState } from 'react'
import { Award, CheckCircle2, Clock3, Crown, Medal, RefreshCw, ShieldCheck, Zap } from 'lucide-react'
import { supabase } from '../lib/supabase'
import ReferralQRCode from './ReferralQRCode'
import './StudentAnnualAwards.css'

type AnnualAward={
  id:string;award_year:number;school_name_snapshot:string;learner_name_snapshot:string;award_rank:number
  xp_total_snapshot:number|string;xp_reward:number;access_months:number;award_expires_at:string;redeemed_at:string|null
}
const awardBenefits:Record<number,string>={1:'6 months complimentary access and 50 XP',2:'3 months complimentary access and 50 XP',3:'1 month complimentary access and 50 XP',4:'50 XP',5:'100 XP'}
const rankLabel:Record<number,string>={1:'School champion',2:'Second place',3:'Third place',4:'Fourth place',5:'Fifth place'}
const RankIcon=({rank}:{rank:number})=>rank===1?<Crown size={20}/>:rank===2||rank===3?<Medal size={20}/>:<Award size={20}/>

export default function StudentAnnualAwards(){
 const [awards,setAwards]=useState<AnnualAward[]>([])
 const [activeCode,setActiveCode]=useState('')
 const [activeAwardId,setActiveAwardId]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')

 const load=useCallback(async()=>{
  const client=supabase
  if(!client){setError('Study Space is not connected.');setLoading(false);return}
  setLoading(true);setError('')
  const {data:session}=await client.auth.getSession()
  const userId=session.session?.user.id
  if(!userId){setError('Sign in to view your school awards.');setLoading(false);return}
  const {data,error:loadError}=await client.from('studyspace_annual_school_awards')
   .select('id,award_year,school_name_snapshot,learner_name_snapshot,award_rank,xp_total_snapshot,xp_reward,access_months,award_expires_at,redeemed_at')
   .eq('learner_id',userId).order('award_year',{ascending:false}).order('award_rank')
  if(loadError)setError(loadError.message)
  else setAwards((data||[]) as AnnualAward[])
  setLoading(false)
 },[])
 useEffect(()=>{void load()},[load])

 async function issueCode(awardId:string){
  if(!supabase)return
  setBusy(true);setError('');setNotice('')
  const {data,error:issueError}=await supabase.rpc('issue_studyspace_annual_award_code',{p_award_id:awardId})
  if(issueError)setError(issueError.message)
  else{setActiveAwardId(awardId);setActiveCode(String(data||''));setNotice('Your one-time award code is ready. Show the QR to Monitor or redeem it here.')}
  setBusy(false)
 }
 async function redeemCode(){
  if(!supabase||!activeCode)return
  setBusy(true);setError('');setNotice('')
  const {data,error:redeemError}=await supabase.rpc('redeem_studyspace_annual_school_award',{p_code:activeCode})
  if(redeemError)setError(redeemError.message)
  else{setNotice('Your award has been redeemed and the XP/access benefit has been applied.');setActiveCode('');setActiveAwardId('');await load()}
  setBusy(false)
 }

 return <section className="student-annual-awards glass-panel" aria-labelledby="annual-awards-title">
  <div className="student-annual-awards-head"><div><span className="eyebrow"><Award size={14}/> SCHOOL RECOGNITION</span><h2 id="annual-awards-title">Annual school awards</h2><p>Major achievements earned through the official Study Space XP ledger.</p></div><button type="button" className="icon-button" onClick={()=>void load()} disabled={loading} aria-label="Refresh annual awards"><RefreshCw size={15}/></button></div>
  {loading?<div className="student-annual-awards-empty">Loading your awards…</div>:error?<div className="student-annual-awards-message error" role="alert">{error}</div>:awards.length?<div className="student-annual-awards-list">{awards.map(award=>{
    const expired=new Date(award.award_expires_at).getTime()<=Date.now()
    return <article className={'student-annual-award rank-'+award.award_rank} key={award.id}>
      <div className="student-annual-award-icon"><RankIcon rank={award.award_rank}/></div>
      <div className="student-annual-award-main"><div className="student-annual-award-kicker">{award.award_year} · {rankLabel[award.award_rank]}</div><h3>{award.school_name_snapshot}</h3><p>{Number(award.xp_total_snapshot).toLocaleString()} XP at the annual cutoff</p><strong>{awardBenefits[award.award_rank]}</strong><small>{award.redeemed_at?'Redeemed '+new Date(award.redeemed_at).toLocaleDateString():expired?'Award redemption expired':'Redeem by '+new Date(award.award_expires_at).toLocaleDateString()}</small>
      {!award.redeemed_at&&!expired&&<button type="button" className="secondary-button" onClick={()=>void issueCode(award.id)} disabled={busy}>{activeAwardId===award.id?'Refresh QR / code':'Generate QR / code'}</button>}
      {activeAwardId===award.id&&activeCode&&!award.redeemed_at&&<div className="student-annual-award-code"><ReferralQRCode value={activeCode} size={150}/><code>{activeCode}</code><p>This code is bound to your learner account, expires in 7 days and can be used once.</p><button type="button" className="primary-button" onClick={()=>void redeemCode()} disabled={busy}><CheckCircle2 size={14}/>{busy?'Applying…':'Redeem my award'}</button></div>}
      </div>
      <span className={'student-annual-award-status '+(award.redeemed_at?'redeemed':'pending')}>{award.redeemed_at?'Redeemed':expired?'Expired':'Available'}</span>
    </article>
  })}</div>:<div className="student-annual-awards-empty"><Crown size={24}/><strong>Your next big achievement could be here.</strong><span>Annual school awards are calculated on 20 December. If you place in your school's top five, your award will appear here.</span></div>}
  {notice&&<p className="student-annual-awards-message" role="status">{notice}</p>}
  <p className="student-annual-awards-privacy"><ShieldCheck size={13}/> Awards are private to your account unless you choose to share them. Codes are single-use and account-bound.</p>
 </section>
}
