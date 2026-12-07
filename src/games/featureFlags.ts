export type GameFeatureFlag = "practice" | "verified" | "posthog";

/** Safe local defaults. Verified play must additionally pass server-side eligibility checks. */
export const GAME_FEATURE_FLAGS: Readonly<Record<GameFeatureFlag, boolean>> = Object.freeze({
  practice: true,
  verified: false,
  posthog: false,
});

export function isGameFeatureEnabled(flag: GameFeatureFlag): boolean {
  return GAME_FEATURE_FLAGS[flag];
}
