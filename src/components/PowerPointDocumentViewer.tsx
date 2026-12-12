import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from "react";
import { ReactPptxViewer, type PptxViewerController } from "@extend-ai/react-pptx";
import { supabase } from "../lib/supabase";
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

type ReadingPosition = { storageKey: string; initialSlide: number };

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
  const [readingPosition, setReadingPosition] = useState<ReadingPosition | null>(null);

  useEffect(() => {
    let active = true;
    setReadingPosition(null);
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
      setReadingPosition({ storageKey, initialSlide: readSavedSlide(storageKey) });
    };
    void restore();
    return () => { active = false; };
  }, [resourceKey]);

  const saveSlide = (index: number) => {
    if (!readingPosition || !Number.isSafeInteger(index) || index < 0) return;
    try {
      localStorage.setItem(readingPosition.storageKey, String(index));
    } catch {
      // Reading remains available when browser storage is unavailable.
    }
  };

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
      <div className="library-powerpoint-viewer-stage">
        {!readingPosition ? (
          <div className="library-viewer-unsupported" role="status">
            <strong>Restoring your presentation…</strong>
            <p>Preparing your last-read slide.</p>
          </div>
        ) : (
          <ViewerErrorBoundary key={retryKey} onRetry={() => { setHasDegradedSlides(false); setRetryKey(value => value + 1); }}>
            <ReactPptxViewer
              source={file}
              mode="continuous"
              initialSlide={readingPosition.initialSlide}
              defaultZoom="fit-page"
              showThumbnails
              showToolbar
              onSlideChange={saveSlide}
              onWarning={(warning) => {
                if (warning.code === "degraded-rendering") setHasDegradedSlides(true);
              }}
            />
          </ViewerErrorBoundary>
        )}
      </div>
    </div>
  );
}
