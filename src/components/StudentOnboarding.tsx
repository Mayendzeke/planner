import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ImagePlus, Plus, Sparkles, Trash2, UserRound } from "lucide-react";
import { EDUCATION_PATHWAYS, ESWATINI_HIGHER_EDUCATION_INSTITUTIONS, INSTITUTION_TYPES, OTHER_GRADE_VALUE, QUALIFICATION_LEVELS, TERTIARY_SUBJECTS, ESWATINI_CURRICULUM_SOURCE_URL, curriculaFor, curriculumSubjectsFor, gradeOptionsFor, isTertiaryLevel, subjectCatalogNote, tertiaryProgrammesFor, tertiaryInstitutionStatus, tertiaryModulesFor, ESWATINI_TERTIARY_MODULES_SOURCE, ESWATINI_TERTIARY_CATALOGUE_SOURCE } from "../lib/educationPathways";
import { supabase } from "../lib/supabase";
import InstitutionPicker, { type InstitutionSuggestion } from "./InstitutionPicker";
import CataloguePicker from "./CataloguePicker";

export type OnboardingTimetableEntry = { subject_name: string; title: string; day_of_week: number; starts_at: string; ends_at: string; location: string; notes: string; timetable_kind?: "school" | "personal" };

export type StudentProfile = {
  fullName: string;
  preferredName: string;
  country: string;
  institution: string;
  course: string;
  institutionType: string;
  qualificationLevel: string;
  level: string;
  grade: string;
  curriculum: string;
  academicYear: string;
  termCount: string;
  goals: string;
  targetMark: string;
  weeklyHours: string;
  preferredDays: string[];
  subjects: string[];
  timetableEntries?: OnboardingTimetableEntry[];
  avatarPath?: string;
  dateOfBirth?: string;
  sex?: "male" | "female" | "";
};

