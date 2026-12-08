import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Check, Copy, RefreshCw } from "lucide-react";
import "../student-app-error.css";

type State = {
  error: Error | null;
  componentStack: string;
  copied: boolean;
  copyUnavailable: boolean;
};

/**
 * Last-resort protection for the full Student app. A rejected lazy import or
 * a render-time exception should show a recoverable screen instead of leaving
 * the learner with a blank page after authentication.
 */
export default class StudentAppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, componentStack: "", copied: false, copyUnavailable: false };

  static getDerivedStateFromError(error: Error): State {
    return { error, componentStack: "", copied: false, copyUnavailable: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Keep the stack and React component trace in the browser console for support.
    // Do not send session tokens, profile data or other learner information anywhere.
    this.setState({ componentStack: info.componentStack || "" });
    console.error("[Study Space Student] The workspace could not render.", error, info.componentStack);
  }

  private copyDiagnostics = async () => {
    const error = this.state.error;
    const componentStack = this.state.componentStack;
    if (!error) return;
    const details = [
      "Study Space Student — workspace render error",
      error.name + ": " + (error.message || "No error message supplied."),
      componentStack ? "Component trace:\n" + componentStack : "",
      "Path: " + window.location.origin + window.location.pathname,
    ].join("\n");

    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(details);
      this.setState({ copied: true, copyUnavailable: false });
    } catch {
      this.setState({ copied: false, copyUnavailable: true });
    }
  };

  render() {
    const { error, componentStack, copied, copyUnavailable } = this.state;
    if (!error) return this.props.children;

    return (
      <main className="terms-gate-shell student-app-error-shell" role="alert" aria-live="assertive">
        <section className="terms-gate-card student-app-error-card" aria-labelledby="student-app-error-title">
          <div className="terms-gate-brand">
            <img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space" />
            <strong>studyspace<span>.</span></strong>
          </div>
          <div className="student-app-error-mark" aria-hidden="true"><AlertTriangle size={23} /></div>
          <span className="eyebrow">WORKSPACE RECOVERY</span>
          <h1 id="student-app-error-title">Your learning space could not open.</h1>
          <p>
            Your sign-in may already be complete. This is a workspace display error, not a request to create another account.
            Reload Study Space to try opening your saved learning space again.
          </p>
          <div className="student-app-error-actions">
            <button type="button" className="primary-button" onClick={() => window.location.reload()}>
              <RefreshCw size={16} /> Reload Study Space
            </button>
            <button type="button" className="secondary-button" onClick={() => void this.copyDiagnostics()}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Diagnostic copied" : "Copy diagnostic"}
            </button>
          </div>
          <details className="student-app-error-details">
            <summary>Technical details for support</summary>
            <pre>{error.name}: {error.message || "No error message supplied."}{componentStack ? "\n\n" + componentStack : ""}</pre>
            {copyUnavailable && <p role="status">Automatic copying is unavailable. Select and copy the technical details above.</p>}
          </details>
          <p className="student-app-error-footnote">Your Study Space account and cloud records are not deleted by this display error.</p>
        </section>
      </main>
    );
  }
}
