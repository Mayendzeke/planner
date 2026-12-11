import { useEffect, useState } from "react";
import { saveLabActivityAttempt, listPendingLabActivityAttempts, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord, type LabPracticeSyncRecord } from "../lib/labActivitySync";
import type { LabActivityAttemptRecord } from "../data/db";
import "./DesignTechnologyPracticalLab.css";

type Tab = "drawing" | "materials" | "mechanisms" | "folio";
const materials = [
  { name: "Timber", strength: "Good strength-to-weight ratio", workability: "Can be sawn, planed and joined", limitation: "Moisture can cause movement or decay" },
  { name: "Mild steel", strength: "High strength and toughness", workability: "Can be cut, drilled and formed with suitable equipment", limitation: "Can corrode; heavier than many alternatives" },
  { name: "Aluminium", strength: "Lightweight with useful corrosion resistance", workability: "Can be cut and formed with suitable tools", limitation: "May cost more and can deform under some loads" },
  { name: "Thermoplastic", strength: "Lightweight and can be reshaped when heated appropriately", workability: "Can be moulded or formed using suitable processes", limitation: "Heat and UV performance vary by polymer" },
];
const joints = [
  { name: "Butt joint", use: "Simple edge-to-edge assembly; often needs reinforcement", strength: "Usually weaker without reinforcement" },
  { name: "Halving joint", use: "Timber members overlap with material removed from each", strength: "Good alignment and larger contact area" },
  { name: "Mortise and tenon", use: "A tenon fits into a matching mortise", strength: "Strong, accurate timber frame joint when well made" },
  { name: "Lap joint", use: "Members overlap and are fixed together", strength: "Useful for sheet and frame assemblies" },
];

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "dt-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}
function syncRecord(record: LabActivityAttemptRecord): LabPracticeSyncRecord {
  const answer = record.answer && typeof record.answer === "object" ? record.answer as Record<string, unknown> : {};
  return {
    id: record.id, studentId: record.studentId, activityId: record.activityId,
    subjectName: "Design & Technology", topic: String(answer.topic ?? "Design & Technology practical"),
    materialSnapshot: { kind: "design-technology-practical", activityId: record.activityId, formative: true },
    responses: { answer: record.answer }, correct: null, hintsUsed: record.hintsUsed,
    assessmentType: "personal_practice", status: record.status, createdAt: record.createdAt,
  };
}

