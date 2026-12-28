import { strFromU8, unzipSync } from "fflate";
import { pdfjs } from "./pdfjsRuntime";
import { inspectOfficePreviewFile, MAX_OFFICE_PREVIEW_FILE_BYTES } from "./officeArchiveSafety";

const MAX_TEXT_PREVIEW_BYTES = 12 * 1024 * 1024;

export type StudyMaterialPreview =
  | { kind: "text"; text: string }
  | { kind: "slides"; slides: { number: number; title: string; body: string }[] }
  | { kind: "table"; sheetName: string; rows: string[][] }
  | { kind: "workbook"; sheets: { name: string; rows: { value: string; formula?: string }[][] }[] }
  | { kind: "unsupported"; message: string };

function xmlDocument(source: string): Document {
  const document = new DOMParser().parseFromString(source, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new Error("The document contains XML that could not be read.");
  return document;
}

function nodeText(node: Element): string {
  return Array.from(node.getElementsByTagNameNS("*", "t")).map(item => item.textContent || "").join("").trim();
}

function wordParagraphs(source: string): string[] {
  const document = xmlDocument(source);
  return Array.from(document.getElementsByTagNameNS("*", "p")).map(nodeText).filter(Boolean);
}

function readZipEntry(zip: Record<string, Uint8Array>, path: string): string {
  const entry = zip[path];
  if (!entry) throw new Error("This Office file is missing a required document part.");
  return strFromU8(entry);
}

function destroyPdfPreviewResource(resource: { destroy: () => Promise<void> } | null | undefined): void {
  if (!resource) return;
  try { void resource.destroy().catch(() => {}); }
  catch { /* Cleanup errors must not replace a readable preview or fallback message. */ }
}

function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell); cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[index + 1] === "\n") index++;
      row.push(cell); cell = "";
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
    } else cell += character;
  }
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return rows.slice(0, 100).map(values => values.slice(0, 12));
}

