import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Download, ExternalLink, FileText, Search, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import PdfViewer from "./PdfViewer";
import "./PastPaperLibrary.css";

type ExamPaper = {
  id: string;
  title: string;
  paper_kind: string;
  examination_board: string | null;
  institution_name: string | null;
  curriculum_name: string | null;
  qualification_level: string | null;
  grade_or_form: string | null;
  course_name: string | null;
  module_code: string | null;
  subject_name: string;
  topic: string | null;
  paper_number: string | null;
  examination_session: string | null;
  examination_year: number | null;
  language: string | null;
  duration_minutes: number | null;
  total_marks: number | null;
  paper_storage_path: string;
  source_url: string | null;
  visibility: string;
};

type CurriculumSource = {
  id: string;
  subject_name: string;
  module_code: string | null;
  curriculum_name: string;
  grade_or_form: string | null;
  qualification_level: string | null;
  source_url: string;
  syllabus_title: string | null;
};

const paperKindLabel = (kind: string) => kind === "past_examination"
  ? "Official past examination"
  : kind === "administrator_prepared"
    ? "Educator-prepared paper"
    : "Study Space practice paper";

export default function PastPaperLibrary() {
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [officialSources, setOfficialSources] = useState<CurriculumSource[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openingId, setOpeningId] = useState("");
  const [selected, setSelected] = useState<{ paper: ExamPaper; file: Blob } | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase) {
        if (active) { setError("The online examination library is unavailable while offline."); setLoading(false); }
        return;
      }
      setLoading(true);
      setError("");
      try {
        const [paperResult, sourceResult] = await Promise.all([
          supabase.from("studyspace_exam_papers")
            .select("id,title,paper_kind,examination_board,institution_name,curriculum_name,qualification_level,grade_or_form,course_name,module_code,subject_name,topic,paper_number,examination_session,examination_year,language,duration_minutes,total_marks,paper_storage_path,source_url,visibility")
            .eq("country", "Eswatini")
            .eq("verification_status", "approved")
            .order("examination_year", { ascending: false })
            .limit(100),
          supabase.from("studyspace_curriculum_offerings")
            .select("id,subject_name,module_code,curriculum_name,grade_or_form,qualification_level,source_url,syllabus_title")
            .eq("country", "Eswatini")
            .eq("source_type", "exam_board")
            .eq("verification_status", "verified")
            .order("curriculum_name", { ascending: true })
            .limit(200),
        ]);
        if (paperResult.error) throw paperResult.error;
        if (sourceResult.error) throw sourceResult.error;
        if (active) {
          setPapers((paperResult.data || []) as ExamPaper[]);
          setOfficialSources((sourceResult.data || []) as CurriculumSource[]);
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "The examination library could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const filteredPapers = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return papers;
    return papers.filter(paper => [
      paper.title, paper.subject_name, paper.examination_board, paper.curriculum_name,
      paper.qualification_level, paper.grade_or_form, paper.course_name, paper.module_code,
      paper.paper_number, paper.examination_year, paper.paper_kind,
    ].join(" ").toLocaleLowerCase().includes(term));
  }, [papers, query]);

  const filteredSources = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return officialSources;
    return officialSources.filter(source => [
      source.subject_name, source.module_code, source.curriculum_name,
      source.grade_or_form, source.qualification_level, source.syllabus_title,
    ].join(" ").toLocaleLowerCase().includes(term));
  }, [officialSources, query]);

  const openPaper = async (paper: ExamPaper) => {
    if (!supabase) return;
    setOpeningId(paper.id);
    setError("");
    try {
      const { data, error: downloadError } = await supabase.storage
        .from("studyspace-exam-papers")
        .download(paper.paper_storage_path);
      if (downloadError || !data) throw downloadError || new Error("The paper file is unavailable.");
      setSelected({ paper, file: data });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The examination paper could not be opened.");
    } finally {
      setOpeningId("");
    }
  };

  if (selected) {
    return (
      <section className="past-paper-library">
        <div className="past-paper-viewer-heading">
          <button type="button" className="secondary-button" onClick={() => setSelected(null)}><ArrowLeft size={16} /> Back to papers</button>
          <div><span className="eyebrow">{paperKindLabel(selected.paper.paper_kind)}</span><h3>{selected.paper.title}</h3></div>
        </div>
        <PdfViewer file={selected.file} fileName={selected.paper.title} resourceKey={"exam-paper:" + selected.paper.id} />
      </section>
    );
  }

  return (
    <section className="past-paper-library">
      <header className="past-paper-library-header">
        <div><span className="eyebrow">EXAMINATION ARCHIVE</span><h3>Past papers and practice papers</h3><p>Open papers shared with your account, or browse official ECESWA subject resources.</p></div>
        <div className="past-paper-protection"><ShieldCheck size={17} /> Verified and assigned resources</div>
      </header>
      <label className="past-paper-search"><Search size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search year, subject, curriculum, paper code or institution…" /></label>
      {error && <p className="past-paper-error" role="alert">{error}</p>}
      <div className="past-paper-section-heading"><FileText size={18} /><div><h4>Papers shared by Study Space Monitor</h4><p>These papers have passed administrator review and are available to your account.</p></div></div>
      {loading ? <div className="past-paper-empty">Loading your examination papers…</div> : filteredPapers.length ? (
        <div className="past-paper-grid">
          {filteredPapers.map(paper => (
            <article className="past-paper-card" key={paper.id}>
              <div className="past-paper-card-top"><span className="past-paper-kind">{paperKindLabel(paper.paper_kind)}</span><span className="past-paper-year">{paper.examination_year || "Year not supplied"}</span></div>
              <h4>{paper.title}</h4>
              <p className="past-paper-subject">{paper.subject_name}{paper.topic ? " · " + paper.topic : ""}</p>
              <div className="past-paper-meta">
                {[paper.examination_board,paper.curriculum_name,paper.qualification_level,paper.grade_or_form,paper.course_name,paper.module_code,paper.paper_number,paper.examination_session,paper.language,paper.duration_minutes ? paper.duration_minutes + " min" : "",paper.total_marks ? paper.total_marks + " marks" : ""].filter(Boolean).map((value,index) => <span key={index}>{value}</span>)}
              </div>
              <button type="button" className="primary-button" disabled={openingId===paper.id} onClick={() => void openPaper(paper)}>
                <Download size={16} /> {openingId===paper.id ? "Opening…" : "Open and attempt paper"}
              </button>
              {paper.source_url && <a className="past-paper-source-link" href={paper.source_url} target="_blank" rel="noreferrer">View original source <ExternalLink size={13}/></a>}
            </article>
          ))}
        </div>
      ) : <div className="past-paper-empty">No reviewed papers are currently shared with your account. Your teacher can assign one from Study Space Monitor.</div>}
      <div className="past-paper-section-heading official"><BookOpen size={18}/><div><h4>Official ECESWA subject resources</h4><p>Open the examination-board subject pages for current syllabuses, specimen papers and available past-paper links.</p></div></div>
      {filteredSources.length ? (
        <div className="past-paper-source-list">
          {filteredSources.map(source => (
            <a className="past-paper-source-row" key={source.id} href={source.source_url} target="_blank" rel="noreferrer">
              <span><strong>{source.subject_name}</strong><small>{[source.curriculum_name,source.grade_or_form,source.module_code].filter(Boolean).join(" · ")}</small></span>
              <ExternalLink size={16}/>
            </a>
          ))}
        </div>
      ) : <div className="past-paper-empty compact">No official ECESWA subject pages match this search.</div>}
      <div className="past-paper-section-heading official"><BookOpen size={18}/><div><h4>Historical newspaper and examination archives</h4><p>These official catalogues are useful starting points for researching older school notices, results and university examination papers. Individual records may require archive access and are not guaranteed to be digitised.</p></div></div>
      <div className="past-paper-source-list">
        <a className="past-paper-source-row" href="https://ena.gov.sz/library/library.php" target="_blank" rel="noreferrer"><span><strong>Eswatini National Archives</strong><small>Times of Swaziland holdings from 1905 and gazettes from 1901; catalogue access, not full online reading</small></span><ExternalLink size={16}/></a>
        <a className="past-paper-source-row" href="https://www.library.uneswa.ac.sz/er.html" target="_blank" rel="noreferrer"><span><strong>UNESWA past newspapers (2009–2012)</strong><small>University Library electronic newspaper resources</small></span><ExternalLink size={16}/></a>
        <a className="past-paper-source-row" href="https://www.ena.gov.sz/library/using.php" target="_blank" rel="noreferrer"><span><strong>How to access National Archives records</strong><small>Reading-room requests, access conditions and ordering copies</small></span><ExternalLink size={16}/></a>
        <a className="past-paper-source-row" href="https://www.library.uneswa.ac.sz/papers.html" target="_blank" rel="noreferrer"><span><strong>UNESWA Past Exam Gateway</strong><small>Past examination papers from 2005; access may require the university network</small></span><ExternalLink size={16}/></a>
      </div>
      <p className="past-paper-rights-note">Some examination papers are copyright-protected or require examination-board permission. Study Space only distributes uploaded papers after administrator review and appropriate rights checks. Historical newspaper catalogues do not guarantee that old school-result tables are available online.</p>
    </section>
  );
}
