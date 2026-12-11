import { useEffect, useMemo, useState } from "react";
import { BarChart3, CheckCircle2, Sigma, Shapes } from "lucide-react";
import LabGraphSheet, { type LabGraphConfig } from "./LabGraphSheet";
import { listLabActivityAttempts, listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabPracticeRecord } from "../lib/labActivitySync";
import "./MathsInvestigationLab.css";

type Tool = "function" | "constructions" | "statistics" | "probability" | "linear-algebra";

type FunctionEvaluator = (x: number) => number | null;

function parseFunctionExpression(input: string, allowLogarithms = true): FunctionEvaluator | null {
  const expression = input.toLowerCase().replace(/\s+/g, "").replace(/^y=/, "");
  if (!expression || expression.length > 60) return null;
  const tokens = expression.match(/(?:\d+(?:\.\d*)?|\.\d+)|(?:sin|cos|tan|sqrt|abs|log10|ln|pi|e|x)|[()+\-*/^]/g);
  if (!tokens || tokens.join("") !== expression) return null;
  let cursor = 0;
  const safe = (calculate: (x: number) => number): FunctionEvaluator => x => {
    try {
      const value = calculate(x);
      return Number.isFinite(value) ? value : null;
    } catch { return null; }
  };
  const parseExpression = (): FunctionEvaluator | null => {
    let left = parseTerm();
    if (!left) return null;
    while (tokens[cursor] === "+" || tokens[cursor] === "-") {
      const operator = tokens[cursor++];
      const right = parseTerm();
      if (!right) return null;
      const previous = left;
      left = safe(x => operator === "+" ? (previous(x) ?? NaN) + (right(x) ?? NaN) : (previous(x) ?? NaN) - (right(x) ?? NaN));
    }
    return left;
  };
  const parseTerm = (): FunctionEvaluator | null => {
    let left = parseUnary();
    if (!left) return null;
    while (tokens[cursor] === "*" || tokens[cursor] === "/") {
      const operator = tokens[cursor++];
      const right = parseUnary();
      if (!right) return null;
      const previous = left;
      left = safe(x => operator === "*" ? (previous(x) ?? NaN) * (right(x) ?? NaN) : (previous(x) ?? NaN) / (right(x) ?? NaN));
    }
    return left;
  };
  const parseUnary = (): FunctionEvaluator | null => {
    if (tokens[cursor] === "+") { cursor++; return parseUnary(); }
    if (tokens[cursor] === "-") {
      cursor++;
      const value = parseUnary();
      return value ? safe(x => -(value(x) ?? NaN)) : null;
    }
    return parsePower();
  };
  const parsePower = (): FunctionEvaluator | null => {
    const base = parsePrimary();
    if (!base) return null;
    if (tokens[cursor] === "^") {
      cursor++;
      const exponent = parseUnary();
      if (!exponent) return null;
      return safe(x => Math.pow(base(x) ?? NaN, exponent(x) ?? NaN));
    }
    return base;
  };
  const parsePrimary = (): FunctionEvaluator | null => {
    const token = tokens[cursor++];
    if (!token) return null;
    if (token === "(") {
      const nested = parseExpression();
      if (!nested || tokens[cursor] !== ")") return null;
      cursor++;
      return nested;
    }
    const functions: Record<string, (value: number) => number> = {
      sin: Math.sin, cos: Math.cos, tan: Math.tan,
      sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log10: Math.log10,
    };
    if (functions[token]) {
      if (!allowLogarithms && (token === "ln" || token === "log10")) return null;
      if (tokens[cursor++] !== "(") return null;
      const argument = parseExpression();
      if (!argument || tokens[cursor] !== ")") return null;
      cursor++;
      return safe(x => functions[token](argument(x) ?? NaN));
    }
    if (token === "x") return x => x;
    if (token === "pi") return () => Math.PI;
    if (token === "e") return () => Math.E;
    if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) return () => Number(token);
    return null;
  };

  const evaluator = parseExpression();
  if (!evaluator || cursor !== tokens.length) return null;
  return evaluator;
}

