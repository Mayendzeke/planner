import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, BookOpen, FileText, Search, ShieldCheck } from "lucide-react";
import type { Subject } from "../data/db";
import { supabase } from "../lib/supabase";
import AssignedAssessments from "./AssignedAssessments";
import "./PastPaperLibrary.css";

type ExamPaper = {
  id: string;
  title: string;
  paper_kind: string;
  examination_board: string | null;
  curriculum_name: string | null;
  qualification_level: string | null;
  grade_or_form: string | null;
  subject_name: string;
  paper_number: string | null;
  examination_session: string | null;
  examination_year: number | null;
  language: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  visibility: string;
};

const MINIMUM_OFFICIAL_PAPERS = 4;
const PAPER_FIVE_PREFIX = "Paper 5 - MIΛ original mock examination";
const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ");

type PaperSource = {
  id: string;
  title: string;
  provider: string;
  level: "Primary" | "Secondary" | "Tertiary";
  curriculum?: string;
  url: string;
  detail: string;
};

const PAPER_SOURCES: PaperSource[] = [
  { id:"epc", title:"Grade 7 · EPC", provider:"MTN Khanyisa / MoET–ECESWA archive", level:"Primary", curriculum:"EPC", url:"https://www.khanyisa.online/educare/exampapers/grade7/", detail:"Ministry/ECESWA subject papers and downloadable PDFs for 2018–2021." },
  { id:"jc", title:"Form 3 · Junior Certificate", provider:"MTN Khanyisa / MoET–ECESWA archive", level:"Secondary", curriculum:"JC", url:"https://www.khanyisa.online/educare/exampapers/form3/", detail:"Ministry/ECESWA subject papers and downloadable PDFs for 2018–2021." },
  { id:"egcse", title:"Form 5 · EGCSE", provider:"MTN Khanyisa / MoET–ECESWA archive", level:"Secondary", curriculum:"EGCSE", url:"https://www.khanyisa.online/educare/exampapers/form5/", detail:"Ministry/ECESWA subject papers and downloadable PDFs for 2018–2021." },
  { id:"cambridge-igcse", title:"Cambridge IGCSE · Official subject papers", provider:"Cambridge International Education", level:"Secondary", curriculum:"IGCSE", url:"https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-upper-secondary/cambridge-igcse/", detail:"Choose your syllabus to open official past papers, examiner reports and specimen papers. Some additional resources are restricted to registered schools." },
  { id:"uneswa-course", title:"UNESWA · Search by course code", provider:"University of Eswatini Library", level:"Tertiary", url:"https://www.library.uneswa.ac.sz/pastpapers.php", detail:"Search the university's indexed 2022–2024 past-paper catalogue by course code." },
  { id:"uneswa-network", title:"UNESWA · Library archive", provider:"University of Eswatini Library", level:"Tertiary", url:"https://www.library.uneswa.ac.sz/papers.html", detail:"Historic archive from 2005 onward; access requires the university network." },
];

