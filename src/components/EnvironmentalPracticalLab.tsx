import { useEffect, useMemo, useState } from "react";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./EnvironmentalPracticalLab.css";

type Topic = "biodiversity" | "water" | "pollution" | "sampling";
const topics: { id: Topic; title: string; objective: string; description: string; caution: string }[] = [
 { id:"biodiversity", title:"Biodiversity survey", objective:"Calculate species richness and compare diversity observations between two habitats.", description:"Use the supplied illustrative species counts to compare the number of species recorded and the total individuals observed.", caution:"The dataset is synthetic. Real surveys require a consistent method, permission to access sites, and care not to disturb organisms or habitats." },
 { id:"water", title:"Water-quality data interpretation", objective:"Interpret pH, turbidity and dissolved-oxygen readings as environmental indicators.", description:"Compare fictional readings from an upstream and downstream sampling point. No single indicator proves that water is safe to drink.", caution:"All values are simulated for learning. Never taste or handle unknown water. This is not a drinking-water test or public-health assessment." },
 { id:"pollution", title:"Pollution monitoring over time", objective:"Identify trends in a repeated air-quality indicator dataset and discuss possible confounding factors.", description:"Explore a fictional monthly particulate index and distinguish a trend from evidence of cause.", caution:"The index is invented, not a live air-quality measurement. It must not be used for health or exposure decisions." },
 { id:"sampling", title:"Quadrat sampling and population estimates", objective:"Estimate abundance from sample quadrats and explain sampling uncertainty.", description:"Adjust the number of quadrats and average organisms per quadrat to estimate abundance across a defined study area.", caution:"A mathematical exercise only. Field sampling needs teacher approval, a risk assessment, representative placement and respect for protected species." },
];
const water = [{site:"Upstream",ph:7.2,turbidity:3,oxygen:8.1},{site:"Downstream",ph:6.4,turbidity:12,oxygen:5.6}];
const pollution = [18,21,19,24,28,26,31,29,35,33,38,42];
export default function EnvironmentalPracticalLab({studentId}:{studentId:string}) {
 const [topic,setTopic]=useState<Topic>("biodiversity");
 const [siteA,setSiteA]=useState([12,8,5,3]);
 const [siteB,setSiteB]=useState([8,10,4,7]);
 const [quadrats,setQuadrats]=useState(5);
 const [meanCount,setMeanCount]=useState(6);
 const [area,setArea]=useState(100);
 const [month,setMonth]=useState(12);
 const [interpretation,setInterpretation]=useState("");
 const [saving,setSaving]=useState(false);
 const [status,setStatus]=useState("");
 const active=topics.find(t=>t.id===topic)!;
 const summary=useMemo(()=>{
  if(topic==="biodiversity") return {label:"Habitat comparison",value:"Habitat A: "+siteA.filter(v=>v>0).length+" species / "+siteA.reduce((a,b)=>a+b,0)+" individuals. Habitat B: "+siteB.filter(v=>v>0).length+" species / "+siteB.reduce((a,b)=>a+b,0)+" individuals."};
  if(topic==="water") return {label:"Indicator comparison",value:"Downstream pH differs by "+Math.abs(water[0].ph-water[1].ph).toFixed(1)+" units; turbidity is "+(water[1].turbidity/water[0].turbidity).toFixed(1)+" times the upstream reading. Dissolved oxygen is lower downstream."};
  if(topic==="pollution") return {label:"Monthly indicator",value:"Month "+month+": index "+pollution[month-1]+". Change from month 1: "+(pollution[month-1]-pollution[0])+" index points."};
  return {label:"Estimated abundance",value:(meanCount*area/quadrats).toFixed(1)+" organisms across the study area (mean count × estimated quadrats)."};
 },[topic,siteA,siteB,quadrats,meanCount,area,month]);
 useEffect(()=>{
  const syncPending=async()=>{if(!navigator.onLine)return;try{const pending=await listPendingLabActivityAttempts(studentId);for(const record of pending){if(!record.activityId.startsWith("environment-practical-"))continue;const payload=record.answer as {syncRecord?:LabPracticeSyncRecord};if(!payload.syncRecord)continue;await setLabActivityAttemptSyncStatus(studentId,record.id,"syncing",record.answer);const ok=await syncLabPracticeRecord(payload.syncRecord);await setLabActivityAttemptSyncStatus(studentId,record.id,ok?"synced":"error",record.answer);}}catch{/* Keep local copy for later retry. */}};
  const onOnline=()=>{void syncPending()};void syncPending();window.addEventListener("online",onOnline);return()=>window.removeEventListener("online",onOnline);
 },[studentId]);
 function choose(next:Topic){setTopic(next);setInterpretation("");setStatus("");}
 function snapshot(){if(topic==="biodiversity")return{siteA,siteB};if(topic==="water")return{readings:water};if(topic==="pollution")return{month,index:pollution[month-1],series:pollution};return{quadrats,meanCount,studyArea:area,estimate:Number(summary.value.toString().match(/[0-9.]+/)?.[0]??0)};}
 async function save(){
  if(!interpretation.trim()){setStatus("Add your interpretation before saving.");return;}
  setSaving(true);setStatus("");const id=crypto.randomUUID();const createdAt=new Date().toISOString();const values=snapshot();
  const syncRecord:LabPracticeSyncRecord={id,studentId,activityId:"environment-practical-"+topic,subjectName:"Environmental Science",topic:active.title,materialSnapshot:{kind:"environment_practical",objective:active.objective,caution:active.caution,values},responses:{interpretation,summary:summary.value},correct:null,hintsUsed:0,assessmentType:"personal_practice",status:"submitted",createdAt,submittedAt:createdAt};
  const answer={syncRecord,topic,values,interpretation,formativeOnly:true};
  try{await saveLabActivityAttempt({id,activityId:syncRecord.activityId,studentId,answer,correct:null,hintsUsed:0,createdAt,status:"submitted",syncStatus:"local",assessmentType:"personal_practice"});let message="Saved offline to your private Lab history.";if(navigator.onLine){await setLabActivityAttemptSyncStatus(studentId,id,"syncing",answer).catch(()=>undefined);const ok=await syncLabPracticeRecord(syncRecord);await setLabActivityAttemptSyncStatus(studentId,id,ok?"synced":"error",answer).catch(()=>undefined);message=ok?"Saved to your Lab history and synced.":"Saved locally. Cloud sync will retry when online.";}setStatus(message);}catch{setStatus("Could not save this attempt. Please try again.");}finally{setSaving(false);}
 }
 return <section className="environment-practical" aria-labelledby="environment-practical-title">
  <header><span className="environment-practical-eyebrow">ENVIRONMENTAL SCIENCE · PRACTICAL WORKSPACE</span><h3 id="environment-practical-title">Investigate ecosystems and environmental data</h3><p>Compare observations, interpret datasets and explain limitations. All supplied datasets are clearly identified as illustrative.</p></header>
  <nav className="environment-practical-tabs" aria-label="Environmental practical activities">{topics.map(item=><button key={item.id} type="button" className={topic===item.id?"active":""} aria-pressed={topic===item.id} onClick={()=>choose(item.id)}>{item.title}</button>)}</nav>
  <article className="environment-practical-card"><h4>{active.title}</h4><p><strong>Objective:</strong> {active.objective}</p><p>{active.description}</p>
   {topic==="biodiversity"&&<div className="environment-practical-data"><h5>Illustrative species counts</h5><table><thead><tr><th>Species group</th><th>Habitat A</th><th>Habitat B</th></tr></thead><tbody>{["A","B","C","D"].map((name,i)=><tr key={name}><th>Species {name}</th><td><input aria-label={"Habitat A species "+name} type="number" min="0" max="100" value={siteA[i]} onChange={e=>setSiteA(v=>v.map((x,j)=>i===j?Math.max(0,Math.min(100,Number(e.target.value))):x))}/></td><td><input aria-label={"Habitat B species "+name} type="number" min="0" max="100" value={siteB[i]} onChange={e=>setSiteB(v=>v.map((x,j)=>i===j?Math.max(0,Math.min(100,Number(e.target.value))):x))}/></td></tr>)}</tbody></table></div>}
   {topic==="water"&&<div className="environment-practical-data"><h5>Simulated water indicators</h5><table><thead><tr><th>Site</th><th>pH</th><th>Turbidity (NTU)</th><th>Dissolved oxygen (mg/L)</th></tr></thead><tbody>{water.map(row=><tr key={row.site}><th>{row.site}</th><td>{row.ph}</td><td>{row.turbidity}</td><td>{row.oxygen}</td></tr>)}</tbody></table></div>}
   {topic==="pollution"&&<div className="environment-practical-controls"><label>Month {month}<input type="range" min="1" max="12" step="1" value={month} onChange={e=>setMonth(Number(e.target.value))}/></label><div className="environment-practical-data"><h5>Simulated monthly particulate index</h5><div className="environment-practical-bars">{pollution.map((v,i)=><div key={i} title={"Month "+(i+1)+": "+v} style={{height:(v/45*100)+"%"}} data-active={month===i+1}><span>{i+1}</span></div>)}</div></div></div>}
   {topic==="sampling"&&<div className="environment-practical-controls"><label>Number of quadrats: {quadrats}<input type="range" min="1" max="20" value={quadrats} onChange={e=>setQuadrats(Number(e.target.value))}/></label><label>Mean organisms per quadrat: {meanCount}<input type="range" min="0" max="30" value={meanCount} onChange={e=>setMeanCount(Number(e.target.value))}/></label><label>Study area (m²): {area}<input type="range" min="20" max="500" step="10" value={area} onChange={e=>setArea(Number(e.target.value))}/></label></div>}
   <output className="environment-practical-result"><span>{summary.label}</span><strong>{summary.value}</strong></output><aside className="environment-practical-note">{active.caution}</aside>
   <label className="environment-practical-response"><span>Your interpretation</span><textarea rows={4} value={interpretation} onChange={e=>setInterpretation(e.target.value)} placeholder="Describe the pattern, use evidence from the data, and explain one limitation."/></label><button type="button" className="environment-practical-save" disabled={saving} onClick={()=>void save()}>{saving?"Saving…":"Save practice attempt"}</button>{status&&<p role="status">{status}</p>}
  </article><p className="environment-practical-footer">Personal formative practice only. These activities do not award official marks and do not replace supervised fieldwork or laboratory testing.</p>
 </section>;
}
