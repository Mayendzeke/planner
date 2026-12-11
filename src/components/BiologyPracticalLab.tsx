import { useEffect, useMemo, useState } from "react";
import {
  listPendingLabActivityAttempts,
  saveLabActivityAttempt,
  setLabActivityAttemptSyncStatus,
} from "../lib/labActivityPersistence";
import {
  syncLabPracticeRecord,
  type LabPracticeSyncRecord,
} from "../lib/labActivitySync";
import "./BiologyPracticalLab.css";

type Practical = "microscopy" | "cells" | "ecology" | "energy";

const practicals: { id: Practical; title: string; objective: string; prompt: string; caution: string }[] = [
  { id: "microscopy", title: "Microscopy & magnification", objective: "Calculate total magnification and distinguish image size from actual size.", prompt: "Use the objective and eyepiece values to calculate total magnification.", caution: "This is a calculation activity. It does not replace microscope handling instruction or supervised laboratory practice." },
  { id: "cells", title: "Cell structure & function", objective: "Explain how cell structures relate to their functions.", prompt: "Describe how the nucleus, cell membrane and cytoplasm contribute to the functioning of a cell.", caution: "Use accurate biological terminology. This is a written learning task, not a microscope observation." },
  { id: "ecology", title: "Ecology: quadrat sampling", objective: "Estimate organism density from a sample area and recognise sampling limitations.", prompt: "Use the sample count and quadrat area to calculate estimated density per square metre.", caution: "Illustrative dataset only. Do not collect organisms or enter unfamiliar habitats. Any fieldwork requires teacher approval, a risk assessment and respect for protected areas." },
  { id: "energy", title: "Food chains & energy transfer", objective: "Calculate an illustrative energy transfer between trophic levels.", prompt: "Apply the stated transfer efficiency to estimate the energy available at the next trophic level.", caution: "The 10% value is a simplified teaching rule, not a fixed biological law. Real ecosystems vary." },
];