function median(values: number[]) {
  if (!values.length) return null;
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

export default function MathsInvestigationLab({ studentId, registeredSubjects = [], assignedModules = [] }: { studentId: string | null; registeredSubjects?: string[]; assignedModules?: string[] }) {
  const isAdditionalMaths519 = registeredSubjects.some(subject => /additional\\s+math(?:s|ematics).*519|additional\\s+math(?:s|ematics)/i.test(subject));
  const hasLinearAlgebraAccess = isAdditionalMaths519 || assignedModules.some(module => /vector|matrix|linear algebra/i.test(module));
  const [tool, setTool] = useState<Tool>("function");
  const [functionInput, setFunctionInput] = useState("y = x^2 - 4x + 3");
  const [construction, setConstruction] = useState<"perpendicular" | "angle">("perpendicular");
  const [segmentLength, setSegmentLength] = useState(8);
  const [compassRadius, setCompassRadius] = useState(6);
  const [angle, setAngle] = useState(70);
  const [datasetInput, setDatasetInput] = useState("4, 7, 7, 9, 10, 12, 15, 16");
  const [event, setEvent] = useState("even");
  const [linearMode, setLinearMode] = useState<"vectors" | "matrices">("vectors");
  const [vectorAX, setVectorAX] = useState(3);
  const [vectorAY, setVectorAY] = useState(4);
  const [vectorBX, setVectorBX] = useState(1);
  const [vectorBY, setVectorBY] = useState(2);
  const [vectorOperation, setVectorOperation] = useState<"add" | "subtract" | "dot">("add");
  const [matrixA, setMatrixA] = useState<number[][]>([[1, 2], [3, 4]]);
  const [matrixB, setMatrixB] = useState<number[][]>([[2, 0], [1, 3]]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!hasLinearAlgebraAccess && tool === "linear-algebra") setTool("function");
  }, [hasLinearAlgebraAccess, tool]);
  const [saveMessage, setSaveMessage] = useState("Investigations are personal practice, not official marks.");

  const parsed = parseFunctionExpression(functionInput, !isAdditionalMaths519);
  const yAtZero = parsed?.(0) ?? null;
  const graph: LabGraphConfig | undefined = parsed ? {
    title: "Graph of " + functionInput,
    xMin: -10, xMax: 10, xLabel: "x", yLabel: "y",
    curves: [{ label: functionInput, evaluate: x => parsed(x) }],
    points: yAtZero === null ? [] : [{ x: 0, y: yAtZero, label: "Y-intercept" }],
  } : undefined;

  const values = useMemo(() => {
    const tokens = datasetInput.split(",").map(value => value.trim());
    if (!tokens.length || tokens.length > 50 || tokens.some(value => value === "" || !Number.isFinite(Number(value)))) return null;
    const numbers = tokens.map(Number);
    if (numbers.some(value => Math.abs(value) > 1_000_000)) return null;
    return numbers.sort((a, b) => a - b);
  }, [datasetInput]);
  const stats = useMemo(() => {
    if (!values?.length) return null;
    const sum = values.reduce((total, value) => total + value, 0);
    const frequencies = new Map<number, number>();
    values.forEach(value => frequencies.set(value, (frequencies.get(value) ?? 0) + 1));
    const highest = Math.max(...frequencies.values());
    const modes = highest > 1 ? [...frequencies].filter(([, count]) => count === highest).map(([value]) => value) : [];
    const lower = values.slice(0, Math.floor(values.length / 2));
    const upper = values.slice(Math.ceil(values.length / 2));
    const mean = sum / values.length;
    const variance = values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length;
    return {
      count: values.length, mean, median: median(values), modes,
      range: values[values.length - 1] - values[0],
      q1: median(lower), q3: median(upper), standardDeviation: Math.sqrt(variance),
      min: values[0], max: values[values.length - 1],
    };
  }, [values]);

  const dieOutcomes = [1, 2, 3, 4, 5, 6];
  const favourable = dieOutcomes.filter(value =>
    event === "even" ? value % 2 === 0 :
    event === "prime" ? [2, 3, 5].includes(value) :
    event === "greater" ? value > 4 : value <= 3
  );
  const eventLabel = event === "even" ? "an even number" : event === "prime" ? "a prime number" : event === "greater" ? "a number greater than 4" : "a number no greater than 3";
  const vectorResult = vectorOperation === "add" ? [vectorAX + vectorBX, vectorAY + vectorBY] : vectorOperation === "subtract" ? [vectorAX - vectorBX, vectorAY - vectorBY] : [vectorAX * vectorBX + vectorAY * vectorBY];
  const vectorMagnitudeA = Math.hypot(vectorAX, vectorAY);
  const vectorMagnitudeB = Math.hypot(vectorBX, vectorBY);
  const vectorCross = vectorAX * vectorBY - vectorAY * vectorBX;
  const determinantA = matrixA[0][0] * matrixA[1][1] - matrixA[0][1] * matrixA[1][0];
  const determinantB = matrixB[0][0] * matrixB[1][1] - matrixB[0][1] * matrixB[1][0];
  const matricesEqual = matrixA.every((row, r) => row.every((value, col) => value === matrixB[r][col]));
  const matrixProduct = [
    [matrixA[0][0] * matrixB[0][0] + matrixA[0][1] * matrixB[1][0], matrixA[0][0] * matrixB[0][1] + matrixA[0][1] * matrixB[1][1]],
    [matrixA[1][0] * matrixB[0][0] + matrixA[1][1] * matrixB[1][0], matrixA[1][0] * matrixB[0][1] + matrixA[1][1] * matrixB[1][1]],
  ];

  const scale = 12;
  const segmentPx = segmentLength * scale;
  const radiusPx = Math.max(compassRadius, segmentLength / 2 + 0.5) * scale;
  const midpointX = 180;
  const baseY = 115;
  const leftX = midpointX - segmentPx / 2;
  const rightX = midpointX + segmentPx / 2;
  const intersectionY = Math.sqrt(Math.max(0, radiusPx * radiusPx - (segmentPx / 2) ** 2));
  const vertex = { x: 180, y: 168 };
  const theta1 = (-90 - angle / 2) * Math.PI / 180;
  const theta2 = (-90 + angle / 2) * Math.PI / 180;
  const armLength = 138;
  const armA = { x: vertex.x + armLength * Math.cos(theta1), y: vertex.y + armLength * Math.sin(theta1) };
  const armB = { x: vertex.x + armLength * Math.cos(theta2), y: vertex.y + armLength * Math.sin(theta2) };
  const markRadius = 58;
  const p1 = { x: vertex.x + markRadius * Math.cos(theta1), y: vertex.y + markRadius * Math.sin(theta1) };
  const p2 = { x: vertex.x + markRadius * Math.cos(theta2), y: vertex.y + markRadius * Math.sin(theta2) };
  const bisectorAngle = -Math.PI / 2;
  const intersection = { x: vertex.x + 2 * markRadius * Math.cos(angle * Math.PI / 360) * Math.cos(bisectorAngle), y: vertex.y + 2 * markRadius * Math.cos(angle * Math.PI / 360) * Math.sin(bisectorAngle) };

  const tools = [
    { id: "function" as const, label: "Function plotter", description: "Type and graph a function", icon: Sigma },
    { id: "constructions" as const, label: "Geometry constructions", description: "Explore compass-and-straightedge methods", icon: Shapes },
    { id: "statistics" as const, label: "Statistics", description: "Analyse a real data set", icon: BarChart3 },
    { id: "probability" as const, label: "Probability", description: "Explore a fair six-sided die", icon: CheckCircle2 },
    ...(hasLinearAlgebraAccess ? [{ id: "linear-algebra" as const, label: "Vectors & matrices", description: "Calculate vector and matrix operations", icon: Sigma }] : []),
  ];

  function currentSnapshot(): Record<string, unknown> {
    if (tool === "function") return { expression: functionInput, valid: Boolean(parsed), samples: parsed ? [-1, 0, 1, 2].map(x => ({ x, y: parsed(x) })) : [] };
    if (tool === "constructions") return { construction, segmentLength, compassRadius, angle };
    if (tool === "statistics") return { datasetInput, sortedValues: values, statistics: stats };
    if (tool === "linear-algebra") return { linearMode, vectorAX, vectorAY, vectorBX, vectorBY, vectorOperation, matrixA, matrixB, determinantA, determinantB, matrixProduct };
    return { event, sampleSpace: dieOutcomes, favourableOutcomes: favourable };
  }

  async function saveAttempt() {
    if (!studentId) { setSaveMessage("Sign in to save this investigation."); return; }
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const activityId = "maths-investigation-" + tool;
    const snapshot = currentSnapshot();
    const answer = { kind: "maths-investigation", tool, snapshot };
    setSaving(true);
    try {
      await saveLabActivityAttempt({
        id, activityId, studentId, answer, correct: null, hintsUsed: 0,
        createdAt, status: "submitted", syncStatus: "local", assessmentType: "personal_practice",
      });
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, id, "syncing", answer);
        const synced = await syncLabPracticeRecord({
          id, studentId, activityId, subjectName: "Mathematics",
          topic: tools.find(item => item.id === tool)?.label ?? "Mathematical investigation",
          materialSnapshot: { kind: "maths-investigation", tool, version: 1 },
          responses: { snapshot }, correct: null, hintsUsed: 0,
          assessmentType: "personal_practice", status: "submitted", createdAt,
        });
        await setLabActivityAttemptSyncStatus(studentId, id, synced ? "synced" : "error", answer);
        setSaveMessage(synced ? "Investigation saved and synced. It does not affect official marks." : "Saved on this device. Cloud sync will retry when you reconnect.");
      } else {
        setSaveMessage("Saved on this device. It will sync when you reconnect.");
      }
    } catch {
      setSaveMessage("The save did not complete. Keep this page open and try again.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!studentId) return;
    let active = true;
    void listLabActivityAttempts(studentId).then(records => {
      const latest = records.find(record => {
        const saved = record.answer as { kind?: string; tool?: Tool };
        return saved?.kind === "maths-investigation" && Boolean(saved.tool);
      });
      if (!active || !latest) return;
      const saved = latest.answer as { tool: Tool; snapshot: Record<string, unknown> };
      const snapshot = saved.snapshot ?? {};
      setTool(saved.tool);
      if (saved.tool === "function" && typeof snapshot.expression === "string") setFunctionInput(snapshot.expression);
      if (saved.tool === "constructions") {
        if (snapshot.construction === "perpendicular" || snapshot.construction === "angle") setConstruction(snapshot.construction);
        if (typeof snapshot.segmentLength === "number") setSegmentLength(snapshot.segmentLength);
        if (typeof snapshot.compassRadius === "number") setCompassRadius(snapshot.compassRadius);
        if (typeof snapshot.angle === "number") setAngle(snapshot.angle);
      }
      if (saved.tool === "statistics" && typeof snapshot.datasetInput === "string") setDatasetInput(snapshot.datasetInput);
      if (saved.tool === "probability" && typeof snapshot.event === "string") setEvent(snapshot.event);
      if (saved.tool === "linear-algebra" && hasLinearAlgebraAccess) {
        if (snapshot.linearMode === "vectors" || snapshot.linearMode === "matrices") setLinearMode(snapshot.linearMode);
        if (typeof snapshot.vectorAX === "number") setVectorAX(snapshot.vectorAX);
        if (typeof snapshot.vectorAY === "number") setVectorAY(snapshot.vectorAY);
        if (typeof snapshot.vectorBX === "number") setVectorBX(snapshot.vectorBX);
        if (typeof snapshot.vectorBY === "number") setVectorBY(snapshot.vectorBY);
        if (snapshot.vectorOperation === "add" || snapshot.vectorOperation === "subtract" || snapshot.vectorOperation === "dot") setVectorOperation(snapshot.vectorOperation);
        if (Array.isArray(snapshot.matrixA)) setMatrixA(snapshot.matrixA as number[][]);
        if (Array.isArray(snapshot.matrixB)) setMatrixB(snapshot.matrixB as number[][]);
      }
      setSaveMessage("Your latest saved Maths investigation has been restored.");
    }).catch(() => {
      if (active) setSaveMessage("Saved Maths investigations remain available when local storage is accessible.");
    });
    return () => { active = false; };
  }, [studentId, hasLinearAlgebraAccess]);

  useEffect(() => {
    if (!studentId) return;
    const syncPending = async () => {
      if (!navigator.onLine) return;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          const saved = record.answer as { kind?: string; tool?: Tool; snapshot?: Record<string, unknown> };
          if (saved?.kind !== "maths-investigation" || !saved.tool || !saved.snapshot) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabPracticeRecord({
            id: record.id, studentId, activityId: record.activityId,
            subjectName: "Mathematics",
            topic: tools.find(item => item.id === saved.tool)?.label ?? "Mathematical investigation",
            materialSnapshot: { kind: "maths-investigation", tool: saved.tool, version: 1 },
            responses: { snapshot: saved.snapshot }, correct: null, hintsUsed: 0,
            assessmentType: "personal_practice", status: "submitted", createdAt: record.createdAt,
          });
          await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // Offline attempts remain in IndexedDB for a later reconnect.
      }
    };
    const onOnline = () => { void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [studentId]);


  return <section className="maths-investigation-lab">
    <header className="maths-investigation-heading"><span className="eyebrow">MATHEMATICAL INVESTIGATIONS</span><h2>Explore, construct and analyse</h2><p>Use the tools to test mathematical ideas. Function plotting currently supports typed arithmetic expressions, powers and selected mathematical functions without executing arbitrary code.</p></header>
    <nav className="maths-investigation-tabs" aria-label="Mathematics investigations">
      {tools.map(item => { const Icon = item.icon; return <button type="button" key={item.id} className={tool === item.id ? "active" : ""} onClick={() => setTool(item.id)}><Icon size={17}/><span><strong>{item.label}</strong><small>{item.description}</small></span></button>; })}
    </nav>

    {tool === "function" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Type a function</h3><label>Function<input value={functionInput} onChange={event => setFunctionInput(event.target.value)} placeholder="e.g. y = 2x^2 - 3x + 1" maxLength={60}/></label><p className="maths-investigation-help">Use explicit multiplication: <code>y = 2*x^2 - 3*x + 1</code>, <code>y = sin(x)</code>, <code>y = sqrt(x)</code> or <code>y = 5</code>. Supported operators are +, −, ×, ÷ and powers; supported functions include sin, cos, tan, sqrt and abs{isAdditionalMaths519 ? "." : ", ln and log10."}</p>
        {!parsed && <p className="maths-investigation-warning" role="alert">I can’t read that expression. Check the operators, brackets and supported function names.</p>}
        {parsed && <div className="maths-investigation-result"><span>Expression accepted</span><strong>y(0) = {parsed(0) === null ? "undefined here" : parsed(0)?.toFixed(3)}</strong><small>Other sample values: y(1) = {parsed(1) === null ? "undefined" : parsed(1)?.toFixed(3)} · y(2) = {parsed(2) === null ? "undefined" : parsed(2)?.toFixed(3)}</small></div>}
      </section>
      <section className="maths-investigation-panel">{graph ? <LabGraphSheet graph={graph} compact/> : <p className="maths-investigation-empty">Enter a supported function to display its graph.</p>}</section>
    </div>}

    {tool === "constructions" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Compass-and-straightedge constructions</h3><label>Construction<select value={construction} onChange={event => setConstruction(event.target.value as typeof construction)}><option value="perpendicular">Perpendicular bisector of a segment</option><option value="angle">Bisect an angle</option></select></label>
        {construction === "perpendicular" ? <><label>Segment length <strong>{segmentLength} cm</strong><input type="range" min="4" max="10" value={segmentLength} onChange={event=>setSegmentLength(Number(event.target.value))}/></label><label>Compass radius <strong>{Math.max(compassRadius, segmentLength/2+0.5).toFixed(1)} cm</strong><input type="range" min={segmentLength/2+0.5} max="10" step=".5" value={Math.max(compassRadius,segmentLength/2+0.5)} onChange={event=>setCompassRadius(Number(event.target.value))}/></label><p className="maths-investigation-help">The compass radius must be greater than half the segment length so the arcs intersect above and below the segment.</p></> : <><label>Angle <strong>{angle}°</strong><input type="range" min="30" max="150" step="10" value={angle} onChange={event=>setAngle(Number(event.target.value))}/></label><p className="maths-investigation-help">The bisector divides the angle into two equal angles of {angle/2}°.</p></>}
      </section>
      <section className="maths-investigation-panel maths-construction-stage">
        <svg viewBox="0 0 360 230" role="img" aria-label={construction === "perpendicular" ? "Compass construction of a perpendicular bisector" : "Compass construction of an angle bisector"}>
          {construction === "perpendicular" ? <>
            <line x1={leftX} y1={baseY} x2={rightX} y2={baseY} className="construction-segment"/>
            <circle cx={leftX} cy={baseY} r={radiusPx} className="construction-arc"/>
            <circle cx={rightX} cy={baseY} r={radiusPx} className="construction-arc"/>
            <line x1={midpointX} y1={baseY-intersectionY-10} x2={midpointX} y2={baseY+intersectionY+10} className="construction-bisector"/>
            <circle cx={leftX} cy={baseY} r="4" className="construction-point"/><circle cx={rightX} cy={baseY} r="4" className="construction-point"/>
            <circle cx={midpointX} cy={baseY-intersectionY} r="4" className="construction-intersection"/><circle cx={midpointX} cy={baseY+intersectionY} r="4" className="construction-intersection"/>
            <text x={leftX} y={baseY+20} textAnchor="middle">A</text><text x={rightX} y={baseY+20} textAnchor="middle">B</text><text x={midpointX+9} y={baseY-12} textAnchor="start">M</text>
          </> : <>
            <line x1={vertex.x} y1={vertex.y} x2={armA.x} y2={armA.y} className="construction-segment"/>
            <line x1={vertex.x} y1={vertex.y} x2={armB.x} y2={armB.y} className="construction-segment"/>
            <circle cx={vertex.x} cy={vertex.y} r={markRadius} className="construction-arc"/>
            <circle cx={p1.x} cy={p1.y} r={markRadius} className="construction-arc"/>
            <circle cx={p2.x} cy={p2.y} r={markRadius} className="construction-arc"/>
            <line x1={vertex.x} y1={vertex.y} x2={intersection.x} y2={intersection.y} className="construction-bisector"/>
            <circle cx={vertex.x} cy={vertex.y} r="4" className="construction-point"/>
            <circle cx={intersection.x} cy={intersection.y} r="4" className="construction-intersection"/>
            <text x={vertex.x+9} y={vertex.y+18}>O</text><text x={intersection.x+9} y={intersection.y}>P</text>
          </>}
        </svg>
        <p>{construction === "perpendicular" ? "The two arc intersections are equidistant from A and B. The bisector crosses AB at its midpoint at 90°." : "The equal-radius arcs from the two points on the arms intersect at P. OP bisects the angle."}</p>
      </section>
    </div>}

    {tool === "statistics" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Enter a data set</h3><label>Numbers, separated by commas<textarea rows={4} value={datasetInput} onChange={event=>setDatasetInput(event.target.value)} placeholder="e.g. 4, 7, 7, 9, 10"/></label><p className="maths-investigation-help">Enter 1–50 finite numbers. Values are sorted before calculating the median and quartiles.</p>{!values && <p className="maths-investigation-warning">Use no more than 50 valid numbers, each between −1,000,000 and 1,000,000.</p>}<div className="maths-stat-data">{values?.map((value,index)=><span key={index}>{value}</span>)}</div></section>
      <section className="maths-investigation-panel">{stats ? <><h3>Statistical summary</h3><div className="maths-stat-grid">
        <div><span>Count</span><strong>{stats.count}</strong></div><div><span>Mean</span><strong>{stats.mean.toFixed(2)}</strong></div><div><span>Median</span><strong>{stats.median?.toFixed(2)}</strong></div><div><span>Mode</span><strong>{stats.modes.length ? stats.modes.join(", ") : "No mode"}</strong></div><div><span>Range</span><strong>{stats.range}</strong></div><div><span>Q1</span><strong>{stats.q1?.toFixed(2) ?? "—"}</strong></div><div><span>Q3</span><strong>{stats.q3?.toFixed(2) ?? "—"}</strong></div><div><span>Population SD</span><strong>{stats.standardDeviation.toFixed(2)}</strong></div>
      </div><p className="maths-investigation-help">Quartiles use the median-of-halves method. For an odd-sized data set, the overall median is excluded from both halves.</p></> : <p className="maths-investigation-empty">Enter a valid data set to calculate its statistics.</p>}</section>
    </div>}

    {tool === "linear-algebra" && hasLinearAlgebraAccess && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Vectors and matrices</h3><div className="maths-linear-mode"><button type="button" className={linearMode === "vectors" ? "active" : ""} onClick={() => setLinearMode("vectors")}>Vectors</button><button type="button" className={linearMode === "matrices" ? "active" : ""} onClick={() => setLinearMode("matrices")}>2 × 2 matrices</button></div>
        {linearMode === "vectors" ? <>
          <h4>Vector A = ({vectorAX}, {vectorAY})</h4><div className="maths-vector-inputs"><label>A x<input type="number" value={vectorAX} onChange={event=>setVectorAX(Number(event.target.value)||0)}/></label><label>A y<input type="number" value={vectorAY} onChange={event=>setVectorAY(Number(event.target.value)||0)}/></label></div>
          <h4>Vector B = ({vectorBX}, {vectorBY})</h4><div className="maths-vector-inputs"><label>B x<input type="number" value={vectorBX} onChange={event=>setVectorBX(Number(event.target.value)||0)}/></label><label>B y<input type="number" value={vectorBY} onChange={event=>setVectorBY(Number(event.target.value)||0)}/></label></div>
          <label>Operation<select value={vectorOperation} onChange={event=>setVectorOperation(event.target.value as typeof vectorOperation)}><option value="add">A + B</option><option value="subtract">A − B</option><option value="dot">A · B (dot product)</option></select></label>
        </> : <>
          <h4>Matrix A</h4><div className="maths-matrix-input">{matrixA.map((row,r)=>row.map((value,col)=><input key={"a"+r+col} type="number" value={value} aria-label={"Matrix A row "+(r+1)+" column "+(col+1)} onChange={event=>setMatrixA(current=>current.map((line,i)=>line.map((item,j)=>i===r&&j===col?(Number(event.target.value)||0):item)))}/>))}</div>
          <h4>Matrix B</h4><div className="maths-matrix-input">{matrixB.map((row,r)=>row.map((value,col)=><input key={"b"+r+col} type="number" value={value} aria-label={"Matrix B row "+(r+1)+" column "+(col+1)} onChange={event=>setMatrixB(current=>current.map((line,i)=>line.map((item,j)=>i===r&&j===col?(Number(event.target.value)||0):item)))}/>))}</div>
        </>}
      </section>
      <section className="maths-investigation-panel">
        {linearMode === "vectors" ? <>
          <h3>Vector results</h3>
          <div className="maths-stat-grid"><div><span>|A| magnitude</span><strong>{vectorMagnitudeA.toFixed(3)}</strong></div><div><span>|B| magnitude</span><strong>{vectorMagnitudeB.toFixed(3)}</strong></div><div><span>Cross-product z component</span><strong>{vectorCross}</strong></div><div><span>Parallel?</span><strong>{Math.abs(vectorCross) < 1e-9 ? "Yes" : "No"}</strong></div></div>
          <div className="maths-investigation-result"><span>{vectorOperation === "dot" ? "Dot product A · B" : "Result vector"}</span><strong>{vectorOperation === "dot" ? vectorResult[0] : "(" + vectorResult[0] + ", " + vectorResult[1] + ")"}</strong><small>{vectorOperation === "dot" ? "A · B = ax × bx + ay × by" : vectorOperation === "add" ? "Add corresponding components." : "Subtract corresponding components."}</small></div>
        </> : <>
          <h3>Matrix calculations</h3>
          <div className="maths-stat-grid"><div><span>det(A)</span><strong>{determinantA}</strong></div><div><span>det(B)</span><strong>{determinantB}</strong></div><div><span>A = B?</span><strong>{matricesEqual ? "Yes" : "No"}</strong></div></div>
          <div className="maths-matrix-result"><span>Matrix product A × B</span>{matrixProduct.map((row,index)=><strong key={index}>[ {row.join("   ")} ]</strong>)}</div>
          <p className="maths-investigation-help">For a 2 × 2 matrix, det(A) = ad − bc. Matrix multiplication uses row-by-column products; it is not generally commutative.</p>
        </>}
      </section>
    </div>}
    {tool === "probability" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Fair six-sided die</h3><p>Choose an event and inspect the favourable outcomes in the sample space.</p><label>Event<select value={event} onChange={event=>setEvent(event.target.value)}><option value="even">Roll an even number</option><option value="prime">Roll a prime number</option><option value="greater">Roll greater than 4</option><option value="atmost">Roll 3 or less</option></select></label><div className="maths-die-outcomes">{dieOutcomes.map(value=><span key={value} className={favourable.includes(value)?"favourable":""}>{value}</span>)}</div></section>
      <section className="maths-investigation-panel maths-probability-result"><span className="eyebrow">THEORETICAL PROBABILITY</span><strong>{favourable.length}/6</strong><div className="maths-probability-bar"><i style={{width:(favourable.length/6*100)+"%"}}/></div><p>P({eventLabel}) = favourable outcomes ÷ total equally likely outcomes.</p><div className="maths-investigation-result"><span>Probability</span><strong>{favourable.length/6} = {(favourable.length/6*100).toFixed(1)}%</strong><small>Favourable outcomes: {favourable.join(", ")}</small></div></section>
    </div>}
    <div className="maths-investigation-save"><button type="button" onClick={() => void saveAttempt()} disabled={!studentId || saving}>{saving ? "Saving…" : "Save this investigation"}</button><span role="status">{saveMessage}</span></div>
    <footer className="maths-investigation-footer">These are general mathematical exploration tools. Confirm topic coverage and notation against the learner’s registered syllabus before using them for formal exam preparation.</footer>
  </section>;
}
