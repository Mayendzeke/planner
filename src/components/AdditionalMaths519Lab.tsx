import { useMemo, useState } from "react";
import LabActivityRunner from "./LabActivityRunner";
import type { LabActivity } from "../types/labLearning";
import "./AdditionalMaths519Lab.css";

const activities: LabActivity[] = [
  {
    id: "jc519-trigonometry-elevation-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Use right-angled trigonometric ratios to calculate an unknown height.",
    title: "Trigonometry: angle of elevation", instructions: "A learner stands 12 m from the base of a vertical pole. The angle of elevation to its top is 35°. Treat this as an illustrative classroom problem and round to 2 decimal places.",
    prompt: "Calculate the height of the pole in metres. Enter the number only.",
    hints: ["Sketch the right-angled triangle and identify the opposite and adjacent sides.", "Use tan(θ) = opposite ÷ adjacent.", "Calculate 12 × tan(35°)."],
    expectedAnswer: "8.40", acceptedAnswers: ["8.4", "8.401"], explanation: "tan(35°) = height ÷ 12, so height = 12 × tan(35°) ≈ 8.40 m."
  },
  {
    id: "jc519-vectors-magnitude-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Find the magnitude of a two-dimensional vector.",
    title: "Vectors: magnitude", instructions: "For vector v = (6, 8), use the standard magnitude formula.",
    prompt: "Find |v|. Enter a whole number.",
    hints: ["Square each component.", "Add the squares.", "Take the positive square root of 36 + 64."],
    expectedAnswer: "10", explanation: "|v| = √(6² + 8²) = √100 = 10."
  },
  {
    id: "jc519-algebra-factorise-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Factorise a quadratic expression by taking out a common factor and splitting the middle term.",
    title: "Algebra: factorising", instructions: "Factorise x² + 7x + 12 into two linear factors.",
    prompt: "Enter the factors in the form (x+a)(x+b).",
    hints: ["Find two numbers whose product is 12.", "The same two numbers must add to 7.", "Check 3 × 4 = 12 and 3 + 4 = 7."],
    expectedAnswer: "(x+3)(x+4)", acceptedAnswers: ["(x+4)(x+3)", "x+3 times x+4"], explanation: "The required numbers are 3 and 4, giving (x + 3)(x + 4)."
  },
  {
    id: "jc519-functions-range-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Evaluate a quadratic function for a given input.",
    title: "Functions: evaluate", instructions: "Let f(x) = x² − 2x + 3.",
    prompt: "Calculate f(4). Enter a whole number.",
    hints: ["Substitute 4 for every x.", "Calculate 4² − 2(4) + 3.", "Evaluate 16 − 8 + 3."],
    expectedAnswer: "11", explanation: "f(4) = 16 − 8 + 3 = 11."
  },
  {
    id: "jc519-quadratic-equation-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Solve a quadratic equation by factorisation.",
    title: "Equations: quadratic roots", instructions: "Solve x² − 5x + 6 = 0 by factorising.",
    prompt: "Enter the two roots separated by a comma, for example 1, 2.",
    hints: ["Find two numbers with product 6 and sum −5.", "The factors are (x − 2)(x − 3).", "Set each factor equal to zero."],
    expectedAnswer: ["2, 3", "3, 2"], explanation: "(x − 2)(x − 3) = 0, so x = 2 or x = 3."
  },
  {
    id: "jc519-matrices-product-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Multiply a 2 × 2 matrix by a 2 × 2 matrix.",
    title: "Matrices: product entry", instructions: "A = [[1, 2], [0, 1]] and B = [[3, 1], [2, 4]].",
    prompt: "Find the top-left entry of AB.",
    hints: ["Use row 1 of A and column 1 of B.", "Multiply corresponding entries, then add.", "Calculate (1 × 3) + (2 × 2)."],
    expectedAnswer: "7", explanation: "The top-left entry is 1×3 + 2×2 = 7."
  },
  {
    id: "jc519-statistics-median-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Find the median from an ordered data set.",
    title: "Statistics: median", instructions: "The ordered data set is 3, 5, 6, 8, 11, 13, 17.",
    prompt: "Find the median.",
    hints: ["There are seven values.", "For an odd number of values, select the middle value.", "Count three values from either end."],
    expectedAnswer: "8", explanation: "The fourth of seven ordered values is 8."
  },
  {
    id: "jc519-probability-combined-2027", subject: "Additional Mathematics 519", level: "jc",
    syllabusCode: "519", syllabusYear: "2027", objective: "Calculate the probability of two independent events both occurring.",
    title: "Probability: combined events", instructions: "A fair coin is tossed and a fair six-sided die is rolled. The events are independent.",
    prompt: "Find the probability of getting a head and a 4. Enter a simplified fraction.",
    hints: ["P(head) = 1/2.", "P(4) = 1/6.", "For independent events, multiply the probabilities."],
    expectedAnswer: "1/12", explanation: "P(head and 4) = 1/2 × 1/6 = 1/12."
  }
];

export default function AdditionalMaths519Lab({ studentId }: { studentId: string }) {
  const [selectedId, setSelectedId] = useState(activities[0].id);
  const selected = useMemo(() => activities.find(item => item.id === selectedId) ?? activities[0], [selectedId]);
  return (
    <section className="jc519-lab" aria-labelledby="jc519-title">
      <header className="jc519-heading">
        <span>JUNIOR CERTIFICATE · SYLLABUS CODE 519 · 2027</span>
        <h2 id="jc519-title">Additional Mathematics practice</h2>
        <p>Eight guided practice activities across the topic areas in the supplied 519 outline. Each attempt is formative, saved to the learner’s private offline-first Lab history, and separate from official marks.</p>
      </header>
      <div className="jc519-disclosure" role="note">
        This is a starter practice set mapped to the topic outline provided for this project, not a claim of complete or independently verified ECESWA syllabus coverage. Confirm the current official syllabus before using it as an examination checklist.
      </div>
      <label className="jc519-select">
        <span>Choose a practice activity</span>
        <select value={selectedId} onChange={event => setSelectedId(event.target.value)}>
          {activities.map(activity => <option key={activity.id} value={activity.id}>{activity.title}</option>)}
        </select>
      </label>
      <LabActivityRunner key={selected.id} activity={selected} studentId={studentId} assessmentType="personal_practice" />
      <p className="jc519-count">Practice set: {activities.length} activities · Retakes allowed · Open work can be reviewed by a tutor when an activity has no automatic answer.</p>
    </section>
  );
}
