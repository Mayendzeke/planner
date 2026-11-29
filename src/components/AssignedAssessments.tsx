import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, Clock3, LoaderCircle, Send, ShieldCheck, Trophy } from "lucide-react";
import { supabase } from "../lib/supabase";
import { studentStorageKey } from "../lib/studentStorage";

type Question = {
  id: string;
  question_type: string;
  prompt: string;
  points: number;
  content: { options?: string[]; pairs?: { left: string; right: string }[]; topic?: string; difficulty?: string; clue?: string };
};
type Assignment = {
  id: string;
  assignment_type?: string;
  due_at: string | null;
  available_at: string;
  set: { id: string; title: string; subject_name: string; instructions: string; duration_minutes: number; grade: string; curriculum: string };
  questions: Question[];
};
type Submission = { score: number; totalPoints: number; percentage: number; manualReview: number; aiMarked: number; markingStatus: string; markingNotice: string; teacherFeedback?: string; results: Record<string,{correct:boolean|null;points:number;awarded:number;explanation?:string;markingMethod?:string;confidence?:number;status?:string}> };
type StoredAttempt = { score:number; total_points:number; submitted_at:string; marked_at:string|null; teacher_feedback:string; marking_status:string; teacher_review_required:boolean; ai_marked_at:string|null; marking_details:Record<string,unknown>; manual_marks:Record<string,number>; answers:Record<string,unknown>|null };
type AssignmentActivity = { assignment_id:string; status:string; answered_count:number; total_questions:number; started_at:string|null; last_activity_at:string|null; completed_at:string|null };
type PastPaperView = "available"|"in_progress"|"completed";

