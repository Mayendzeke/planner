import { useEffect, useMemo, useState } from "react";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./PhysicsPracticalLab.css";

type Practical = "ohms-law" | "circuits" | "motion" | "forces" | "waves";
const activities: { id: Practical; title: string; objective: string; prompt: string; note: string }[] = [
  { id: "ohms-law", title: "Ohm’s law investigation", objective: "Use V = IR to calculate potential difference, current or resistance.", prompt: "Change two known quantities and calculate the third using Ohm’s law.", note: "Ideal ohmic-conductor model. Real components may heat up and may not have constant resistance." },
  { id: "circuits", title: "Series and parallel circuits", objective: "Compare equivalent resistance and current paths in ideal resistor networks.", prompt: "Adjust resistor values and compare equivalent resistance for series and parallel arrangements.", note: "Ideal resistor calculations only. This tool does not provide wiring instructions. Never experiment with mains electricity." },
  { id: "motion", title: "Motion and speed-time data", objective: "Calculate speed from distance and time and interpret a simple motion dataset.", prompt: "Vary distance and elapsed time, then explain how the calculated average speed changes.", note: "Averages can hide changes in speed. Real measurements include uncertainty and reaction-time error." },
  { id: "forces", title: "Forces and weight", objective: "Distinguish mass from weight and calculate weight using W = mg.", prompt: "Change mass and gravitational field strength to calculate weight in newtons.", note: "The model assumes a uniform gravitational field. Mass is measured in kilograms; weight is a force measured in newtons." },
  { id: "waves", title: "Wave properties", objective: "Use v = fλ to relate wave speed, frequency and wavelength.", prompt: "Change frequency and wavelength to calculate wave speed.", note: "A simplified travelling-wave relationship. The medium and wave type determine the physical context." },
];

