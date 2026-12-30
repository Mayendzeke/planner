import { Component, type ErrorInfo, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

type ErrorBoundaryProps = { children: ReactNode };
type ErrorBoundaryState = { failed: boolean };

export class StudyExamsErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Study & Exams could not render:", error, info.componentStack);
  }

  private retry = () => this.setState({ failed: false });

  render() {
    if (this.state.failed) {
      return (
        <section className="study-exams-error glass-panel" role="alert">
          <div className="study-exams-error-icon"><ShieldCheck size={24} /></div>
          <span className="eyebrow">ASSESSMENT RECOVERY</span>
          <h2>This part of Study &amp; Exams could not open.</h2>
          <p>Your wider StudySpace account is still available. Try opening this section again. Previously submitted work remains saved to your account.</p>
          <div className="study-exams-error-actions">
            <button type="button" className="primary-button" onClick={this.retry}>Try again</button>
            <button type="button" className="secondary-button" onClick={() => window.location.reload()}>Reload StudySpace</button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}
