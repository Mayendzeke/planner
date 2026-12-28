import { mkdir, writeFile } from "node:fs/promises";
import { zipSync, strToU8 } from "fflate";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import PptxGenJS from "pptxgenjs";

const output = "public/reader-fixtures";
await mkdir(output, { recursive: true });

function makeDeclaredOversizedOfficeArchive() {
  const names = ["word/document.xml", "word/styles.xml", "word/numbering.xml"];
  const compressedPartSize = 120_000;
  const uncompressedPartSize = 17 * 1024 * 1024;
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const name of names) {
    const nameBytes = encoder.encode(name);
    const local = new Uint8Array(30 + nameBytes.length + compressedPartSize);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(8, 8, true);
    localView.setUint32(18, compressedPartSize, true);
    localView.setUint32(22, uncompressedPartSize, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    // This payload is intentionally not a valid deflate stream. The browser
    // must reject the declared expansion before it reaches a decompressor.
    localParts.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(10, 8, true);
    centralView.setUint32(20, compressedPartSize, true);
    centralView.setUint32(24, uncompressedPartSize, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, localOffset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    localOffset += local.length;
  }

  const directorySize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const directoryOffset = localOffset;
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, names.length, true);
  endView.setUint16(10, names.length, true);
  endView.setUint32(12, directorySize, true);
  endView.setUint32(16, directoryOffset, true);
  return new Blob([...localParts, ...centralParts, end], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.HelveticaBold);
const first = pdf.addPage([612, 792]);
first.drawRectangle({ x: 36, y: 36, width: 540, height: 720, color: rgb(.96,.95,.92) });
first.drawRectangle({ x: 36, y: 650, width: 540, height: 106, color: rgb(.08,.18,.29) });
first.drawText("STUDY SPACE PDF TEST", { x: 60, y: 696, size: 25, font, color: rgb(1,1,1) });
first.drawText("Page one — text, shapes and colour should all render.", { x: 60, y: 590, size: 15, font });
first.drawRectangle({ x: 60, y: 470, width: 170, height: 74, color: rgb(.43,.33,.82) });
first.drawText("VISIBLE VECTOR", { x: 75, y: 500, size: 13, font, color: rgb(1,1,1) });
const second = pdf.addPage([612, 792]);
second.drawRectangle({ x: 36, y: 36, width: 540, height: 720, color: rgb(.92,.96,.95) });
second.drawText("SECOND PDF PAGE", { x: 60, y: 700, size: 26, font, color: rgb(.08,.18,.29) });
second.drawText("Reader navigation must reach this page and repaint its canvas.", { x: 60, y: 650, size: 14, font });
second.drawCircle({ x: 140, y: 430, size: 68, color: rgb(.18,.58,.45) });
await writeFile(output + "/reader-smoke.pdf", await pdf.save());

const xml = value => strToU8(value);
const docx = zipSync({
  "[Content_Types].xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`),
  "_rels/.rels": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
  "word/_rels/document.xml.rels": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
  "word/styles.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:rPr><w:sz w:val="24"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style></w:styles>`),
  "word/document.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t>STUDY SPACE WORD TEST</w:t></w:r></w:p><w:p><w:r><w:t>First page of a generated Word document. This text must remain readable in the reader.</w:t></w:r></w:p><w:p><w:r><w:t>Tables and page breaks are included in this acceptance fixture.</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="6" w:color="777777"/><w:left w:val="single" w:sz="6" w:color="777777"/><w:bottom w:val="single" w:sz="6" w:color="777777"/><w:right w:val="single" w:sz="6" w:color="777777"/><w:insideH w:val="single" w:sz="4" w:color="AAAAAA"/><w:insideV w:val="single" w:sz="4" w:color="AAAAAA"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="3000"/><w:gridCol w:w="5000"/></w:tblGrid><w:tr><w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Format</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Expected</w:t></w:r></w:p></w:tc></w:tr><w:tr><w:tc><w:p><w:r><w:t>DOCX</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Two pages</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p><w:r><w:br w:type="page"/></w:r></w:p><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>SECOND WORD PAGE</w:t></w:r></w:p><w:p><w:r><w:t>The second page proves pagination and scrolling work after the first render.</w:t></w:r></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>`)
});
await writeFile(output + "/reader-smoke.docx", docx);

const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Study Space reader acceptance";
pptx.subject = "Generated browser reader fixture";
pptx.title = "Study Space PowerPoint test";
const ppt1 = pptx.addSlide();
ppt1.background = { color: "F4F0EC" };
ppt1.addText("STUDY SPACE POWERPOINT TEST", { x: 0.65, y: 0.8, w: 9, h: 0.8, fontSize: 26, bold: true, color: "0A1931" });
ppt1.addText("The first slide must render its text and shapes in the presentation reader.", { x: 0.65, y: 2, w: 10, h: 0.6, fontSize: 17, color: "34445D" });
ppt1.addShape(pptx.ShapeType.rect, { x: 0.8, y: 3, w: 2.8, h: 1.15, fill: { color: "927DF5" }, line: { color: "927DF5" } });
ppt1.addText("VISIBLE SHAPE", { x: 1, y: 3.4, w: 2.4, h: 0.3, color: "FFFFFF", bold: true, fontSize: 15 });
const ppt2 = pptx.addSlide();
ppt2.background = { color: "E9F4EF" };
ppt2.addText("SECOND POWERPOINT SLIDE", { x: 0.7, y: 0.8, w: 10, h: 0.8, fontSize: 28, bold: true, color: "0A1931" });
ppt2.addText("Slide navigation and slide-change callbacks must continue to work.", { x: 0.7, y: 2, w: 10.5, h: 0.65, fontSize: 17, color: "34445D" });
await pptx.writeFile({ fileName: output + "/reader-smoke.pptx" });

const xlsx = zipSync({
  "[Content_Types].xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`),
  "_rels/.rels": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
  "xl/workbook.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Results" sheetId="1" r:id="rId1"/><sheet name="Revision" sheetId="2" r:id="rId2"/></sheets></workbook>`),
  "xl/_rels/workbook.xml.rels": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`),
  "xl/sharedStrings.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="6" uniqueCount="6"><si><t>Measure</t></si><si><t>Target</t></si><si><t>Result</t></si><si><t>PDF pages</t></si><si><t>Slides</t></si><si><t>Word pages</t></si></sst>`),
  "xl/worksheets/sheet1.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>2</v></c><c r="C2"><v>2</v></c></row><row r="3"><c r="A3" t="s"><v>4</v></c><c r="B3"><v>2</v></c><c r="C3"><v>2</v></c></row><row r="4"><c r="A4" t="s"><v>5</v></c><c r="B4"><f>SUM(B2:B3)</f><v>4</v></c><c r="C4"><v>4</v></c></row></sheetData></worksheet>`),
  "xl/worksheets/sheet2.xml": xml(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>SECOND WORKSHEET</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Workbook navigation test passed</t></is></c></row></sheetData></worksheet>`)
});
await writeFile(output + "/reader-smoke.xlsx", xlsx);

const oversizedOfficeArchive = makeDeclaredOversizedOfficeArchive();
await writeFile(output + "/reader-oversized.docx", new Uint8Array(await oversizedOfficeArchive.arrayBuffer()));
console.log("Generated PDF, DOCX, PPTX, XLSX and guarded Office archive fixtures in " + output);
