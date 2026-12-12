import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import "./ViewerTools.css";

type Theme = "paper" | "sepia" | "night";
type Props = { resumeKey: string; kind: string; children: ReactNode };
const THEMES: Theme[] = ["paper", "sepia", "night"];
const read = (key: string, fallback: string) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } };

/** Shared reading tools for document previews, without replacing the native PDF or slide controls. */
export default function ViewerTools({ resumeKey, kind, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const savedTheme = read("studyspace-viewer-theme", "paper") as Theme;
  const [theme, setTheme] = useState<Theme>(THEMES.includes(savedTheme) ? savedTheme : "paper");
  const [zoom, setZoom] = useState(100);
  const [progress, setProgress] = useState(0);
  const [resumed, setResumed] = useState(false);
  const canZoom = ["word", "image", "text", "table", "workbook", "slides"].includes(kind);
  const ownScroll = kind === "pdf" || kind === "powerpoint";
  const storeKey = "studyspace-viewer-pos:" + resumeKey;

  useEffect(() => write("studyspace-viewer-theme", theme), [theme]);

  useEffect(() => {
    const box = scroller.current;
    if (!box || ownScroll) return;
    const saved = Number(read(storeKey, "0"));
    const restore = () => {
      if (saved > 0.02 && box.scrollHeight > box.clientHeight) {
        box.scrollTop = saved * (box.scrollHeight - box.clientHeight);
        setResumed(true);
      }
    };
    const timers = [window.setTimeout(restore, 350), window.setTimeout(restore, 1400)];
    return () => timers.forEach(clearTimeout);
  }, [storeKey, ownScroll]);

  const onScroll = useCallback(() => {
    const box = scroller.current;
    if (!box) return;
    const range = box.scrollHeight - box.clientHeight;
    const ratio = range > 0 ? box.scrollTop / range : 0;
    setProgress(ratio);
    setResumed(false);
    write(storeKey, ratio.toFixed(4));
  }, [storeKey]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target;
      if (!canZoom || event.ctrlKey || event.metaKey || (target instanceof HTMLElement && target.closest("input,textarea,select,button,[contenteditable=true]"))) return;
      if (event.key === "+" || event.key === "=") setZoom(value => Math.min(250, value + 10));
      if (event.key === "-") setZoom(value => Math.max(60, value - 10));
      if (event.key === "0") setZoom(100);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [canZoom]);

  return <div className={"viewer-tools viewer-tools-" + theme + (ownScroll ? " viewer-tools-own" : "")}>
    <div className="viewer-tools-bar" role="toolbar" aria-label="Reading tools">
      <div className="viewer-tools-group" role="group" aria-label="Page colour">
        {THEMES.map(name => <button key={name} type="button" aria-pressed={theme === name} onClick={() => setTheme(name)}>{name[0].toUpperCase() + name.slice(1)}</button>)}
      </div>
      {canZoom && <div className="viewer-tools-group" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom out" onClick={() => setZoom(value => Math.max(60, value - 10))}>−</button>
        <button type="button" aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
        <button type="button" aria-label="Zoom in" onClick={() => setZoom(value => Math.min(250, value + 10))}>+</button>
      </div>}
      {!ownScroll && <span className="viewer-tools-progress" aria-live="off">{Math.round(progress * 100)}% read</span>}
    </div>
    {!ownScroll && <div className="viewer-tools-track" aria-hidden="true"><span style={{ width: progress * 100 + "%" }} /></div>}
    {resumed && <div className="viewer-tools-resume" role="status">Resumed where you left off. <button type="button" onClick={() => { scroller.current?.scrollTo({ top: 0, behavior: "smooth" }); setResumed(false); }}>Start from the top</button></div>}
    <div className="viewer-tools-stage" ref={scroller} onScroll={ownScroll ? undefined : onScroll}>
      <div className="viewer-tools-page" style={canZoom ? ({ zoom: zoom / 100 } as React.CSSProperties) : undefined}>{children}</div>
    </div>
  </div>;
}
