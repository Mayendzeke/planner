import { createElement, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function inlineParts(value: string): ReactNode[] {
  const token = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\x60([^\x60]+)\x60|\*\*([^*]+)\*\*|__([^_]+)__|~~([^~]+)~~|\*([^*]+)\*|_([^_]+)_/g;
  const output: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = token.exec(value)) !== null) {
    if (match.index > last) output.push(value.slice(last, match.index));
    const id = key++;
    if (match[1] && match[2]) {
      let safeUrl = "";
      try {
        const parsed = new URL(match[2]);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") safeUrl = parsed.href;
      } catch { /* Invalid Markdown links are displayed as text. */ }
      output.push(safeUrl
        ? createElement("a", { key: id, href: safeUrl, target: "_blank", rel: "noopener noreferrer" }, match[1])
        : match[0]);
    } else if (match[3] !== undefined) {
      output.push(createElement("code", { key: id, className: "mia-inline-code" }, match[3]));
    } else if (match[4] !== undefined || match[5] !== undefined) {
      output.push(createElement("strong", { key: id }, match[4] ?? match[5]));
    } else if (match[6] !== undefined) {
      output.push(createElement("del", { key: id }, match[6]));
    } else if (match[7] !== undefined || match[8] !== undefined) {
      output.push(createElement("em", { key: id }, match[7] ?? match[8]));
    }
    last = token.lastIndex;
  }
  if (last < value.length) output.push(value.slice(last));
  return output;
}

function isUnorderedList(line: string): boolean {
  return /^\s*[-*+]\s+/.test(line);
}
function isOrderedList(line: string): boolean {
  return /^\s*\d+[.)]\s+/.test(line);
}
function isHeading(line: string): boolean {
  return /^#{1,4}\s+/.test(line);
}
function isRule(line: string): boolean {
  return /^\s*(?:---+|___+|\*\s*\*\s*\*+)\s*$/.test(line);
}
function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}
function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  return /^\x60\x60\x60/.test(line) || isHeading(line) || /^>\s?/.test(line)
    || isUnorderedList(line) || isOrderedList(line) || isRule(line)
    || (line.includes("|") && isTableSeparator(lines[index + 1] ?? ""));
}
function tableCells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
}

function MiaCodeBlock({ code, language }: { code: string; language: string }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  async function copyCode() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
      window.setTimeout(() => setCopyState(current => current === "copied" ? "idle" : current), 1600);
    } catch {
      setCopyState("failed");
      window.setTimeout(() => setCopyState(current => current === "failed" ? "idle" : current), 2200);
    }
  }

  return createElement("div", { className: "mia-code-block" },
    createElement("div", { className: "mia-code-toolbar" },
      createElement("span", null, language || "Code"),
      createElement("button", {
        type: "button",
        onClick: () => void copyCode(),
        "aria-label": copyState === "copied" ? "Code copied" : "Copy code",
        title: copyState === "failed" ? "Copy unavailable" : "Copy code",
      }, copyState === "copied" ? createElement(Check, { size: 14 }) : createElement(Copy, { size: 14 }),
      copyState === "copied" ? "Copied" : copyState === "failed" ? "Unavailable" : "Copy")
    ),
    createElement("pre", null, createElement("code", null, code))
  );
}

function MiaMessageContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;
  let key = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const fence = line.match(/^\x60\x60\x60\s*([\w.+-]*)\s*$/);
    if (fence) {
      const language = fence[1] || "";
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !/^\x60\x60\x60\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      blocks.push(createElement(MiaCodeBlock, { key: key++, code: code.join("\n"), language }));
      continue;
    }

    if (isHeading(line)) {
      const heading = line.match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const level = heading[1].length;
        blocks.push(createElement("h" + level, { key: key++, className: "mia-md-heading" }, ...inlineParts(heading[2])));
      }
      index += 1;
      continue;
    }

    if (isRule(line)) {
      blocks.push(createElement("hr", { key: key++, className: "mia-md-rule" }));
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index])) quote.push(lines[index++].replace(/^>\s?/, ""));
      blocks.push(createElement("blockquote", { key: key++, className: "mia-md-quote" },
        createElement("p", null, ...inlineParts(quote.join(" ")))));
      continue;
    }

    if (line.includes("|") && isTableSeparator(lines[index + 1] ?? "")) {
      const headers = tableCells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) rows.push(tableCells(lines[index++]));
      const headerRow = createElement("tr", null, ...headers.map((cell, cellIndex) =>
        createElement("th", { key: cellIndex }, ...inlineParts(cell))));
      const bodyRows = rows.map((row, rowIndex) => createElement("tr", { key: rowIndex },
        ...headers.map((_, cellIndex) => createElement("td", { key: cellIndex }, ...inlineParts(row[cellIndex] ?? "")))));
      const table = createElement("table", { className: "mia-md-table" },
        createElement("thead", null, headerRow),
        createElement("tbody", null, ...bodyRows));
      blocks.push(createElement("div", { key: key++, className: "mia-md-table-wrap" }, table));
      continue;
    }

    if (isUnorderedList(line) || isOrderedList(line)) {
      const ordered = isOrderedList(line);
      const items: ReactNode[] = [];
      while (index < lines.length && (ordered ? isOrderedList(lines[index]) : isUnorderedList(lines[index]))) {
        const item = lines[index++].replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/, "");
        items.push(createElement("li", { key: items.length }, ...inlineParts(item)));
      }
      blocks.push(createElement(ordered ? "ol" : "ul", { key: key++, className: "mia-md-list" }, ...items));
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines, index)) paragraph.push(lines[index++].trim());
    blocks.push(createElement("p", { key: key++, className: "mia-md-paragraph" },
      ...paragraph.flatMap((part, partIndex) => partIndex === 0
        ? inlineParts(part)
        : [createElement("br", { key: "br-" + partIndex }), ...inlineParts(part)])));
  }

  return createElement("div", { className: "mia-message-content" }, ...blocks);
}

export default MiaMessageContent;