export default function PastPaperLibrary({ subjects, curriculum = "", educationLevel = "" }: { subjects: Subject[]; curriculum?: string; educationLevel?: string }) {
  const curriculumKey = normalize(curriculum);
  const levelKey = normalize(educationLevel);
  const isTertiary = /tertiary|university|college/.test(levelKey);
  const matchingSources = PAPER_SOURCES.filter(source => source.level === "Tertiary"
    ? isTertiary
    : Boolean(source.curriculum) && curriculumKey.includes(normalize(source.curriculum || "")));
  const schoolSources = matchingSources.filter(source => source.level !== "Tertiary");
  const tertiarySources = matchingSources.filter(source => source.level === "Tertiary");
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [paperFiveRefreshKey,setPaperFiveRefreshKey] = useState(0);
  const [paperFiveStatus,setPaperFiveStatus] = useState("");
  const [paperFiveError,setPaperFiveError] = useState("");
  const [paperFiveGenerating,setPaperFiveGenerating] = useState(false);
  const [generationTrigger,setGenerationTrigger] = useState(0);
  const paperFiveInFlight=useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) {
        if (active) { setError("The examination library is unavailable while offline."); setLoading(false); }
        return;
      }
      if (!subjects.length) { setPapers([]); setLoading(false); return; }
      setLoading(true);
      setError("");
      try {
        const { data, error: paperError } = await supabase.from("studyspace_exam_papers")
          .select("id,title,paper_kind,examination_board,curriculum_name,qualification_level,grade_or_form,subject_name,paper_number,examination_session,examination_year,language,duration_minutes,total_marks,visibility")
          .eq("country", "Eswatini")
          .eq("verification_status", "approved")
          .eq("paper_kind", "past_examination")
          .order("examination_year", { ascending: false })
          .limit(300);
        if (paperError) throw paperError;
        if (active) setPapers((data || []) as ExamPaper[]);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "The examination library could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [subjects]);

  useEffect(() => {
    if (!selectedSubject || !supabase) return;
    const client = supabase;
    let active = true;
    const ensurePaperFive = async () => {
      if (paperFiveInFlight.current) return;
      paperFiveInFlight.current=true;
      setPaperFiveGenerating(true);
      setPaperFiveError("");
      try {
        const {data:authState,error:authError}=await client.auth.getUser();
        if(authError||!authState.user)throw new Error("Sign in again to prepare your MIΛ mock paper.");
        const learnerId=authState.user.id;
        const {data:requests,error:requestError}=await client.from("learner_practice_requests")
          .select("id,status,exercise_assignment_id,created_at,updated_at")
          .eq("learner_id",learnerId)
          .eq("subject_name",selectedSubject)
          .like("topic",PAPER_FIVE_PREFIX+"%")
          .order("created_at",{ascending:false})
          .limit(50);
        if(requestError)throw requestError;
        const latest=requests?.[0]??null;
        const invoke=async(action:string,extra:Record<string,unknown>={})=>{
          const {data,error}=await client.functions.invoke("assessment-scheduler",{body:{action,...extra}});
          if(error)throw error;
          if(data?.success===false)throw new Error(String(data.error||"MIΛ could not prepare the mock paper."));
          return data;
        };
        if(latest&&["queued","processing","waiting_for_material","waiting_for_study_pack"].includes(latest.status)){
          setPaperFiveStatus("MIΛ is preparing Paper 5 from the registered subject and verified syllabus context.");
          await invoke("process_practice_requests");
          if(active)setPaperFiveRefreshKey(value=>value+1);
          return;
        }
        if(latest?.status==="failed"){
          setPaperFiveStatus("A previous Paper 5 request needs to be retried.");
          await invoke("retry_practice_request",{requestId:latest.id});
          await invoke("process_practice_requests");
          if(active)setPaperFiveRefreshKey(value=>value+1);
          return;
        }
        if(latest?.status==="ready"&&latest.exercise_assignment_id){
          const {data:submitted,error:attemptError}=await client.from("exercise_attempts")
            .select("id,submitted_at")
            .eq("learner_id",learnerId)
            .eq("assignment_id",latest.exercise_assignment_id)
            .not("submitted_at","is",null)
            .limit(1);
          if(attemptError)throw attemptError;
          if(!submitted?.length){
            setPaperFiveStatus("Paper 5 is ready in the MIΛ-generated section. It is an original mock examination, not a historical past paper.");
            return;
          }
        }
        const version=(requests?.length??0)+1;
        const topic=PAPER_FIVE_PREFIX+" #"+version;
        setPaperFiveStatus("MIΛ is generating the next Paper 5 because no unattempted mock paper is waiting.");
        await invoke("request_practice",{
          subjectName:selectedSubject,
          topic,
          questionCount:20,
          difficulty:"adaptive",
        });
        await invoke("process_practice_requests");
        if(active)setPaperFiveRefreshKey(value=>value+1);
      } catch(reason) {
        if(active)setPaperFiveError(reason instanceof Error?reason.message:"MIΛ Paper 5 could not be prepared right now.");
      } finally {
        paperFiveInFlight.current=false;
        if(active)setPaperFiveGenerating(false);
      }
    };
    void ensurePaperFive();
    return()=>{active=false;};
  },[selectedSubject,generationTrigger]);

  useEffect(()=>{
    if(!supabase||!selectedSubject)return;
    const client=supabase;
    let channel:ReturnType<typeof client.channel>|null=null;
    let alive=true;
    void (async()=>{
      const {data}=await client.auth.getUser();
      if(!alive||!data.user)return;
      channel=client.channel("paper-five-replenishment-"+data.user.id)
        .on("postgres_changes",{event:"*",schema:"public",table:"exercise_attempts",filter:"learner_id=eq."+data.user.id},()=>{
          setGenerationTrigger(value=>value+1);
        })
        .subscribe();
    })();
    return()=>{
      alive=false;
      if(channel)void client.removeChannel(channel);
    };
  },[selectedSubject]);

  const subjectsWithPapers = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return subjects.map(subject => {
      const subjectPapers = papers.filter(paper => normalize(paper.subject_name) === normalize(subject.name));
      const visiblePapers = term ? subjectPapers.filter(paper => [
        paper.title, paper.subject_name, paper.examination_board, paper.curriculum_name,
        paper.qualification_level, paper.grade_or_form, paper.paper_number,
        paper.examination_session, paper.examination_year,
      ].join(" ").toLocaleLowerCase().includes(term)) : subjectPapers;
      return { subject, papers: visiblePapers, total: subjectPapers.length };
    }).filter(item => !term || item.papers.length || item.subject.name.toLocaleLowerCase().includes(term));
  }, [papers, query, subjects]);

  const active = subjectsWithPapers.find(item => item.subject.name === selectedSubject);

  return (
    <section className="past-paper-library">
      <header className="past-paper-library-header">
        <div>
          <span className="eyebrow">IN-APP EXAMINATION CENTRE</span>
          <h3>Past examination papers</h3>
          <p>Choose one of your registered subjects. Open a paper and answer its questions inside Study Space—your work is saved to your account.</p>
        </div>
        <div className="past-paper-protection"><ShieldCheck size={17} /> Study Space assessment workspace</div>
      </header>
      <label className="past-paper-search">
        <Search size={17} />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your subjects, examination years or paper titles…" />
      </label>
      {error && <p className="past-paper-error" role="alert">{error}</p>}
      {!subjects.length ? (
        <div className="past-paper-empty"><strong>No subjects selected yet.</strong><br/>Add your subjects in your learner profile. Only your selected subjects appear in this examination centre.</div>
      ) : selectedSubject && active ? (
        <>
          <div className="past-paper-viewer-heading">
            <button type="button" className="secondary-button" onClick={() => setSelectedSubject("")}><ArrowLeft size={16} /> All my subjects</button>
            <div><span className="eyebrow">SELECTED SUBJECT</span><h3>{active.subject.name}</h3></div>
          </div>
          <div className="past-paper-coverage">
            <div><strong>{active.total} of {MINIMUM_OFFICIAL_PAPERS}</strong><span>official past papers currently approved</span></div>
            <div className="past-paper-coverage-track"><span style={{ width: Math.min(100, active.total / MINIMUM_OFFICIAL_PAPERS * 100) + "%" }} /></div>
            <p>{active.total >= MINIMUM_OFFICIAL_PAPERS
              ? "The minimum archive target has been reached for this subject."
              : "Authentic historical papers are currently listed below through their original provider archives. MIΛ prepares a separate original Paper 5 for revision; generated questions are never presented as an old examination."}</p>
          </div>
          <div className="past-paper-section-heading"><FileText size={18}/><div><h4>Available papers for this subject</h4><p>Select a paper below to open its questions in the Study Space answer workspace. Type into the answer boxes, save your progress and submit when finished.</p></div></div>
          <div className="past-paper-section-heading official"><BookOpen size={18}/><div><h4>Official papers and source archives</h4><p>Open original examination papers from their issuing or recognised provider. Where a provider restricts redistribution, Study Space opens the source instead of copying its PDF into our storage.</p></div></div>
          <section className="past-paper-source-panel" aria-label="Verified past-paper sources">
            {schoolSources.length ? <div className="past-paper-source-grid">
              {schoolSources.map(source=><article className="past-paper-source-card" key={source.id}>
                <span className="past-paper-source-level">{source.level}</span><strong>{source.title}</strong><small>{source.provider}</small><p>{source.detail}</p><a href={source.url} target="_blank" rel="noreferrer">Open paper archive <span aria-hidden="true">↗</span></a>
              </article>)}
            </div> : <p className="past-paper-source-empty">No verified external archive is currently linked to {curriculum ? "the " + curriculum + " curriculum" : "your selected curriculum"}. MIΛ-generated practice remains available separately below.</p>}
            {tertiarySources.length > 0 && <>
              <div className="past-paper-tertiary-heading"><strong>Tertiary examination collections</strong><span>Availability and sign-in requirements are set by each institution.</span></div>
              <div className="past-paper-source-grid">
                {tertiarySources.map(source=><article className="past-paper-source-card" key={source.id}>
                  <span className="past-paper-source-level">{source.level}</span><strong>{source.title}</strong><small>{source.provider}</small><p>{source.detail}</p><a href={source.url} target="_blank" rel="noreferrer">Open paper archive <span aria-hidden="true">↗</span></a>
                </article>)}
              </div>
            </>}
          </section>
          <div className="past-paper-section-heading generated"><BookOpen size={18}/><div><h4>Paper 5 · MIΛ-generated original mock examination</h4><p>For each selected subject, Study Space automatically prepares an original 20-question mock paper using the learner's level and available verified course context. It is clearly distinguished from historical papers.</p></div></div>
          <p className="past-paper-generator-status" role="status">{paperFiveGenerating?"Preparing Paper 5…":paperFiveStatus||"MIΛ will keep one unattempted Paper 5 available for this subject."}</p>
          {paperFiveError&&<p className="past-paper-error" role="alert">{paperFiveError}</p>}
          <AssignedAssessments
            assignmentType="past_paper"
            subjectFilter={active.subject.name}
            heading={active.subject.name + " · Interactive past papers"}
            description="Answer questions directly in Study Space. Your answers and results are saved to your learner record."
            compact
          />
          <div className="past-paper-section-heading generated"><BookOpen size={18}/><div><h4>MIΛ-generated practice tests</h4><p>Original practice questions based on your subject, grade, available syllabus references and learning objectives. These are clearly kept separate from authentic historical papers.</p></div></div>
          <AssignedAssessments
            assignmentType="practice"
            refreshKey={paperFiveRefreshKey}
            subjectFilter={active.subject.name}
            heading={active.subject.name + " · MIΛ practice tests"}
            description="Open a saved practice test and answer it inside Study Space. These are generated revision assessments, not historical examination papers."
            compact
          />
          <p className="past-paper-generated-note">MIΛ uses verified syllabus references and approved assessment patterns when available. Historical question wording is never copied into generated practice tests.</p>
        </>
      ) : (
        <>
          <div className="past-paper-section-heading"><BookOpen size={18}/><div><h4>My registered subjects</h4><p>Only subjects selected in your learner profile are listed.</p></div></div>
          {loading ? <div className="past-paper-empty">Loading your subject examination library…</div> : (
            <div className="past-paper-subject-grid">
              {subjectsWithPapers.map(item => (
                <button type="button" className="past-paper-subject-card" key={item.subject.id} onClick={() => setSelectedSubject(item.subject.name)}>
                  <span className="past-paper-subject-icon"><BookOpen size={19}/></span>
                  <strong>{item.subject.name}</strong>
                  <small>{item.total} approved official paper{item.total===1?"":"s"} · target {MINIMUM_OFFICIAL_PAPERS}</small>
                  <span className="past-paper-subject-progress"><i style={{width:Math.min(100,item.total/MINIMUM_OFFICIAL_PAPERS*100)+"%"}}/></span>
                </button>
              ))}
              {!subjectsWithPapers.length && <div className="past-paper-empty">No selected subjects match your search.</div>}
            </div>
          )}
        </>
      )}
      <p className="past-paper-rights-note">Authentic examination papers are only distributed when their source and rights status permit it. Generated MIΛ examinations are clearly distinguished from historical examination papers.</p>
    </section>
  );
}
