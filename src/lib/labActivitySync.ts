import { supabase } from "./supabase";
import type { LabActivity, LabAttempt } from "../types/labLearning";

/**
 * Sync a formative activity attempt into the existing learner-owned Lab
 * practice table. Requires the additive Monitor migration that introduces
 * activity_id/correct/hints_used/assessment_type/assignment_id.
 */
export async function syncLabActivityAttempt(activity: LabActivity, attempt: LabAttempt): Promise<boolean> {
  if (!supabase || !navigator.onLine) return false;
  if (!attempt.studentId || !attempt.id || attempt.activityId !== activity.id) return false;

  const submitted = attempt.status === "submitted";
  const payload = {
    id: attempt.id,
    learner_id: attempt.studentId,
    material_id: null,
    subject_name: activity.subject.trim().slice(0, 120),
    topic: activity.title.trim().slice(0, 180),
    material_snapshot: {
      kind: "activity",
      activity: {
        id: activity.id,
        level: activity.level,
        syllabusCode: activity.syllabusCode ?? null,
        syllabusYear: activity.syllabusYear ?? null,
        objective: activity.objective,
        title: activity.title,
        instructions: activity.instructions,
        prompt: activity.prompt,
        hints: activity.hints,
        illustrative: Boolean(activity.illustrative),
        safetyNotes: activity.safetyNotes ?? [],
      },
    },
    responses: { answer: String(attempt.answer ?? "") },
    result: { correct: attempt.correct },
    score: null,
    max_score: null,
    percentage: null,
    duration_seconds: 0,
    mode: "practice",
    status: submitted ? "submitted" : "in_progress",
    attempt_number: 1,
    retake_mode: "original",
    retake_of: null,
    created_at: attempt.createdAt,
    submitted_at: submitted ? attempt.createdAt : null,
    activity_id: activity.id,
    correct: attempt.correct,
    hints_used: attempt.hintsUsed,
    assessment_type: attempt.assessmentType,
    assignment_id: attempt.assignmentId ?? null,
  };

  const { error } = await supabase.from("lab_practice_attempts").upsert(payload, { onConflict: "id" });
  return !error;
}
