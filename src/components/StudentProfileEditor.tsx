import { useEffect, useState, type FormEvent } from "react";
import { BookOpen, ImagePlus, Pencil, Save, UserRound, X } from "lucide-react";
import type { StudentProfile } from "./StudentOnboarding";
import InstitutionPicker, { type InstitutionSuggestion } from "./InstitutionPicker";
import CataloguePicker from "./CataloguePicker";
import { supabase } from "../lib/supabase";
import { EDUCATION_PATHWAYS, ESWATINI_HIGHER_EDUCATION_INSTITUTIONS, INSTITUTION_TYPES, OTHER_GRADE_VALUE, QUALIFICATION_LEVELS, TERTIARY_SUBJECTS, ESWATINI_CURRICULUM_SOURCE_URL, curriculaFor, curriculumSubjectsFor, gradeOptionsFor, isStandardGrade, isTertiaryLevel, normalizeEducationLevel, normalizeInstitutionType, tertiaryProgrammesFor, tertiaryModulesFor, ESWATINI_TERTIARY_MODULES_SOURCE, ESWATINI_TERTIARY_CATALOGUE_SOURCE } from "../lib/educationPathways";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
function calculatedAge(dateOfBirth?: string): number | null {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Mbabane", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (key: string) => Number(parts.find(item => item.type === key)?.value || 0);
  const todayYear = value("year"), todayMonth = value("month"), todayDay = value("day");
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const valid = new Date(Date.UTC(year, month - 1, day));
  if (valid.getUTCFullYear() !== year || valid.getUTCMonth() !== month - 1 || valid.getUTCDate() !== day) return null;
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) age--;
  return age >= 0 ? age : null;
}

