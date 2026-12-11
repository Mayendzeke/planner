import type {
  LabActivity, LabActivityValidation, LabHintState, LabLearnerContext,
} from "../types/labLearning";

const clean = (value: unknown) => String(value ?? "").trim().toLocaleLowerCase();

export function validateLabActivity(activity: LabActivity): LabActivityValidation {
  const errors: string[] = [];
  if (!clean(activity.id)) errors.push("Activity id is required.");
  if (!clean(activity.subject)) errors.push("Subject is required.");
  if (!["primary", "jc", "egcse", "matric", "tertiary"].includes(activity.level)) errors.push("A supported education level is required.");
  if (!clean(activity.objective)) errors.push("A learning objective is required.");
  if (!clean(activity.title)) errors.push("Title is required.");
  if (!clean(activity.instructions)) errors.push("Instructions are required.");
  if (!clean(activity.prompt)) errors.push("A learner-facing prompt is required.");
  if (!Array.isArray(activity.hints) || activity.hints.some(hint => !clean(hint))) errors.push("Hints must be an array of non-empty steps.");
  if (activity.syllabusYear && !/^20\d{2}(?:[-–]20\d{2})?$/.test(activity.syllabusYear)) errors.push("Syllabus year must be a year or year range.");
  if (activity.illustrative && !/illustrative|simplified|teaching model/i.test(activity.instructions)) {
    errors.push("Illustrative models must be identified in their instructions.");
  }
  return { valid: errors.length === 0, errors };
}

/** Fail closed: unknown/missing learner context never grants syllabus access. */
export function isLabActivityEligible(activity: LabActivity, learner: LabLearnerContext): boolean {
  if (!learner?.studentId || !learner.level || activity.level !== learner.level) return false;
  const subjects = (learner.registeredSubjects ?? []).map(clean);
  if (!subjects.includes(clean(activity.subject))) return false;
  if (activity.syllabusCode && !(learner.syllabusCodes ?? []).map(clean).includes(clean(activity.syllabusCode))) return false;
  if (activity.syllabusYear && !(learner.syllabusYears ?? []).map(clean).includes(clean(activity.syllabusYear))) return false;
  if (activity.module && !(learner.assignedModules ?? []).map(clean).includes(clean(activity.module))) return false;
  return true;
}

/** Reveal hints one at a time; callers persist revealedCount with the attempt. */
export function getLabHintState(hints: string[], revealedCount: number): LabHintState {
  const total = Array.isArray(hints) ? hints.length : 0;
  const safeCount = Math.max(0, Math.min(total, Math.floor(Number(revealedCount) || 0)));
  return {
    revealedCount: safeCount,
    total,
    canRevealNext: safeCount < total,
    nextHint: safeCount < total ? hints[safeCount] : undefined,
  };
}

export function revealNextLabHint(hints: string[], revealedCount: number): LabHintState {
  const state = getLabHintState(hints, revealedCount);
  return getLabHintState(hints, state.canRevealNext ? state.revealedCount + 1 : state.revealedCount);
}

/** A stable per-account key; never use a shared guest key for signed-in learners. */
export function labLocalStorageKey(studentId: string, recordType: "activities" | "attempts" | "queue"): string {
  const id = String(studentId ?? "").trim();
  if (!id) throw new Error("A learner id is required for private Lab storage.");
  return `studyspace:labs:v2:${encodeURIComponent(id)}:${recordType}`;
}
