import { useEffect, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, Search, Target, CalendarDays, Clock3, FlaskConical, ClipboardCheck, LibraryBig, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { plannerDb, type Subject, type AcademicPeriod } from "../data/db";
import type { StudentProfile } from "./StudentOnboarding";
import { supabase } from "../lib/supabase";

const palette = ["#7c9cff","#6bd7bd","#c4a4ff","#f2bd70","#f28ca6","#77c8ed"];
type DifficultyLevel = NonNullable<Subject["difficultyLevel"]>;
type SubjectType = NonNullable<Subject["subjectType"]>;
const blank = { name:"", code:"", description:"", category:"Core", targetMark:"75", difficultyLevel:"moderate" as DifficultyLevel, subjectType:"mixed" as SubjectType, creditHours:"1", weeklyMinutesTarget:"60", color:palette[0], periodIds:[] as number[] };
const subjectCatalog: Record<string,string[]> = {
 primary:["English","Siswati","Mathematics","Science","Social Studies","Environmental Studies","Agriculture","ICT / Computer Studies","Religious Education","Creative Arts","Physical Education","French","Portuguese"],
 secondary:["English Language","English Literature","Siswati","Mathematics","Additional Mathematics","Biology","Chemistry","Physics","Combined Science","Agriculture","Geography","History","Business Studies","Accounting","Economics","Commerce","Computer Science","ICT","French","Portuguese","Development Studies","Design and Technology","Food and Nutrition","Art and Design","Physical Education"],
 college:["Accounting","Business Management","Marketing","Economics","Finance","Human Resource Management","Hospitality Management","Tourism Management","Computer Science","Information Technology","Software Development","Education","Law","Nursing","Engineering","Agriculture","Communications","Project Management","Research Methods"],
 university:["Accounting","Business Administration","Business Management","Marketing","Economics","Finance","Human Resource Management","Hospitality Management","Tourism Management","Computer Science","Information Technology","Software Engineering","Education","Law","Nursing","Medicine","Engineering","Agriculture","Communications","Psychology","Sociology","Political Science","Public Administration","Research Methods","Statistics"]
};
const igcseSubjectCodes:Record<string,string>={
 "Agriculture":"0600","Biology":"0610","Chemistry":"0620","Business Studies":"0450",
 "Computer Science":"0478","Design & Technology":"0445","Economics":"0455",
 "English First Language":"0500","English as a Second Language":"0510",
 "Literature in English":"0475","Food & Nutrition":"0648","Geography":"0460",
 "History":"0470","Information and Communication Technology":"0417",
 "Mathematics":"0580","Additional Mathematics":"0606","Physics":"0625",
 "French":"0520","Combined Science":"0653"
};
const igcseSubjects=[
 "Agriculture","Biology","Chemistry","Business Studies","Computer Science","Design & Technology",
 "Economics","English First Language","English as a Second Language","Literature in English",
 "Food & Nutrition","Geography","History","Information and Communication Technology",
 "Mathematics","Additional Mathematics","Physics","Combined Science","SiSwati"
];
function subjectCodeFor(curriculum:string,name:string):string {
 return /igcse/i.test(curriculum)?(igcseSubjectCodes[name]||""):"";
}
function catalogFor(level:string,curriculum:string):string[] {
 if(/igcse/i.test(curriculum)&&!/primary/i.test(level))return igcseSubjects;
 const key=/primary/i.test(level)?"primary":/college/i.test(level)?"college":/university|tertiary/i.test(level)?"university":"secondary";
 const base=subjectCatalog[key]||subjectCatalog.secondary;
 return curriculum==="IB"?[...base,"Theory of Knowledge","Extended Essay","Creativity, Activity and Service"]:base;
}
type Draft = typeof blank;

export default function SubjectManager({ onOpenPlanner, onSubjectsChanged, onOpenLabs, onOpenAssessments, onOpenMaterials, profile }: { onOpenPlanner:(name:string)=>void; onSubjectsChanged?:()=>void; onOpenLabs?:()=>void; onOpenAssessments?:()=>void; onOpenMaterials?:()=>void; profile:StudentProfile }) {
 const [subjects,setSubjects]=useState<Subject[]>([]);
 const [periods,setPeriods]=useState<AcademicPeriod[]>([]);
 const [draft,setDraft]=useState<Draft>(blank);
 const [customName,setCustomName]=useState("");
 const [editing,setEditing]=useState<number|null>(null);
 const [open,setOpen]=useState(false);
 const [query,setQuery]=useState("");
 const [categoryFilter,setCategoryFilter]=useState("All");
 const [selectedSubjectId,setSelectedSubjectId]=useState<number|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function load(){try{const [s,p]=await Promise.all([plannerDb.subjects.toArray(),plannerDb.academicPeriods.toArray()]);setSubjects(s.sort((a,b)=>a.name.localeCompare(b.name)));setPeriods(p.sort((a,b)=>a.startDate.localeCompare(b.startDate)));setError("");}catch{setError("Could not load subjects from local storage.");}}
 useEffect(()=>{void load();},[]);
 function edit(s?:Subject){setEditing(s?.id??null);setDraft(s?{name:s.name,code:s.code??"",description:s.description??"",category:s.category??"Core",targetMark:String(s.targetMark??75),difficultyLevel:s.difficultyLevel??"moderate",subjectType:s.subjectType??"mixed",creditHours:String(s.creditHours??1),weeklyMinutesTarget:String(s.weeklyMinutesTarget??60),color:s.color,periodIds:s.periodIds??[]}:blank);setCustomName(s && !catalogFor(profile.level,profile.curriculum).includes(s.name)?s.name:"");setError("");setOpen(true);}
 async function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const name=(editing===null && draft.name==="__custom__" ? customName : draft.name).trim(),code=draft.code.trim(),mark=Number(draft.targetMark);if(!name){setError("Enter a subject name.");return;}if(subjects.some(s=>s.id!==editing&&s.name.toLowerCase()===name.toLowerCase())){setError("That subject already exists.");return;}if(code.length>20||draft.description.length>500){setError("The code or description is too long.");return;}if(!Number.isInteger(mark)||mark<0||mark>100){setError("Target mark must be a whole number from 0 to 100.");return;}const credits=Number(draft.creditHours),weeklyMinutes=Number(draft.weeklyMinutesTarget);if(!Number.isFinite(credits)||credits<=0||credits>60||!Number.isInteger(weeklyMinutes)||weeklyMinutes<10||weeklyMinutes>1200){setError("Enter valid credit hours and a weekly study target between 10 and 1,200 minutes.");return;}if(!["very_low","low","moderate","high","very_high"].includes(draft.difficultyLevel)||!["calculation","practical","essay","theory","memorisation","language","mixed"].includes(draft.subjectType)){setError("Choose valid subject workload settings.");return;}if(!palette.includes(draft.color)){setError("Choose a valid colour.");return;}if(draft.periodIds.some(id=>!periods.some(p=>p.id===id))){setError("A selected academic period is no longer available. Refresh and try again.");return;}const old=subjects.find(s=>s.id===editing);const record:Subject={id:editing??Math.max(Date.now(),...subjects.map(s=>s.id+1)),name,color:draft.color,createdAt:old?.createdAt??new Date().toISOString(),code:code||undefined,description:draft.description.trim(),category:draft.category,targetMark:mark,difficultyLevel:draft.difficultyLevel,subjectType:draft.subjectType,creditHours:credits,weeklyMinutesTarget:weeklyMinutes,periodIds:[...new Set(draft.periodIds)]};setBusy(true);try{
  await plannerDb.subjects.put(record);
  if(supabase){
   const {data:{user}}=await supabase.auth.getUser();
   if(user){
    if(old && old.name!==record.name){
     const {error:removeError}=await supabase.from("student_subjects").delete().eq("learner_id",user.id).eq("name",old.name);
     if(removeError) throw new Error("Subject saved on this device, but the old cloud subject could not be updated: "+removeError.message);
    }
    const {error:syncError}=await supabase.from("student_subjects").upsert({learner_id:user.id,name:record.name,subject_code:record.code||null,category:record.category||"Core",description:record.description||"",target_mark:record.targetMark,difficulty_level:record.difficultyLevel,subject_type:record.subjectType,credit_hours:record.creditHours,weekly_minutes_target:record.weeklyMinutesTarget},{onConflict:"learner_id,name"});
    if(syncError) throw new Error("Subject saved on this device, but cloud sync failed: "+syncError.message);
   }
  }
  setOpen(false);await load();onSubjectsChanged?.();
 }catch(reason){setError(reason instanceof Error?reason.message:"Could not save this subject. Check available browser storage.");}finally{setBusy(false);}}
 async function remove(s:Subject){if(!window.confirm("Delete “"+s.name+"”? Existing tasks and study sessions will be retained but unlinked."))return;try{await plannerDb.transaction("rw",plannerDb.subjects,plannerDb.tasks,plannerDb.sessions,async()=>{await plannerDb.subjects.delete(s.id);const [tasks,sessions]=await Promise.all([plannerDb.tasks.where("subjectId").equals(s.id).toArray(),plannerDb.sessions.where("subjectId").equals(s.id).toArray()]);await Promise.all([...tasks.map(t=>plannerDb.tasks.put({...t,subjectId:null})),...sessions.map(x=>plannerDb.sessions.put({...x,subjectId:null}))]);});await load();}catch{setError("Could not delete the subject. Your linked records have been retained.");}}
 const shown=subjects.filter(s=>(s.name+" "+(s.code??"")+" "+(s.description??"")).toLowerCase().includes(query.toLowerCase()));
 return <section className="subject-manager"><div className="subject-manager-toolbar"><div><h2>My subjects</h2><p>{subjects.length} subject{subjects.length===1?"":"s"} · Manage details, targets and academic periods.</p></div><button className="primary-button" onClick={()=>edit()}><Plus size={16}/> Add subject</button></div>
 <label className="subject-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search subjects and codes…" aria-label="Search subjects"/></label>{error&&<p className="onboarding-error" role="alert">{error}</p>}
 {shown.length?<div className="subject-grid">{shown.map(s=><article className="subject-card glass-panel" key={s.id} style={{"--subject-color":s.color} as React.CSSProperties}><div className="subject-card-top"><div className="subject-icon"><BookOpen size={20}/></div><div><button className="icon-button" onClick={()=>edit(s)} aria-label={"Edit "+s.name}><Pencil size={15}/></button><button className="icon-button" onClick={()=>void remove(s)} aria-label={"Delete "+s.name}><Trash2 size={15}/></button></div></div><small className="subject-category">{s.category??"Core"}{s.code?" · "+s.code:""}</small><h3>{s.name}</h3><p>{s.description||"No description added."}</p><div className="subject-target"><Target size={14}/> Target mark <strong>{s.targetMark??75}%</strong></div>{(s.periodIds??[]).map(id=>periods.find(p=>p.id===id)?.title).filter(Boolean).map(n=><small key={n} className="subject-periods"><CalendarDays size={12}/>{n}</small>)}<button className="text-button" onClick={()=>onOpenPlanner(s.name)}>View tasks ↗</button></article>)}</div>:<section className="glass-panel academic-empty"><div className="empty-icon"><BookOpen size={22}/></div><h3>{query?"No subjects found":"Start with your subjects"}</h3><p>{query?"Try another search.":"Add subjects to organise your learning, set targets and link them to academic periods."}</p>{!query&&<button className="secondary-button" onClick={()=>edit()}><Plus size={15}/> Add your first subject</button>}</section>}
 {open&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setOpen(false);}}><section className="task-modal glass-panel subject-modal" role="dialog" aria-modal="true" aria-labelledby="subject-editor-title"><div className="modal-heading"><div><span className="eyebrow">SUBJECT MANAGEMENT</span><h2 id="subject-editor-title">{editing===null?"Add a subject":"Edit subject"}</h2></div><button className="icon-button" disabled={busy} onClick={()=>setOpen(false)} aria-label="Close form">×</button></div><form onSubmit={e=>void save(e)}><label className="field-label">Subject name
{editing!==null ? <select autoFocus required value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value,code:subjectCodeFor(profile.curriculum,e.target.value)}))}>{Array.from(new Set([...catalogFor(profile.level,profile.curriculum),draft.name])).filter(Boolean).map(name=><option key={name}>{name}</option>)}</select> : <select autoFocus required value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value,code:subjectCodeFor(profile.curriculum,e.target.value)}))}><option value="">Choose a subject</option>{catalogFor(profile.level,profile.curriculum).map(name=><option key={name}>{name}</option>)}<option value="__custom__">Other / not listed</option></select>}
{draft.name==="__custom__" && <input required maxLength={80} value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Enter subject name"/>}
</label><div className="form-grid"><label className="field-label">Subject code<input maxLength={20} value={draft.code} onChange={e=>setDraft(v=>({...v,code:e.target.value}))} placeholder="e.g. 0580"/></label><label className="field-label">Category<select value={draft.category} onChange={e=>setDraft(v=>({...v,category:e.target.value}))}>{["Core","Elective","Language","Science","Humanities","Technical / Vocational","Other"].map(x=><option key={x}>{x}</option>)}</select></label></div><label className="field-label">Description<textarea rows={2} maxLength={500} value={draft.description} onChange={e=>setDraft(v=>({...v,description:e.target.value}))} placeholder="Optional subject description"/></label><label className="field-label">Target mark (%)<input type="number" min="0" max="100" step="1" value={draft.targetMark} onChange={e=>setDraft(v=>({...v,targetMark:e.target.value}))}/></label><div className="form-grid"><label className="field-label">Difficulty<select value={draft.difficultyLevel} onChange={e=>setDraft(v=>({...v,difficultyLevel:e.target.value as DifficultyLevel}))}><option value="very_low">Very light</option><option value="low">Light</option><option value="moderate">Moderate</option><option value="high">Hard</option><option value="very_high">Very hard</option></select></label><label className="field-label">Subject type<select value={draft.subjectType} onChange={e=>setDraft(v=>({...v,subjectType:e.target.value as SubjectType}))}><option value="calculation">Calculation</option><option value="practical">Practical</option><option value="essay">Essay / writing</option><option value="theory">Theory</option><option value="memorisation">Memorisation</option><option value="language">Language</option><option value="mixed">Mixed</option></select></label><label className="field-label">Credit hours / workload units<input type="number" min="0.25" max="60" step="0.25" value={draft.creditHours} onChange={e=>setDraft(v=>({...v,creditHours:e.target.value}))}/></label><label className="field-label">Weekly study target (minutes)<input type="number" min="10" max="1200" step="5" value={draft.weeklyMinutesTarget} onChange={e=>setDraft(v=>({...v,weeklyMinutesTarget:e.target.value}))}/></label></div><div className="field-label">Colour<div className="color-options">{palette.map(c=><button type="button" key={c} aria-label={"Choose "+c} aria-pressed={draft.color===c} className={draft.color===c?"color-choice active-color":"color-choice"} style={{background:c}} onClick={()=>setDraft(v=>({...v,color:c}))}/>)}</div></div><fieldset className="subject-period-field"><legend>Academic periods (optional)</legend>{periods.length?periods.map(p=><label key={p.id}><input type="checkbox" checked={draft.periodIds.includes(p.id)} onChange={e=>setDraft(v=>({...v,periodIds:e.target.checked?[...v.periodIds,p.id]:v.periodIds.filter(id=>id!==p.id)}))}/>{p.title} · {p.kind}</label>):<p>Add periods in Academic Calendar first.</p>}</fieldset>{error&&<p className="onboarding-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>setOpen(false)}>Cancel</button><button type="submit" className="primary-button" disabled={busy}>{busy?"Saving…":editing===null?"Add subject":"Save changes"}</button></div></form></section></div>}
 </section>;
}
