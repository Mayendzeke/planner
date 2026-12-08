import { isGameFeatureEnabled } from "./featureFlags";
import type { GameKey } from "./types";

export type GameAnalyticsEvent = "game_opened" | "game_completed" | "verified_game_opened" | "verified_game_completed";

const ALLOWED_GAME_KEYS = new Set<GameKey>([
  "target24","mental-math","sequence-runner","grid-match","the-rescue","word-snap",
  "context-clues","spelling-bee","time-anchor","who-am-i","memory-match","science-sorter",
  "charades","taboo",
]);

declare global {
  interface Window {
    posthog?: { capture: (event: string, properties: Record<string, string>) => void };
  }
}

/** Optional PostHog bridge. It is deliberately inert until an approved project is configured. */
export function trackGameEvent(event: GameAnalyticsEvent, gameKey: GameKey): void {
  if (!isGameFeatureEnabled("posthog") || !ALLOWED_GAME_KEYS.has(gameKey) || typeof window === "undefined") return;
  try {
    window.posthog?.capture(event, { game_key: gameKey, game_mode: event.startsWith("verified_") ? "verified" : "practice" });
  } catch {
    // Analytics is non-critical: telemetry failure must never affect play.
  }
}