export default function StudentProfileEditor({ profile, onSaved, avatarUrl = "", startEditing = false, guidedSetup = false }: {
  profile: StudentProfile;
  onSaved: (next: StudentProfile, planSaved?: boolean) => void;
  avatarUrl?: string;
  startEditing?: boolean;
  guidedSetup?: boolean;
}) {
  const normalizedProfileLevel = normalizeEducationLevel(profile.level, profile.grade, profile.course, profile.institutionType);
  const [editing, setEditing] = useState(startEditing);
  const [guidedStep, setGuidedStep] = useState(0);
  const guidedSteps = ["Academic details", "Subjects", "Study plan"] as const;
  const [draft, setDraft] = useState<StudentProfile>({ ...profile, level: normalizedProfileLevel, institutionType: normalizeInstitutionType(profile.level, profile.institutionType), qualificationLevel: profile.qualificationLevel || "" });
  const [otherGradeSelected, setOtherGradeSelected] = useState(() => Boolean(profile.grade && !isStandardGrade(profile.grade, normalizedProfileLevel)));
  const [customSubject, setCustomSubject] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [sexChoice, setSexChoice] = useState<"male" | "female" | "">("");
  const [savingSex, setSavingSex] = useState(false);
  const [institutionDirectory,setInstitutionDirectory] = useState<InstitutionSuggestion[]>([]);
  const gradeOptions = gradeOptionsFor(draft.level);
  const curriculumOptions = curriculaFor(draft.level, draft.country);
  const tertiaryProgrammeOptions = tertiaryProgrammesFor(draft.institution);
  const availableSubjectEntries = isTertiaryLevel(draft.level)
    ? (tertiaryModulesFor(draft.institution, draft.course).length
      ? tertiaryModulesFor(draft.institution, draft.course)
      : TERTIARY_SUBJECTS)
    : curriculumSubjectsFor(draft.level, draft.curriculum, draft.grade, draft.country);
  const visibleSubjectEntries = availableSubjectEntries.filter(item =>
    (item.name + " " + (item.code || "") + " " + (item.category || ""))
      .toLocaleLowerCase()
      .includes(subjectSearch.trim().toLocaleLowerCase())
  );

  useEffect(() => {
    if(!supabase)return;
    let active=true;
    const allowedTypes=!draft.level
      ? ["primary_school","secondary_school","combined_school","university","college","tvet","adult_learning","other"]
      : isTertiaryLevel(draft.level)
        ? ["university","college","tvet","adult_learning","other"]
        : ["primary_school","secondary_school","combined_school","other"];
    const loadPage=(from:number,to:number)=>supabase!.from("studyspace_institutions")
      .select("name,institution_type,region,town,metadata")
      .eq("country",draft.country||"Eswatini")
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
  },[draft.country,draft.level]);

  const institutionOptions = (() => {
    const isSchool=draft.level ? !isTertiaryLevel(draft.level) : null;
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
    if(!draft.level || isTertiaryLevel(draft.level)){
      ESWATINI_HIGHER_EDUCATION_INSTITUTIONS.forEach(name=>options.push({name,institution_type:/university/i.test(name)?"university":/college/i.test(name)?"college":"other",region:null,town:null}));
    }
    const unique=new Map<string,InstitutionSuggestion>();
    options.forEach(item=>unique.set(item.name.trim().toLocaleLowerCase(),item));
    return [...unique.values()].sort((a,b)=>a.name.localeCompare(b.name));
  })();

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
    setRemoveAvatar(false);
    setError("");
  }

  function update<K extends keyof StudentProfile>(key: K, value: StudentProfile[K]) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  async function saveOneTimeSex() {
    if (!supabase || savingSex || (sexChoice !== "male" && sexChoice !== "female")) return;
    setSavingSex(true); setError(""); setNotice("");
    try {
      const { error: saveError } = await supabase.rpc("set_studyspace_learner_sex", { p_sex: sexChoice });
      if (saveError) throw new Error(saveError.message);
      const next = { ...profile, sex: sexChoice };
      onSaved(next);
      setDraft(next);
      setSexChoice("");
      setNotice("Your sex was recorded and is now locked on your account.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your registration details could not be saved.");
    } finally { setSavingSex(false); }
  }

  function toggleDay(day: string) {
    const next = draft.preferredDays.includes(day)
      ? draft.preferredDays.filter(item => item !== day)
      : [...draft.preferredDays, day];
    update("preferredDays", next);
  }

  async function continueGuidedSetup() {
    setError("");
    if (guidedStep === 0) {
      if (!draft.level || !draft.grade.trim() || (!isTertiaryLevel(draft.level) && !draft.curriculum.trim())) {
        setError("Choose your education stage, grade or year, and curriculum before continuing.");
        return;
      }
      if (isTertiaryLevel(draft.level) && (!draft.institutionType || !draft.qualificationLevel || !draft.course.trim())) {
        setError("Choose your institution type and qualification, then enter your course or programme.");
        return;
      }
    }
    if (guidedStep === 1 && !draft.subjects.some(name => name.trim())) {
      setError("Choose at least one subject or module to continue.");
      return;
    }
    if (!supabase || saving) return;
    setSaving(true);
    try {
      const { data: sessionState, error: sessionError } = await supabase.auth.getSession();
      const learnerId = sessionState.session?.user.id;
      if (sessionError || !learnerId) throw new Error("Your secure session has expired. Sign in again.");

      if (guidedStep === 0) {
        const { error: profileError } = await supabase.rpc("update_studyspace_learner_academic_profile", {
          p_full_name: draft.fullName.trim(),
          p_preferred_name: draft.preferredName.trim(),
          p_country: draft.country.trim(),
          p_institution: draft.institution.trim(),
          p_education_level: draft.level,
          p_grade: draft.grade.trim(),
          p_curriculum: draft.curriculum,
          p_academic_year: draft.academicYear.trim(),
          p_course: isTertiaryLevel(draft.level) ? draft.course.trim() : "",
          p_institution_type: isTertiaryLevel(draft.level) ? draft.institutionType : "School",
          p_qualification_level: isTertiaryLevel(draft.level) ? draft.qualificationLevel : "",
        });
        if (profileError) throw new Error("Your academic details could not be saved: " + profileError.message);
        const next = {
          ...draft,
          fullName: draft.fullName.trim(),
          preferredName: draft.preferredName.trim(),
          country: draft.country.trim(),
          institution: draft.institution.trim(),
          grade: draft.grade.trim(),
          academicYear: draft.academicYear.trim(),
        };
        setDraft(next);
        onSaved(next, false);
        setNotice("Academic details saved to your Study Space account.");
      } else if (guidedStep === 1) {
        const { data: existingRows, error: subjectLoadError } = await supabase.from("student_subjects")
          .select("name").eq("learner_id", learnerId);
        if (subjectLoadError) throw new Error("Your current subjects could not be checked: " + subjectLoadError.message);
        const current = new Set((existingRows || []).map(row => String(row.name)));
        const desired = new Set(draft.subjects.map(name => name.trim()).filter(Boolean));
        for (const removed of current) {
          if (!desired.has(removed)) {
            const { error: removeError } = await supabase.from("student_subjects")
              .delete().eq("learner_id", learnerId).eq("name", removed);
            if (removeError) throw new Error("A removed subject could not be updated: " + removeError.message);
          }
        }
        const additions = [...desired].filter(name => !current.has(name));
        if (additions.length) {
          const { error: addError } = await supabase.from("student_subjects").upsert(
            additions.map(name => ({ learner_id: learnerId, name })),
            { onConflict: "learner_id,name", ignoreDuplicates: true }
          );
          if (addError) throw new Error("Your new subjects could not be saved: " + addError.message);
        }
        const next = { ...draft, subjects: [...desired] };
        setDraft(next);
        onSaved(next, false);
        setNotice("Your subjects have been saved. Set your study plan next.");
      }
      setGuidedStep(current => Math.min(2, current + 1));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This setup step could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  function addSubject() {
    const name = customSubject.trim().slice(0, 80);
    if (!name || draft.subjects.some(item => item.toLocaleLowerCase() === name.toLocaleLowerCase())) return;
    update("subjects", [...draft.subjects, name]);
    setCustomSubject("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || saving) return;
    if (!draft.fullName.trim()) { setError("Full name is required."); return; }
    if (!draft.level || !draft.grade.trim() || (!isTertiaryLevel(draft.level) && !draft.curriculum.trim())) { setError("Choose your education stage, grade or year, and curriculum."); return; }
    if (isTertiaryLevel(draft.level) && (!draft.institutionType || !draft.qualificationLevel || !draft.course.trim())) { setError("Choose your institution type and qualification, then enter your course or programme."); return; }
    if (!draft.preferredDays.length) { setError("Choose at least one preferred study day."); return; }
    const targetMark = Number(draft.targetMark);
    const weeklyHours = Number(draft.weeklyHours);
    if (!Number.isFinite(targetMark) || targetMark < 0 || targetMark > 100) { setError("Target mark must be between 0 and 100."); return; }
    if (!Number.isFinite(weeklyHours) || weeklyHours < 0 || weeklyHours > 168) { setError("Weekly study hours must be between 0 and 168."); return; }

    setSaving(true); setError(""); setNotice("");
    try {
      const { data: sessionState, error: sessionError } = await supabase.auth.getSession();
      const learnerId = sessionState.session?.user.id;
      if (sessionError || !learnerId) throw new Error("Your secure session has expired. Sign in again.");

      const { error: profileError } = await supabase.rpc("update_studyspace_learner_academic_profile", {
        p_full_name: draft.fullName.trim(),
        p_preferred_name: draft.preferredName.trim(),
        p_country: draft.country.trim(),
        p_institution: draft.institution.trim(),
        p_education_level: draft.level,
        p_grade: draft.grade.trim(),
        p_curriculum: draft.curriculum,
        p_academic_year: draft.academicYear.trim(),
        p_course: isTertiaryLevel(draft.level) ? draft.course.trim() : "",
        p_institution_type: isTertiaryLevel(draft.level) ? draft.institutionType : "School",
        p_qualification_level: isTertiaryLevel(draft.level) ? draft.qualificationLevel : "",
      });
      if (profileError) throw new Error("Your profile could not be updated: " + profileError.message);

      const { data: currentGoal, error: currentGoalError } = await supabase.from("student_goals")
        .select("reminder_settings").eq("learner_id", learnerId).maybeSingle();
      if (currentGoalError) throw new Error("Your profile was saved, but reminder preferences could not be preserved: " + currentGoalError.message);
      const { error: goalError } = await supabase.from("student_goals").upsert({
        learner_id: learnerId,
        goal_text: draft.goals,
        target_mark: targetMark,
        weekly_hours: weeklyHours,
        preferred_days: draft.preferredDays,
        reminder_settings: currentGoal?.reminder_settings ?? { enabled: false, time: "16:00", days: draft.preferredDays },
        updated_at: new Date().toISOString(),
      }, { onConflict: "learner_id" });
      if (goalError) throw new Error("Your profile was saved, but study goals could not be saved: " + goalError.message);

      const { data: existingRows, error: subjectLoadError } = await supabase.from("student_subjects")
        .select("name").eq("learner_id", learnerId);
      if (subjectLoadError) throw new Error("Your profile was saved, but current subjects could not be checked: " + subjectLoadError.message);
      const current = new Set((existingRows || []).map(row => String(row.name)));
      const desired = new Set(draft.subjects.map(name => name.trim()).filter(Boolean));
      for (const removed of current) {
        if (!desired.has(removed)) {
          const { error: removeError } = await supabase.from("student_subjects")
            .delete().eq("learner_id", learnerId).eq("name", removed);
          if (removeError) throw new Error("Your profile was saved, but a removed subject could not be updated: " + removeError.message);
        }
      }
      const additions = [...desired].filter(name => !current.has(name));
      if (additions.length) {
        const { error: addError } = await supabase.from("student_subjects").upsert(
          additions.map(name => ({ learner_id: learnerId, name })),
          { onConflict: "learner_id,name", ignoreDuplicates: true }
        );
        if (addError) throw new Error("Your profile was saved, but new subjects could not be added: " + addError.message);
      }

      let savedAvatarPath = removeAvatar ? null : (draft.avatarPath || null);
      let uploadedAvatarPath: string | null = null;
      if (avatarFile) {
        const extension = avatarFile.type === "image/png" ? "png" : avatarFile.type === "image/webp" ? "webp" : "jpg";
        uploadedAvatarPath = learnerId + "/avatar-" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from("studyspace-avatars").upload(uploadedAvatarPath, avatarFile, {
          contentType: avatarFile.type, cacheControl: "3600", upsert: false,
        });
        if (uploadError) throw new Error("Your profile picture could not be uploaded: " + uploadError.message);
        savedAvatarPath = uploadedAvatarPath;
      }
      if (avatarFile || removeAvatar) {
        const { error: avatarError } = await supabase.rpc("update_studyspace_learner_avatar", {
          p_avatar_path: savedAvatarPath,
        });
        if (avatarError) {
          if (uploadedAvatarPath) await supabase.storage.from("studyspace-avatars").remove([uploadedAvatarPath]);
          throw new Error("Your profile picture could not be saved: " + avatarError.message);
        }
        if (profile.avatarPath && profile.avatarPath !== savedAvatarPath) {
          const { error: removeError } = await supabase.storage.from("studyspace-avatars").remove([profile.avatarPath]);
          if (removeError) setNotice("Your profile was saved. The previous profile picture could not be removed from storage.");
        }
      }

      const next: StudentProfile = {
        ...draft,
        level: draft.level,
        institutionType: isTertiaryLevel(draft.level) ? draft.institutionType : "School",
        qualificationLevel: isTertiaryLevel(draft.level) ? draft.qualificationLevel : "",
        fullName: draft.fullName.trim(),
        preferredName: draft.preferredName.trim(),
        country: draft.country.trim(),
        institution: draft.institution.trim(),
        course: draft.course.trim(),
        grade: draft.grade.trim(),
        academicYear: draft.academicYear.trim(),
        targetMark: String(targetMark),
        weeklyHours: String(weeklyHours),
        subjects: [...desired],
        avatarPath: savedAvatarPath || undefined,
      };
      onSaved(next, true);
      setDraft(next);
      setAvatarFile(null);
      setRemoveAvatar(false);
      setEditing(false);
      setNotice("Your profile and academic plan have been updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Your profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    setDraft({ ...profile, level: normalizedProfileLevel, institutionType: normalizeInstitutionType(profile.level, profile.institutionType), qualificationLevel: profile.qualificationLevel || "" });
    setOtherGradeSelected(Boolean(profile.grade && !isStandardGrade(profile.grade, normalizedProfileLevel)));
    setCustomSubject("");
    setAvatarFile(null);
    setRemoveAvatar(false);
    setError("");
    setEditing(false);
    setGuidedStep(0);
  }

  return <section className="glass-panel settings-card student-profile-editor">
    <div className="section-heading">
      <div><h2>My profile &amp; academic plan</h2><p>Keep your personal and school details up to date. Account security, age and guardian-verification status cannot be changed here.</p></div>
      <BookOpen size={20}/>
    </div>
    <section className="profile-registration-details" aria-label="Registration identity details" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, padding: 14, margin: "0 0 16px", border: "1px solid var(--glass-border, rgba(128,148,170,.28))", borderRadius: 14 }}>
      <div><small>Date of birth</small><strong>{profile.dateOfBirth || "Not recorded"}</strong><span>{profile.dateOfBirth ? (calculatedAge(profile.dateOfBirth) === null ? "Age unavailable" : calculatedAge(profile.dateOfBirth) + " years old") : "An administrator must verify and record this for older accounts."}</span></div>
      <div><small>Sex</small><strong>{profile.sex === "male" ? "Male" : profile.sex === "female" ? "Female" : "Not recorded"}</strong><span>{profile.sex ? "Recorded at registration · locked" : "This account needs a one-time profile completion."}</span></div>
    </section>
    {!profile.sex && <div className="profile-locked-note">
      <strong>Complete your registration details once</strong>
      <p>Select Male or Female. This entry can only be recorded once and cannot be edited later.</p>
      <div className="onboarding-two-col">
        <label className="field-label">Sex
          <select value={sexChoice} onChange={event => setSexChoice(event.target.value as "male" | "female" | "")}>
            <option value="">Choose one</option><option value="male">Male</option><option value="female">Female</option>
          </select>
        </label>
        <div style={{ display: "flex", alignItems: "end" }}><button type="button" className="secondary-button" onClick={() => void saveOneTimeSex()} disabled={savingSex || !sexChoice}>{savingSex ? "Saving…" : "Save once"}</button></div>
      </div>
      {error && <p className="inline-message error-message" role="alert">{error}</p>}
    </div>}
    {!editing ? <>
      <div className="profile-editor-identity"><div className="profile-editor-avatar">{avatarUrl ? <img src={avatarUrl} alt="Your profile"/> : <UserRound size={28}/>}</div><div><strong>{profile.preferredName || profile.fullName}</strong><span>{profile.fullName}</span></div></div>
      <div className="privacy-list">
        <p><strong>{profile.preferredName || profile.fullName}</strong> · {EDUCATION_PATHWAYS.find(stage => stage.value === profile.level)?.label || profile.level}{profile.grade ? " · " + profile.grade : ""}</p>
        <p>{profile.institution || "Institution not added"} · {isTertiaryLevel(profile.level) ? [profile.institutionType, profile.qualificationLevel, profile.course].filter(Boolean).join(" · ") : (profile.curriculum || "Curriculum not set")} · Academic year {profile.academicYear || "not set"}</p>
        <p>{profile.subjects.length ? profile.subjects.join(" · ") : "No subjects added yet"}</p>
        <p>Goal: {profile.goals} · Target: {profile.targetMark}% · {profile.weeklyHours} study hours per week</p>
      </div>
      <div className="setting-row"><div><strong>Update learner details</strong><span>Changes sync to your StudySpace account when online.</span></div><button type="button" className="secondary-button" onClick={() => { setDraft({ ...profile, level: normalizedProfileLevel, institutionType: normalizeInstitutionType(profile.level, profile.institutionType), qualificationLevel: profile.qualificationLevel || "" }); setOtherGradeSelected(Boolean(profile.grade && !isStandardGrade(profile.grade, normalizedProfileLevel))); setEditing(true); setError(""); setNotice(""); }}><Pencil size={15}/> Edit profile</button></div>
    </> : <form className="onboarding-fields" onSubmit={event => void save(event)}>
      {guidedSetup && <nav className="profile-setup-stepper" aria-label="Profile setup steps">
        <div className="profile-setup-step-list">{guidedSteps.map((step, index) => <button key={step} type="button" className={"profile-setup-step" + (guidedStep === index ? " is-active" : guidedStep > index ? " is-complete" : "")} aria-current={guidedStep === index ? "step" : undefined} disabled={index > guidedStep} onClick={() => { setError(""); setGuidedStep(index); }}><span className="profile-setup-step-number">{guidedStep > index ? "✓" : index + 1}</span><span>{step}</span></button>)}</div>
        <div className="profile-setup-step-progress" role="progressbar" aria-label="Profile setup progress" aria-valuemin={1} aria-valuemax={3} aria-valuenow={guidedStep + 1}><span style={{ width: ((guidedStep + 1) / 3 * 100) + "%" }} /></div>
        <p>STEP {guidedStep + 1} OF 3</p>
      </nav>}
      {(!guidedSetup || guidedStep === 0) && <div className="profile-setup-step-panel" aria-label={guidedSetup ? undefined : "Academic details"}>
      {guidedSetup && <><h3 id="profile-setup-step-academics" className="profile-setup-step-title">First, your academic details</h3>
      <p className="profile-setup-step-description">Tell Study Space where and what you are studying. We will use this to organise your learning space.</p></>}
      <div className="profile-editor-photo-edit"><div className="profile-editor-avatar">{avatarPreview ? <img src={avatarPreview} alt="New profile picture preview"/> : avatarUrl && !removeAvatar ? <img src={avatarUrl} alt="Current profile picture"/> : <UserRound size={28}/>}</div><div><strong>Profile picture</strong><small>Optional · PNG/JPG/WebP · up to 2 MB · Private by default. Private to you and authorised administrators only; you can enable profile sharing with other learners in Friends.</small><div className="profile-editor-photo-actions"><label className="secondary-button"><ImagePlus size={14}/>{avatarFile ? "Change picture" : "Upload picture"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => chooseAvatar(event.target.files?.[0] || null)}/></label>{(profile.avatarPath || avatarFile) && <button className="text-button" type="button" onClick={() => { setAvatarFile(null); setRemoveAvatar(true); setError(""); }}>Remove picture</button>}</div></div></div>
      <p className="profile-locked-note">Full name and country are protected account details. To correct either one, contact the StudySpace administrator. Date of birth and guardian-verification details are not editable here.</p>
      <div className="onboarding-two-col">
        <label className="field-label">Full name<input readOnly value={draft.fullName} aria-readonly="true"/></label>
        <label className="field-label">Preferred name<input maxLength={80} value={draft.preferredName} onChange={event => update("preferredName", event.target.value)}/></label>
        <label className="field-label">Country<input readOnly value={draft.country} aria-readonly="true"/></label>
        <InstitutionPicker
          id="studyspace-profile-institution"
          label="School / institution"
          value={draft.institution}
          options={institutionOptions}
          onChange={value=>setDraft(current=>current.institution.trim().toLocaleLowerCase()===value.trim().toLocaleLowerCase()?current:{...current,institution:value,course:"",subjects:[]})}
          placeholder="Type a school name, town or region…"
          helpText="Choose a verified directory match, or enter another school manually. Manual names remain in your learner profile for later review."
        />
        <label className="field-label">Education stage<select value={draft.level} onChange={event => {
          const level = event.target.value;
          setDraft(current => ({ ...current, level, grade: "", course: "", institutionType: level === "Tertiary" ? "" : "School", qualificationLevel: "", curriculum: "" }));
          setOtherGradeSelected(false);
        }}><option value="">Choose education stage</option>{EDUCATION_PATHWAYS.map(stage => <option key={stage.value} value={stage.value}>{stage.label} · {stage.description}</option>)}</select></label>
        <label className="field-label">{isTertiaryLevel(draft.level) ? "Year / semester" : draft.level === "Primary" ? "Primary grade" : draft.level === "Matric" ? "Advanced studies year" : "Form"}<select value={draft.grade && gradeOptions.includes(draft.grade) ? draft.grade : otherGradeSelected ? OTHER_GRADE_VALUE : ""} onChange={event => {
          const value = event.target.value;
          setOtherGradeSelected(value === OTHER_GRADE_VALUE);
          update("grade", value === OTHER_GRADE_VALUE ? "" : value);
        }} disabled={!draft.level}><option value="">Choose grade or year</option>{gradeOptions.map(item => <option key={item}>{item}</option>)}<option value={OTHER_GRADE_VALUE}>Other / international equivalent</option></select></label>
        {otherGradeSelected && <label className="field-label">Enter your grade / year<input maxLength={80} value={draft.grade} onChange={event => update("grade", event.target.value)} placeholder="Enter your institution's equivalent"/></label>}
        {isTertiaryLevel(draft.level) && <>
          <label className="field-label">Institution type<select value={draft.institutionType} onChange={event => update("institutionType", event.target.value)}><option value="">Choose institution type</option>{INSTITUTION_TYPES.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="field-label">Qualification level<select value={draft.qualificationLevel} onChange={event => update("qualificationLevel", event.target.value)}><option value="">Choose qualification</option>{QUALIFICATION_LEVELS.map(item => <option key={item}>{item}</option>)}</select></label>
          <CataloguePicker
            id="studyspace-profile-programme"
            label="Course / programme"
            value={draft.course}
            options={tertiaryProgrammeOptions}
            onChange={value => update("course", value)}
            placeholder={tertiaryProgrammeOptions.length ? "Search courses at your university…" : "Type your registered course / programme…"}
            helpText={tertiaryProgrammeOptions.length
              ? "Choose the institution's listed programme or enter the exact title used by your university."
              : "There is no verified course list for this institution yet. Enter the exact registered programme title."}
          />
          <small className="subtle-note">Programme suggestions use the ESHEC 1 October 2026 register; this does not mean every intake is open. <a href={ESWATINI_TERTIARY_CATALOGUE_SOURCE} target="_blank" rel="noreferrer">Open official programme register ↗</a></small>
        </>}
        <label className="field-label">Curriculum / awarding framework<select value={draft.curriculum} onChange={event => update("curriculum", event.target.value)}><option value="">Choose curriculum / framework</option>{curriculumOptions.map(item => <option key={item}>{item}</option>)}</select>{isTertiaryLevel(draft.level) && <span className="field-optional"> OPTIONAL</span>}</label>
        <label className="field-label">Academic year<input maxLength={30} value={draft.academicYear} onChange={event => update("academicYear", event.target.value)}/></label>
        <label className="field-label">Number of terms<select value={draft.termCount} onChange={event => update("termCount", event.target.value)}><option value="1">1 academic year</option><option value="2">2 terms / semesters</option><option value="3">3 terms</option><option value="4">4 terms</option><option value="custom">Other / not sure</option></select></label>
      </div>
      </div>}
      {(!guidedSetup || guidedStep === 1) && <div className="profile-setup-step-panel" aria-label={guidedSetup ? undefined : "Subjects"}>
      {guidedSetup && <><h3 id="profile-setup-step-subjects" className="profile-setup-step-title">Choose your subjects</h3>
      <p className="profile-setup-step-description">Select the subjects or modules you are taking. You can add any course that is missing from the list.</p></>}
      <div className="field-label">{isTertiaryLevel(draft.level) ? "Modules / subjects" : "Subjects"} <span className="field-optional">YOUR CURRENT SELECTION · {draft.subjects.length} SELECTED</span>
        <label className="subject-picker-search"><BookOpen size={15}/><input value={subjectSearch} onChange={event => setSubjectSearch(event.target.value)} placeholder="Search subjects or modules…" aria-label="Search subjects or modules"/></label>
        <div className="subject-picker-list" role="group" aria-label="Available curriculum subjects">{visibleSubjectEntries.map(item => <label className="subject-picker-option" key={item.name}><input type="checkbox" checked={draft.subjects.includes(item.name)} onChange={() => update("subjects", draft.subjects.includes(item.name) ? draft.subjects.filter(name => name !== item.name) : [...draft.subjects, item.name])}/><span>{item.name}{item.code ? <small> · {item.code}</small> : null}<small className="subject-category">{item.category}</small></span><i>{draft.subjects.includes(item.name) ? "Selected" : "Add"}</i></label>)}{visibleSubjectEntries.length === 0 && <p className="subject-picker-empty">No matching subjects. Add your subject below.</p>}</div><p className="subtle-note">{isTertiaryLevel(draft.level)
          ? (tertiaryModulesFor(draft.institution, draft.course).length
            ? <>Code suggestions are taken from the UNESWA 2026/27 Semester I Draft II timetable and are not a complete module handbook. Add missing module names manually. <a href={ESWATINI_TERTIARY_MODULES_SOURCE} target="_blank" rel="noreferrer">Open timetable ↗</a></>
            : "No complete institution-and-programme module list is verified yet. These are general study-area suggestions; add your exact module titles manually.")
          : ((!draft.country.trim() || /eswatini|swaziland/i.test(draft.country)) && <a href={ESWATINI_CURRICULUM_SOURCE_URL} target="_blank" rel="noreferrer">Official ECESWA subject and syllabus register ↗</a>)}</p>
        <div className="subject-picker-selected"><div>{draft.subjects.filter(name => !availableSubjectEntries.some(item => item.name === name)).map(name => <button type="button" key={name} onClick={() => update("subjects", draft.subjects.filter(item => item !== name))}>{name}<b>×</b></button>)}</div></div></div>
      <div className="subject-picker-custom"><input maxLength={80} value={customSubject} onChange={event => setCustomSubject(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addSubject(); } }} placeholder={isTertiaryLevel(draft.level) ? "Add a module not listed…" : "Add a subject or course"}/><button type="button" className="secondary-button" onClick={addSubject} disabled={!customSubject.trim()}>Add</button></div>
      </div>}
      {(!guidedSetup || guidedStep === 2) && <div className="profile-setup-step-panel" aria-label={guidedSetup ? undefined : "Study plan"}>
      {guidedSetup && <><h3 id="profile-setup-step-plan" className="profile-setup-step-title">Set your study direction</h3>
      <p className="profile-setup-step-description">Choose a realistic goal and weekly routine. You can adjust these as your term progresses.</p></>}
      <label className="field-label">Main academic goal<select value={draft.goals} onChange={event => update("goals", event.target.value)}><option>Improve my marks</option><option>Prepare for examinations</option><option>Stay organised and meet deadlines</option><option>Build consistent study habits</option><option>Maintain strong academic performance</option></select></label>
      <div className="onboarding-two-col">
        <label className="field-label">Target mark (%)<input type="number" min="0" max="100" value={draft.targetMark} onChange={event => update("targetMark", event.target.value)}/></label>
        <label className="field-label">Study hours per week<input type="number" min="0" max="168" step="0.5" value={draft.weeklyHours} onChange={event => update("weeklyHours", event.target.value)}/></label>
      </div>
      <div className="field-label">Preferred study days <div className="onboarding-days">{DAYS.map(day => <button type="button" key={day} className={draft.preferredDays.includes(day) ? "day-chip day-chip-selected" : "day-chip"} aria-pressed={draft.preferredDays.includes(day)} onClick={() => toggleDay(day)}>{day.slice(0,3)}</button>)}</div></div>
      </div>}
      {error && <p className="inline-message error-message" role="alert">{error}</p>}
      <div className={"modal-actions profile-setup-actions" + (guidedSetup ? " is-guided" : "")}>
        {guidedSetup && guidedStep > 0 && <button type="button" className="secondary-button" onClick={() => { setError(""); setGuidedStep(current => Math.max(0, current - 1)); }} disabled={saving}>Back</button>}
        {!guidedSetup && <button type="button" className="secondary-button" onClick={cancel} disabled={saving}><X size={15}/> Cancel</button>}
        {guidedSetup && guidedStep < 2
          ? <button type="button" className="primary-button" onClick={continueGuidedSetup} disabled={saving}>Continue <span aria-hidden="true">→</span></button>
          : <button type="submit" className="primary-button" disabled={saving}><Save size={15}/>{saving ? "Saving…" : "Save profile"}</button>}
      </div>
    </form>}
    {notice && <p className="inline-message" role="status">{notice}</p>}
    {!supabase && <p className="inline-message error-message" role="alert">Profile editing requires an active StudySpace connection.</p>}
  </section>;
}
