import { useEffect, useRef, useState } from "react";

/**
 * Countdown based on the clock (end timestamp), not on counting ticks, so it never drifts
 * when the tab is throttled. `resetKey` restarts it (for example on each new round).
 */
export function useCountdown(totalMs: number, active: boolean, onEnd: () => void, resetKey: number | string = 0) {
  const [left, setLeft] = useState(totalMs);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  });
  useEffect(() => {
    if (!active) return;
    const end = Date.now() + totalMs;
    setLeft(totalMs);
    const id = window.setInterval(() => {
      const remaining = Math.max(0, end - Date.now());
      setLeft(remaining);
      if (remaining === 0) {
        window.clearInterval(id);
        onEndRef.current();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [active, totalMs, resetKey]);
  return left;
}

/** Calls `handler` for key presses while the component is mounted (ignores typing in inputs). */
export function useKeyPress(handler: (key: string, event: KeyboardEvent) => void, enabled = true) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      ref.current(event.key, event);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled]);
}

export const seconds = (ms: number) => Math.ceil(ms / 1000);
