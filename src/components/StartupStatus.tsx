import { AlertCircle, LoaderCircle, RefreshCw } from "lucide-react";
import "../startup-status.css";

type Props = {
  theme?: "dark" | "light";
  message: string;
  detail?: string;
  actionLabel?: string;
  onAction?: () => void;
  busy?: boolean;
};

/** A compact, non-splash loading state used after the single branded intro. */
export default function StartupStatus({ theme = "dark", message, detail, actionLabel, onAction, busy = true }: Props) {
  return (
    <main className="student-startup-status" data-theme={theme} role="status" aria-live="polite" aria-busy={busy}>
      <section className="student-startup-status-card glass-panel">
        <span className={"student-startup-status-indicator" + (busy ? "" : " is-error")} aria-hidden="true">
          {busy ? <LoaderCircle size={25} strokeWidth={2.1} /> : <AlertCircle size={25} strokeWidth={2.1} />}
        </span>
        <p className="eyebrow">STUDY SPACE · SECURE STARTUP</p>
        <h1>{message}</h1>
        {detail && <p className="student-startup-status-detail">{detail}</p>}
        {busy && <div className="student-startup-status-track" aria-hidden="true"><span /></div>}
        {actionLabel && onAction && (
          <button type="button" className="secondary-button student-startup-status-action" onClick={onAction}>
            <RefreshCw size={15} /> {actionLabel}
          </button>
        )}
      </section>
    </main>
  );
}
