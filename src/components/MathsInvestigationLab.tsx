import { useMemo, useState } from "react";
import { BarChart3, CircleDot, FunctionSquare, Shapes } from "lucide-react";
import LabGraphSheet, { type LabGraphConfig } from "./LabGraphSheet";
import "./MathsInvestigationLab.css";

type Tool = "function" | "constructions" | "statistics" | "probability";

function parseQuadraticFunction(input: string): { a: number; b: number; c: number } | null {
  const expression = input.toLowerCase().replace(/\s+/g, "").replace(/^y=/, "");
  if (!expression || expression.length > 60) return null;
  const terms = expression.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join("") !== expression) return null;
  let a = 0, b = 0, c = 0;
  for (const term of terms) {
    if (term.includes("x")) {
      const squared = term.endsWith("x^2");
      const coefficientText = term.slice(0, squared ? -3 : -1);
      if (coefficientText && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(coefficientText)) return null;
      const coefficient = coefficientText === "" || coefficientText === "+" ? 1 : coefficientText === "-" ? -1 : Number(coefficientText);
      if (!Number.isFinite(coefficient)) return null;
      if (squared) a += coefficient;
      else b += coefficient;
    } else {
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(term)) return null;
      c += Number(term);
    }
  }
  return { a, b, c };
}

function median(values: number[]) {
  if (!values.length) return null;
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

export default function MathsInvestigationLab() {
  const [tool, setTool] = useState<Tool>("function");
  const [functionInput, setFunctionInput] = useState("y = x^2 - 4x + 3");
  const [construction, setConstruction] = useState<"perpendicular" | "angle">("perpendicular");
  const [segmentLength, setSegmentLength] = useState(8);
  const [compassRadius, setCompassRadius] = useState(6);
  const [angle, setAngle] = useState(70);
  const [datasetInput, setDatasetInput] = useState("4, 7, 7, 9, 10, 12, 15, 16");
  const [event, setEvent] = useState("even");

  const parsed = parseQuadraticFunction(functionInput);
  const graph: LabGraphConfig | undefined = parsed ? {
    title: "Graph of " + functionInput,
    xMin: -10, xMax: 10, xLabel: "x", yLabel: "y",
    curves: [{ label: functionInput, evaluate: x => parsed.a * x * x + parsed.b * x + parsed.c }],
    points: parsed.a !== 0 ? [
      { x: -parsed.b / (2 * parsed.a), y: parsed.c - parsed.b * parsed.b / (4 * parsed.a), label: "Turning point" },
      ...(parsed.c >= -100 && parsed.c <= 100 ? [{ x: 0, y: parsed.c, label: "Y-intercept" }] : []),
    ] : [{ x: 0, y: parsed.c, label: "Y-intercept" }],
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

  const scale = 30;
  const segmentPx = segmentLength * scale;
  const radiusPx = Math.max(compassRadius, segmentLength / 2 + 0.5) * scale;
  const midpointX = 180;
  const baseY = 140;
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
    { id: "function" as const, label: "Function plotter", description: "Type and graph a function", icon: FunctionSquare },
    { id: "constructions" as const, label: "Geometry constructions", description: "Explore compass-and-straightedge methods", icon: Shapes },
    { id: "statistics" as const, label: "Statistics", description: "Analyse a real data set", icon: BarChart3 },
    { id: "probability" as const, label: "Probability", description: "Explore a fair six-sided die", icon: CircleDot },
  ];

  return <section className="maths-investigation-lab">
    <header className="maths-investigation-heading"><span className="eyebrow">MATHEMATICAL INVESTIGATIONS</span><h2>Explore, construct and analyse</h2><p>Use the tools to test mathematical ideas. Function plotting currently supports typed quadratic, linear and constant expressions without executing arbitrary code.</p></header>
    <nav className="maths-investigation-tabs" aria-label="Mathematics investigations">
      {tools.map(item => { const Icon = item.icon; return <button type="button" key={item.id} className={tool === item.id ? "active" : ""} onClick={() => setTool(item.id)}><Icon size={17}/><span><strong>{item.label}</strong><small>{item.description}</small></span></button>; })}
    </nav>

    {tool === "function" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Type a function</h3><label>Function<input value={functionInput} onChange={event => setFunctionInput(event.target.value)} placeholder="e.g. y = 2x^2 - 3x + 1" maxLength={60}/></label><p className="maths-investigation-help">Use forms such as <code>y = 2x^2 - 3x + 1</code>, <code>y = -x + 4</code> or <code>y = 5</code>. Use <code>x^2</code> for a squared term.</p>
        {!parsed && <p className="maths-investigation-warning" role="alert">I can’t read that expression. Check the signs and use only x, x^2 and numeric coefficients.</p>}
        {parsed && <div className="maths-investigation-result"><span>Parsed coefficients</span><strong>a = {parsed.a}, b = {parsed.b}, c = {parsed.c}</strong><small>y = ax² + bx + c</small></div>}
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

    {tool === "probability" && <div className="maths-investigation-grid">
      <section className="maths-investigation-panel"><h3>Fair six-sided die</h3><p>Choose an event and inspect the favourable outcomes in the sample space.</p><label>Event<select value={event} onChange={event=>setEvent(event.target.value)}><option value="even">Roll an even number</option><option value="prime">Roll a prime number</option><option value="greater">Roll greater than 4</option><option value="atmost">Roll 3 or less</option></select></label><div className="maths-die-outcomes">{dieOutcomes.map(value=><span key={value} className={favourable.includes(value)?"favourable":""}>{value}</span>)}</div></section>
      <section className="maths-investigation-panel maths-probability-result"><span className="eyebrow">THEORETICAL PROBABILITY</span><strong>{favourable.length}/6</strong><div className="maths-probability-bar"><i style={{width:(favourable.length/6*100)+"%"}}/></div><p>P({eventLabel}) = favourable outcomes ÷ total equally likely outcomes.</p><div className="maths-investigation-result"><span>Probability</span><strong>{favourable.length/6} = {(favourable.length/6*100).toFixed(1)}%</strong><small>Favourable outcomes: {favourable.join(", ")}</small></div></section>
    </div>}
    <footer className="maths-investigation-footer">These are general mathematical exploration tools. Confirm topic coverage and notation against the learner’s registered syllabus before using them for formal exam preparation.</footer>
  </section>;
}
