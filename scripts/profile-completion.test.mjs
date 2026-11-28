import test from "node:test";
import assert from "node:assert/strict";
import { calculateProfileCompletion } from "../src/lib/profileCompletion.js";

const completeSchoolProfile = {
  fullName: "Learner Name",
  preferredName: "Learner",
  sex: "female",
  level: "Secondary High",
  grade: "Form 2",
  academicYear: "2026",
  curriculum: "ECESWA",
  subjects: ["Mathematics", "English"],
  goals: "Improve my marks",
  targetMark: "80",
  weeklyHours: "8",
  preferredDays: ["Monday", "Wednesday"],
};

test("a fully saved school profile reaches exactly 100 percent", () => {
  const result = calculateProfileCompletion(completeSchoolProfile, true, 0, false);
  assert.equal(result.percent, 100);
  assert.equal(result.completed, result.total);
});

test("a preferred name is sufficient when a full name is protected elsewhere", () => {
  const profile = { ...completeSchoolProfile, fullName: "" };
  assert.equal(calculateProfileCompletion(profile, true, 0, false).requirements[0], true);
});

test("default goal values do not count until a goals record is saved", () => {
  const result = calculateProfileCompletion(completeSchoolProfile, false, 0, false);
  assert.equal(result.percent, 64);
  assert.equal(result.requirements.slice(-4).every((item) => !item), true);
});

test("tertiary profiles require institution type, qualification and course instead of school curriculum", () => {
  const profile = {
    ...completeSchoolProfile,
    level: "Tertiary",
    institutionType: "University",
    qualificationLevel: "Bachelor",
    course: "Information Technology",
    curriculum: "",
  };
  assert.equal(calculateProfileCompletion(profile, true, 0, true).percent, 100);
});

test("invalid targets, weekly hours and empty preferred days remain incomplete", () => {
  const profile = { ...completeSchoolProfile, targetMark: "150", weeklyHours: "200", preferredDays: [] };
  const result = calculateProfileCompletion(profile, true, 0, false);
  assert.equal(result.percent, 73);
  assert.deepEqual(result.requirements.slice(-3), [false, false, false]);
});
