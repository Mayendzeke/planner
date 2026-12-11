import { supabase } from "./supabase";
import type { LabActivity, LabAttempt } from "../types/labLearning";

export type LabPracticeSyncRecord = {
  id: string;
  studentId: string;
  activityId: string;
  subjectName: string;
  topic: string;
  materialSnapshot: Record<string, unknown>;
  responses: Record<string, unknown>;
  correct: boolean | null;
  hintsUsed: number;
  assessmentType: "personal_practice" | "assigned_practical";
  assignmentId?: string;
  status: "in_progress" | "submitted" | "abandoned";
  createdAt: string;
  submittedAt?: string;
};

export async function syncLabPracticeRecord(record: LabPracticeSyncRecord): Promise<boolean> {
  if (!supabase || !navigator.onLine || !record.studentId || !record.id) return false;
  const submitted = record.status === "submitted";
  const payload = {
    id: record.id,
    learner_id: record.studentId,
    material_id: null,
    subject_name: record.subjectName.trim().slice(0, 120),
    topic: record.topic.trim().slice(0, 180),
    material_snapshot: record.materialSnapshot,
    responses: record.responses,
    result: { correct: record.correct },
    score: null,
    max_score: null,
    percentage: null,
    duration_seconds: 0,
    mode: "practice",
    status: submitted ? "submitted" : "in_progress",
    attempt_number: 1,
    retake_mode: "original",
    retake_of: null,
    created_at: record.createdAt,
    submitted_at: submitted ? (record.submittedAt ?? record.createdAt) : null,
    activity_id: record.activityId,
    correct: record.correct,
    hints_used: record.hintsUsed,
    assessment_type: record.assessmentType,
    assignment_id: record.assignmentId ?? null,
  };
  const { error } = await supabase.from("lab_practice_attempts").upsert(payload, { onConflict: "id" });
  return !error;
}

/** Activity-specific adapter for the shared formative attempt sync contract. */
export async function syncLabActivityAttempt(activity: LabActivity, attempt: LabAttempt): Promise<boolean> {
  if (attempt.activityId !== activity.id) return false;
  return syncLabPracticeRecord({
    id: attempt.id,
    studentId: attempt.studentId,
    activityId: attempt.activityId,
    subjectName: activity.subject,
    topic: activity.title,
    materialSnapshot: {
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
    correct: attempt.correct,
    hintsUsed: attempt.hintsUsed,
    assessmentType: attempt.assessmentType,
    assignmentId: attempt.assignmentId,
    status: attempt.status,
    createdAt: attempt.createdAt,
    submittedAt: attempt.submittedAt,
  });
}
