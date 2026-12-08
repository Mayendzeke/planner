import { startTransition } from "react";

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished?: Promise<void> };
};

/**
 * Reveal the next app state as a React transition. Lazy-loaded workspace
 * components may suspend during the handoff, so never force this update with
 * a forced synchronous commit. Keeping it non-urgent lets React retain the current screen until
 * the destination is ready.
 */
export function runLogoHandoff(update: () => void): void {
  let scheduled = false;
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    startTransition(update);
  };

  if (typeof document === "undefined" || typeof window === "undefined") {
    scheduleUpdate();
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const transitionDocument = document as ViewTransitionDocument;
  if (reducedMotion || typeof transitionDocument.startViewTransition !== "function") {
    scheduleUpdate();
    return;
  }

  try {
    transitionDocument.startViewTransition(scheduleUpdate);
  } catch {
    scheduleUpdate();
  }
}