const emptyProfile: StudentProfile = {
  fullName: "", preferredName: "", country: "", institution: "", course: "", institutionType: "", qualificationLevel: "", level: "",
  grade: "", curriculum: "", academicYear: String(new Date().getFullYear()), termCount: "3",
  goals: "Improve my marks", targetMark: "75", weeklyHours: "6", preferredDays: ["Saturday", "Sunday"], subjects: []
};

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export default function StudentOnboarding({ onComplete, initialFullName = "" }: { onComplete: (profile: StudentProfile, avatarFile?: File | null, skipSetup?: boolean) => Promise<void> | void; initialFullName?: string }) {
  const [step, setStep] = useState(0);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile);
  const [otherGradeSelected, setOtherGradeSelected] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [error, setError] = useState("");
  const [timetableEntries, setTimetableEntries] = useState<OnboardingTimetableEntry[]>([]);
  const [institutionDirectory,setInstitutionDirectory] = useState<InstitutionSuggestion[]>([]);
  const [timetableDraft, setTimetableDraft] = useState<OnboardingTimetableEntry>({ subject_name: "", title: "", day_of_week: 1, starts_at: "08:00", ends_at: "09:00", location: "", notes: "" });

  useEffect(() => {
    const name = initialFullName.trim();
    if (!name) return;
    setProfile(current => current.fullName.trim() ? current : {
      ...current,
      fullName: name,
      preferredName: current.preferredName.trim() || name
    });
  }, [initialFullName]);

  useEffect(() => {
    if(!supabase)return;
    let active=true;
    const allowedTypes=!profile.level
      ? ["primary_school","secondary_school","combined_school","university","college","tvet","adult_learning","other"]
      : isTertiaryLevel(profile.level)
        ? ["university","college","tvet","adult_learning","other"]
        : ["primary_school","secondary_school","combined_school","other"];
    const loadPage=(from:number,to:number)=>supabase!.from("studyspace_institutions")
      .select("name,institution_type,region,town,metadata")
      .eq("country",profile.country||"Eswatini")
      .eq("verification_status","verified")
      .in("institution_type",allowedTypes)
      .order("name")
      .range(from,to);
    void Promise.all([loadPage(0,999),loadPage(1000,1999)]).then(([firstPage,secondPage])=>{
      if(active&&!firstPage.error&&!secondPage.error){
        setInstitutionDirectory([...(firstPage.data||[]),...(secondPage.data||[])] as InstitutionSuggestion[]);
      }
    });
    return()=>{active=false;};
  },[profile.country,profile.level]);

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(""); return; }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  function chooseAvatar(file: File | null) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setError("Choose a PNG, JPG or WebP profile picture."); return; }
    if (file.size > 2 * 1024 * 1024) { setError("Your profile picture must be 2 MB or smaller."); return; }
    setAvatarFile(file);
    setError("");
  }

  function update<K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) {
    setProfile(current => ({ ...current, [key]: value }));
  }

  const availableSubjectEntries = useMemo(() => {
    if (isTertiaryLevel(profile.level)) {
      const moduleCodes = tertiaryModulesFor(profile.institution, profile.course);
      return moduleCodes.length ? moduleCodes : TERTIARY_SUBJECTS;
    }
    return curriculumSubjectsFor(profile.level, profile.curriculum, profile.grade, profile.country);
  }, [profile.level, profile.curriculum, profile.grade, profile.country, profile.institution, profile.course]);
  const availableSubjects = availableSubjectEntries.map(item => item.name);
  const subjectMetadata = new Map<string, (typeof availableSubjectEntries)[number]>(availableSubjectEntries.map(item => [item.name, item] as const));
  const gradeOptions = gradeOptionsFor(profile.level);
  const curriculumOptions = curriculaFor(profile.level, profile.country);
  const tertiaryProgrammeOptions = tertiaryProgrammesFor(profile.institution);
  const institutionOptions = (() => {
    const isSchool=profile.level ? !isTertiaryLevel(profile.level) : null;
    const allowed = institutionDirectory.filter(item=>{
      if(item.institution_type==="other") {
        const isVerifiedEmisSchool=item.metadata?.dataset==="emis_school_directory" && item.metadata?.existence_verified===true;
        return isVerifiedEmisSchool ? isSchool!==false : isSchool!==true;
      }
      const schoolType=["primary_school","secondary_school","combined_school"].includes(item.institution_type);
      const tertiaryType=["university","college","tvet","adult_learning"].includes(item.institution_type);
      return isSchool===null ? schoolType || tertiaryType : isSchool ? schoolType : tertiaryType;
    });
    const options=[...allowed];
    if(!profile.level || isTertiaryLevel(profile.level)){
      ESWATINI_HIGHER_EDUCATION_INSTITUTIONS.forEach(name=>options.push({name,institution_type:/university/i.test(name)?"university":/college/i.test(name)?"college":"other",region:null,town:null}));
    }
    const unique=new Map<string,InstitutionSuggestion>();
    options.forEach(item=>unique.set(item.name.trim().toLocaleLowerCase(),item));
    return [...unique.values()].sort((a,b)=>a.name.localeCompare(b.name));
  })();
  const filteredSubjects = availableSubjects.filter(name => name.toLocaleLowerCase().includes(subjectSearch.trim().toLocaleLowerCase()));

  function toggleSubject(name: string) {
    setProfile(current => ({ ...current, subjects: current.subjects.includes(name) ? current.subjects.filter(item => item !== name) : [...current.subjects, name] }));
  }

  function addCustomSubject() {
    const name = customSubject.trim();
    if (!name) return;
    if (!profile.subjects.some(item => item.toLocaleLowerCase() === name.toLocaleLowerCase())) update("subjects", [...profile.subjects, name]);
    setCustomSubject(""); setSubjectSearch(""); setError("");
  }

  function toggleDay(day: string) {
    setProfile(current => ({
      ...current,
      preferredDays: current.preferredDays.includes(day)
        ? current.preferredDays.filter(item => item !== day)
        : [...current.preferredDays, day]
    }));
  }

  async function saveProgress() {
    if (savingProfile) return;
    setSavingProfile(true);
    setError("");
    const name = profile.fullName.trim() || initialFullName.trim() || "Student";
    try {
      await onComplete({
        ...profile,
        fullName: name,
        preferredName: profile.preferredName.trim() || name,
        subjects: [...new Set(profile.subjects)],
        timetableEntries: timetableEntries.map(entry => ({ ...entry, timetable_kind: "school" as const }))
      }, avatarFile, true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your progress could not be saved. Check your connection and try again.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function next() {
    if (savingProfile) return;
    setError("");
    if (step === 0 && !profile.fullName.trim()) { setError("Please enter the student's name."); return; }
    if (step === 1 && (!profile.level || !profile.grade.trim() || !profile.academicYear.trim() || (!isTertiaryLevel(profile.level) && !profile.curriculum.trim()))) { setError("Choose your education stage, grade or year, academic year and curriculum."); return; }
    if (step === 1 && isTertiaryLevel(profile.level) && (!profile.institutionType || !profile.qualificationLevel || !profile.course.trim())) { setError("Choose your institution type and qualification, then enter your course or programme."); return; }
    if (step === 2) {
      if (!profile.subjects.length) { setError("Select at least one subject or course to continue."); return; }
      setStep(3);
      return;
    }
    if (step === 3) {
      const preferred = profile.preferredDays.length ? profile.preferredDays : ["Saturday", "Sunday"];
      const hours = Math.max(1, Math.min(80, Number(profile.weeklyHours) || 6));
      const baseSlots = Math.floor(hours / preferred.length);
      const extraSlots = hours % preferred.length;
      const generatedStudyEntries: OnboardingTimetableEntry[] = preferred.flatMap((dayName, dayPosition) => {
        const dayIndex = days.indexOf(dayName);
        const dayOfWeek = (dayIndex + 1) % 7;
        const weekend = dayName === "Saturday" || dayName === "Sunday";
        const startMinutes = weekend ? 10 * 60 : 16 * 60;
        const slotsForDay = Math.min(4, baseSlots + (dayPosition < extraSlots ? 1 : 0));
        return Array.from({ length: slotsForDay }, (_, slot) => {
          const start = startMinutes + slot * 75;
          const end = start + 60;
          const format = (value: number) => String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
          const subject = profile.subjects[(dayIndex + slot) % Math.max(1, profile.subjects.length)] || "General study";
          return {
            subject_name: subject,
            title: "Available study session",
            day_of_week: dayOfWeek,
            starts_at: format(start),
            ends_at: format(end),
            location: "",
            notes: "[READY_FOR_STUDY] Autogenerated from signup preferences. Edit or change this availability any time.",
            timetable_kind: "personal" as const
          };
        });
      });
      setSavingProfile(true);
      try {
        await onComplete({
          ...profile,
          subjects: [...new Set(profile.subjects)],
          institutionType: isTertiaryLevel(profile.level) ? profile.institutionType : "School",
          qualificationLevel: isTertiaryLevel(profile.level) ? profile.qualificationLevel : "",
          timetableEntries: [
            ...timetableEntries.map(entry => ({ ...entry, timetable_kind: "school" as const })),
            ...generatedStudyEntries
          ]
        }, avatarFile);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Your profile could not be saved. Check your connection and try again.");
      } finally {
        setSavingProfile(false);
      }
      return;
    }
    setStep(current => Math.min(3, current + 1));
  }

  return <main className="onboarding-shell">
    <div className="onboarding-glow onboarding-glow-one" />
    <div className="onboarding-glow onboarding-glow-two" />
    <section className="onboarding-card glass-panel">
      <div className="onboarding-brand"><span className="onboarding-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/></span><span>studyspace<span className="brand-dot">.</span></span></div>
      <div className="onboarding-progress"><span style={{ width: ((step + 1) / 4 * 100) + "%" }} /></div>
      <div className="onboarding-step-label"><span>GETTING STARTED</span><span>STEP {step + 1} OF 4</span></div>
      <div className="onboarding-heading"><span className="eyebrow"><Sparkles size={14}/> YOUR LEARNING JOURNEY</span>
        <h1>{step === 0 ? "Let's set up your study space." : step === 1 ? "Tell us about your studies." : step === 2 ? "Build your study plan." : "Add your timetable (optional)."}</h1>
        <p>{step === 0 ? "First, let's get to know the student who will use this planner." : step === 1 ? "This helps us organise the academic year around the right school system." : step === 2 ? "Choose the subjects and study routine you want to work towards." : "Add your school lessons now, or skip this and complete it later from My Timetable."}</p>
      </div>

      {step === 0 && <div className="onboarding-fields">
        <div className="onboarding-avatar-choice">
          <div className="onboarding-avatar-preview">{avatarPreview ? <img src={avatarPreview} alt="Selected profile picture"/> : <UserRound size={28}/>}</div>
          <div><strong>Profile picture <span className="field-optional">OPTIONAL</span></strong><p>Choose a PNG, JPG or WebP image up to 2 MB. It is stored privately and can be viewed by you and authorised StudySpace administrators only. A generated avatar appears when you skip this.</p>
            <label className="secondary-button onboarding-avatar-upload"><ImagePlus size={15}/>{avatarFile ? "Change picture" : "Upload picture"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => chooseAvatar(event.target.files?.[0] || null)}/></label>
            {avatarFile && <button className="text-button" type="button" onClick={() => setAvatarFile(null)}>Remove picture</button>}
          </div>
        </div>
        <label className="field-label">Student's full name<input autoFocus value={profile.fullName} onChange={e => update("fullName", e.target.value)} placeholder="Enter full name" maxLength={100}/></label>
        <label className="field-label">Preferred name <span className="field-optional">OPTIONAL</span><input value={profile.preferredName} onChange={e => update("preferredName", e.target.value)} placeholder="What should we call you?" maxLength={60}/></label>
        <label className="field-label">Country<input value={profile.country} onChange={e => update("country", e.target.value)} placeholder="e.g. Eswatini" maxLength={80}/></label>
        <InstitutionPicker
          id="studyspace-onboarding-institution"
          label="School or institution"
          value={profile.institution}
          options={institutionOptions}
          onChange={value=>setProfile(current=>current.institution.trim().toLocaleLowerCase()===value.trim().toLocaleLowerCase()?current:{...current,institution:value,course:"",subjects:[]})}
          optional
          placeholder="Type a school name, town or region…"
          helpText="Choose a verified school from the suggestions, or enter another school manually. Manual names are saved to your profile and can be checked by Study Space later."
        />
      </div>}

      {step === 1 && <div className="onboarding-fields">
        <label className="field-label">Education stage<select value={profile.level} onChange={e => {
          const level = e.target.value;
          setProfile(current => ({ ...current, level, grade: "", subjects: [], course: "", institutionType: level === "Tertiary" ? "" : "School", qualificationLevel: "", curriculum: "" }));
          setOtherGradeSelected(false);
          setSubjectSearch("");
        }}><option value="">Choose education stage</option>{EDUCATION_PATHWAYS.map(stage => <option key={stage.value} value={stage.value}>{stage.label} · {stage.description}</option>)}</select></label>
        <div className="onboarding-two-col">
          <label className="field-label">{profile.level === "Tertiary" ? "Year / semester" : profile.level === "Primary" ? "Primary grade" : profile.level === "Matric" ? "Advanced studies year" : "Form"}<select value={profile.grade && gradeOptions.includes(profile.grade) ? profile.grade : otherGradeSelected ? OTHER_GRADE_VALUE : ""} onChange={e => {
            const value = e.target.value;
            setOtherGradeSelected(value === OTHER_GRADE_VALUE);
            update("grade", value === OTHER_GRADE_VALUE ? "" : value);
          }} disabled={!profile.level}><option value="">Choose grade or year</option>{gradeOptions.map(item => <option key={item} value={item}>{item}</option>)}<option value={OTHER_GRADE_VALUE}>Other / international equivalent</option></select></label>
          <label className="field-label">Academic year<input value={profile.academicYear} onChange={e => update("academicYear", e.target.value)} placeholder="e.g. 2026" maxLength={20}/></label>
        </div>
        {otherGradeSelected && <label className="field-label">Enter your grade / year<input value={profile.grade} onChange={e => update("grade", e.target.value)} placeholder="Enter the equivalent used by your institution" maxLength={60}/></label>}
        {isTertiaryLevel(profile.level) && <>
          <label className="field-label">Institution type<select value={profile.institutionType} onChange={e => update("institutionType", e.target.value)}><option value="">Choose institution type</option>{INSTITUTION_TYPES.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Qualification level<select value={profile.qualificationLevel} onChange={e => update("qualificationLevel", e.target.value)}><option value="">Choose qualification</option>{QUALIFICATION_LEVELS.map(item => <option key={item}>{item}</option>)}</select></label>
          <CataloguePicker
            id="studyspace-onboarding-programme"
            label="Course / programme"
            value={profile.course}
            options={tertiaryProgrammeOptions}
            onChange={value => setProfile(current => ({ ...current, course: value, subjects: [] }))}
            placeholder={tertiaryProgrammeOptions.length ? "Search courses at your university…" : "Type your registered course / programme…"}
            helpText={tertiaryProgrammeOptions.length
              ? "Choose a programme listed for this institution, or type the exact registered title when yours is not listed."
              : "No verified programme list is available for this institution yet. Enter the exact course title shown on your student registration."}
          />
          {profile.institution.trim() && isTertiaryLevel(profile.level) && <small className="subtle-note">Institution registration status in the ESHEC 1 October 2026 register: {tertiaryInstitutionStatus(profile.institution)}. This register lists programmes, not live intake availability. <a href={ESWATINI_TERTIARY_CATALOGUE_SOURCE} target="_blank" rel="noreferrer">Open official programme register ↗</a></small>}
        </>}
        <label className="field-label">Curriculum / awarding framework{isTertiaryLevel(profile.level) && <span className="field-optional"> OPTIONAL</span>}<select value={profile.curriculum} onChange={e => update("curriculum", e.target.value)}><option value="">Choose curriculum / framework</option>{curriculumOptions.map(item => <option key={item}>{item}</option>)}</select></label>
        <label className="field-label">{isTertiaryLevel(profile.level) ? "Academic periods" : "Number of school terms"}<select value={profile.termCount} onChange={e => update("termCount", e.target.value)}><option value="2">2 terms / semesters</option><option value="3">3 terms</option><option value="4">4 terms</option><option value="1">One continuous academic year</option><option value="custom">Other / Not sure</option></select></label>
      </div>}

      {step === 2 && <div className="onboarding-fields">
        <div className="subject-picker">
          <div className="subject-picker-heading"><div><strong>{isTertiaryLevel(profile.level) ? "Choose your modules / subjects" : "Choose your subjects"}</strong><span>{isTertiaryLevel(profile.level) ? "Select the course codes or study areas relevant to your programme, then add any missing modules by name." : "Choose from the current curriculum and examination register. Your school or institution decides which options it offers."}</span></div><b>{profile.subjects.length} selected</b></div><p className="subtle-note">{isTertiaryLevel(profile.level)
            ? (tertiaryModulesFor(profile.institution, profile.course).length
              ? <>Suggested module codes are taken from the UNESWA 2026/27 Semester I Draft II timetable. This is not a complete module handbook; add any missing modules or full module titles manually. <a href={ESWATINI_TERTIARY_MODULES_SOURCE} target="_blank" rel="noreferrer">Open timetable ↗</a></>
              : "No complete institution-and-programme module list is verified yet. The options below are general study areas; type your exact registered modules below.")
            : subjectCatalogNote(profile.level, profile.curriculum, profile.grade, profile.country)} {(!isTertiaryLevel(profile.level) && (!profile.country.trim() || /eswatini|swaziland/i.test(profile.country))) && <a href={ESWATINI_CURRICULUM_SOURCE_URL} target="_blank" rel="noreferrer">Official ECESWA subject and syllabus register ↗</a>}</p>
          <label className="subject-picker-search"><BookOpen size={16}/><input value={subjectSearch} onChange={e => setSubjectSearch(e.target.value)} placeholder="Search subjects or courses…" aria-label="Search subjects and courses"/></label>
          <div className="subject-picker-list" role="group" aria-label="Available subjects">
            {filteredSubjects.map(name => { const meta = subjectMetadata.get(name); return <label className="subject-picker-option" key={name}><input type="checkbox" checked={profile.subjects.includes(name)} onChange={() => toggleSubject(name)}/><span>{name}{meta?.code ? <small> · {meta.code}</small> : null}<small className="subject-category">{meta?.category || "Additional"}</small></span><i>{profile.subjects.includes(name) ? "Selected" : "Add"}</i></label>; })}
            {!filteredSubjects.length && <p className="subject-picker-empty">No matching subject in this list. Add it below.</p>}
          </div>
          <div className="subject-picker-custom"><input value={customSubject} onChange={e => setCustomSubject(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCustomSubject(); } }} placeholder={isTertiaryLevel(profile.level) ? "Add a module or subject not listed…" : "Add a subject not listed…"} maxLength={100}/><button type="button" className="secondary-button" onClick={addCustomSubject} disabled={!customSubject.trim()}>Add</button></div>
          {!!profile.subjects.length && <div className="subject-picker-selected"><span>YOUR SELECTION</span><div>{profile.subjects.map(name => <button type="button" key={name} onClick={() => toggleSubject(name)} title={"Remove "+name}>{name}<b>×</b></button>)}</div></div>}
        </div>
        <label className="field-label">Main academic goal<select value={profile.goals} onChange={e => update("goals", e.target.value)}><option>Improve my marks</option><option>Prepare for examinations</option><option>Stay organised and meet deadlines</option><option>Build consistent study habits</option><option>Maintain strong academic performance</option></select></label>
        <div className="onboarding-two-col">
          <label className="field-label">Target mark (%)<input type="number" min="0" max="100" value={profile.targetMark} onChange={e => update("targetMark", e.target.value)}/></label>
          <label className="field-label">Study hours per week<input type="number" min="1" max="80" value={profile.weeklyHours} onChange={e => update("weeklyHours", e.target.value)}/></label>
        </div>
        <div className="field-label">Preferred study days <span className="field-optional">SELECT ALL THAT APPLY</span><div className="onboarding-days">{days.map(day => <button type="button" key={day} className={profile.preferredDays.includes(day) ? "day-chip day-chip-selected" : "day-chip"} onClick={() => toggleDay(day)}>{day.slice(0, 3)}</button>)}</div></div>
      </div>}

      {step === 3 && <div className="onboarding-fields onboarding-timetable-step">
        <div className="onboarding-timetable-intro"><CalendarDays size={18}/><span><strong>School timetable</strong><small>This is optional. Your entries are saved to your student profile and can be edited any time.</small></span></div>
        <div className="onboarding-two-col">
          <label className="field-label">Subject / activity<select value={timetableDraft.subject_name} onChange={e=>setTimetableDraft(current=>({...current,subject_name:e.target.value,title:current.title||e.target.value}))}><option value="">General / other</option>{profile.subjects.map(name=><option key={name} value={name}>{name}</option>)}</select></label>
          <label className="field-label">Day<select value={timetableDraft.day_of_week} onChange={e=>setTimetableDraft(current=>({...current,day_of_week:Number(e.target.value)}))}>{days.map((day,index)=><option key={day} value={(index+1)%7}>{day}</option>)}</select></label>
          <label className="field-label">Start time<input type="time" value={timetableDraft.starts_at} onChange={e=>setTimetableDraft(current=>({...current,starts_at:e.target.value}))}/></label>
          <label className="field-label">End time<input type="time" value={timetableDraft.ends_at} onChange={e=>setTimetableDraft(current=>({...current,ends_at:e.target.value}))}/></label>
        </div>
        <button type="button" className="secondary-button onboarding-add-slot" onClick={()=>{if(!timetableDraft.starts_at||!timetableDraft.ends_at||timetableDraft.ends_at<=timetableDraft.starts_at){setError("End time must be later than start time.");return;}const subject=timetableDraft.subject_name.trim();setTimetableEntries(current=>[...current,{...timetableDraft,subject_name:subject,title:timetableDraft.title.trim()||subject||"School activity"}]);setTimetableDraft(current=>({...current,starts_at:current.ends_at,ends_at:"10:00",title:""}));setError("");}}><Plus size={15}/> Add timetable slot</button>
        {timetableEntries.length>0 && <div className="onboarding-timetable-list"><strong>{timetableEntries.length} slots added</strong>{timetableEntries.map((entry,index)=><div key={index}><span><b>{entry.subject_name||entry.title}</b><small>{days[(entry.day_of_week+6)%7]} · {entry.starts_at}–{entry.ends_at}</small></span><button type="button" onClick={()=>setTimetableEntries(current=>current.filter((_,i)=>i!==index))} aria-label="Remove timetable slot"><Trash2 size={14}/></button></div>)}</div>}
        <p className="onboarding-privacy">You can skip this step and add your full school and personal study timetable after signing in.</p>
      </div>}
      {error && <p className="onboarding-error" role="alert">{error}</p>}
      <div className="onboarding-actions">
        {step > 0 && <button className="secondary-button" onClick={() => { setError(""); setStep(current => current - 1); }}><ArrowLeft size={15}/> Back</button>}
        <button className="primary-button onboarding-next" onClick={() => void next()} disabled={savingProfile}>{savingProfile ? "Saving your profile…" : step === 3 ? <><BookOpen size={16}/> Create my study space</> : <>Continue <ArrowRight size={15}/></>}</button>
      </div>
      <div className="onboarding-skip-row">
        <button type="button" className="text-button onboarding-skip" onClick={() => void saveProgress()} disabled={savingProfile}>
          {savingProfile ? "Saving your progress…" : "Skip for now — finish setup later"}
        </button>
        <span>Your dashboard is ready even when your profile is incomplete.</span>
      </div>
      <p className="onboarding-privacy">Your account profile is saved securely to StudySpace. You can complete the remaining details from your dashboard at any time.</p>
    </section>
  </main>;
}