export default function PhysicsPracticalLab({ studentId }: { studentId: string }) {
  const [practical, setPractical] = useState<Practical>("ohms-law");
  const [voltage, setVoltage] = useState(12);
  const [current, setCurrent] = useState(2);
  const [r1, setR1] = useState(4);
  const [r2, setR2] = useState(6);
  const [distance, setDistance] = useState(100);
  const [time, setTime] = useState(20);
  const [mass, setMass] = useState(5);
  const [gravity, setGravity] = useState(9.8);
  const [frequency, setFrequency] = useState(50);
  const [wavelength, setWavelength] = useState(2);
  const [explanation, setExplanation] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const active = activities.find(item => item.id === practical)!;
  const result = useMemo<{ label: string; value: number | null; unit: string; working: string; extra?: { label: string; value: number; unit: string } }>(() => {
    switch (practical) {
      case "ohms-law": return { label: "Resistance", value: current > 0 ? voltage / current : null, unit: "Ω", working: "R = V ÷ I" };
      case "circuits": return { label: "Series equivalent resistance", value: r1 + r2, unit: "Ω", working: "R(series) = R₁ + R₂" , extra: { label: "Parallel equivalent resistance", value: 1 / (1 / r1 + 1 / r2), unit: "Ω" } };
      case "motion": return { label: "Average speed", value: time > 0 ? distance / time : null, unit: "m/s", working: "speed = distance ÷ time" };
      case "forces": return { label: "Weight", value: mass * gravity, unit: "N", working: "W = mg" };
      case "waves": return { label: "Wave speed", value: frequency * wavelength, unit: "m/s", working: "v = fλ" };
    }
  }, [practical, voltage, current, r1, r2, distance, time, mass, gravity, frequency, wavelength]);

  useEffect(() => {
    let mounted = true;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          if (!record.activityId.startsWith("physics-practical-")) continue;
          const payload = record.answer as { syncRecord?: LabPracticeSyncRecord };
          if (!payload?.syncRecord) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord(payload.syncRecord);
          if (mounted) await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // The local record remains available for a later retry.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => { mounted = false; window.removeEventListener("online", onOnline); };
  }, [studentId]);

  function choose(next: Practical) { setPractical(next); setExplanation(""); setStatus(""); }
  function inputs() {
    if (practical === "ohms-law") return { voltage, current, resistance: result.value };
    if (practical === "circuits") return { r1, r2, seriesResistance: result.value, parallelResistance: result.extra?.value };
    if (practical === "motion") return { distance, time, averageSpeed: result.value };
    if (practical === "forces") return { mass, gravity, weight: result.value };
    return { frequency, wavelength, waveSpeed: result.value };
  }
  async function saveAttempt() {
    if (!explanation.trim()) { setStatus("Write your working or interpretation before saving."); return; }
    setSaving(true); setStatus("");
    const id = crypto.randomUUID(); const createdAt = new Date().toISOString(); const values = inputs();
    const syncRecord: LabPracticeSyncRecord = {
      id, studentId, activityId: "physics-practical-" + practical,
      subjectName: "Physics", topic: active.title,
      materialSnapshot: { kind: "physics_practical", practical, objective: active.objective, note: active.note, values },
      responses: { explanation }, correct: null, hintsUsed: 0,
      assessmentType: "personal_practice", status: "submitted", createdAt, submittedAt: createdAt,
    };
    const answer = { syncRecord, practical, values, explanation, formativeOnly: true };
    try {
      await saveLabActivityAttempt({ id, activityId: syncRecord.activityId, studentId, answer, correct: null, hintsUsed: 0, createdAt, status: "submitted", syncStatus: "local", assessmentType: "personal_practice" });
      let message = "Saved offline to your private Lab history.";
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, id, "syncing", answer).catch(() => undefined);
        const synced = await syncLabPracticeRecord(syncRecord);
        await setLabActivityAttemptSyncStatus(studentId, id, synced ? "synced" : "error", answer).catch(() => undefined);
        message = synced ? "Saved to your Lab history and synced." : "Saved locally. Cloud sync will retry when online.";
      }
      setStatus(message);
    } catch { setStatus("The attempt could not be saved. Please try again."); }
    finally { setSaving(false); }
  }

  return <section className="physics-practical" aria-labelledby="physics-practical-title">
    <header><span className="physics-practical-eyebrow">PHYSICS · GUIDED PRACTICAL WORKSPACE</span><h3 id="physics-practical-title">Measure, calculate and explain</h3><p>Explore physical relationships with controlled variables and idealised models. No electrical circuit or physical experiment is performed by this tool.</p></header>
    <nav className="physics-practical-tabs" aria-label="Physics practical activities">
      {activities.map(item => <button type="button" key={item.id} className={practical === item.id ? "active" : ""} aria-pressed={practical === item.id} onClick={() => choose(item.id)}>{item.title}</button>)}
    </nav>
    <article className="physics-practical-card"><h4>{active.title}</h4><p><strong>Objective:</strong> {active.objective}</p><p>{active.prompt}</p>
      {practical === "ohms-law" && <div className="physics-practical-controls">
        <label>Potential difference: {voltage} V<input type="range" min="1" max="24" value={voltage} onChange={e => setVoltage(Number(e.target.value))}/></label>
        <label>Current: {current.toFixed(1)} A<input type="range" min=".1" max="5" step=".1" value={current} onChange={e => setCurrent(Number(e.target.value))}/></label>
      </div>}
      {practical === "circuits" && <div className="physics-practical-controls">
        <label>Resistor R₁: {r1} Ω<input type="range" min="1" max="100" value={r1} onChange={e => setR1(Number(e.target.value))}/></label>
        <label>Resistor R₂: {r2} Ω<input type="range" min="1" max="100" value={r2} onChange={e => setR2(Number(e.target.value))}/></label>
      </div>}
      {practical === "motion" && <div className="physics-practical-controls">
        <label>Distance: {distance} m<input type="range" min="10" max="1000" step="10" value={distance} onChange={e => setDistance(Number(e.target.value))}/></label>
        <label>Elapsed time: {time} s<input type="range" min="1" max="100" value={time} onChange={e => setTime(Number(e.target.value))}/></label>
      </div>}
      {practical === "forces" && <div className="physics-practical-controls">
        <label>Mass: {mass.toFixed(1)} kg<input type="range" min=".5" max="100" step=".5" value={mass} onChange={e => setMass(Number(e.target.value))}/></label>
        <label>Gravitational field strength: {gravity.toFixed(1)} N/kg<input type="range" min="1" max="20" step=".1" value={gravity} onChange={e => setGravity(Number(e.target.value))}/></label>
      </div>}
      {practical === "waves" && <div className="physics-practical-controls">
        <label>Frequency: {frequency} Hz<input type="range" min="1" max="1000" value={frequency} onChange={e => setFrequency(Number(e.target.value))}/></label>
        <label>Wavelength: {wavelength.toFixed(1)} m<input type="range" min=".1" max="20" step=".1" value={wavelength} onChange={e => setWavelength(Number(e.target.value))}/></label>
      </div>}
      <output className="physics-practical-result"><span>{result.label}</span><strong>{result.value === null ? "Not defined" : result.value.toFixed(2) + " " + result.unit}</strong><small>{result.working}</small>{result.extra && <small>{result.extra.label}: {result.extra.value.toFixed(2)} {result.extra.unit}</small>}</output>
      <aside className="physics-practical-note">{active.note}</aside>
      <label className="physics-practical-response"><span>Your working or explanation</span><textarea rows={4} value={explanation} onChange={e => setExplanation(e.target.value)} placeholder="Show the formula, substitute values and explain the result."/></label>
      <button type="button" className="physics-practical-save" onClick={() => void saveAttempt()} disabled={saving}>{saving ? "Saving…" : "Save practice attempt"}</button>
      {status && <p role="status" className="physics-practical-status">{status}</p>}
    </article>
    <p className="physics-practical-footer">Formative practice only. Attempts are not official marks. Calculations and explanations are saved to private Lab history and are not automatically graded.</p>
  </section>;
}
