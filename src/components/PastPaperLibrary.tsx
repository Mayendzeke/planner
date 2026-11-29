import { useEffect, useMemo, useState } from "react";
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
const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ");

export default function PastPaperLibrary({ subjects }: { subjects: Subject[] }) {
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");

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
              : "The archive target is at least four authentic, rights-cleared past examination papers. Monitor must add and approve the missing papers; Study Space will not invent or mislabel generated questions as historical examinations."}</p>
          </div>
          <div className="past-paper-section-heading"><FileText size={18}/><div><h4>Approved official papers</h4><p>Only papers verified by Study Space Monitor appear here.</p></div></div>
          {loading ? <div className="past-paper-empty">Loading approved papers…</div> : active.papers.length ? (
            <div className="past-paper-grid">
              {active.papers.map(paper => (
                <article className="past-paper-card" key={paper.id}>
                  <div className="past-paper-card-top"><span className="past-paper-kind">Official past examination</span><span className="past-paper-year">{paper.examination_year || "Year not supplied"}</span></div>
                  <h4>{paper.title}</h4>
                  <p className="past-paper-subject">{paper.subject_name}</p>
                  <div className="past-paper-meta">
                    {[paper.examination_board,paper.curriculum_name,paper.qualification_level,paper.grade_or_form,paper.paper_number,paper.examination_session,paper.language,paper.duration_minutes ? paper.duration_minutes + " min" : "",paper.total_marks ? paper.total_marks + " marks" : ""].filter(Boolean).map((value,index) => <span key={index}>{value}</span>)}
                  </div>
                  <span className="past-paper-in-app-note"><ShieldCheck size={14}/> Questions are completed in Study Space when the interactive version is assigned.</span>
                </article>
              ))}
            </div>
          ) : <div className="past-paper-empty">No approved official papers are available for this subject yet. Monitor must upload authentic past examinations and clear their distribution rights.</div>}
          <div className="past-paper-section-heading official"><BookOpen size={18}/><div><h4>Answer papers inside Study Space</h4><p>Choose a published interactive paper below. Type directly into each answer box, save progress and submit when finished.</p></div></div>
          <AssignedAssessments
            assignmentType="past_paper"
            subjectFilter={active.subject.name}
            heading={active.subject.name + " · Interactive past papers"}
            description="Answer questions directly in Study Space. Your answers and results are saved to your learner record."
            compact
          />
          <p className="past-paper-generated-note">Additional original practice examinations are generated separately by MIΛ using your curriculum, syllabus, subject learning objectives and the structure and difficulty of verified examination questions. They are labelled as generated practice—not authentic past papers.</p>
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
