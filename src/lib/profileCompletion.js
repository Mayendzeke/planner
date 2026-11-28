/**
 * Shared learner-profile completion calculation.
 * Only saved, valid values count; default editor values never earn completion.
 */
export function calculateProfileCompletion(profile, goalDataSaved, workspaceSubjectCount = 0, tertiary = false) {
  const value = (input) => String(input ?? "").trim();
  const targetMark = Number(profile?.targetMark);
  const weeklyHours = Number(profile?.weeklyHours);
  const requirements = [
    Boolean(value(profile?.fullName) || value(profile?.preferredName)),
    profile?.sex === "male" || profile?.sex === "female",
    Boolean(value(profile?.level)),
    Boolean(value(profile?.grade)),
    Boolean(value(profile?.academicYear)),
    tertiary
      ? Boolean(value(profile?.institutionType)) && Boolean(value(profile?.qualificationLevel)) && Boolean(value(profile?.course))
      : Boolean(value(profile?.curriculum)),
    (Array.isArray(profile?.subjects) && profile.subjects.some((subject) => value(subject))) || workspaceSubjectCount > 0,
    Boolean(goalDataSaved && value(profile?.goals)),
    Boolean(goalDataSaved && Number.isFinite(targetMark) && targetMark >= 0 && targetMark <= 100),
    Boolean(goalDataSaved && Number.isFinite(weeklyHours) && weeklyHours >= 0 && weeklyHours <= 168),
    Boolean(goalDataSaved && Array.isArray(profile?.preferredDays) && profile.preferredDays.length > 0),
  ];
  const completed = requirements.filter(Boolean).length;
  return {
    completed,
    total: requirements.length,
    percent: Math.round((completed / requirements.length) * 100),
    requirements,
  };
}
