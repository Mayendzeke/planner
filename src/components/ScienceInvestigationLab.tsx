import { useEffect, useMemo, useState } from "react";
import LabGraphSheet, { type LabGraphConfig } from "./LabGraphSheet";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./ScienceInvestigationLab.css";

type Investigation = "physics" | "chemistry" | "biology" | "environment";
type Observation = { id: number; input: number; output: number; note: string };

const definitions: Record<Investigation, { title: string; question: string; inputLabel: string; inputUnit: string; outputLabel: string; outputUnit: string; model: (value: number) => number; explanation: string; caution: string }> = {
  physics: { title: "Physics · motion model", question: "How does travel time affect distance at a constant speed?", inputLabel: "Time", inputUnit: "s", outputLabel: "Distance", outputUnit: "m", model: value => 2.5 * value, explanation: "At constant speed, distance is directly proportional to time: distance = speed × time. The model uses a constant speed of 2.5 m/s.", caution: "A simplified constant-speed model. Real motion may include acceleration, friction and measurement uncertainty." },
  chemistry: { title: "Chemistry · dilution model", question: "How does final volume affect concentration when the solute amount stays constant?", inputLabel: "Final volume", inputUnit: "mL", outputLabel: "Concentration index", outputUnit: "units", model: value => 100 / value, explanation: "For a fixed amount of dissolved solute, increasing the solution volume decreases concentration. The index is a simplified inverse relationship.", caution: "A mathematical model only. Do not prepare, mix or handle chemicals based on this simulation." },
  biology: { title: "Biology · plant growth model", question: "How does light exposure relate to a simplified plant-growth response?", inputLabel: "Light exposure", inputUnit: "h/day", outputLabel: "Growth index", outputUnit: "units", model: value => Math.min(100, 12 * value - 0.6 * value * value), explanation: "The illustrative curve rises and then levels off as light increases. Actual plant growth also depends on water, nutrients, temperature, species and other factors.", caution: "An illustrative response curve, not experimental evidence or a prediction for a real crop." },
  environment: { title: "Environmental science · sampling model", question: "How does sample count affect the stability of an estimated average?", inputLabel: "Sample count", inputUnit: "samples", outputLabel: "Illustrative uncertainty", outputUnit: "%", model: value => 30 / Math.sqrt(value), explanation: "In this simplified model, uncertainty decreases approximately with the square root of sample count. Sampling design and natural variation still matter.", caution: "Illustrative statistics only. It does not replace a representative sampling plan or field safety assessment." },
};

const ranges: Record<Investigation, { min: number; max: number; step: number; initial: number }> = {
  physics: { min: 1, max: 20, step: 1, initial: 4 },
  chemistry: { min: 50, max: 500, step: 25, initial: 100 },
  biology: { min: 1, max: 16, step: 1, initial: 8 },
  environment: { min: 4, max: 100, step: 4, initial: 16 },
};

