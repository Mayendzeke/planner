import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, Check, ChevronDown, RotateCcw, Target } from "lucide-react";
import "./LabExamReadinessPanel.css";

const checks = [
  { id: "concept", label: "I can explain the key concept in my own words." },
  { id: "method", label: "I know the method, rules or formula and when to use them." },
  { id: "independent", label: "I can complete a worked example without hints." },
  { id: "accuracy", label: "I can show each step clearly and check accuracy, units or labels." },
  { id: "interpret", label: "I can interpret the result and explain what it means." },
  { id: "mistakes", label: "I can recognise common mistakes and correct them." },
  { id: "exam", label: "I can answer an exam-style question independently." }
];

export default function LabExamReadinessPanel() {
  const storageKey = "studyspace-lab-exam-readiness:" + (typeof window === "undefined" ? "default" : window.location.pathname + ":" + document.title);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(window.localStorage.getItem(storageKey) || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const [expanded, setExpanded] = useState(false);
  const completed = useMemo(() => checks.filter(item => checked[item.id]).length, [checked]);
  const progress = Math.round((completed / checks.length) * 100);

  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(checked)); } catch { /* Progress remains available for this session. */ }
  }, [checked, storageKey]);

  return <section className="lab-exam-readiness" aria-label="Exam readiness checklist">
    <button type="button" className="lab-exam-readiness-toggle" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
      <span className="lab-exam-readiness-icon"><BookOpenCheck size={18}/></span>
      <span className="lab-exam-readiness-copy">
        <strong>Exam readiness</strong>
        <small>{completed} of {checks.length} skills checked · saved on this device</small>
      </span>
      <span className="lab-exam-readiness-progress" aria-label={progress + " percent complete"}>
        <span style={{ width: progress + "%" }}/>
      </span>
      <ChevronDown size={17} className={expanded ? "is-open" : ""}/>
    </button>
    {expanded && <div className="lab-exam-readiness-body">
      <p>Before leaving this lab, check that you can do each of these without copying the example. Revisit the lesson or ask MIΛ for help with anything you cannot yet explain.</p>
      <div className="lab-exam-readiness-checks">
        {checks.map(item => <label key={item.id} className={checked[item.id] ? "is-checked" : ""}>
          <input type="checkbox" checked={Boolean(checked[item.id])} onChange={event => setChecked(current => ({ ...current, [item.id]: event.target.checked }))}/>
          <span className="lab-exam-readiness-check"><Check size={12}/></span>
          <span>{item.label}</span>
        </label>)}
      </div>
      <div className="lab-exam-readiness-footer">
        <span><Target size={14}/> {progress === 100 ? "Ready for a self-test" : progress + "% complete"}</span>
        <button type="button" onClick={() => setChecked({})}><RotateCcw size={13}/> Reset checklist</button>
      </div>
    </div>}
  </section>;
}
