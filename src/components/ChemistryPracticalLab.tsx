import { useEffect, useMemo, useState } from "react";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import "./ChemistryPracticalLab.css";

type Practical = "dilution" | "acids" | "rates" | "titration";

const activities: { id: Practical; title: string; objective: string; prompt: string; limitation: string }[] = [
  { id: "dilution", title: "Solution dilution", objective: "Use C₁V₁ = C₂V₂ and consistent volume units to calculate a diluted concentration.", prompt: "Predict how the concentration changes when solvent is added, then calculate the final concentration.", limitation: "Calculation only. No chemicals are prepared or handled." },
  { id: "acids", title: "Acids, bases & indicators", objective: "Classify pH values and interpret a simplified indicator reference.", prompt: "Change the pH value, classify the solution and explain what the indicator colour suggests.", limitation: "The colour guide is illustrative. Real indicator colours depend on the indicator, concentration and conditions. Never taste or mix unknown substances." },
  { id: "rates", title: "Reaction-rate data", objective: "Interpret how temperature, concentration and particle surface area can affect reaction rate.", prompt: "Compare the supplied illustrative rate readings and explain a possible collision-theory interpretation.", limitation: "The relative-rate model is a teaching illustration, not measured experimental data or a universal rate law." },
  { id: "titration", title: "Titration data analysis", objective: "Read a supplied titre table, identify concordant results and calculate a mean titre.", prompt: "Select valid concordant titres and calculate the mean volume delivered.", limitation: "The readings are synthetic practice data. This is not a procedure for conducting a titration." },
];

const titreReadings = [24.80, 24.95, 25.10, 24.90, 26.20];

