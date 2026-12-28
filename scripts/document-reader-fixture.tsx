import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import ViewerTools from "../src/components/ViewerTools";
import PdfViewer from "../src/components/PdfViewer";
import DocxViewer from "../src/components/DocxViewer";
import PowerPointDocumentViewer from "../src/components/PowerPointDocumentViewer";
import SpreadsheetViewer from "../src/components/SpreadsheetViewer";
import { readStudyMaterialPreview } from "../src/lib/studyMaterialPreview";
import type { StudyMaterialPreview } from "../src/lib/studyMaterialPreview";

type Assets = { pdf: Blob; docx: Blob; pptx: Blob; xlsx: Blob };
type State = { assets: Assets | null; workbook: Extract<StudyMaterialPreview,{kind:"workbook"}> | null; archiveSafetyChecked: boolean; error: string };

function ReaderFixtureApp() {
  const [state,setState] = useState<State>({assets:null,workbook:null,archiveSafetyChecked:false,error:""});
  useEffect(() => {
    let active = true;
    const get = async (name: string, type: string) => {
      const response = await fetch(import.meta.env.BASE_URL + "reader-fixtures/" + name);
      if (!response.ok) throw new Error("Missing reader fixture: " + name + " (" + response.status + ")");
      return new Blob([await response.arrayBuffer()],{type});
    };
    void Promise.all([
      get("reader-smoke.pdf","application/pdf"),
      get("reader-smoke.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
      get("reader-smoke.pptx","application/vnd.openxmlformats-officedocument.presentationml.presentation"),
      get("reader-smoke.xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
      get("reader-oversized.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ]).then(async ([pdf,docx,pptx,xlsx,oversizedDocx]) => {
      const preview = await readStudyMaterialPreview(xlsx,"reader-smoke.xlsx",xlsx.type);
      const oversizedPreview = await readStudyMaterialPreview(oversizedDocx,"reader-oversized.docx",oversizedDocx.type);
      if (!active) return;
      if (preview.kind !== "workbook") throw new Error(preview.kind === "unsupported" ? preview.message : "Workbook fixture did not parse into worksheets.");
      if (oversizedPreview.kind !== "unsupported" || !oversizedPreview.message.includes("48 MB")) {
        throw new Error("An Office archive declaring 51 MB of uncompressed content was not rejected by the preflight guard.");
      }
      setState({assets:{pdf,docx,pptx,xlsx},workbook:preview,archiveSafetyChecked:true,error:""});
    }).catch(reason => {
      if (active) setState({assets:null,workbook:null,archiveSafetyChecked:false,error:reason instanceof Error ? reason.message : String(reason)});
    });
    return () => { active=false; };
  },[]);

  if (state.error) return <main data-testid="reader-fixture-error" style={{padding:24,color:"#fff"}}>{state.error}</main>;
  if (!state.assets || !state.workbook) return <main data-testid="reader-fixture-loading" style={{padding:24,color:"#fff"}}>Preparing document fixtures…</main>;

  const {pdf,docx,pptx} = state.assets;
  return <main style={{display:"grid",gap:28,padding:18,color:"#fff",fontFamily:"DM Sans,Arial,sans-serif"}}>
    <header><h1>Document reader acceptance</h1><p>Generated files used by Chromium to verify actual document rendering.</p></header>
    {state.archiveSafetyChecked && <p data-testid="office-archive-preflight">Oversized Office archive rejected before decompression.</p>}
    <section data-testid="pdf-reader" style={{height:760,minWidth:0,border:"1px solid #51617a",borderRadius:16,overflow:"hidden"}}>
      <ViewerTools kind="pdf" title="Reader smoke PDF" resumeKey="reader-smoke-pdf">
        <PdfViewer file={pdf} fileName="reader-smoke.pdf" resourceKey="reader-smoke-pdf"/>
      </ViewerTools>
    </section>
    <section data-testid="word-reader" style={{height:760,minWidth:0,border:"1px solid #51617a",borderRadius:16,overflow:"hidden"}}>
      <ViewerTools kind="word" title="Reader smoke Word" resumeKey="reader-smoke-docx">
        <DocxViewer file={docx}/>
      </ViewerTools>
    </section>
    <section data-testid="powerpoint-reader" style={{height:760,minWidth:0,border:"1px solid #51617a",borderRadius:16,overflow:"hidden"}}>
      <ViewerTools kind="powerpoint" title="Reader smoke presentation" resumeKey="reader-smoke-pptx">
        <PowerPointDocumentViewer file={pptx} resourceKey="reader-smoke-pptx"/>
      </ViewerTools>
    </section>
    <section data-testid="workbook-reader" style={{height:660,minWidth:0,border:"1px solid #51617a",borderRadius:16,overflow:"hidden"}}>
      <ViewerTools kind="workbook" title="Reader smoke workbook" resumeKey="reader-smoke-xlsx">
        <SpreadsheetViewer sheets={state.workbook.sheets}/>
      </ViewerTools>
    </section>
  </main>;
}

createRoot(document.getElementById("reader-fixture-root")!).render(<ReaderFixtureApp/>);
