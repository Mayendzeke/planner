const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isCanonicalGameSessionId(value) {
  return typeof value === "string" && UUID_V4.test(value);
}

export function isRetryableGameSubmissionError(code) {
  if (!code) return true;
  return code.startsWith("5")
    || code.startsWith("08")
    || code === "PGRST202"
    || code === "PGRST000"
    || code === "PGRST001";
}