export default function ChemistryPracticalLab({ studentId }: { studentId: string }) {
  const [practical, setPractical] = useState<Practical>("dilution");
  const [stockConcentration, setStockConcentration] = useState(1.0);
  const [stockVolume, setStockVolume] = useState(25);
  const [finalVolume, setFinalVolume] = useState(100);
  const [ph, setPh] = useState(7);
  const [temperature, setTemperature] = useState(30);
  const [concentration, setConcentration] = useState(1.0);
  const [surfaceArea, setSurfaceArea] = useState(2);
  const [selectedTitres, setSelectedTitres] = useState<number[]>([0, 1, 3]);
  const [explanation, setExplanation] = useState("");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const active = activities.find(item => item.id === practical)!;

  const dilution = stockConcentration * stockVolume / finalVolume;
  const relativeRate = useMemo(() => (concentration * surfaceArea * Math.pow(2, (temperature - 20) / 10)), [concentration, surfaceArea, temperature]);
  const selectedValues = selectedTitres.map(index => titreReadings[index]);
  const titreSpread = selectedValues.length ? Math.max(...selectedValues) - Math.min(...selectedValues) : Infinity;
  const concordant = selectedValues.length >= 2 && titreSpread <= 0.20;
  const meanTitre = concordant ? selectedValues.reduce((sum, value) => sum + value, 0) / selectedValues.length : null;
  const indicator = ph < 3 ? "Strongly acidic" : ph < 7 ? "Acidic" : ph === 7 ? "Neutral" : ph <= 11 ? "Alkaline" : "Strongly alkaline";
  const indicatorColour = ph < 4 ? "Red / orange (illustrative)" : ph < 7 ? "Yellow (illustrative)" : ph === 7 ? "Green (illustrative)" : ph < 11 ? "Blue (illustrative)" : "Purple (illustrative)";

  useEffect(() => {
    let activeEffect = true;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          if (!record.activityId.startsWith("chemistry-practical-")) continue;
          const payload = record.answer as { syncRecord?: LabPracticeSyncRecord };
          if (!payload?.syncRecord) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord(payload.syncRecord);
          if (activeEffect) await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // Keep the durable local attempt; the next online event retries it.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => { activeEffect = false; window.removeEventListener("online", onOnline); };
  }, [studentId]);

  function choose(next: Practical) {
    setPractical(next);
    setExplanation("");
    setStatus("");
  }

  function currentInputs(): Record<string, unknown> {
    if (practical === "dilution") return { stockConcentration, stockVolume, finalVolume, finalConcentration: dilution };
    if (practical === "acids") return { ph, classification: indicator, indicatorColour };
    if (practical === "rates") return { temperature, concentration, surfaceArea, relativeRate };
    return { titreReadings, selectedTitres, meanTitre };
  }

  async function saveAttempt() {
    if (!explanation.trim()) {
      setStatus("Write your calculation or interpretation before saving.");
      return;
    }
    setSaving(true);
    setStatus("");
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const inputs = currentInputs();
    const syncRecord: LabPracticeSyncRecord = {
      id, studentId, activityId: "chemistry-practical-" + practical,
      subjectName: "Chemistry", topic: active.title,
      materialSnapshot: { kind: "chemistry_practical", practical, objective: active.objective, limitation: active.limitation, inputs },
      responses: { explanation },
      correct: null, hintsUsed: 0, assessmentType: "personal_practice",
      status: "submitted", createdAt, submittedAt: createdAt,
    };
    const answer = { syncRecord, practical, inputs, explanation, formativeOnly: true };
    try {
      await saveLabActivityAttempt({
        id, activityId: syncRecord.activityId, studentId, answer,
        correct: null, hintsUsed: 0, createdAt,
        status: "submitted", syncStatus: "local", assessmentType: "personal_practice",
      });
      let message = "Saved offline to your private Lab history.";
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, id, "syncing", answer).catch(() => undefined);
        const synced = await syncLabPracticeRecord(syncRecord);
        await setLabActivityAttemptSyncStatus(studentId, id, synced ? "synced" : "error", answer).catch(() => undefined);
        message = synced ? "Saved to your Lab history and synced." : "Saved locally. Cloud sync will retry when online.";
      }
      setStatus(message);
    } catch {
      setStatus("The attempt could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="chemistry-practical" aria-labelledby="chemistry-practical-title">
      <header><span className="chemistry-practical-eyebrow">CHEMISTRY · GUIDED QUANTITATIVE PRACTICE</span><h3 id="chemistry-practical-title">Calculate, analyse and explain</h3><p>Use guided values and synthetic datasets to practise chemical reasoning. This workspace does not conduct experiments or replace supervised laboratory work.</p></header>
      <nav className="chemistry-practical-tabs" aria-label="Chemistry practical activities">
        {activities.map(item => <button type="button" key={item.id} className={practical === item.id ? "active" : ""} aria-pressed={practical === item.id} onClick={() => choose(item.id)}>{item.title}</button>)}
      </nav>
      <article className="chemistry-practical-card">
        <h4>{active.title}</h4><p><strong>Objective:</strong> {active.objective}</p><p>{active.prompt}</p>
        {practical === "dilution" && <div className="chemistry-practical-controls">
          <label>Stock concentration: {stockConcentration.toFixed(1)} mol/L<input type="range" min=".1" max="5" step=".1" value={stockConcentration} onChange={event => setStockConcentration(Number(event.target.value))}/></label>
          <label>Stock volume: {stockVolume} mL<input type="range" min="5" max="100" step="5" value={stockVolume} onChange={event => { const next = Number(event.target.value); setStockVolume(next); setFinalVolume(current => Math.max(current, next)); }}/></label>
          <label>Final volume: {finalVolume} mL<input type="range" min={Math.max(10, stockVolume)} max="500" step="5" value={Math.max(finalVolume, stockVolume)} onChange={event => setFinalVolume(Number(event.target.value))}/></label>
          <output>Final concentration: <strong>{dilution.toFixed(3)} mol/L</strong><small>C₁V₁ = C₂V₂</small></output>
        </div>}
        {practical === "acids" && <div className="chemistry-practical-controls">
          <label>pH value: {ph}<input type="range" min="0" max="14" step=".5" value={ph} onChange={event => setPh(Number(event.target.value))}/></label>
          <output>Classification: <strong>{indicator}</strong><small>Indicator guide: {indicatorColour}</small></output>
        </div>}
        {practical === "rates" && <div className="chemistry-practical-controls">
          <label>Temperature: {temperature} °C<input type="range" min="10" max="60" step="5" value={temperature} onChange={event => setTemperature(Number(event.target.value))}/></label>
          <label>Relative concentration: {concentration.toFixed(1)}<input type="range" min=".2" max="3" step=".1" value={concentration} onChange={event => setConcentration(Number(event.target.value))}/></label>
          <label>Relative surface area: {surfaceArea}<input type="range" min="1" max="5" step="1" value={surfaceArea} onChange={event => setSurfaceArea(Number(event.target.value))}/></label>
          <output>Illustrative relative rate: <strong>{relativeRate.toFixed(2)} units</strong><small>Arbitrary comparison model; not an experimentally validated rate equation.</small></output>
        </div>}
        {practical === "titration" && <div className="chemistry-practical-titration">
          <p>Practice readings (mL). Select the concordant values you would include in a mean. For this exercise, use a maximum spread of 0.20 mL.</p>
          <div className="chemistry-practical-titre-list">{titreReadings.map((value, index) => <label key={index}><input type="checkbox" checked={selectedTitres.includes(index)} onChange={event => setSelectedTitres(current => event.target.checked ? [...current, index].sort() : current.filter(item => item !== index))}/><span>Trial {index + 1}</span><strong>{value.toFixed(2)} mL</strong></label>)}</div>
          <output>{meanTitre === null ? <strong>{selectedValues.length < 2 ? "Select at least two readings" : "Selected readings are not concordant (spread must be ≤ 0.20 mL)"}</strong> : <>Selected mean titre: <strong>{meanTitre.toFixed(2)} mL</strong></>}</output>
        </div>}
        <aside className="chemistry-practical-limitation">{active.limitation}</aside>
        <label className="chemistry-practical-response"><span>Your calculation or explanation</span><textarea rows={4} value={explanation} onChange={event => setExplanation(event.target.value)} placeholder="Show your working, state the relationship and explain your result."/></label>
        <button type="button" className="chemistry-practical-save" onClick={() => void saveAttempt()} disabled={saving}>{saving ? "Saving…" : "Save practice attempt"}</button>
        {status && <p className="chemistry-practical-status" role="status">{status}</p>}
      </article>
      <p className="chemistry-practical-footer">Personal formative practice only. These attempts are not official marks. Open-ended work is saved for learning and is not automatically graded.</p>
    </section>
  );
}
