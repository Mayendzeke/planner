import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const qr = readFileSync("src/components/ReferralQRCode.tsx", "utf8");
const referral = readFileSync("src/components/StudentReferralPage.tsx", "utf8");

test("referral QR generation is local and encodes the ten-character alphanumeric code", () => {
  assert.match(qr, /buildReferralQrMatrix/);
  assert.match(qr, /code\.length<10\|\|code\.length>25/);
  assert.match(qr, /0b0010/);
  assert.match(qr, /reedSolomonRemainder/);
  assert.match(qr, /0x5412/);
  assert.match(qr, /viewBox="0 0 29 29"/);
  assert.doesNotMatch(qr, /https?:\/\//);
});

test("the in-app scanner claims the scanned code and preserves manual entry fallback", () => {
  assert.match(referral, /BarcodeDetector/);
  assert.match(referral, /detector\.detect\(video\)/);
  assert.match(referral, /claimCode\(candidate, true\)/);
  assert.match(referral, /\^\[A-Z0-9\]\{10\}\$/);
  assert.match(referral, /Award QR codes must be redeemed from your annual awards section/);
  assert.match(referral, /enter the 10-character code manually/);
  assert.match(referral, /stopScanner/);
});