function pptxPreview(zip: Record<string, Uint8Array>): StudyMaterialPreview {
  const slideNames = Object.keys(zip)
    .filter(path => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
    .sort((a, b) => Number(a.match(/slide(\d+)/i)?.[1] || 0) - Number(b.match(/slide(\d+)/i)?.[1] || 0));
  if (!slideNames.length) return { kind: "unsupported", message: "No readable slides were found. Download the original PowerPoint to open it in a presentation app." };
  const slides = slideNames.slice(0, 60).map((path, index) => {
    const paragraphs = wordParagraphs(readZipEntry(zip, path));
    return { number: index + 1, title: paragraphs[0] || "Slide " + (index + 1), body: paragraphs.slice(1).join("\n") };
  });
  if (!slides.some(slide => slide.title || slide.body)) {
    return { kind: "unsupported", message: "The presentation has no extractable slide text. Download the original file to view its graphics and layout." };
  }
  return { kind: "slides", slides };
}

function xlsxPreview(zip: Record<string, Uint8Array>): StudyMaterialPreview {
  const workbookPath = "xl/workbook.xml";
  const relationsPath = "xl/_rels/workbook.xml.rels";
  if (!zip[workbookPath] || !zip[relationsPath]) {
    return { kind: "unsupported", message: "This spreadsheet is missing workbook information. Download the original XLSX file to open it in a compatible app." };
  }
  const workbook = xmlDocument(readZipEntry(zip, workbookPath));
  const relations = xmlDocument(readZipEntry(zip, relationsPath));
  const relationMap = new Map<string,string>();
  Array.from(relations.getElementsByTagNameNS("*","Relationship")).forEach(node => {
    relationMap.set(node.getAttribute("Id") || "", node.getAttribute("Target") || "");
  });
  const strings: string[] = [];
  if (zip["xl/sharedStrings.xml"]) {
    const shared = xmlDocument(readZipEntry(zip, "xl/sharedStrings.xml"));
    strings.push(...Array.from(shared.getElementsByTagNameNS("*", "si")).map(nodeText));
  }
  const sheets = Array.from(workbook.getElementsByTagNameNS("*","sheet")).slice(0,30).flatMap(sheetNode => {
    const name = sheetNode.getAttribute("name") || "Worksheet";
    const relationId = sheetNode.getAttribute("r:id") || sheetNode.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships","id") || "";
    const target = relationMap.get(relationId);
    if (!target) return [];
    const sheetPath = target.startsWith("/") ? target.slice(1) : target.startsWith("xl/") ? target : "xl/" + target;
    if (!zip[sheetPath]) return [];
    const sheet = xmlDocument(readZipEntry(zip,sheetPath));
    const rows = Array.from(sheet.getElementsByTagNameNS("*","row")).slice(0,300).map(rowNode => {
      const row: { value: string; formula?: string }[] = [];
      for (const cell of Array.from(rowNode.getElementsByTagNameNS("*","c"))) {
        const reference = cell.getAttribute("r") || "";
        const letters = reference.match(/^[A-Z]+/i)?.[0] || "";
        let column = 0;
        for (const letter of letters.toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64;
        column = Math.max(0,Math.min(30,column)) - 1;
        if(column<0) continue;
        const valueNode = cell.getElementsByTagNameNS("*","v")[0];
        const inlineNode = cell.getElementsByTagNameNS("*","t")[0];
        const formulaNode = cell.getElementsByTagNameNS("*","f")[0];
        const raw = inlineNode?.textContent || valueNode?.textContent || "";
        const value = cell.getAttribute("t")==="s" ? (strings[Number(raw)] || "") : cell.getAttribute("t")==="b" ? (raw==="1"?"TRUE":"FALSE") : raw;
        row[column] = { value, formula: formulaNode?.textContent ? "=" + formulaNode.textContent : undefined };
      }
      return row.map(cell=>cell||{value:""});
    }).filter(row=>row.some(cell=>cell.value.trim()||cell.formula));
    return [{ name, rows }];
  });
  if(!sheets.length) return { kind:"unsupported", message:"No readable worksheets were found. Download the original spreadsheet to open it in Excel or another compatible app." };
  return { kind:"workbook", sheets };
}

async function pdfPreview(file:Blob):Promise<StudyMaterialPreview> {
  let document:pdfjs.PDFDocumentProxy|null=null;
  let loadingTask:ReturnType<typeof pdfjs.getDocument>|null=null;
  let timeoutId=0;
  try {
    const bytes=await file.arrayBuffer();
    if(bytes.byteLength<8)throw new Error("This PDF file is empty or incomplete.");
    const signature=new TextDecoder("latin1").decode(new Uint8Array(bytes.slice(0,1024)));
    if(!signature.includes("%PDF-"))throw new Error("This file does not contain a valid PDF document.");
    loadingTask=pdfjs.getDocument({data:new Uint8Array(bytes.slice(0)),useSystemFonts:true,isEvalSupported:false});
    const work=async():Promise<StudyMaterialPreview>=>{
      document=await loadingTask!.promise;
      const pages:string[]=[];
      const pageLimit=Math.min(document.numPages,100);
      for(let pageNumber=1;pageNumber<=pageLimit;pageNumber++){
        const page=await document.getPage(pageNumber);
        const content=await page.getTextContent();
        const text=content.items.map(item=>"str" in item?item.str:"").join(" ").replace(/\s+/g," ").trim();
        if(text)pages.push("--- Page "+pageNumber+" ---\n"+text);
        if(pages.join("\n\n").length>=180000)break;
      }
      const extracted=pages.join("\n\n").slice(0,180000);
      if(extracted.trim().length<100)return {kind:"unsupported",message:"This PDF appears to be scanned or image-based, so readable text could not be extracted. You can still open it in the document reader; image-based pages are not converted into text for MIΛ study packs yet."};
      return {kind:"text",text:extracted};
    };
    const deadline=new Promise<never>((_,reject)=>{
      timeoutId=window.setTimeout(()=>{
        destroyPdfPreviewResource(loadingTask);
        reject(new Error("PDF text extraction exceeded the 30-second reading limit. Reopen the document or use a text-based copy."));
      },30_000);
    });
    return await Promise.race([work(),deadline]);
  } catch(reason) {
    return {kind:"unsupported",message:reason instanceof Error?reason.message:"This PDF could not be read. Download the original file to open it in a compatible app."};
  } finally {
    if(timeoutId)window.clearTimeout(timeoutId);
    if(document)destroyPdfPreviewResource(document);
    else if(loadingTask)destroyPdfPreviewResource(loadingTask);
  }
}

export function studyMaterialText(preview:StudyMaterialPreview):string {
  if(preview.kind==="text")return preview.text;
  if(preview.kind==="slides")return preview.slides.map(slide=>"Slide "+slide.number+": "+slide.title+"\n"+slide.body).join("\n\n").slice(0,180000);
  if(preview.kind==="table")return preview.rows.map(row=>row.join(" | ")).join("\n").slice(0,180000);
  if(preview.kind==="workbook")return preview.sheets.map(sheet=>"Worksheet: "+sheet.name+"\n"+sheet.rows.map(row=>row.map(cell=>cell.value+(cell.formula?" ("+cell.formula+")":"")).join(" | ")).join("\n")).join("\n\n").slice(0,180000);
  return "";
}

export async function readStudyMaterialPreview(file: Blob, fileName: string, mimeType = file.type): Promise<StudyMaterialPreview> {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { kind: "unsupported", message: "This file is empty or unavailable. Download the original again and try opening it." };
  }
  if (file.size > MAX_OFFICE_PREVIEW_FILE_BYTES) {
    return { kind: "unsupported", message: "This file is larger than the 25 MB in-app preview limit. Download the original to open it in a compatible app." };
  }
  const namedExtension = fileName.toLowerCase().match(/\.[a-z0-9]{1,8}$/)?.[0] || "";
  const mime = mimeType.split(";")[0].trim().toLowerCase();
  const mimeExtensions: Record<string, string> = {
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "text/csv": ".csv",
    "text/plain": ".txt",
    "application/rtf": ".rtf",
    "text/rtf": ".rtf",
  };
  const extension = namedExtension || mimeExtensions[mime] || "";
  if (extension === ".pdf") return await pdfPreview(file);
  if (extension === ".txt" || extension === ".rtf" || extension === ".csv") {
    if (file.size > MAX_TEXT_PREVIEW_BYTES) {
      return { kind: "unsupported", message: "This text or CSV file is larger than the 12 MB in-app text-preview limit. Download the original to open it in a compatible app." };
    }
    const source = await file.text();
    if (extension === ".csv") return { kind: "table", sheetName: "CSV", rows: parseCsv(source) };
    const text = extension === ".rtf"
      ? source.replace(/\\par[d]?/gi, "\n").replace(/\\'[0-9a-f]{2}/gi, "").replace(/\\[a-z]+-?\d* ?/gi, "").replace(/[{}]/g, "").trim()
      : source;
    return { kind: "text", text };
  }
  if (extension === ".doc") {
    return {kind:"unsupported",message:"This is a legacy Word .doc file. Study Space previews modern .docx files in-app; download this original and save a .docx copy in Word or LibreOffice to preview its layout."};
  }
  if (extension === ".xls") {
    return {kind:"unsupported",message:"This is a legacy Excel .xls file. Study Space previews modern .xlsx workbooks in-app; download this original and save an .xlsx copy in Excel or LibreOffice to preview its worksheets."};
  }
  if (extension === ".ppt") {
    return {kind:"unsupported",message:"Legacy .ppt presentations open through the Study Space presentation viewer in your library. Download the original if the presentation engine cannot display it."};
  }
  if (extension === ".pptx" || extension === ".docx" || extension === ".xlsx") {
    const kind = extension === ".docx" ? "word" : extension === ".pptx" ? "powerpoint" : "workbook";
    const inspection = await inspectOfficePreviewFile(file, kind);
    if (!inspection.ok) return { kind: "unsupported", message: inspection.message };
    try {
      const zip = unzipSync(new Uint8Array(await file.arrayBuffer()));
      if (extension === ".pptx") return pptxPreview(zip);
      if (extension === ".xlsx") return xlsxPreview(zip);
      return { kind: "text", text: wordParagraphs(readZipEntry(zip, "word/document.xml")).join("\n") };
    } catch (reason) {
      return { kind: "unsupported", message: reason instanceof Error ? reason.message : "This Office document could not be previewed. Download the original file to open it in a compatible app." };
    }
  }
  return { kind: "unsupported", message: "This file can be stored and downloaded, but this format does not have an in-app preview yet." };
}
