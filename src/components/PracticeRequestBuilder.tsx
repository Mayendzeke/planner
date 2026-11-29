import { useEffect, useRef, useState } from "react";
import { BookOpen, CheckCircle2, Clock3, LoaderCircle, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import type { Subject } from "../data/db";
import { supabase } from "../lib/supabase";

type PracticeRequest = {
  id: string;
  subject_name: string;
  topic: string;
  question_count: number;
  status: string;
  exercise_assignment_id: string | null;
  error_message: string | null;
  created_at: string;
  language?: string;
  updated_at?: string;
};

const statusLabel: Record<string,string> = {
  queued: "Waiting for the central assessment engine",
  processing: "Preparing your test",
  waiting_for_material: "Waiting for learning material",
  waiting_for_study_pack: "Waiting for learning material",
  ready: "Stored practice test ready",
  failed: "Could not be prepared",
  cancelled: "Cancelled",
};
const statusLabelSiSwati: Record<string,string> = {
  queued: "Kulindwe injini yekuhlola",
  processing: "Silungiselela sivivinyo sakho",
  waiting_for_material: "Kulindwe tintfo tekufundza",
  waiting_for_study_pack: "Kulindwe tintfo tekufundza",
  ready: "Sivivinyo lesigciniwe silungile",
  failed: "Asikakhoni kulungiswa",
  cancelled: "Sikhanseliwe",
};

export default function PracticeRequestBuilder({
  subjects,
  onRefreshAssignments,
}: {
  subjects: Subject[];
  onRefreshAssignments: () => void;
}) {
  const [subjectName,setSubjectName] = useState(subjects[0]?.name || "");
  const [topic,setTopic] = useState("");
  const [questionCount,setQuestionCount] = useState("10");
  const [difficulty,setDifficulty] = useState("adaptive");
  const [language,setLanguage] = useState("English");
  const [requests,setRequests] = useState<PracticeRequest[]>([]);
  const [loading,setLoading] = useState(true);
  const [submitting,setSubmitting] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const [retryingId,setRetryingId] = useState<string|null>(null);
  const processInFlight = useRef(false);
  const subjectRequiresSiSwati = /si\s*swati/i.test(subjectName);
  const effectiveLanguage = subjectRequiresSiSwati ? "SiSwati" : language;

  async function loadRequests() {
    if (!supabase) { setRequests([]); setLoading(false); return; }
    try {
      const {data:authState,error:authError} = await supabase.auth.getUser();
      if (authError || !authState.user) { setRequests([]); return; }
      const {data,error:queryError} = await supabase.from("learner_practice_requests")
        .select("id,subject_name,topic,question_count,language,status,exercise_assignment_id,error_message,created_at,updated_at")
        .eq("learner_id",authState.user.id).order("created_at",{ascending:false}).limit(12);
      if (queryError) throw queryError;
      const nextRequests=(data || []) as PracticeRequest[];
      setRequests(nextRequests);
      setLoading(false);
      const shouldProcess=nextRequests.some(item=>item.status==="queued" || (item.status==="processing" && Date.now()-Date.parse(item.updated_at||item.created_at)>4*60*1000));
      if(shouldProcess&&!processInFlight.current){
        processInFlight.current=true;
        try{
          const {error:processError}=await supabase.functions.invoke("assessment-scheduler",{body:{action:"process_practice_requests"}});
          if(processError)throw processError;
          const {data:latest,error:latestError}=await supabase.from("learner_practice_requests")
            .select("id,subject_name,topic,question_count,language,status,exercise_assignment_id,error_message,created_at")
            .eq("learner_id",authState.user.id).order("created_at",{ascending:false}).limit(12);
          if(latestError)throw latestError;
          setRequests((latest||[]) as PracticeRequest[]);
          onRefreshAssignments();
        }catch(processError){
          setError(processError instanceof Error?processError.message:"Queued practice requests could not be processed.");
        }finally{
          processInFlight.current=false;
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Practice requests could not be refreshed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!subjects.some(item=>item.name===subjectName)) setSubjectName(subjects[0]?.name || "");
  },[subjects,subjectName]);

  useEffect(() => {
    if (!supabase) return;
    void (async()=>{
      const {data:authState}=await supabase.auth.getUser();
      if (!authState.user) return;
      const {data:preferences}=await supabase.from("assessment_schedule_preferences").select("language").eq("learner_id",authState.user.id).maybeSingle();
      if (preferences?.language) setLanguage(String(preferences.language));
    })();
  },[]);

  useEffect(() => {
    void loadRequests();
    const timer=window.setInterval(()=>void loadRequests(),20000);
    const onFocus=()=>{if(document.visibilityState==="visible")void loadRequests();};
    window.addEventListener("focus",onFocus);
    return ()=>{window.clearInterval(timer);window.removeEventListener("focus",onFocus);};
  },[]);

  async function requestPractice(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!supabase||!subjectName||submitting)return;
    setSubmitting(true);setError("");setNotice("");
    try {
      const {data,error:invokeError}=await supabase.functions.invoke("assessment-scheduler",{
        body:{
          action:"request_practice",
          subjectName,
          topic:topic.trim(),
          questionCount:Number(questionCount),
          difficulty,
          language:effectiveLanguage,
        },
      });
      if(invokeError) {
        const context=(invokeError as {context?:Response}).context;
        if(context instanceof Response) {
          try {
            const payload=await context.clone().json();
            throw new Error(payload.error||payload.message||"The practice request could not be saved.");
          } catch(reason) {
            if(reason instanceof Error&&reason.message!=="Unexpected end of JSON input")throw reason;
          }
        }
        throw invokeError;
      }
      if(!data?.success)throw new Error(data?.error||"The practice request could not be saved.");
      setTopic("");
      setNotice(String(data.message||"Your practice request has been saved."));
      void loadRequests();
      onRefreshAssignments();
    } catch(reason) {
      setError(reason instanceof Error?reason.message:"The practice request could not be saved. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function retryRequest(requestId:string) {
    if(!supabase||retryingId)return;
    setRetryingId(requestId);setError("");setNotice("");
    try{
      const {data,error:invokeError}=await supabase.functions.invoke("assessment-scheduler",{body:{action:"retry_practice_request",requestId}});
      if(invokeError)throw invokeError;
      if(!data?.success)throw new Error(data?.error||"This request could not be returned to the queue.");
      setNotice("Your saved practice test has been returned to the queue.");
      void loadRequests();
      onRefreshAssignments();
    }catch(reason){
      setError(reason instanceof Error?reason.message:"The saved practice request could not be retried.");
    }finally{
      setRetryingId(null);
    }
  }

  const formatDate=(value:string)=>new Date(value).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  return <section className="practice-request-workspace">
    <section className="practice-request-card">
      <div className="practice-request-heading">
        <span className="practice-request-icon"><Sparkles size={19}/></span>
        <div><span className="eyebrow">{subjectRequiresSiSwati ? "KUTETAYETA LOKUHAMBISANA NAWE" : "PERSONALISED PRACTICE"}</span><h3>{subjectRequiresSiSwati ? "Cela sivivinyo sekutetayeta lesigciniwe" : "Request a stored practice test"}</h3>
          <p>{subjectRequiresSiSwati ? "Khetsa sifundvo sakho nesihloko. Injini yekuhlola yeStudySpace ilungisa iphinde igcine sivivinyo sakho isebentisa tintfo tekufundza letivunyiwe nangabe tikhona; nangabe tingekho, isebentisa kubuyeketa lokubhalwe ngalokucacile njengelwati lwesifundvo jikelele. IMonitor ingahlola lomsebenti, kodvwa ayivumeli sivivinyo sakho sekutetayeta." : "Choose a registered subject and topic. The central StudySpace assessment engine prepares and saves your test using approved learning material when available, or clearly labelled general revision when it is not. Monitor can inspect the activity, but does not approve your personal practice tests."}</p>
        </div>
      </div>
      <form className="practice-request-form" onSubmit={requestPractice}>
        <label>{subjectRequiresSiSwati ? "Sifundvo" : "Subject"}
          <select value={subjectName} onChange={event=>setSubjectName(event.target.value)} required disabled={!subjects.length}>
            {subjects.map(item=><option key={item.id} value={item.name}>{item.name}</option>)}
          </select>
        </label>
        <label>{subjectRequiresSiSwati ? "Sihloko (akukaphoqeleki)" : "Topic (optional)"}
          <input value={topic} onChange={event=>setTopic(event.target.value)} maxLength={180} placeholder={subjectRequiresSiSwati ? "sib. Tigaba Temabito, Taga, imisho" : "e.g. Linear equations, poetry analysis"}/>
        </label>
        <label>{subjectRequiresSiSwati ? "Imibuto" : "Questions"}
          <select value={questionCount} onChange={event=>setQuestionCount(event.target.value)}>
            <option value="5">5 {subjectRequiresSiSwati ? "imibuto" : "questions"}</option><option value="10">10 {subjectRequiresSiSwati ? "imibuto" : "questions"}</option><option value="15">15 {subjectRequiresSiSwati ? "imibuto" : "questions"}</option><option value="20">20 {subjectRequiresSiSwati ? "imibuto" : "questions"}</option>
          </select>
        </label>
        <label>{subjectRequiresSiSwati ? "Lizinga lebumatima" : "Difficulty"}
          <select value={difficulty} onChange={event=>setDifficulty(event.target.value)}>
            <option value="adaptive">{subjectRequiresSiSwati ? "Kuhambisana nekuchubeka kwakho" : "Adapt to my progress"}</option><option value="foundation">{subjectRequiresSiSwati ? "Sisekelo" : "Foundation"}</option><option value="standard">{subjectRequiresSiSwati ? "Lokujwayelekile" : "Standard"}</option><option value="challenge">{subjectRequiresSiSwati ? "Inselele" : "Challenge"}</option>
          </select>
        </label>
        <label>{subjectRequiresSiSwati ? "Lulwimi lwemibuto nemiyalelo" : "Questions &amp; instructions language"}
          <select value={effectiveLanguage} onChange={event=>setLanguage(event.target.value)} disabled={subjectRequiresSiSwati}>
            <option>English</option><option>SiSwati</option><option>French</option><option>Portuguese</option><option>Afrikaans</option><option>Arabic</option><option>Mandarin Chinese</option><option>Spanish</option>
          </select>
        </label>
        {subjectRequiresSiSwati&&<small className="practice-request-language-note">Lesi sifundvo sisebentisa SiSwati kuyo yonkhe imibuto, timphendvulo nemiyalelo.</small>}
        <button className="primary-button practice-request-submit" type="submit" disabled={submitting||!subjects.length}>
          {submitting?<><LoaderCircle size={15} className="practice-request-spin"/> {subjectRequiresSiSwati ? "Silungiselela sicelo…" : "Preparing request…"}</>:<><BookOpen size={15}/> {subjectRequiresSiSwati ? "Lungisa sivivinyo sekutetayeta" : "Prepare practice test"}</>}
        </button>
      </form>
      {notice&&<p className="practice-request-message success" role="status"><CheckCircle2 size={15}/>{subjectRequiresSiSwati ? "Sicelo sakho sigcinwe. Injini yekuhlola yeStudySpace isilungiselela sivivinyo sakho." : notice}</p>}
      {error&&<p className="practice-request-message error" role="alert">{subjectRequiresSiSwati ? "Sicelo asikakhoni kulungiswa. Hlola luchumano uphindze wetame." : error}</p>}
    </section>
    <section className="practice-request-history">
      <div className="practice-request-history-heading"><div><span className="eyebrow">{subjectRequiresSiSwati ? "TICELO TAKHO LETIGCINWE" : "YOUR SAVED REQUESTS"}</span><h3>{subjectRequiresSiSwati ? "Tivivinyo tekutetayeta letigciniwe" : "Saved practice tests"}</h3></div><button className="text-button" type="button" onClick={()=>void loadRequests()}><RefreshCw size={14}/>{subjectRequiresSiSwati ? "Vuselela" : "Refresh"}</button></div>
      {loading?<div className="practice-request-empty"><LoaderCircle size={17}/> {subjectRequiresSiSwati ? "Kulayishwa ticelo takho…" : "Loading your practice requests…"}</div>
      :requests.length?<div className="practice-request-list">{requests.map(item=><article key={item.id} className="practice-request-row">
        <div><strong>{item.subject_name}{item.topic?" · "+item.topic:""}</strong><p>{item.question_count} { /si\\s*swati/i.test(item.subject_name) ? "imibuto" : "questions" } · {item.language||"English"} · {formatDate(item.created_at)}</p>{item.error_message&&item.status==="failed"&&<small>{/si\\s*swati/i.test(item.subject_name) ? "Sivivinyo asikakhoni kulungiswa. Phindza wetame." : item.error_message}</small>}</div>
        <div className="practice-request-row-actions">
          <span className={"practice-request-status status-"+item.status}><i/>{/si\\s*swati/i.test(item.subject_name) ? (statusLabelSiSwati[item.status]||item.status) : (statusLabel[item.status]||item.status)}</span>
          {item.status==="failed"&&<button type="button" className="secondary-button practice-request-retry" onClick={()=>void retryRequest(item.id)} disabled={retryingId!==null}>
            {retryingId===item.id?<LoaderCircle size={13} className="practice-request-spin"/>:<RotateCcw size={13}/>}
            {retryingId===item.id?(/si\\s*swati/i.test(item.subject_name)?"Kuyaphindvwa kuyetama…":"Retrying…"):(/si\\s*swati/i.test(item.subject_name)?"Phindza wetame sivivinyo":"Retry test")}
          </button>}
        </div>
      </article>)}</div>
      :<div className="practice-request-empty"><Clock3 size={18}/><span>{subjectRequiresSiSwati ? "Tivivinyo loticelile titovela lapha ngemva kwekutsi utfumele sicelo." : "Your requested practice tests will appear here after you submit one."}</span></div>}
      <p className="practice-request-footnote">{subjectRequiresSiSwati ? "Tivivinyo, imibuto, timphendvulo, imizamo nekuchubeka kugcinwa ngehlukana nemlandvo wakho weMIΛ futsi kuyabonakala kuMonitor." : "Tests, questions, answer keys, attempts and progress are stored separately from your MIΛ chat history and are visible in Monitor for oversight."}</p>
    </section>
  </section>;
}
