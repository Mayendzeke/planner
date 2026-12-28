import { useEffect, useRef, useState } from "react";
import { renderAsync } from "docx-preview";
import { inspectOfficePreviewFile } from "../lib/officeArchiveSafety";

type PreviewStatus = "loading" | "ready" | "error";

export default function DocxViewer({ file }: { file: Blob }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<PreviewStatus>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    let timeoutId = 0;
    const host = hostRef.current;
    if (!host) return;

    // Each attempt renders into its own mount node. If a previous DOCX render
    // completes after a file change or timeout, it can only mutate its detached
    // node; it cannot append old pages into the current document preview.
    const renderHost = document.createElement("div");
    renderHost.className = "studyspace-docx-render-generation";
    host.replaceChildren(renderHost);
    setStatus("loading");
    setErrorMessage("");

    timeoutId = window.setTimeout(() => {
      if (!active) return;
      active = false;
      renderHost.remove();
      setStatus("error");
      setErrorMessage("Word preview took too long to finish. Retry the preview or download the original DOCX.");
    }, 30_000);

    void inspectOfficePreviewFile(file, "word").then(inspection => {
      if (!active) return null;
      if (!inspection.ok) throw new Error(inspection.message);
      return renderAsync(file, renderHost, undefined, {
        className: "studyspace-docx",
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderEndnotes: true,
      });
    }).then(() => {
      if (!active) {
        renderHost.remove();
        return;
      }
      window.clearTimeout(timeoutId);
      timeoutId = 0;
      if (!renderHost.childElementCount) {
        throw new Error("The Word document did not contain a renderable document body.");
      }
      setStatus("ready");
    }).catch((reason: unknown) => {
      if (!active) return;
      if (timeoutId) window.clearTimeout(timeoutId);
      timeoutId = 0;
      console.error("StudySpace Word preview failed.", {
        fileSize: file.size,
        detail: reason instanceof Error ? reason.message : String(reason),
      });
      renderHost.remove();
      setErrorMessage(reason instanceof Error
        ? reason.message
        : "This Word file could not be rendered. Retry the preview or download the original DOCX to open it in a compatible app.");
      setStatus("error");
    });

    return () => {
      active = false;
      if (timeoutId) window.clearTimeout(timeoutId);
      renderHost.remove();
    };
  }, [file, retryKey]);

  return <section className="studyspace-docx-viewer" aria-label="Word document viewer">
    {status === "loading" && <div className="studyspace-docx-status" role="status">Preparing the Word document…</div>}
    {status === "error" && <div className="studyspace-docx-status" role="alert">
      <strong>Word preview unavailable</strong>
      <span>{errorMessage || "This DOCX could not be rendered."}</span>
      <button type="button" className="primary-button" onClick={() => setRetryKey(value => value + 1)}>Retry preview</button>
    </div>}
    <div ref={hostRef} className="studyspace-docx-pages"/>
    {status === "ready" && <p className="studyspace-docx-note">Word layout preview · Review page breaks, tables and embedded images in the original file when exact pagination is critical.</p>}
  </section>;
}