function normalizeQuestionType(value: string): string {
  return String(value || "").trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function getQuestionOptions(question: Question): string[] {
  const content = (question.content && typeof question.content === "object" ? question.content : {}) as Record<string, unknown>;
  const raw = Array.isArray(content.options) ? content.options
    : Array.isArray(content.choices) ? content.choices
    : Array.isArray(content.answer_options) ? content.answer_options
    : Array.isArray(content.answers) ? content.answers : [];
  return raw.map(option => {
    if (typeof option === "string" || typeof option === "number") return String(option).trim();
    if (option && typeof option === "object") {
      const item = option as Record<string, unknown>;
      return String(item.label ?? item.text ?? item.value ?? "").trim();
    }
    return "";
  }).filter(Boolean);
}

type AssignedAssessmentsProps={assignmentType?:"teacher_assignment"|"scheduled_assessment"|"practice"|"past_paper"|"non_practice";refreshKey?:number;subjectFilter?:string;heading?:string;description?:string;compact?:boolean};

export default function AssignedAssessments({assignmentType,refreshKey,subjectFilter,heading,description,compact=false}:AssignedAssessmentsProps={}) {
  const [assignments,setAssignments] = useState<Assignment[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [activeId,setActiveId] = useState("");
  const [answers,setAnswers] = useState<Record<string,unknown>>({});
  const [busy,setBusy] = useState(false);
  const [submission,setSubmission] = useState<Submission|null>(null);
  const [attemptsByAssignment,setAttemptsByAssignment] = useState<Record<string,StoredAttempt>>({});
  const [activityByAssignment,setActivityByAssignment] = useState<Record<string,AssignmentActivity>>({});
  const [paperView,setPaperView] = useState<PastPaperView>("available");
  const [reviewingId,setReviewingId] = useState("");
  const [draftSaveError,setDraftSaveError] = useState(false);
  const [activitySyncError,setActivitySyncError] = useState("");
  const [learnerId,setLearnerId] = useState("");
  const refreshInFlight=useRef(false);
  const hasLoadedOnce=useRef(false);

  const refresh = useCallback(async () => {
    if(refreshInFlight.current)return;
    if(!supabase){setError("StudySpace cloud access is not configured.");setLoading(false);hasLoadedOnce.current=true;return;}
    refreshInFlight.current=true;
    if(!hasLoadedOnce.current)setLoading(true);
    setError("");
    try {
      const {data:authState,error:authError}=await supabase.auth.getUser();
      if(authError||!authState.user) throw new Error("Sign in again to load your assigned assessments.");
      setLearnerId(authState.user.id);
      const {data:assigned,error:assignmentError}=await supabase.from("exercise_assignments")
        .select("id,exercise_set_id,due_at,available_at,assignment_type")
        .eq("learner_id",authState.user.id)
        .order("available_at",{ascending:true});
      if(assignmentError) throw assignmentError;
      const rows=(assigned||[]).filter(row=>!assignmentType||(assignmentType==="non_practice"?row.assignment_type!=="practice"&&row.assignment_type!=="past_paper":row.assignment_type===assignmentType));
      if(!rows.length){setAssignments([]);setAttemptsByAssignment({});setActivityByAssignment({});setLoading(false);return;}
      const ids=[...new Set(rows.map(row=>row.exercise_set_id))];
      const [{data:sets,error:setError},{data:questions,error:questionError},{data:attemptRows,error:attemptError},{data:activityRows,error:activityError}]=await Promise.all([
        supabase.from("exercise_sets").select("id,title,subject_name,instructions,duration_minutes,grade,curriculum").in("id",ids).eq("is_published",true),
        supabase.from("exercise_questions").select("id,exercise_set_id,position,question_type,prompt,points,content").in("exercise_set_id",ids).order("position"),
        supabase.from("exercise_attempts").select("assignment_id,score,total_points,submitted_at,marked_at,teacher_feedback,marking_status,teacher_review_required,ai_marked_at,marking_details,manual_marks,answers")
          .eq("learner_id",authState.user.id).in("assignment_id",rows.map(row=>row.id)).order("submitted_at",{ascending:false}),
        supabase.from("student_assessment_activity").select("assignment_id,status,answered_count,total_questions,started_at,last_activity_at,completed_at")
          .eq("learner_id",authState.user.id).in("assignment_id",rows.map(row=>row.id)),
      ]);
      if(setError) throw setError;
      if(questionError) throw questionError;
      if(attemptError) throw attemptError;
      if(activityError) throw activityError;
      const latestAttempts:Record<string,StoredAttempt>={};
      for(const attempt of attemptRows||[]) if(!latestAttempts[attempt.assignment_id]) latestAttempts[attempt.assignment_id]=attempt as StoredAttempt;
      setAttemptsByAssignment(latestAttempts);
      setActivityByAssignment(Object.fromEntries((activityRows||[]).map(row=>[row.assignment_id,row as AssignmentActivity])));
      const setMap=new Map((sets||[]).map(set=>[set.id,set]));
      const next:Assignment[]=[];
      for(const row of rows){
        const set=setMap.get(row.exercise_set_id);
        if(!set) continue;
        next.push({
          id:row.id,assignment_type:row.assignment_type,due_at:row.due_at,available_at:row.available_at,
          set:set as Assignment["set"],
          questions:(questions||[]).filter(q=>q.exercise_set_id===set.id) as Question[],
        });
      }
      setAssignments(next);
    } catch(reason) {
      setError(reason instanceof Error?reason.message:"Assigned assessments could not be loaded.");
    } finally {
      hasLoadedOnce.current=true;
      refreshInFlight.current=false;
      setLoading(false);
    }
  },[assignmentType]);

  useEffect(()=>{
    void refresh();
    const onFocus=()=>{if(document.visibilityState==="visible")void refresh();};
    window.addEventListener("focus",onFocus);
    return()=>window.removeEventListener("focus",onFocus);
  },[refresh,refreshKey]);

  useEffect(()=>{
    if(!supabase||!learnerId)return;
    const channel=supabase.channel("student-assigned-assessments-"+learnerId)
      .on("postgres_changes",{event:"*",schema:"public",table:"exercise_attempts",filter:"learner_id=eq."+learnerId},()=>void refresh())
      .subscribe();
    return()=>{if(supabase)void supabase.removeChannel(channel);};
  },[learnerId,refresh]);

  useEffect(()=>{
    if(!activeId||!submission)return;
    const attempt=attemptsByAssignment[activeId];
    if(!attempt||attempt.marking_status!=="teacher_marked"||submission.manualReview===0)return;
    const total=Number(attempt.total_points)||0;
    const score=Number(attempt.score)||0;
    setSubmission(current=>current?{
      ...current,score,totalPoints:total,percentage:total>0?Math.round(score/total*10000)/100:0,
      manualReview:0,markingStatus:"teacher_marked",teacherFeedback:attempt.teacher_feedback||"",
      results:Object.fromEntries(Object.entries(current.results).map(([questionId,result])=>{
        const teacherMark=attempt.manual_marks?.[questionId];
        if(teacherMark===undefined)return [questionId,result];
        const previous=result??{correct:null,points:0,awarded:0};
        const awarded=Number(teacherMark);
        return [questionId,{...previous,awarded,correct:awarded>=previous.points?true:awarded>0?null:false,markingMethod:"teacher",status:"marked" as const,explanation:attempt.teacher_feedback||previous.explanation}];
      })),
    }:current);
  },[activeId,attemptsByAssignment,submission]);

  const visibleAssignments=subjectFilter?assignments.filter(item=>item.set.subject_name.trim().toLocaleLowerCase()===subjectFilter.trim().toLocaleLowerCase()):assignments;
  const paperStatus=(item:Assignment):PastPaperView=>{
    const attempt=attemptsByAssignment[item.id];
    const activity=activityByAssignment[item.id];
    if(Boolean(attempt?.submitted_at)||activity?.status==="submitted")return "completed";
    if(activity?.status==="in_progress"||activity?.status==="paused")return "in_progress";
    return "available";
  };
  const availablePapers=visibleAssignments.filter(item=>paperStatus(item)==="available");
  const inProgressPapers=visibleAssignments.filter(item=>paperStatus(item)==="in_progress");
  const completedPapers=visibleAssignments.filter(item=>paperStatus(item)==="completed");
  const displayedAssignments=assignmentType==="past_paper"
    ? paperView==="available"?availablePapers:paperView==="in_progress"?inProgressPapers:completedPapers
    : visibleAssignments;
  const active=visibleAssignments.find(item=>item.id===activeId);
  const reviewingAssignment=completedPapers.find(item=>item.id===reviewingId);
  const reviewingAttempt=reviewingId?attemptsByAssignment[reviewingId]:undefined;
  const setAnswer=(id:string,value:unknown)=>setAnswers(current=>({...current,[id]:value}));
  const countAnswered=(item:Assignment,draft:Record<string,unknown>)=>item.questions.filter(question=>{
    const value=draft[question.id];
    if(["matching","match","match_the_following","drag_and_drop_matching","matching_question","match_question","match_the_following_question"].includes(normalizeQuestionType(question.question_type))){
      const pairs=question.content?.pairs||[];
      if(!pairs.length)return String(value??"").trim().length>0;
      const record=value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
      return pairs.every(pair=>String(record[pair.left]||"").trim().length>0);
    }
    return String(value??"").trim().length>0;
  }).length;
  const syncActivity=(item:Assignment,status:"in_progress"|"paused"|"submitted",answered:number)=>{
    if(!supabase||!learnerId)return;
    const now=new Date().toISOString();
    void supabase.from("student_assessment_activity").upsert({
      learner_id:learnerId, assignment_id:item.id, exercise_set_id:item.set.id, status,
      total_questions:item.questions.length,
      answered_count:Math.min(item.questions.length,Math.max(0,answered)),
      last_activity_at:now, updated_at:now,
      ...(status==="submitted"?{completed_at:now}:{completed_at:null}),
    },{onConflict:"assignment_id"}).then(({error:syncError})=>{
      setActivitySyncError(syncError?"Progress sync is unavailable. Your answers remain saved on this device.":"");
    });
  };
  const begin=(item:Assignment)=>{
    const availableAt = new Date(item.available_at).getTime();
    if (Number.isFinite(availableAt) && availableAt > Date.now()) return;
    let restored:Record<string,unknown>={};
    try {
      const parsed=JSON.parse(localStorage.getItem(studentStorageKey("studyspace-assessment-draft:"+item.id))||"{}");
      if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed)) restored=parsed as Record<string,unknown>;
    } catch { restored={}; }
    setReviewingId("");setActiveId(item.id);setAnswers(restored);setSubmission(null);setDraftSaveError(false);
    syncActivity(item,"in_progress",countAnswered(item,restored));
  };
  const back=()=>{
    if(active)syncActivity(active,"paused",countAnswered(active,answers));
    setActiveId("");setAnswers({});setSubmission(null);setDraftSaveError(false);
  };

  useEffect(()=>{
    if(!activeId||submission)return;
    try{
      localStorage.setItem(studentStorageKey("studyspace-assessment-draft:"+activeId),JSON.stringify(answers));
      setDraftSaveError(false);
    }catch{
      setDraftSaveError(true);
    }
  },[activeId,answers,submission]);

  useEffect(()=>{
    if(!active||submission)return;
    const timer=window.setTimeout(()=>syncActivity(active,"in_progress",countAnswered(active,answers)),1200);
    return()=>window.clearTimeout(timer);
  },[activeId,answers,submission,learnerId]);

  const isAnswered=(question:Question)=>{
    const value=answers[question.id];
    if(["matching","match","match_the_following","drag_and_drop_matching","matching_question","match_question","match_the_following_question"].includes(normalizeQuestionType(question.question_type))){
      const pairs=question.content?.pairs||[];
      if(!pairs.length)return String(value??"").trim().length>0;
      const record=value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
      return pairs.every(pair=>String(record[pair.left]||"").trim().length>0);
    }
    return String(value??"").trim().length>0;
  };
  const answeredCount=active?active.questions.filter(isAnswered).length:0;
  const submit=async()=>{
    if(!active||!supabase||busy||submission)return;
    const unanswered=active.questions.length-active.questions.filter(isAnswered).length;
    if(unanswered>0&&!window.confirm("You have "+unanswered+" unanswered question(s). Submit the assessment anyway? You will not be able to change your answers after submission."))return;
    setBusy(true);setError("");
    try{
      const {data,error:invokeError}=await supabase.functions.invoke("submit-exercise-attempt",{body:{assignmentId:active.id,answers}});
      if(invokeError) throw invokeError;
      if(!data?.success) throw new Error(data?.error||"Your answers could not be submitted.");
      try { localStorage.removeItem(studentStorageKey("studyspace-assessment-draft:"+active.id)); } catch { /* The submitted result is already saved securely. */ }
      syncActivity(active,"submitted",active.questions.length);
       setSubmission({score:Number(data.score||0),totalPoints:Number(data.totalPoints||0),percentage:Number(data.percentage||0),manualReview:Number(data.manualReview||0),aiMarked:Number(data.aiMarked||0),markingStatus:String(data.markingStatus||"not_required"),markingNotice:String(data.markingNotice||""),results:data.results||{}});
      const completedAt=String(data.submittedAt||new Date().toISOString());
      setAttemptsByAssignment(current=>({...current,[active.id]:{
        score:Number(data.score||0),total_points:Number(data.totalPoints||0),
        submitted_at:completedAt,marked_at:null,teacher_feedback:"",
        marking_status:String(data.markingStatus||"not_required"),teacher_review_required:Number(data.manualReview||0)>0,
        ai_marked_at:Number(data.aiMarked||0)>0?completedAt:null,marking_details:{},manual_marks:{},answers:{...answers}
      }}));
      setActivityByAssignment(current=>({...current,[active.id]:{
        assignment_id:active.id,status:"submitted",answered_count:active.questions.length,total_questions:active.questions.length,
        started_at:current[active.id]?.started_at||completedAt,last_activity_at:completedAt,completed_at:completedAt
      }}));
    }catch(reason){setError(reason instanceof Error?reason.message:"Your answers could not be submitted. Try again.");}
    finally{setBusy(false);}
  };

  return <section className={"assigned-assessments glass-panel"+(compact?" assigned-assessments-compact":"")}>
    {!compact&&<div className="section-heading">
      <div><span className="eyebrow">{heading?"IN-APP EXAMINATION WORKSPACE":"FROM YOUR TEACHER"}</span><h2>{heading||"Assigned by my teacher"}</h2><p>{description||"Interactive homework and assessments published to your StudySpace account."}</p></div>
      <div className="assigned-assessment-actions"><button type="button" className="icon-button" title="Refresh assignments" aria-label="Refresh assignments" onClick={()=>void refresh()} disabled={loading}><LoaderCircle size={17}/></button><ClipboardCheck size={21}/></div>
    </div>}
    {error&&<div className="assigned-assessment-error" role="alert"><AlertCircle size={16}/><span>{error}</span><button type="button" className="secondary-button" onClick={()=>void refresh()} disabled={loading}>Try again</button></div>}
    {assignmentType==="past_paper"&&!loading&&!active&&!reviewingAssignment&&<div className="past-paper-status-tabs" role="tablist" aria-label="Past paper status">
      <button type="button" role="tab" aria-selected={paperView==="available"} className={paperView==="available"?"active":""} onClick={()=>setPaperView("available")}>Available <span>{availablePapers.length}</span></button>
      <button type="button" role="tab" aria-selected={paperView==="in_progress"} className={paperView==="in_progress"?"active":""} onClick={()=>setPaperView("in_progress")}>In progress <span>{inProgressPapers.length}</span></button>
      <button type="button" role="tab" aria-selected={paperView==="completed"} className={paperView==="completed"?"active":""} onClick={()=>setPaperView("completed")}>Completed & revision <span>{completedPapers.length}</span></button>
    </div>}
    {loading?<div className="assigned-assessment-empty"><LoaderCircle className="assigned-spinner" size={22}/><span>Loading your assignments…</span></div>:
      active?<div className="assigned-assessment-detail">
        <div className="assigned-assessment-detail-heading"><button type="button" className="subtle-button" onClick={back}><ChevronLeft size={15}/> Back to assignments</button><span className="assigned-assessment-subject">{active.set.subject_name}</span></div>
        <h3>{active.set.title}</h3>
        <p>{active.set.instructions}</p>
        <div className="assigned-assessment-meta"><span><Clock3 size={14}/>{active.set.duration_minutes} suggested minutes</span><span>{active.questions.length} questions</span><span>{answeredCount} of {active.questions.length} answered</span>{active.due_at&&<span>Due {new Date(active.due_at).toLocaleDateString()}</span>}</div>
        <div className="assigned-answer-progress"><span style={{width:(active.questions.length?answeredCount/active.questions.length*100:0)+"%"}}/></div>
        {!draftSaveError&&<p className="assigned-draft-saved" role="status">Answers are saved on this device as you work. Progress is also synced to StudySpace so you can resume and Monitor can see unfinished activity.</p>}
        {activitySyncError&&<p className="assigned-draft-warning" role="status">{activitySyncError}</p>}
        <div className="assigned-question-navigation" aria-label="Question navigation">{active.questions.map((question,index)=><button type="button" key={question.id} className={isAnswered(question)?"answered":""} onClick={()=>document.getElementById("assigned-q-"+question.id)?.scrollIntoView({behavior:"smooth",block:"start"})} aria-label={"Go to question "+(index+1)}>{index+1}</button>)}</div>
        {draftSaveError&&<p className="assigned-draft-warning" role="status">Your answers are not being saved to this device. Keep this page open until you submit.</p>}
        {active.questions.map((question,index)=>{
          const value=answers[question.id];
          const result=submission?.results?.[question.id];
          const questionType=normalizeQuestionType(question.question_type);
          const isTrueFalse=["true_false","truefalse","true_or_false","boolean","true_false_question","true_or_false_question","boolean_question"].includes(questionType);
          const isChoiceQuestion=isTrueFalse||["multiple_choice","multiplechoice","mcq","single_choice","single_select","select_one","objective","multiple_choice_question","multiplechoice_question","mcq_question","single_choice_question","single_select_question","select_one_question","objective_question"].includes(questionType);
          const isMatchingQuestion=["matching","match","match_the_following","drag_and_drop_matching","matching_question","match_question","match_the_following_question"].includes(questionType);
          const isWordPuzzle=["word_puzzle","wordpuzzle","puzzle","word_puzzle_question"].includes(questionType);
          const isShortAnswer=["short_answer","shortanswer","written_response","open_ended","essay","long_answer","short_answer_question","written_response_question","open_ended_question","essay_question","long_answer_question"].includes(questionType);
          const isFillBlank=["fill_in_the_blank","fill_blank","fillintheblank","cloze","fill_in_the_blank_question","fill_blank_question","cloze_question"].includes(questionType);
          const choiceOptions=isTrueFalse?["True","False"]:getQuestionOptions(question);
          return <article className="assigned-question" id={"assigned-q-"+question.id} key={question.id}>
            <div className="assigned-question-top"><strong>Question {index+1}</strong><span>{question.points} marks</span></div>
            {question.content?.topic&&<small className="assigned-question-topic">{question.content.topic}</small>}
            <p>{question.prompt}</p>
            {isChoiceQuestion?
              choiceOptions.length>0?
                <div className="assigned-question-options">{choiceOptions.map(option=><button type="button" key={option} disabled={!!submission} className={value===option?"selected":""} onClick={()=>setAnswer(question.id,option)}>{option}</button>)}</div>:
                <label className="assigned-answer-field"><span>Answer options are unavailable. Type your answer.</span><input type="text" disabled={!!submission} value={String(value??"")} onChange={e=>setAnswer(question.id,e.target.value)} placeholder="Type your answer here…"/></label>:
              isMatchingQuestion?
                (question.content?.pairs||[]).length>0?
                  <div className="assigned-matching-list">{(question.content?.pairs||[]).map((pair,i)=><label key={i}><span>{pair.left}</span><select disabled={!!submission} value={String((value as Record<string,unknown>|undefined)?.[pair.left]||"")} onChange={e=>setAnswer(question.id,{...(value as Record<string,unknown>||{}),[pair.left]:e.target.value})}><option value="">Choose a match</option>{(question.content?.pairs||[]).map(item=><option key={item.right} value={item.right}>{item.right}</option>)}</select></label>)}</div>:
                  <label className="assigned-answer-field"><span>Write each match as “left = right”, one per line.</span><textarea rows={4} disabled={!!submission} value={String(value??"")} onChange={e=>setAnswer(question.id,e.target.value)} placeholder={"First item = matching answer\nSecond item = matching answer"}/></label>:
                <>
                  {isWordPuzzle&&question.content?.clue&&<p className="assigned-question-clue"><strong>Clue:</strong> {question.content.clue}</p>}
                  <label className="assigned-answer-field"><span>{isShortAnswer?"Your written answer":isWordPuzzle?"Your puzzle answer":isFillBlank?"Fill in the missing answer":"Your answer"}</span><textarea rows={isShortAnswer?4:2} disabled={!!submission} value={String(value??"")} onChange={e=>setAnswer(question.id,e.target.value)} placeholder={isWordPuzzle?"Enter the word that solves the clue…":isFillBlank?"Type the missing word or phrase…":"Type your answer here…"}/></label>
                </>}
            {submission&&<div className={result?.correct===true?"assigned-result correct":result?.correct===false?"assigned-result incorrect":"assigned-result review"}>
              {result?.correct===true?<CheckCircle2 size={15}/>:result?.correct===false?<AlertCircle size={15}/>:<Clock3 size={15}/>}
              <span>{!result?"Result details are not available yet":result.status==="teacher_review"?"Teacher review pending":result.markingMethod==="miλ"?"MIΛ marked · "+result.awarded+"/"+result.points+" marks · "+Math.round(Number(result.confidence||0)*100)+"% confidence":result.correct===true?"Correct · "+result.awarded+"/"+result.points+" marks":result.correct===false?"Not correct · "+result.awarded+"/"+result.points+" marks":"Marked · "+result.awarded+"/"+result.points+" marks"}</span>
            </div>}
            {submission&&result?.explanation&&<p className="assigned-explanation">{result.explanation}</p>}
          </article>;
        })}
        {submission?<div className="assigned-submission-result"><Trophy size={24}/><div><strong>{submission.score} / {submission.totalPoints} marks {submission.manualReview?"· provisional":"· "+submission.percentage+"%"}</strong><span>{submission.manualReview?submission.manualReview+" written response(s) are awaiting a final teacher mark. Your percentage will update after review.":submission.markingStatus==="teacher_marked"?"Your teacher has finalised the mark. This result is saved to your academic record.":submission.aiMarked?"MIΛ marked "+submission.aiMarked+" written response(s). Your final result is saved to your academic record.":"Your objective answers have been marked and saved to your academic record."}</span>{submission.teacherFeedback&&<small>Teacher feedback: {submission.teacherFeedback}</small>}{submission.markingNotice&&<small>{submission.markingNotice}</small>}</div><button type="button" className="secondary-button" onClick={back}>Close</button></div>:
          <div className="assigned-submit-row"><span>Your answers are marked securely by Studyspace.</span><button type="button" className="primary-button" onClick={()=>void submit()} disabled={busy}>{busy?"Submitting…":"Submit assessment"} <Send size={15}/></button></div>}
      </div>:
      reviewingAssignment&&reviewingAttempt?<div className="assigned-assessment-detail assigned-assessment-review">
        <div className="assigned-assessment-detail-heading"><button type="button" className="subtle-button" onClick={()=>setReviewingId("")}><ChevronLeft size={15}/> Back to completed papers</button><span className="assigned-assessment-subject">Completed paper</span></div>
        <h3>{reviewingAssignment.set.title}</h3>
        <p>{reviewingAssignment.set.subject_name} · Completed {reviewingAttempt.submitted_at?new Date(reviewingAttempt.submitted_at).toLocaleString():"date not recorded"}</p>
        <div className="assigned-assessment-meta"><span>Score: {Number(reviewingAttempt.score)||0} / {Number(reviewingAttempt.total_points)||0}</span><span>{Number(reviewingAttempt.total_points)>0?Math.round(Number(reviewingAttempt.score)/Number(reviewingAttempt.total_points)*100)+"%":"Score pending"}</span><span>{reviewingAssignment.questions.length} questions</span></div>
        {reviewingAttempt.teacher_feedback&&<p className="assigned-draft-saved">Feedback: {reviewingAttempt.teacher_feedback}</p>}
        {reviewingAssignment.questions.map((question,index)=>{
          const response=reviewingAttempt.answers?.[question.id];
          const detail=reviewingAttempt.marking_details?.[question.id];
          const detailRecord=detail&&typeof detail==="object"&&!Array.isArray(detail)?detail as Record<string,unknown>:{};
          const mark=reviewingAttempt.manual_marks?.[question.id];
          const responseText=response===undefined||response===null||response===""?"No answer recorded":typeof response==="string"?response:JSON.stringify(response);
          return <article className="assigned-question assigned-review-question" key={question.id}>
            <div className="assigned-question-top"><strong>Question {index+1}</strong><span>{mark===undefined?question.points+" marks":mark+" / "+question.points+" marks"}</span></div>
            <p>{question.prompt}</p>
            <div className="assigned-review-answer"><strong>Your submitted answer</strong><span>{responseText}</span></div>
            {typeof detailRecord.feedback==="string"&&<p className="assigned-draft-saved">{detailRecord.feedback}</p>}
          </article>;
        })}
      </div>:
      displayedAssignments.length?<div className="assigned-assessment-list">{displayedAssignments.map(item=><article className="assigned-assessment-card" key={item.id}>
        <div className="assigned-assessment-icon"><BookOpen size={19}/></div>
        <div className="assigned-assessment-copy"><strong>{item.set.title}</strong><span>{item.set.subject_name} · {item.questions.length} questions · {item.set.duration_minutes} min</span><small>{new Date(item.available_at).getTime()>Date.now()?"Available "+new Date(item.available_at).toLocaleString():item.due_at?"Due "+new Date(item.due_at).toLocaleDateString():"No due date"}</small>{attemptsByAssignment[item.id]&&<small>Last submitted: {Number(attemptsByAssignment[item.id].score)} / {Number(attemptsByAssignment[item.id].total_points)} · {attemptsByAssignment[item.id].marking_status==="teacher_marked"?"Teacher marked":attemptsByAssignment[item.id].marking_status==="ai_marked"?"MIΛ marked":attemptsByAssignment[item.id].teacher_review_required?"Teacher review pending":"Auto-marked"}</small>}{attemptsByAssignment[item.id]?.teacher_feedback&&<small>Teacher feedback: {attemptsByAssignment[item.id].teacher_feedback}</small>}</div>
        {assignmentType==="past_paper"&&paperStatus(item)==="completed"?<button type="button" className="secondary-button" onClick={()=>setReviewingId(item.id)}>Review paper <ChevronRight size={15}/></button>:item.available_at&&new Date(item.available_at).getTime()>Date.now()?<button type="button" className="secondary-button" disabled>Not available yet</button>:<button type="button" className="primary-button" onClick={()=>begin(item)}>{assignmentType==="past_paper"&&paperStatus(item)==="in_progress"?"Resume paper":item.due_at&&new Date(item.due_at).getTime()<Date.now()?"Complete overdue":attemptsByAssignment[item.id]?"New attempt":"Start"} <ChevronRight size={15}/></button>}
      </article>)}</div>:
      <div className="assigned-assessment-empty"><ShieldCheck size={27}/><strong>{assignmentType==="past_paper"?paperView==="available"?"No new papers waiting":paperView==="in_progress"?"No papers in progress":"No completed papers yet":"No assigned assessments"}</strong><span>{assignmentType==="past_paper"?paperView==="available"?"New, unattempted papers will appear here. Completed papers are moved into Completed & revision.":paperView==="in_progress"?"Resume an unfinished paper here. Your saved answers are retained.":"Your submitted papers, scores and answer reviews are stored here for revision.":"When your teacher publishes a test or assignment to your account, it will appear here."}</span></div>}
  </section>;
}