export default function BiologyPracticalLab({ studentId }: { studentId: string }) {
  const [practical, setPractical] = useState<Practical>("microscopy");
  const [eyepiece, setEyepiece] = useState(10);
  const [objective, setObjective] = useState(40);
  const [sampleCount, setSampleCount] = useState(18);
  const [quadratArea, setQuadratArea] = useState(0.25);
  const [startingEnergy, setStartingEnergy] = useState(10000);
  const [efficiency, setEfficiency] = useState(10);
  const [response, setResponse] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const active = practicals.find(item => item.id === practical)!;
  const calculated = useMemo(() => {
    if (practical === "microscopy") return eyepiece * objective;
    if (practical === "ecology") return sampleCount / quadratArea;
    if (practical === "energy") return startingEnergy * efficiency / 100;
    return null;
  }, [practical, eyepiece, objective, sampleCount, quadratArea, startingEnergy, efficiency]);

  useEffect(() => {
    let cancelled = false;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          if (!record.activityId.startsWith("biology-practical-")) continue;
          const value = record.answer as { syncRecord?: LabPracticeSyncRecord };
          if (!value.syncRecord) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord(value.syncRecord);
          if (!cancelled) await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // The Dexie copy remains available for a later retry.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => { cancelled = true; window.removeEventListener("online", onOnline); };
  }, [studentId]);

  function choose(next: Practical) {
    setPractical(next);
    setResponse("");
    setStatus("");
  }

  async function saveAttempt() {
    if (!response.trim()) {
      setStatus("Add your explanation or working before saving.");
      return;
    }
    setSaving(true);
    setStatus("");
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const inputs = { eyepiece, objective, sampleCount, quadratArea, startingEnergy, efficiency };
    const syncRecord: LabPracticeSyncRecord = {
      id,
      studentId,
      activityId: "biology-practical-" + practical,
      subjectName: "Biology",
      topic: active.title,
      materialSnapshot: { kind: "biology_practical", practical, objective: active.objective, caution: active.caution, inputs },
      responses: { response, calculated },
      correct: null,
      hintsUsed: 0,
      assessmentType: "personal_practice",
      status: "submitted",
      createdAt,
      submittedAt: createdAt,
    };
    const answer = { syncRecord, practical, inputs, calculated, response, formativeOnly: true };
    try {
      await saveLabActivityAttempt({
        id, activityId: syncRecord.activityId, studentId, answer,
        correct: null, hintsUsed: 0, createdAt,
        status: "submitted", syncStatus: "local", assessmentType: "personal_practice",
      });
      let savedMessage = "Saved to your private Lab history.";
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, id, "syncing", answer).catch(() => undefined);
        const synced = await syncLabPracticeRecord(syncRecord);
        await setLabActivityAttemptSyncStatus(studentId, id, synced ? "synced" : "error", answer).catch(() => undefined);
        savedMessage = synced ? "Saved to your Lab history and synced." : "Saved offline. Cloud sync will retry when the connection is available.";
      } else {
        savedMessage = "Saved offline to your private Lab history. Cloud sync will retry when online.";
      }
      setStatus(savedMessage);
    } catch {
      setStatus("The attempt could not be saved. Keep this page open and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="biology-practical" aria-labelledby="biology-practical-title">
      <header>
        <span className="biology-practical-eyebrow">BIOLOGY · GUIDED PRACTICAL WORKSPACE</span>
        <h3 id="biology-practical-title">Observe, calculate and explain</h3>
        <p>Practise core practical reasoning using guided calculations and written explanations. No physical experiment is performed by this tool.</p>
      </header>
      <nav className="biology-practical-tabs" aria-label="Biology practical activities">
        {practicals.map(item => <button type="button" key={item.id} className={practical === item.id ? "active" : ""} aria-pressed={practical === item.id} onClick={() => choose(item.id)}>{item.title}</button>)}
      </nav>
      <article className="biology-practical-card">
        <h4>{active.title}</h4>
        <p><strong>Objective:</strong> {active.objective}</p>
        <p>{active.prompt}</p>
        {practical === "microscopy" && <div className="biology-practical-inputs">
          <label>Eyepiece lens ({eyepiece}×)<input type="range" min="5" max="20" step="5" value={eyepiece} onChange={event => setEyepiece(Number(event.target.value))}/></label>
          <label>Objective lens ({objective}×)<select value={objective} onChange={event => setObjective(Number(event.target.value))}><option value={4}>4×</option><option value={10}>10×</option><option value={40}>40×</option><option value={100}>100×</option></select></label>
          <output>Total magnification: <strong>{calculated}×</strong></output>
        </div>}
        {practical === "ecology" && <div className="biology-practical-inputs">
          <label>Organisms counted ({sampleCount})<input type="range" min="0" max="100" value={sampleCount} onChange={event => setSampleCount(Number(event.target.value))}/></label>
          <label>Sampled area<select value={quadratArea} onChange={event => setQuadratArea(Number(event.target.value))}><option value={0.25}>0.25 m²</option><option value={0.5}>0.50 m²</option><option value={1}>1.00 m²</option><option value={2}>2.00 m²</option></select></label>
          <output>Estimated density: <strong>{Number(calculated).toFixed(1)} organisms/m²</strong></output>
        </div>}
        {practical === "energy" && <div className="biology-practical-inputs">
          <label>Energy at starting level ({startingEnergy.toLocaleString()} kJ)<input type="range" min="1000" max="50000" step="1000" value={startingEnergy} onChange={event => setStartingEnergy(Number(event.target.value))}/></label>
          <label>Illustrative transfer efficiency ({efficiency}%)<input type="range" min="5" max="20" value={efficiency} onChange={event => setEfficiency(Number(event.target.value))}/></label>
          <output>Energy transferred: <strong>{Number(calculated).toLocaleString(undefined, { maximumFractionDigits: 1 })} kJ</strong></output>
        </div>}
        {practical === "cells" && <div className="biology-practical-cell-guide">
          <p><strong>Nucleus:</strong> contains genetic material and helps regulate cell activities.</p>
          <p><strong>Cell membrane:</strong> controls movement of substances into and out of the cell.</p>
          <p><strong>Cytoplasm:</strong> is the medium in which many cellular reactions occur.</p>
        </div>}
        <aside className="biology-practical-caution">{active.caution}</aside>
        <label className="biology-practical-response"><span>Your working or explanation</span><textarea rows={4} value={response} onChange={event => setResponse(event.target.value)} placeholder="Show your calculation or explain the biological idea in your own words."/></label>
        <button type="button" className="biology-practical-save" onClick={() => void saveAttempt()} disabled={saving}>{saving ? "Saving…" : "Save practice attempt"}</button>
        {status && <p className="biology-practical-status" role="status">{status}</p>}
      </article>
      <p className="biology-practical-footer">Formative practice only. Attempts are not official marks. Open-ended explanations are saved for learning and are not automatically graded.</p>
    </section>
  );
}
