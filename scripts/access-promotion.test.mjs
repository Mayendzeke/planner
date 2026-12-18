import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const helper = read("../src/lib/accessPromotion.ts");
const app = read("../src/App.tsx");
const subscription = read("../src/components/StudentSubscription.tsx");
const notice = read("../src/components/AccessPromotionNotice.tsx");

assert.match(helper, /2027-01-31T22:00:00\.000Z/);
assert.match(helper, /now < Date\.parse\(JANUARY_ACCESS_PROMOTION_END_UTC\)/);
assert.match(app, /setSubscriptionExpired\(!hasPaidPlan && !hasTrial && !promotionActive\)/);
assert.match(app, /promotionExtendsAccess \? "promotion"/);
assert.match(app, /JANUARY_ACCESS_PROMOTION_END_UTC/);
assert.match(app, /if \(!promotionActive && hasTrial && acceptedCurrentTerms/);
assert.match(app, /AccessPromotionNotice ownerId=\{cloudUserId\}/);
assert.match(subscription, /promotionExtendsAccess/);
assert.match(notice, /studyspace:jan-2027-promotion-dismissed:/);
assert.match(notice, /normal age, consent and safeguarding requirements/);

console.log("January 2027 access promotion checks passed.");
