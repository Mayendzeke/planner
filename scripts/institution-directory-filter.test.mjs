import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const onboarding = readFileSync("src/components/StudentOnboarding.tsx", "utf8");
const profile = readFileSync("src/components/StudentProfileEditor.tsx", "utf8");
const picker = readFileSync("src/components/InstitutionPicker.tsx", "utf8");

test("new student onboarding suggests verified schools for primary and secondary learners only", () => {
  assert.match(onboarding, /studyspace_institutions/);
  assert.match(onboarding, /\.eq\("verification_status","verified"\)/);
  assert.match(onboarding, /\["primary_school","secondary_school","combined_school","other"\]/);
  assert.match(onboarding, /\.in\("institution_type",allowedTypes\)/);
  assert.match(onboarding, /\[profile\.country,profile\.level\]/);
});

test("new student onboarding suggests tertiary institutions and colleges for tertiary learners", () => {
  assert.match(onboarding, /\["university","college","tvet","adult_learning","other"\]/);
  assert.match(onboarding, /isTertiaryLevel\(profile\.level\)/);\n  assert.match(onboarding, /!profile\.level/);\n  assert.match(onboarding, /isSchool===null \\? schoolType \\|\\| tertiaryType/);
});

test("profile editing filters verified directory suggestions by the learner's education stage", () => {
  assert.match(profile, /studyspace_institutions/);
  assert.match(profile, /\.eq\("verification_status","verified"\)/);
  assert.match(profile, /\["primary_school","secondary_school","combined_school"\]/);
  assert.match(profile, /\["university","college","tvet","adult_learning","other"\]/);
  assert.match(profile, /\.in\("institution_type",allowedTypes\)/);
  assert.match(profile, /\[draft\.country,draft\.level\]/);\n  assert.match(profile, /!draft\.level/);\n  assert.match(profile, /isSchool===null \\? schoolType \\|\\| tertiaryType/);
});

test("unclassified EMIS schools are suggestions for school stage only and require Ministry verification", () => {
  const condition = 'const isVerifiedEmisSchool=item.metadata?.dataset==="emis_school_directory" && item.metadata?.existence_verified===true;';
  const stageRule = 'return isVerifiedEmisSchool ? isSchool!==false : isSchool!==true;';
  assert.ok(onboarding.includes(condition));
  assert.ok(profile.includes(condition));
  assert.ok(onboarding.includes(stageRule));
  assert.ok(profile.includes(stageRule));
});

test("unlisted schools can still be entered manually without blocking registration", () => {
  assert.match(onboarding, /<InstitutionPicker/);
  assert.match(picker, /You can still enter the school name yourself/);
  assert.match(picker, /enter your institution manually/);
  assert.match(profile, /<InstitutionPicker/);
});
