import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { ReactPptxViewer } from "@extend-ai/react-pptx";
import { supabase } from "../lib/supabase";
import { inspectOfficePreviewFile } from "../lib/officeArchiveSafety";
import "@extend-ai/react-pptx/styles.css";

type ViewerErrorBoundaryProps = { children: ReactNode; onRetry: () => void };
type ViewerErrorBoundaryState = { hasError: boolean };

class ViewerErrorBoundary extends Component<ViewerErrorBoundaryProps, ViewerErrorBoundaryState> {
  state: ViewerErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ViewerErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error("StudySpace PowerPoint preview could not render this file.", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="library-viewer-unsupported" role="alert">
          <strong>This presentation could not be rendered here.</strong>
          <p>The file may contain damaged or unsupported content. Your original is still available from the Download button.</p>
          <button type="button" className="primary-button" onClick={this.props.onRetry}>Retry preview</button>
        </div>
      );
    }
    return this.props.children;
  }
}

type ReadingPosition = { resourceKey: string; storageKey: string; initialSlide: number };

function readSavedSlide(storageKey: string): number {
  try {
    const value = Number(localStorage.getItem(storageKey));
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

export default function PowerPointDocumentViewer({
  file,
  resourceKey,
}: {
  file: Blob;
  resourceKey: string;
}) {
  const [retryKey, setRetryKey] = useState(0);
  const [hasDegradedSlides, setHasDegradedSlides] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [readingPosition, setReadingPosition] = useState<ReadingPosition | null>(null);
  const [archiveState, setArchiveState] = useState<{
    resourceKey: string;
    status: "checking" | "ready" | "error";
    message?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setArchiveState({ resourceKey, status: "checking" });
    void inspectOfficePreviewFile(file, "powerpoint").then(result => {
      if (!active) return;
      setArchiveState(result.ok
        ? { resourceKey, status: "ready" }
        : { resourceKey, status: "error", message: result.message });
    }).catch(() => {
      if (active) setArchiveState({
        resourceKey,
        status: "error",
        message: "This PowerPoint file could not be checked safely. Download the original to open it in a compatible app.",
      });
    });
    setReadingPosition(null);
    setHasDegradedSlides(false);
    setWarnings([]);

    const restore = async () => {
      let learnerId = "";
      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          learnerId = data.session?.user.id || "";
        } catch {
          // A guest/offline reader still gets an isolated local position.
        }
      }
      if (!active) return;
      const storageKey = "studyspace:ppt-slide:" + (learnerId || "guest") + ":" + resourceKey;
      setReadingPosition({ resourceKey, storageKey, initialSlide: readSavedSlide(storageKey) });
    };
    void restore();
    return () => { active = false; };
  }, [resourceKey, file]);

  const saveSlide = (index: number) => {
    if (!readingPosition || readingPosition.resourceKey !== resourceKey || !Number.isSafeInteger(index) || index < 0) return;
    try {
      localStorage.setItem(readingPosition.storageKey, String(index));
    } catch {
      // Reading remains available when browser storage is unavailable.
    }
  };

  const activeReadingPosition = readingPosition?.resourceKey === resourceKey ? readingPosition : null;
  const activeArchiveState = archiveState?.resourceKey === resourceKey ? archiveState : null;

  return (
    <div className="library-powerpoint-viewer" aria-label="PowerPoint presentation viewer">
      <div className="library-preview-note">
        <span aria-hidden="true">▣</span>
        <span>Browse slides with the thumbnail rail, navigation, search and zoom tools. Some PowerPoint animations may appear as still content in a browser. Choose Landscape · Full screen for a larger reading canvas.</span>
      </div>
      {hasDegradedSlides && (
        <div className="library-powerpoint-warning" role="status">
          Some advanced effects or embedded objects may look different in a browser. The original PowerPoint remains available to download.
        </div>
      )}
      {warnings.length > 0 && (
        <details className="library-powerpoint-diagnostics">
          <summary>Presentation compatibility notes ({warnings.length})</summary>
          <ul>{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        </details>
      )}
      <div className="library-powerpoint-viewer-stage">
        {activeArchiveState?.status === "checking" ? (
          <div className="library-viewer-unsupported" role="status">
            <strong>Checking your presentation…</strong>
            <p>Confirming the file is safe to prepare for an in-browser preview.</p>
          </div>
        ) : activeArchiveState?.status === "error" ? (
          <div className="library-viewer-unsupported" role="alert">
            <strong>Presentation preview unavailable</strong>
            <p>{activeArchiveState.message}</p>
            <p>Your original PowerPoint remains available from the Download button.</p>
          </div>
        ) : !activeReadingPosition || activeArchiveState?.status !== "ready" ? (
          <div className="library-viewer-unsupported" role="status">
            <strong>Restoring your presentation…</strong>
            <p>Preparing your last-read slide.</p>
          </div>
        ) : (
          <ViewerErrorBoundary key={resourceKey + ":" + file.size + ":" + retryKey} onRetry={() => {
            setHasDegradedSlides(false);
            setWarnings([]);
            setRetryKey(value => value + 1);
          }}>
            <ReactPptxViewer
              source={file}
              mode="continuous"
              initialSlide={activeReadingPosition.initialSlide}
              defaultZoom="fit-page"
              showThumbnails
              showToolbar
              onSlideChange={saveSlide}
              onWarning={(warning) => {
                const message = String(warning.message || warning.code || "The presentation contains content that may render differently in a browser.");
                setWarnings(current => current.includes(message) ? current : [...current, message].slice(-4));
                if (warning.code === "degraded-rendering") setHasDegradedSlides(true);
              }}
            />
          </ViewerErrorBoundary>
        )}
      </div>
    </div>
  );
}
