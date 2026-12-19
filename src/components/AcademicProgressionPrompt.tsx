import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, GraduationCap, RefreshCw } from "lucide-react";
import type { StudentProfile } from "./StudentOnboarding";
import type { Subject } from "../data/db";
import { gradeOptionsFor, isTertiaryLevel } from "../lib/educationPathways";
import { supabase } from "../lib/supabase";
import "./AcademicProgressionPrompt.css";

type Transition = {
  key: string;
  type: "school_year" | "semester";
  title: string;
  previousAcademicYear: string;
  nextAcademicYear: string;
  previousLevel: string;
  nextLevel: string;
  previousGrade: string;
  nextGrade: string;
  periodEnd?: string;
};

type SemesterPeriod = {
  id: string;
  title: string;
  period_type: string;
  display_kind: string;
  starts_on: string;
  ends_on: string;
};

type AcademicProgressionPromptProps = {
  profile: StudentProfile | null;
  subjects: Subject[];
  learnerId: string | null;
  onProfileUpdated: (profile: StudentProfile) => void;
  onReviewSubjects: () => void;
};

function mbabaneToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Mbabane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

function nextGradeFor(level: string, grade: string): { level: string; grade: string } | null {
  const options = gradeOptionsFor(level);
  const currentIndex = options.indexOf(grade);
  if (currentIndex >= 0 && currentIndex < options.length - 1) {
    return { level, grade: options[currentIndex + 1] };
  }
  const transitions: Record<string, { level: string; grade: string }> = {
    "Primary|Grade 7": { level: "Secondary High", grade: "Form 1" },
    "Secondary High|Form 3": { level: "High School", grade: "Form 4" },
    "High School|Form 5": { level: "Matric", grade: "Form 6" }
  };
  return transitions[level + "|" + grade] ?? null;
}

function makeSubjectSnapshot(subjects: Subject[], fallbackNames: string[]) {
  if (subjects.length) {
    return subjects.map(subject => ({
      id: String(subject.id),
      name: subject.name
    }));
  }
  return fallbackNames.map(name => ({ name }));
}

