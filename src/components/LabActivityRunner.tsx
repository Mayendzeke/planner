import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Lightbulb, RotateCcw, MessageCircle, UserRound } from "lucide-react";
import type { LabActivity, LabAttempt } from "../types/labLearning";
import { getLabHintState, revealNextLabHint } from "../lib/labActivity";
import { listPendingLabActivityAttempts, saveLabActivityAttempt, setLabActivityAttemptSyncStatus } from "../lib/labActivityPersistence";
import { syncLabActivityAttempt } from "../lib/labActivitySync";
import "./LabActivityRunner.css";

type AssessmentType = "personal_practice" | "assigned_practical";

type Props = {
  activity: LabActivity;
  studentId: string;
  assessmentType?: AssessmentType;
  assignmentId?: string;
  onAskMia?: (activity: LabActivity, answer: string) => void;
  onAskTutor?: (activity: LabActivity, answer: string) => void;
  onComplete?: (attempt: LabAttempt) => void;
};

function normalise(value: unknown) {
  return String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

function checkAnswer(activity: LabActivity, answer: string): boolean | null {
  if (activity.expectedAnswer === undefined) return null;
  const accepted = [
    ...(Array.isArray(activity.expectedAnswer) ? activity.expectedAnswer : [activity.expectedAnswer]),
    ...(activity.acceptedAnswers ?? []),
  ].map(normalise).filter(Boolean);
  return accepted.includes(normalise(answer));
}

export default function LabActivityRunner({
  activity, studentId, assessmentType = "personal_practice", assignmentId,
  onAskMia, onAskTutor, onComplete,
}: Props) {
  const [attemptId, setAttemptId] = useState(() => crypto.randomUUID());
  const [createdAt, setCreatedAt] = useState(() => new Date().toISOString());
  const [answer, setAnswer] = useState("");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const hintState = getLabHintState(activity.hints, hintsUsed);

  useEffect(() => {
    let alive = true;
    let syncing = false;
    const syncPending = async () => {
      if (!alive || syncing || !navigator.onLine || document.visibilityState === "hidden") return;
      syncing = true;
      try {
        const pending = await listPendingLabActivityAttempts(studentId);
        for (const record of pending) {
          if (!alive || !navigator.onLine) break;
          const snapshot = record.answer as { attempt?: LabAttempt; activity?: LabActivity };
          if (!snapshot?.attempt || !snapshot.activity || snapshot.attempt.studentId !== studentId) continue;
          await setLabActivityAttemptSyncStatus(studentId, record.id, "syncing", record.answer);
          const synced = await syncLabActivityAttempt(snapshot.activity, snapshot.attempt);
          await setLabActivityAttemptSyncStatus(studentId, record.id, synced ? "synced" : "error", record.answer);
        }
      } catch {
        // Pending records remain local and are retried on reconnect, tab return or timer.
      } finally {
        syncing = false;
      }
    };
    const onOnline = () => { void syncPending(); };
    const onVisible = () => { if (document.visibilityState === "visible") void syncPending(); };
    void syncPending();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    const retryTimer = window.setInterval(() => { void syncPending(); }, 30000);
    return () => {
      alive = false;
      window.clearInterval(retryTimer);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [studentId]);

  async function persist(nextAnswer: string, nextHints: number, status: LabAttempt["status"], result: boolean | null) {
    const attempt: LabAttempt = {
      id: attemptId,
      activityId: activity.id,
      studentId,
      answer: nextAnswer,
      correct: result,
      hintsUsed: nextHints,
      createdAt,
      ...(status === "submitted" ? { submittedAt: new Date().toISOString() } : {}),
      status,
      syncStatus: "local",
      assessmentType,
      ...(assignmentId ? { assignmentId } : {}),
    };
    setSaving(true);
    const queued = saveQueueRef.current.catch(() => undefined).then(() => saveLabActivityAttempt({
      id: attempt.id,
      activityId: attempt.activityId,
      studentId,
      answer: { attempt, activity },
      correct: attempt.correct,
      hintsUsed: attempt.hintsUsed,
      createdAt: attempt.createdAt,
      status: attempt.status,
      syncStatus: "local",
      assessmentType,
      ...(assignmentId ? { assignmentId } : {}),
    }));
    saveQueueRef.current = queued;
    try {
      await queued;
      if (navigator.onLine) {
        await setLabActivityAttemptSyncStatus(studentId, attempt.id, "syncing", { attempt, activity }).catch(() => undefined);
        const synced = await syncLabActivityAttempt(activity, attempt);
        await setLabActivityAttemptSyncStatus(studentId, attempt.id, synced ? "synced" : "error", { attempt, activity }).catch(() => undefined);
      }
    } catch {
      setFeedback("This attempt could not be saved to offline storage. Keep this page open and try again.");
    } finally {
      setSaving(false);
    }
    return attempt;
  }

  async function revealHint() {
    if (submitted || !hintState.canRevealNext) return;
    const next = revealNextLabHint(activity.hints, hintsUsed);
    setHintsUsed(next.revealedCount);
  }

  // Debounced autosave prevents a database write for every keystroke while
  // still retaining work promptly during a practical or practice session.
  useEffect(() => {
    if (submitted || (!answer.trim() && hintsUsed === 0)) return;
    const timer = window.setTimeout(() => {
      void persist(answer, hintsUsed, "in_progress", null);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [answer, hintsUsed, submitted, attemptId, createdAt, studentId, activity.id, assessmentType, assignmentId]);

  async function submit() {
    if (!answer.trim() || submitted) return;
    const result = checkAnswer(activity, answer);
    setCorrect(result);
    setSubmitted(true);
    setFeedback(result === true
      ? "Correct. " + (activity.explanation || "You have met the objective.")
      : result === false
        ? "Not quite. Review the explanation and try another attempt."
        : "Your response has been saved for tutor review. This open-ended activity is not auto-marked.");
    const attempt = await persist(answer, hintsUsed, "submitted", result);
    onComplete?.(attempt);
  }

  function retake() {
    setAttemptId(crypto.randomUUID());
    setCreatedAt(new Date().toISOString());
    setAnswer("");
    setHintsUsed(0);
    setSubmitted(false);
    setCorrect(null);
    setFeedback("");
  }

  return (
    <section className="lab-activity-runner" aria-labelledby="lab-activity-title">
      <header className="lab-activity-heading">
        <span className="lab-activity-level">{activity.level.toUpperCase()} · {activity.subject}</span>
        <h3 id="lab-activity-title">{activity.title}</h3>
        <p>{activity.objective}</p>
      </header>

      <div className="lab-activity-instructions">
        <strong>Instructions</strong>
        <p>{activity.instructions}</p>
        <h4>{activity.prompt}</h4>
      </div>

      {activity.safetyNotes?.length ? (
        <aside className="lab-activity-safety" aria-label="Safety notes">
          <strong>Safety first</strong>
          <ul>{activity.safetyNotes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        </aside>
      ) : null}

      <label className="lab-activity-answer">
        <span>Your response</span>
        <textarea
          value={answer}
          onChange={event => {
            if (submitted) return;
            const next = event.target.value;
            setAnswer(next);
          }}
          rows={4}
          disabled={submitted}
          placeholder="Work through the task and enter your response…"
        />
      </label>

      <div className="lab-activity-hints">
        <div className="lab-activity-hints-title"><Lightbulb size={17}/><strong>Hints</strong><span>{hintState.revealedCount}/{hintState.total} revealed</span></div>
        {hintState.revealedCount > 0 ? (
          <ol>{activity.hints.slice(0, hintState.revealedCount).map((hint, index) => <li key={index}>{hint}</li>)}</ol>
        ) : <p>Try the activity first. Reveal one hint at a time if you get stuck.</p>}
        <button type="button" onClick={() => void revealHint()} disabled={!hintState.canRevealNext || submitted}>
          <Lightbulb size={15}/> {hintState.canRevealNext ? "Reveal next hint" : "No more hints"}
        </button>
      </div>

      {feedback ? <p className={correct === true ? "lab-activity-feedback is-correct" : correct === false ? "lab-activity-feedback is-incorrect" : "lab-activity-feedback"} role="status">{feedback}</p> : null}

      <footer className="lab-activity-actions">
        {!submitted ? (
          <button type="button" className="lab-activity-primary" onClick={() => void submit()} disabled={!answer.trim() || saving}>
            <CheckCircle2 size={16}/> Check and save
          </button>
        ) : (
          <button type="button" className="lab-activity-primary" onClick={retake}>
            <RotateCcw size={16}/> Try again
          </button>
        )}
        {onAskMia ? <button type="button" onClick={() => onAskMia(activity, answer)} disabled={!answer.trim()}><MessageCircle size={16}/> Ask MIΛ</button> : null}
        {onAskTutor ? <button type="button" onClick={() => onAskTutor(activity, answer)} disabled={!answer.trim()}><UserRound size={16}/> Ask my tutor</button> : null}
        <span aria-live="polite">{saving ? "Saving…" : "Saved offline-first"}</span>
      </footer>
    </section>
  );
}
