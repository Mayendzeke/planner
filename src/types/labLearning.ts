/**
 * Shared contract for syllabus-aware, formative Lab activities.
 * Practice records are deliberately distinct from official assessment records.
 */
export type Level = "primary" | "jc" | "egcse" | "matric" | "tertiary";

export type LabAttemptStatus = "in_progress" | "submitted" | "abandoned";
export type LabSyncStatus = "local" | "syncing" | "synced" | "error";

export interface LabActivity {
  id: string;
  subject: string;
  level: Level;
  syllabusCode?: string;
  syllabusYear?: string;
  objective: string;
  title: string;
  instructions: string;
  prompt: string;
  hints: string[];
  /** Omit expectedAnswer for open-ended work that must be reviewed by a tutor. */
  expectedAnswer?: string | string[];
  acceptedAnswers?: string[];
  explanation?: string;
  /** Optional module gate; activity is unavailable unless the learner has this module. */
  module?: string;
  /** Explicitly identify simplified teaching models. */
  illustrative?: boolean;
  safetyNotes?: string[];
  language?: "en" | "ss";
}

export interface LabAttempt {
  id: string;
  activityId: string;
  studentId: string;
  answer: unknown;
  correct: boolean | null;
  hintsUsed: number;
  createdAt: string;
  submittedAt?: string;
  status: LabAttemptStatus;
  syncStatus: LabSyncStatus;
  /** Always formative; never map this field to an official mark. */
  assessmentType: "personal_practice" | "assigned_practical";
  assignmentId?: string;
}

export interface LabLearnerContext {
  studentId: string;
  registeredSubjects: string[];
  level: Level;
  syllabusCodes?: string[];
  syllabusYears?: string[];
  assignedModules?: string[];
}

export interface LabActivityValidation {
  valid: boolean;
  errors: string[];
}

export interface LabHintState {
  revealedCount: number;
  total: number;
  canRevealNext: boolean;
  nextHint?: string;
}