export default function ScienceInvestigationLab({ studentId, areas }: { studentId: string; areas: Investigation[] }) {
  const available = [...new Set(areas)];
  const [area, setArea] = useState<Investigation>(available[0] ?? "physics");
  const [input, setInput] = useState(ranges[available[0] ?? "physics"].initial);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [prediction, setPrediction] = useState("");
  const [reflection, setReflection] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          if (!record.activityId.startsWith("science-investigation-")) continue;
          const payload = record.answer as { syncRecord?: LabPracticeSyncRecord };
          if (!payload?.syncRecord) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord(payload.syncRecord);
          await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // Keep the local attempt and retry on the next online event.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [studentId]);
  const definition = definitions[area];
  const range = ranges[area];
  const output = definition.model(input);
  const graph = useMemo<LabGraphConfig>(() => ({
    title: definition.title,
    xMin: range.min,
    xMax: range.max,
    xLabel: definition.inputLabel + " (" + definition.inputUnit + ")",
    yLabel: definition.outputLabel + " (" + definition.outputUnit + ")",
    curves: [{ label: definition.outputLabel, evaluate: x => definition.model(x) }],
    points: observations.map(item => ({ x: item.input, y: item.output, label: "Observation " + item.id })),
  }), [area, observations, definition, range]);
  function changeArea(next: Investigation) {
    setArea(next);
    setInput(ranges[next].initial);
    setObservations([]);
    setPrediction("");
    setReflection("");
  }
  function recordObservation() {
    setObservations(current => [...current, { id: current.length + 1, input, output: Number(output.toFixed(3)), note: "Model output" }]);
  }
  async function saveReflection() {
    setSaving(true);
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const syncRecord: LabPracticeSyncRecord = {
      id, studentId, activityId: "science-investigation-" + area,
      subjectName: "Science", topic: definition.title,
      materialSnapshot: { kind: "science_investigation", area, question: definition.question, caution: definition.caution },
      responses: { prediction, observations, reflection, modelOutput: output },
      correct: null, hintsUsed: 0, assessmentType: "personal_practice",
      status: "submitted", createdAt, submittedAt: createdAt,
    };
    const answer = { syncRecord, area, question: definition.question, prediction, observations, reflection, modelOutput: output, savedAt: createdAt, formativeOnly: true };
    try {
      await saveLabActivityAttempt({
        id, activityId: syncRecord.activityId, studentId, answer,
        correct: null, hintsUsed: 0, createdAt,
        status: "submitted", syncStatus: "local", assessmentType: "personal_practice",
      });
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, id, "syncing", answer).catch(() => undefined);
        const synced = await syncLabPracticeRecord(syncRecord);
        await setLabActivityAttemptSyncStatus(studentId, id, synced ? "synced" : "error", answer).catch(() => undefined);
      }
      setReflection(current => "Saved to your private Lab history. " + current);
    } catch {
      setReflection(current => "Save failed. Keep this page open and try again. " + current);
    } finally { setSaving(false); }
  }
  return <section className="science-investigation" aria-labelledby="science-investigation-title">
    <header><span className="science-investigation-eyebrow">INVESTIGATION WORKSPACE · FORMATIVE</span><h3 id="science-investigation-title">Plan, observe, graph and explain</h3><p>Choose a science area, make a prediction, vary one input, record model observations and explain the pattern. These are simplified virtual models, not official syllabus practicals.</p></header>
    <label className="science-investigation-field"><span>Investigation area</span><select value={area} onChange={event => changeArea(event.target.value as Investigation)}>{available.map(item => <option key={item} value={item}>{item[0].toUpperCase()+item.slice(1)}</option>)}</select></label>
    <div className="science-investigation-question"><strong>{definition.title}</strong><p>{definition.question}</p><small>{definition.caution}</small></div>
    <label className="science-investigation-field"><span>Your prediction</span><textarea rows={2} value={prediction} onChange={event => setPrediction(event.target.value)} placeholder="What do you think will happen, and why?"/></label>
    <div className="science-investigation-controls">
      <label className="science-investigation-field"><span>{definition.inputLabel}: {input} {definition.inputUnit}</span><input type="range" min={range.min} max={range.max} step={range.step} value={input} onChange={event => setInput(Number(event.target.value))}/></label>
      <div className="science-investigation-output"><span>Current model output</span><strong>{output.toFixed(2)} {definition.outputUnit}</strong></div>
      <button type="button" onClick={recordObservation}>Record observation</button>
    </div>
    <div className="science-investigation-table-wrap"><table><caption>Observation table</caption><thead><tr><th>Trial</th><th>{definition.inputLabel}</th><th>{definition.outputLabel}</th></tr></thead><tbody>{observations.map(item=><tr key={item.id}><td>{item.id}</td><td>{item.input} {definition.inputUnit}</td><td>{item.output} {definition.outputUnit}</td></tr>)}{!observations.length && <tr><td colSpan={3}>Adjust the variable and record at least two observations.</td></tr>}</tbody></table></div>
    <LabGraphSheet graph={graph} compact/>
    <div className="science-investigation-explain"><strong>Explain the relationship</strong><p>{definition.explanation}</p><label className="science-investigation-field"><span>Your conclusion</span><textarea rows={4} value={reflection} onChange={event => setReflection(event.target.value)} placeholder="Describe the trend, use evidence from your table, and note one limitation."/></label><button type="button" onClick={() => void saveReflection()} disabled={saving || !reflection.trim()}>{saving ? "Saving…" : "Save investigation to Lab history"}</button></div>
    <p className="science-investigation-note">Personal practice only. This investigation does not contribute to official marks. No hazardous materials or unsupervised fieldwork are required.</p>
  </section>;
}
