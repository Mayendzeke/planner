import type { StudentProfile } from "../components/StudentOnboarding";

export function calculateProfileCompletion(
  profile: Partial<StudentProfile> | null | undefined,
  goalDataSaved: boolean,
  workspaceSubjectCount?: number,
  tertiary?: boolean
): {
  completed: number;
  total: number;
  percent: number;
  requirements: boolean[];
};