export default function AcademicProgressionPrompt({
  profile,
  subjects,
  learnerId,
  onProfileUpdated,
  onReviewSubjects
}: AcademicProgressionPromptProps) {
  const checkedForUser = useRef<string | null>(null);
  const [transition, setTransition] = useState<Transition | null>(null);
  const [gradeChoice, setGradeChoice] = useState<"repeat" | "advance">("repeat");
  const [subjectChoice, setSubjectChoice] = useState<"keep" | "review">("keep");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const suggestedNextGrade = useMemo(
    () => profile ? nextGradeFor(profile.level, profile.grade) : null,
    [profile?.level, profile?.grade]
  );

  useEffect(() => {
    if (!profile || !learnerId || !supabase || checkedForUser.current === learnerId) return;
    const activeProfile = profile;
    const database = supabase;
    checkedForUser.current = learnerId;
    let cancelled = false;

    async function checkForTransition() {
      setChecking(true);
      setError("");
      try {
        const today = mbabaneToday();
        let candidate: Transition | null = null;

        if (isTertiaryLevel(activeProfile.level)) {
          const { data, error: periodsError } = await database
            .from("academic_periods")
            .select("id,title,period_type,display_kind,starts_on,ends_on")
            .eq("learner_id", learnerId)
            .order("ends_on", { ascending: false });

          if (periodsError) throw periodsError;

          const previousYear = activeProfile.academicYear || today.slice(0, 4);
          const completedSemesters = ((data ?? []) as SemesterPeriod[])
            .filter(period => {
              const label = [period.title, period.period_type, period.display_kind].join(" ").toLowerCase();
              return label.includes("semester") && period.ends_on < today;
            })
            .filter(period => period.ends_on >= String(Number(today.slice(0, 4)) - 1) + "-01-01")
            .sort((a, b) => b.ends_on.localeCompare(a.ends_on));

          if (completedSemesters.length) {
            let period: SemesterPeriod | undefined;
            for (const candidatePeriod of completedSemesters) {
              const key = "semester:" + candidatePeriod.id;
              const { data: priorSemester, error: priorSemesterError } = await database
                .from("student_academic_progression_history")
                .select("id")
                .eq("learner_id", learnerId)
                .eq("transition_key", key)
                .maybeSingle();
              if (priorSemesterError) throw priorSemesterError;
              if (!priorSemester) { period = candidatePeriod; break; }
            }
            if (period) {
              candidate = {
                key: "semester:" + period.id,
                type: "semester",
                title: period.title,
                previousAcademicYear: previousYear,
                nextAcademicYear: previousYear,
                previousLevel: activeProfile.level,
                nextLevel: activeProfile.level,
                previousGrade: activeProfile.grade,
                nextGrade: activeProfile.grade,
                periodEnd: period.ends_on
              };
            }
          }
        } else {
          const currentYear = Number(today.slice(0, 4));
          const savedYear = String(activeProfile.academicYear || "").trim();
          const savedYearNumber = Number(savedYear.match(/20\\d{2}/)?.[0] ?? 0);
          if (savedYearNumber > 0 && savedYearNumber < currentYear) {
            const previousYear = savedYear || String(currentYear - 1);
            candidate = {
              key: "school-year:" + previousYear + "->" + currentYear,
              type: "school_year",
              title: "New school year",
              previousAcademicYear: previousYear,
              nextAcademicYear: String(currentYear),
              previousLevel: activeProfile.level,
              nextLevel: activeProfile.level,
              previousGrade: activeProfile.grade,
              nextGrade: activeProfile.grade
            };
          }
        }

        if (!candidate) return;
        const { data: priorTransition, error: historyError } = await database
          .from("student_academic_progression_history")
          .select("id")
          .eq("learner_id", learnerId)
          .eq("transition_key", candidate.key)
          .maybeSingle();
        if (historyError) throw historyError;
        if (!cancelled && !priorTransition) {
          setTransition(candidate);
          setGradeChoice("repeat");
          setSubjectChoice("keep");
        }
      } catch (reason) {
        console.warn("[Study Space] Academic transition check could not complete:", reason);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    void checkForTransition();
    return () => { cancelled = true; };
  }, [learnerId, profile?.academicYear, profile?.level, profile?.grade, profile?.institution, profile?.course]);

  async function completeTransition() {
    if (!profile || !learnerId || !supabase || !transition) return;
    setSaving(true);
    setError("");
    try {
      const { data: authState, error: authError } = await supabase.auth.getUser();
      if (authError || authState.user?.id !== learnerId) {
        throw new Error("Your secure Study Space session has changed. Sign in again before updating your academic profile.");
      }

      const nextLevel = transition.type === "school_year" && gradeChoice === "advance" && suggestedNextGrade
        ? suggestedNextGrade.level
        : profile.level;
      const nextGrade = transition.type === "school_year" && gradeChoice === "advance" && suggestedNextGrade
        ? suggestedNextGrade.grade
        : profile.grade;
      const savedSubjects = subjects.map(subject => subject.name);
      const subjectSnapshot = makeSubjectSnapshot(subjects, profile.subjects);
      const profileSnapshot = {
        academicYear: profile.academicYear,
        level: profile.level,
        grade: profile.grade,
        institution: profile.institution,
        course: profile.course,
        curriculum: profile.curriculum,
        qualificationLevel: profile.qualificationLevel,
        institutionType: profile.institutionType,
        subjects: savedSubjects.length ? savedSubjects : profile.subjects
      };

      const { error: saveError } = await supabase.rpc("complete_student_academic_transition", {
        p_transition_key: transition.key,
        p_transition_type: transition.type,
        p_previous_academic_year: transition.previousAcademicYear,
        p_next_academic_year: transition.nextAcademicYear,
        p_previous_level: transition.previousLevel,
        p_next_level: nextLevel,
        p_previous_grade: transition.previousGrade,
        p_next_grade: nextGrade,
        p_institution: profile.institution || null,
        p_course: profile.course || null,
        p_subject_snapshot: subjectSnapshot,
        p_profile_snapshot: profileSnapshot
      });
      if (saveError) throw saveError;

      const updatedProfile: StudentProfile = {
        ...profile,
        academicYear: transition.nextAcademicYear,
        level: nextLevel,
        grade: nextGrade,
        subjects: savedSubjects.length ? savedSubjects : profile.subjects
      };
      try { localStorage.setItem("studyspace-profile:" + learnerId, JSON.stringify(updatedProfile)); } catch { /* Database history is the authoritative snapshot. */ }
      onProfileUpdated(updatedProfile);
      setTransition(null);
      if (subjectChoice === "review") onReviewSubjects();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your academic transition could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (checking || !transition || !profile) return null;

  const subjectCount = subjects.length || profile.subjects.length;
  const hasNextGrade = Boolean(suggestedNextGrade);

  return <div className="academic-transition-overlay">
    <section className="academic-transition-modal" role="dialog" aria-modal="true" aria-labelledby="academic-transition-title">
      <div className="academic-transition-mark"><GraduationCap size={22}/></div>
      <div className="academic-transition-heading">
        <span className="academic-transition-eyebrow">{transition.type === "school_year" ? "ANNUAL PROFILE REVIEW" : "SEMESTER CHECK-IN"}</span>
        <h2 id="academic-transition-title">{transition.type === "school_year" ? "A new school year is here" : "Your semester has ended"}</h2>
        <p>{transition.type === "school_year"
          ? "Confirm your grade and subjects before you begin the new academic year. Your previous year’s subjects and profile will be kept in your academic history."
          : "Review your modules for the next semester. Your previous subjects and profile are saved in your academic history."}</p>
      </div>

      {transition.type === "school_year" ? <section className="academic-transition-choice">
        <h3>What is happening this year?</h3>
        <div className="academic-transition-options">
          <button type="button" className={gradeChoice === "repeat" ? "selected" : ""} aria-pressed={gradeChoice === "repeat"} onClick={() => setGradeChoice("repeat")}>
            <span className="academic-transition-radio"/><span><strong>I am repeating my current grade</strong><small>Stay in {profile.grade || "my current grade"}.</small></span>
          </button>
          <button type="button" className={gradeChoice === "advance" ? "selected" : ""} aria-pressed={gradeChoice === "advance"} disabled={!hasNextGrade} onClick={() => setGradeChoice("advance")}>
            <span className="academic-transition-radio"/><span><strong>I am moving to the next grade</strong><small>{suggestedNextGrade ? suggestedNextGrade.grade + (suggestedNextGrade.level !== profile.level ? " · " + suggestedNextGrade.level : "") : "Update your new stage in My Profile when you have completed this level."}</small></span>
          </button>
        </div>
      </section> : <section className="academic-transition-period">
        <CalendarDays size={17}/><div><strong>{transition.title}</strong><small>Recorded end date: {transition.periodEnd}</small></div>
      </section>}

      <section className="academic-transition-choice">
        <h3>What should happen to your subjects?</h3>
        <div className="academic-transition-options">
          <button type="button" className={subjectChoice === "keep" ? "selected" : ""} aria-pressed={subjectChoice === "keep"} onClick={() => setSubjectChoice("keep")}>
            <span className="academic-transition-radio"/><span><strong>Keep the same subjects / modules</strong><small>Keep your current list of {subjectCount} subjects.</small></span><CheckCircle2 size={16}/>
          </button>
          <button type="button" className={subjectChoice === "review" ? "selected" : ""} aria-pressed={subjectChoice === "review"} onClick={() => setSubjectChoice("review")}>
            <span className="academic-transition-radio"/><span><strong>Review and change my subjects</strong><small>Open your subject list after saving this transition.</small></span><BookOpen size={16}/>
          </button>
        </div>
      </section>

      {transition.type === "school_year" && !hasNextGrade && <p className="academic-transition-note">You are at the last listed grade for this stage. You can repeat it here, then update your next school or tertiary programme in My Profile once your placement is confirmed.</p>}
      {error && <p className="academic-transition-error" role="alert">{error}</p>}
      <div className="academic-transition-actions">
        <button type="button" className="academic-transition-later" disabled={saving} onClick={() => setTransition(null)}>Remind me later</button>
        <button type="button" className="academic-transition-save" disabled={saving} onClick={() => void completeTransition()}>
          {saving ? <><RefreshCw size={15} className="spin"/> Saving…</> : <>Save my academic plan <ArrowRight size={16}/></>}
        </button>
      </div>
    </section>
  </div>;
}
