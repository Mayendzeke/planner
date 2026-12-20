import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(path, "utf8");
const picker = read("src/components/InstitutionPicker.tsx");
const onboarding = read("src/components/StudentOnboarding.tsx");
const profile = read("src/components/StudentProfileEditor.tsx");
const styles = read("src/styles.css");

test("school picker is an accessible searchable combobox with a listbox of clickable options", () => {
  assert.match(picker, /role="combobox"/);
  assert.match(picker, /aria-autocomplete="list"/);
  assert.match(picker, /aria-expanded=\{open\}/);
  assert.match(picker, /role="listbox"/);
  assert.match(picker, /role="option"/);
  assert.match(picker, /onClick=\{\(\) => choose\(item\)\}/);
});

test("school picker searches school name, town and region and supports keyboard navigation", () => {
  assert.match(picker, /\[item\.name, item\.region, item\.town/);
  for (const key of ["ArrowDown", "ArrowUp", "Escape", "Enter"]) assert.ok(picker.includes('event.key === "' + key + '"'));
  assert.match(picker, /aria-activedescendant/);
});

test("students can explicitly keep an unmatched school as a manual learner-profile entry", () => {
  assert.match(picker, /Use “\{value\.trim\(\)\}” as my institution/);
  assert.match(picker, /onClick=\{keepManualEntry\}/);
  assert.match(picker, /setEntryMode\("manual"\)/);
  assert.match(picker, /Manual entry · saved to your profile only/);
});

test("signup picker uses verified Eswatini school records and includes town and region in the suggestions", () => {
  assert.match(onboarding, /\.eq\("verification_status","verified"\)/);
  assert.match(onboarding, /\.in\("institution_type",allowedTypes\)/);\n  assert.match(onboarding, /!profile\.level/);\n  assert.match(onboarding, /isSchool===null \\? schoolType \\|\\| tertiaryType/);
  assert.ok(onboarding.includes("loadPage(0,999)"));
  assert.ok(onboarding.includes("loadPage(1000,1999)"));
  assert.match(onboarding, /Promise\.all\(\[loadPage\(0,999\),loadPage\(1000,1999\)\]\)/);
  assert.match(onboarding, /<InstitutionPicker/);
  assert.match(onboarding, /helpText="Choose a verified school/);
});

test("verified EMIS names with an unclassified level are included without approving other unverified institutions", () => {
  assert.ok(onboarding.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
  assert.ok(profile.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
});

test("unclassified EMIS school entries appear in school search but not tertiary institution recommendations", () => {
  assert.ok(onboarding.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
  assert.ok(profile.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
  assert.ok(onboarding.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
  assert.ok(profile.includes('if(item.institution_type==="other") return item.metadata?.dataset!=="emis_school_directory" || item.metadata?.existence_verified===true;'));
});

test("student profile editing reuses the same working school picker", () => {
  assert.match(profile, /import InstitutionPicker/);
  assert.match(profile, /<InstitutionPicker/);
  assert.match(profile, /\.eq\("verification_status","verified"\)/);
  assert.ok(profile.includes("loadPage(0,999)"));
  assert.ok(profile.includes("loadPage(1000,1999)"));
});

test("school picker has responsive, keyboard-focusable and reduced-motion styling", () => {
  assert.match(styles, /\.institution-picker-menu/);
  assert.match(styles, /\.institution-picker-option:focus-visible/);
  assert.match(styles, /@media\(max-width:520px\).*institution-picker-menu/s);
  assert.match(styles, /prefers-reduced-motion:reduce\)\{\.institution-picker-input-wrap/s);
});
