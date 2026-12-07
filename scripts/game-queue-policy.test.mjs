import assert from "node:assert/strict";
import test from "node:test";
import { isCanonicalGameSessionId, isRetryableGameSubmissionError } from "../src/lib/gameQueuePolicy.js";

test("game results require a canonical UUID session identifier", () => {
  assert.equal(isCanonicalGameSessionId("123e4567-e89b-42d3-a456-426614174000"), true);
  assert.equal(isCanonicalGameSessionId("not-a-session-id"), false);
  assert.equal(isCanonicalGameSessionId("123e4567-e89b-02d3-a456-426614174000"), false);
  assert.equal(isCanonicalGameSessionId(null), false);
});

test("transient RPC failures can be retried but validation and ownership rejections cannot", () => {
  assert.equal(isRetryableGameSubmissionError(undefined), true);
  assert.equal(isRetryableGameSubmissionError("PGRST202"), true);
  assert.equal(isRetryableGameSubmissionError("08006"), true);
  assert.equal(isRetryableGameSubmissionError("57014"), true);
  assert.equal(isRetryableGameSubmissionError("P0001"), false);
  assert.equal(isRetryableGameSubmissionError("42501"), false);
  assert.equal(isRetryableGameSubmissionError("23505"), false);
});
