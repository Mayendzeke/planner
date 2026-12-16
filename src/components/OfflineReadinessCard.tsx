import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Cloud, WifiOff, CheckCircle2, AlertCircle, LoaderCircle } from "lucide-react";
import { prepareOfflineGameModules } from "../games/registry";

type ModuleStatus = "pending" | "loading" | "available" | "unavailable";
type ModuleResult = { id: string; label: string; status: ModuleStatus };

const CORE_MODULES = [
  { id: "learning-studio", label: "Learning Studio", load: () => import("./LearningStudio") },
  { id: "reading-library", label: "Reading Library", load: () => import("./ReadingLibrary") },
  { id: "study-materials", label: "Study Materials & Resources", load: () => import("./StudentLibrary") },
  { id: "subject-labs", label: "Subject Labs", load: () => import("./SubjectLabs") },
  { id: "today-session", label: "Today's Session", load: () => import("./TodaySession") },
  { id: "timetable", label: "Timetable", load: () => import("./StudentTimetable") },
  { id: "academic-calendar", label: "Academic Calendar", load: () => import("./AcademicCalendar") },
  { id: "games", label: "Games Hub and all 14 practice games", load: async () => { await import("../games/GamesHub"); await prepareOfflineGameModules(); } },
] as const;

export default function OfflineReadinessCard() {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [results, setResults] = useState<ModuleResult[]>(() => CORE_MODULES.map(module => ({ id: module.id, label: module.label, status: "pending" })));
  const [running, setRunning] = useState(false);
  const [checked, setChecked] = useState(false);
  const runningRef = useRef(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const checkModules = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    setChecked(false);
    setResults(CORE_MODULES.map(module => ({ id: module.id, label: module.label, status: "pending" })));
    try {
      for (const module of CORE_MODULES) {
        setResults(current => current.map(item => item.id === module.id ? { ...item, status: "loading" } : item));
        try {
          await module.load();
          setResults(current => current.map(item => item.id === module.id ? { ...item, status: "available" } : item));
        } catch {
          setResults(current => current.map(item => item.id === module.id ? { ...item, status: "unavailable" } : item));
        }
      }
      setChecked(true);
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }, []);

  // On a fresh app load while offline, importing each lazy chunk tests whether
  // the service worker can supply it from cache rather than assuming it exists.
  useEffect(() => {
    if (!online) void checkModules();
  }, [online, checkModules]);

  const available = results.filter(item => item.status === "available").length;
  const unavailable = results.filter(item => item.status === "unavailable").length;

  return <section className="glass-panel settings-card" aria-labelledby="offline-readiness-title">
    <div className="section-heading">
      <div><h2 id="offline-readiness-title">Offline learning availability</h2>
        <p>Prepare core learning sections on this device and check them again after restarting offline.</p>
      </div>
      {online ? <Cloud size={20}/> : <WifiOff size={20}/>}
    </div>
    <div className="setting-row">
      <div><strong>{running ? "Checking learning sections…" : online ? "Internet connection available" : "Device is offline"}</strong>
        <span>{checked
          ? online
            ? available + " of " + CORE_MODULES.length + " sections loaded. Reload while offline to verify cached availability."
            : available + " of " + CORE_MODULES.length + " sections loaded from this offline startup" + (unavailable ? "; " + unavailable + " need an internet connection." : ".")
          : online
            ? "Preparing these sections downloads their code for reuse. This does not download books, teacher files or assessment content."
            : "A fresh offline startup is checking whether each section can be loaded from the device cache."}</span>
      </div>
      <button type="button" className="secondary-button" onClick={() => void checkModules()} disabled={running}>
        {running ? <RefreshCw size={15}/> : <Download size={15}/>}
        {running ? "Checking…" : online ? "Prepare core sections" : "Check offline sections"}
      </button>
    </div>
    <ul className="offline-readiness-list">
      {results.map(item => <li className="offline-readiness-item" key={item.id}>
        <span>{item.label}</span>
        <small>{item.status === "available" ? <><CheckCircle2 size={13} aria-hidden="true"/> Available</> : item.status === "unavailable" ? <><AlertCircle size={13} aria-hidden="true"/> Not cached</> : item.status === "loading" ? <><RefreshCw size={13} aria-hidden="true"/> Checking</> : <><LoaderCircle size={13} aria-hidden="true"/> Not checked</>}</small>
      </li>)}
    </ul>
    <p className="offline-readiness-note">This checks learning-section code only. Downloaded books, assigned files and assessment content have separate storage requirements. Online services, cloud sync and new downloads still require internet access. Prepare sections online, close or reload Study Space, turn off the internet, then open Settings again for a genuine offline-startup check.</p>
  </section>;
}
