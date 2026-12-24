import { useCallback, useEffect, useRef, useState } from "react";
import { Download, RefreshCw, Cloud, WifiOff, CheckCircle2, AlertCircle, LoaderCircle } from "lucide-react";
import { prepareOfflineGameModules } from "../games/registry";
import { OfflineDeviceLockSetup } from "./OfflineDeviceLock";

type ModuleStatus = "pending" | "loading" | "available" | "unavailable";
type ModuleResult = { id: string; label: string; status: ModuleStatus };

const CORE_MODULES = [
  { id: "learning-studio", label: "Learning Studio", load: () => import("./LearningStudio") },
  { id: "reading-library", label: "Reading Library", load: () => import("./ReadingLibrary") },
  { id: "study-materials", label: "Study Materials & Resources", load: () => import("./StudentLibrary") },
  { id: "subject-labs", label: "Subject Labs", load: () => import("./SubjectLabs") },
  { id: "lab-learning-hub", label: "Lab Learning Hub", load: () => import("./LabLearningHub") },
  { id: "today-session", label: "Today's Session", load: () => import("./TodaySession") },
  { id: "study-exams", label: "Study & Exams practice tools", load: () => import("./StudyExamsPage") },
  { id: "student-progress", label: "Student progress", load: () => import("./StudentProgressPage") },
  { id: "student-games", label: "Games page", load: () => import("./StudentGamesPage") },
  { id: "language-learning", label: "Language learning tools", load: () => import("./LanguageLearningHub") },
  { id: "timetable", label: "Timetable", load: () => import("./StudentTimetable") },
  { id: "academic-calendar", label: "Academic Calendar", load: () => import("./AcademicCalendar") },
  { id: "study-reminders", label: "Study reminders", load: () => import("./StudyReminders") },
  { id: "subject-manager", label: "Subject manager", load: () => import("./SubjectManager") },
  { id: "math-equation-studio", label: "Mathematics Equation Studio", load: () => import("./MathEquationStudio") },
  { id: "past-papers", label: "Past paper library", load: () => import("./PastPaperLibrary") },
  { id: "pdf-viewer", label: "PDF reader", load: () => import("./PdfViewer") },
  { id: "word-viewer", label: "Word document reader", load: () => import("./DocxViewer") },
  { id: "powerpoint-viewer", label: "PowerPoint reader", load: () => import("./PowerPointDocumentViewer") },
  { id: "spreadsheet-viewer", label: "Spreadsheet reader", load: () => import("./SpreadsheetViewer") },
  { id: "games", label: "Games Hub and all 14 practice games", load: async () => { await import("../games/GamesHub"); await prepareOfflineGameModules(); } },
] as const;

type Props = { userId: string | null; displayName: string; theme: "dark" | "light" };

export default function OfflineReadinessCard({ userId, displayName, theme }: Props) {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  const [results, setResults] = useState<ModuleResult[]>(() => CORE_MODULES.map(module => ({ id: module.id, label: module.label, status: "pending" })));
  const [running, setRunning] = useState(false);
  const [checked, setChecked] = useState(false);
  const [persistentStorage, setPersistentStorage] = useState<boolean | null>(null);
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
    if (navigator.onLine && navigator.storage?.persist) {
      try { setPersistentStorage(await navigator.storage.persist()); }
      catch { setPersistentStorage(false); }
    } else if (navigator.onLine) {
      setPersistentStorage(false);
    }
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
        <p>Prepare your learning tools and document readers for this device before you disconnect.</p>
      </div>
      {online ? <Cloud size={20}/> : <WifiOff size={20}/>}
    </div>
    <OfflineDeviceLockSetup appId="student" userId={userId} displayName={displayName} theme={theme} />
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
    {persistentStorage !== null && <p className="offline-readiness-note" role="status">{persistentStorage ? "This browser has granted persistent storage for this app. The operating system may still clear data if the user clears browser storage." : "This browser has not granted persistent storage. Keep important work synced when you are online and maintain local backups."}</p>}
    <p className="offline-readiness-note">This prepares offline-capable app code, including document readers and practice tools. It does not download books, teacher files or assessment content; save those separately in the Reading Library or Study Materials. MIΛ and AI-dependent features are intentionally not included. Cloud sync and new downloads still require internet access; live classes, server marking, messages, publishing and account/payment changes also need a connection.</p>
  </section>;
}