export default function DesignTechnologyPracticalLab({ studentId }: { studentId: string }) {
  const [tab, setTab] = useState<Tab>("drawing");
  const [projection, setProjection] = useState("third");
  const [width, setWidth] = useState(80);
  const [height, setHeight] = useState(50);
  const [depth, setDepth] = useState(40);
  const [material, setMaterial] = useState("Timber");
  const [joint, setJoint] = useState("Mortise and tenon");
  const [mechanism, setMechanism] = useState("gear");
  const [driver, setDriver] = useState(20);
  const [driven, setDriven] = useState(40);
  const [designBrief, setDesignBrief] = useState("");
  const [userNeed, setUserNeed] = useState("");
  const [constraints, setConstraints] = useState("");
  const [evaluation, setEvaluation] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncState, setSyncState] = useState("Saved work stays on this device until it can sync.");

  const selectedMaterial = materials.find(item => item.name === material) ?? materials[0];
  const ratio = driver > 0 ? driven / driver : 0;
  const volume = width * height * depth;

  useEffect(() => {
    let active = true;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const item of pending.filter(row => row.activityId.startsWith("dt-practical-"))) {
          if (!active) return;
          await setLabActivityAttemptSyncStatus(studentId, item.id, "syncing", item.answer);
          const ok = await syncLabPracticeRecord(syncRecord(item));
          if (active) await setLabActivityAttemptSyncStatus(studentId, item.id, ok ? "synced" : "error", item.answer);
        }
      } catch { if (active) setSyncState("Your work is saved locally; cloud sync will retry when available."); }
    };
    void syncPending();
    window.addEventListener("online", syncPending);
    return () => { active = false; window.removeEventListener("online", syncPending); };
  }, [studentId]);

  const save = async (activity: string, topic: string, answer: Record<string, unknown>) => {
    setSaving(true); setFeedback("");
    const createdAt = new Date().toISOString();
    const record: LabActivityAttemptRecord = {
      id: makeId(), activityId: "dt-practical-" + activity, studentId,
      answer: { topic, ...answer }, correct: null, hintsUsed: 0, createdAt,
      status: "submitted", syncStatus: "local", assessmentType: "personal_practice",
    };
    try {
      await saveLabActivityAttempt(record);
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
        const ok = await syncLabPracticeRecord(syncRecord(record));
        await setLabActivityAttemptSyncStatus(studentId, record.id, ok ? "synced" : "error", record.answer);
        setSyncState(ok ? "Saved on this device and synchronised." : "Saved on this device; cloud sync will retry.");
      } else setSyncState("Saved offline. It will sync when your connection returns.");
      setFeedback("Your practical notes have been saved to your private Lab history.");
    } catch {
      setFeedback("This attempt could not be saved. Please try again.");
    } finally { setSaving(false); }
  };

  return <section className="dt-practical" aria-labelledby="dt-practical-title">
    <header className="dt-practical-header">
      <span className="dt-eyebrow">TECHNICAL DESIGN WORKSHOP</span>
      <h2 id="dt-practical-title">Design &amp; Technology Practical Studio</h2>
      <p>Develop drawing, materials, construction and design-process skills through guided interactive exercises. This workspace does not replace supervised workshop practice.</p>
      <div className="dt-sync-note" role="status">{syncState}</div>
    </header>
    <nav className="dt-tabs" aria-label="Practical activities">
      {([{value:"drawing",label:"Technical drawing"},{value:"materials",label:"Materials & joints"},{value:"mechanisms",label:"Mechanisms"},{value:"folio",label:"Design folio"}] as const).map(item =>
        <button key={item.value} type="button" className={tab === item.value ? "active" : ""} onClick={() => setTab(item.value)}>{item.label}</button>
      )}
    </nav>

    {tab === "drawing" && <div className="dt-grid">
      <article className="dt-panel">
        <span className="dt-step">01 · DRAWING SYSTEMS</span><h3>Orthographic and isometric planning</h3>
        <p>Orthographic drawings communicate separate 2D views. Choose a projection convention and compare the view arrangement before producing a drawing.</p>
        <label>Projection convention<select value={projection} onChange={event => setProjection(event.target.value)}><option value="third">Third-angle projection</option><option value="first">First-angle projection</option></select></label>
        <div className="dt-projection" aria-label={projection === "third" ? "Third-angle view arrangement" : "First-angle view arrangement"}>
          <div className="dt-view dt-front">FRONT</div>
          <div className={"dt-view dt-side " + projection}>{projection === "third" ? "RIGHT SIDE" : "LEFT SIDE"}</div>
          <div className={"dt-view dt-top " + projection}>TOP</div>
        </div>
        <p className="dt-note">Always include the correct projection symbol and follow the drawing standard required by your course.</p>
        <h4>Isometric block dimensions</h4>
        <div className="dt-fields">
          <label>Width (mm)<input type="number" min="10" max="200" value={width} onChange={event => setWidth(Math.min(200, Math.max(10, Number(event.target.value) || 10)))}/></label>
          <label>Height (mm)<input type="number" min="10" max="200" value={height} onChange={event => setHeight(Math.min(200, Math.max(10, Number(event.target.value) || 10)))}/></label>
          <label>Depth (mm)<input type="number" min="10" max="200" value={depth} onChange={event => setDepth(Math.min(200, Math.max(10, Number(event.target.value) || 10)))}/></label>
        </div>
        <div className="dt-result"><span>Rectangular block volume</span><strong>{volume.toLocaleString()} mm³</strong><small>V = width × height × depth</small></div>
        <button type="button" disabled={saving} onClick={() => void save("drawing", "Technical drawing", { projection, width, height, depth, volume })}>Save drawing exercise</button>
      </article>
      <aside className="dt-panel dt-side-panel"><h3>Drawing checklist</h3><ul><li>Use a clear line hierarchy.</li><li>Keep views aligned and correctly spaced.</li><li>Show dimensions with units.</li><li>Use visible, hidden and centre lines appropriately.</li><li>Check first-angle or third-angle convention.</li></ul><p className="dt-note">The view arrangement is a learning aid, not a dimensioned engineering drawing.</p></aside>
    </div>}

    {tab === "materials" && <div className="dt-grid">
      <article className="dt-panel"><span className="dt-step">02 · MATERIALS &amp; CONSTRUCTION</span><h3>Material selection</h3>
        <p>Choose a material and evaluate its properties against the needs of a product.</p>
        <label>Material<select value={material} onChange={event => setMaterial(event.target.value)}>{materials.map(item => <option key={item.name}>{item.name}</option>)}</select></label>
        <div className="dt-property"><span>Strength / performance</span><strong>{selectedMaterial.strength}</strong></div>
        <div className="dt-property"><span>Workability</span><strong>{selectedMaterial.workability}</strong></div>
        <div className="dt-property"><span>Limitation</span><strong>{selectedMaterial.limitation}</strong></div>
        <label>Joint selection<select value={joint} onChange={event => setJoint(event.target.value)}>{joints.map(item => <option key={item.name}>{item.name}</option>)}</select></label>
        <div className="dt-property"><span>Typical use</span><strong>{joints.find(item => item.name === joint)?.use}</strong></div>
        <div className="dt-property"><span>Strength consideration</span><strong>{joints.find(item => item.name === joint)?.strength}</strong></div>
        <button type="button" disabled={saving} onClick={() => void save("materials", "Material and joint selection", { material, joint, properties: selectedMaterial })}>Save material investigation</button>
      </article>
      <aside className="dt-panel dt-side-panel"><h3>Workshop safety</h3><ul><li>Use tools only after instruction and permission.</li><li>Wear the required eye, hand and hearing protection.</li><li>Secure workpieces before cutting or drilling.</li><li>Keep hands clear of blades and moving parts.</li><li>Follow material-specific dust and ventilation controls.</li></ul><p className="dt-note">No tool operation or hazardous process is simulated here.</p></aside>
    </div>}

    {tab === "mechanisms" && <div className="dt-grid">
      <article className="dt-panel"><span className="dt-step">03 · MECHANICAL SYSTEMS</span><h3>Gear ratio investigation</h3>
        <p>Compare a driving gear with a driven gear. For a simple external gear pair, speed ratio magnitude is driver teeth ÷ driven teeth.</p>
        <div className="dt-fields"><label>Driver teeth<input type="number" min="8" max="80" value={driver} onChange={event => setDriver(Math.min(80, Math.max(8, Number(event.target.value) || 8)))}/></label><label>Driven teeth<input type="number" min="8" max="120" value={driven} onChange={event => setDriven(Math.min(120, Math.max(8, Number(event.target.value) || 8)))}/></label></div>
        <div className="dt-result"><span>Speed ratio (driver : driven)</span><strong>{(driver / driven).toFixed(2)} : 1</strong><small>Driven gear turns in the opposite direction for a simple external pair.</small></div>
        <div className="dt-property"><span>Output speed</span><strong>{(100 * driver / driven).toFixed(1)} rpm, if input is 100 rpm</strong></div>
        <label>Mechanism to investigate<select value={mechanism} onChange={event => setMechanism(event.target.value)}><option value="gear">Gear train</option><option value="pulley">Pulley system</option><option value="lever">Lever</option><option value="cam">Cam and follower</option><option value="linkage">Linkage</option></select></label>
        <p className="dt-note">{mechanism === "gear" ? "Gears transmit rotary motion and can change speed, torque and direction." : mechanism === "pulley" ? "A pulley system can change force direction and, in compound arrangements, trade movement distance for mechanical advantage." : mechanism === "lever" ? "A lever rotates around a fulcrum; effort and load positions determine mechanical advantage." : mechanism === "cam" ? "A cam converts rotary motion into a prescribed follower movement." : "A linkage connects rigid members to guide or transform motion."}</p>
        <button type="button" disabled={saving} onClick={() => void save("mechanisms", "Mechanism investigation", { mechanism, driverTeeth: driver, drivenTeeth: driven, speedRatio: driver / driven })}>Save mechanism investigation</button>
      </article>
      <aside className="dt-panel dt-side-panel"><h3>Mechanism vocabulary</h3><ul><li>Input and output motion</li><li>Mechanical advantage</li><li>Velocity ratio</li><li>Torque and load</li><li>Friction and efficiency</li></ul><p className="dt-note">Ideal calculations omit friction, backlash, deformation and real-world losses.</p></aside>
    </div>}

    {tab === "folio" && <div className="dt-grid">
      <article className="dt-panel"><span className="dt-step">04 · DESIGN PROCESS</span><h3>Design folio planner</h3>
        <p>Record a clear brief, user need, constraints and evaluation. Avoid including personal information about real users.</p>
        <label>Design brief<textarea rows={3} value={designBrief} onChange={event => setDesignBrief(event.target.value)} placeholder="What product or solution are you designing?"/></label>
        <label>User need<textarea rows={2} value={userNeed} onChange={event => setUserNeed(event.target.value)} placeholder="What problem or need should it address?"/></label>
        <label>Constraints<textarea rows={2} value={constraints} onChange={event => setConstraints(event.target.value)} placeholder="Consider size, cost, materials, time and safety."/></label>
        <label>Evaluation<textarea rows={3} value={evaluation} onChange={event => setEvaluation(event.target.value)} placeholder="How will you test the design against the brief?"/></label>
        <button type="button" disabled={saving || !designBrief.trim()} onClick={() => void save("folio", "Design folio", { designBrief, userNeed, constraints, evaluation })}>Save design folio entry</button>
      </article>
      <aside className="dt-panel dt-side-panel"><h3>Folio sequence</h3><ol><li>Investigate the context and user need.</li><li>Write a measurable design brief.</li><li>Research materials and existing products.</li><li>Generate and annotate alternatives.</li><li>Choose and justify a solution.</li><li>Plan making and safety.</li><li>Test, evaluate and improve.</li></ol><p className="dt-note">Your teacher may require a different folio structure or evidence format.</p></aside>
    </div>}
    {feedback && <p className="dt-feedback" role="status">{feedback}</p>}
    <p className="dt-disclaimer">All records are private formative practice, not official marks. Workshop work requires teacher supervision, risk assessment and approved facilities. Activities are general learning examples and are not claimed to match a particular syllabus edition.</p>
  </section>;
}
