import { useState } from "react";
import { BookOpen, CalendarDays, ClipboardCheck, FileText, GraduationCap, MessageCircle, ShieldCheck } from "lucide-react";
import type { Subject } from "../data/db";
import { StudyExamsErrorBoundary } from "./StudyExamsErrorBoundary";
import AssignedAssessments from "./AssignedAssessments";
import AssessmentProgramme from "./AssessmentProgramme";
import SchoolHomeworkHelp from "./SchoolHomeworkHelp";
import PracticeRequestBuilder from "./PracticeRequestBuilder";
import PastPaperLibrary from "./PastPaperLibrary";
import "./StudyExamsPage.css";

type AssessmentTab = "programme" | "practice" | "assigned" | "papers" | "help";
const tabs: { id: AssessmentTab; label: string; description: string; icon: typeof BookOpen; kicker: string }[] = [
  { id: "programme", label: "My programme", description: "Set your available study periods and follow your balanced weekly assessment schedule.", icon: CalendarDays, kicker: "YOUR PERSONAL WEEKLY PROGRAMME" },
  { id: "practice", label: "Practice & exams", description: "Request stored practice tests, follow their preparation and complete saved assessments when ready.", icon: GraduationCap, kicker: "YOUR PERSONAL REVISION SPACE" },
  { id: "assigned", label: "Teacher assignments", description: "Open tests and assessments your teacher has assigned to your StudySpace account.", icon: ClipboardCheck, kicker: "WORK SET BY YOUR TEACHER" },
  { id: "papers", label: "Past papers", description: "Attempt reviewed examination papers shared with your account and browse official ECESWA subject resources.", icon: FileText, kicker: "PAST EXAMINATION PAPER LIBRARY" },
  { id: "help", label: "Ask my teacher", description: "Send a homework question or photo and follow the replies from your teacher and MIΛ.", icon: MessageCircle, kicker: "SCHOOL HOMEWORK SUPPORT" },
];

export default function StudyExamsPage({ subjects, curriculum = "", educationLevel = "" }: { subjects: Subject[]; curriculum?: string; educationLevel?: string }) {
  const [activeTab, setActiveTab] = useState<AssessmentTab>("programme");
  const [practiceRefreshKey,setPracticeRefreshKey] = useState(0);
  const active = tabs.find(tab => tab.id === activeTab) ?? tabs[0];
  const ActiveIcon = active.icon;

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (currentIndex + 1) % tabs.length;
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById("study-exams-tab-" + nextTab.id)?.focus();
  };

  return (
    <section className="study-exams-workspace">
      <header className="study-exams-header glass-panel">
        <div className="study-exams-header-copy">
          <span className="eyebrow">STUDYSPACE ASSESSMENT CENTRE</span>
          <h2>Exams, tests and assignments.</h2>
          <p>One organised place for practice, formal assessments, results and teacher support.</p>
          <p className="study-exams-engine-note">The central assessment engine prepares, saves, schedules and marks practice assessments independently of MIΛ chat. You can request revision even when you have no uploaded notes.</p>
        </div>
        <div className="study-exams-secure-label"><ShieldCheck size={16} /><span>Student account protected</span></div>
      </header>

      <nav className="study-exams-tabs" role="tablist" aria-label="Assessment workspace sections">
        {tabs.map((tab, index) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={"study-exams-tab-" + tab.id}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls="study-exams-panel"
              className={"study-exams-tab" + (selected ? " is-active" : "")}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={event => handleTabKeyDown(event, index)}
            >
              <Icon size={17} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="study-exams-tab-intro">
        <div>
          <span className="eyebrow">{active.kicker}</span>
          <p>{active.description}</p>
        </div>
        <ActiveIcon size={21} aria-hidden="true" />
      </div>

      <div id="study-exams-panel" role="tabpanel" aria-labelledby={"study-exams-tab-" + activeTab} className="study-exams-tab-panel">
        <StudyExamsErrorBoundary key={activeTab}>
          {activeTab === "programme" && <AssessmentProgramme onOpenAssignments={() => setActiveTab("assigned")} />}
          {activeTab === "practice" && <>
            <PracticeRequestBuilder subjects={subjects} onRefreshAssignments={() => setPracticeRefreshKey(value=>value+1)} />
            <section className="practice-quick-revision">
              <div><span className="eyebrow">CENTRAL ASSESSMENT WORKSPACE</span><h3>Your work is saved centrally.</h3><p>Every practice test, weekly subject check, monthly assessment and quarterly examination is generated by the central assessment engine within StudySpace. Your questions, answer keys, attempts, marks and progress are saved separately from MIΛ chat and remain visible to Monitor for oversight.</p></div>
            </section>
            <AssignedAssessments assignmentType="practice" refreshKey={practiceRefreshKey} />
          </>}
          {activeTab === "assigned" && <AssignedAssessments assignmentType="non_practice" />}
          {activeTab === "papers" && <PastPaperLibrary subjects={subjects} curriculum={curriculum} educationLevel={educationLevel} />}
          {activeTab === "help" && <SchoolHomeworkHelp />}
        </StudyExamsErrorBoundary>
      </div>
    </section>
  );
}
