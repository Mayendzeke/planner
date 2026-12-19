import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, X, Plus, LoaderCircle, CalendarDays, CheckCircle2, BookOpen, ChevronLeft, ChevronRight, RotateCw, Brain, Sparkles, MessageCircle, FileText, Target, Menu, Search, Pencil, Trash2, PanelLeftClose, Clock3, ArrowLeft } from "lucide-react";
import "./MiaFullscreen.css";
import { strFromU8, unzipSync } from "fflate";
import * as pdfjs from "pdfjs-dist";
pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
import { supabase } from "../lib/supabase";
import type { StudentProfile } from "./StudentOnboarding";
import type { Subject } from "../data/db";

function isSiSwatiActivity(value: string): boolean {
  return /\b(?:siswati|si\s*swati|ngicela|ngiyabonga|ngiyafuna|ngiyati|ngikhulume|ngikhuluma|ngibhale|ngifundze|ngisite|sichazele|chaza|yebo|cha|unjani|yini|njani|ngabe|kutsi|kakhulu|ngoba|umusho|imisho|emabito|temabito|tigaba|tibongo|emagama|tento|sento|sikhatsi|sivumelwano|kubhala|kufundza|kuhlatiya|kuhumusha|luhlolo|luhlaka|inkondlo|tinkondlo|tindzaba|taga|tisho|imvumelwano|silulumagama)\b/i.test(value);
}
type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: { title: string; uri: string; kind?: "studyspace_material"; subject?: string; topic?: string }[];
  searchSuggestionsHtml?: string;
};
type Flashcard = { front: string; back: string; visualCue?: string };
type MiaConversation = { id: string; title: string; updated_at: string };
type MiaAttachment = { name: string; mimeType: string; data?: string; textContent?: string };
function extractFlashcards(reply: string): Flashcard[] {
  const cards: Flashcard[] = [];
  let front = "";
  let back = "";
  let visualCue = "";
  let side: "front" | "back" | null = null;
  const clean = (value: string) => value.replace(/\*\*/g, "").replace(/^[-*]\s*/, "").trim();
  for (const rawLine of reply.split(/\r?\n/)) {
    const line = rawLine.trim();
    const frontMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:card\s+)?(?:front|question)(?:\*\*)?\s*[:：]\s*(?:\*\*)?(.*)$/i);
    const backMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:card\s+)?(?:back|answer)(?:\*\*)?\s*[:：]\s*(?:\*\*)?(.*)$/i);
    const cueMatch = line.match(/^(?:[-*]\s*)?(?:\*\*)?(?:visual cue|memory cue)(?:\*\*)?\s*[:：]\s*(.*)$/i);
    if (cueMatch) { visualCue = clean(cueMatch[1]); continue; }
    if (frontMatch) {
      if (front && back) cards.push({ front: clean(front), back: clean(back), visualCue });
      front = frontMatch[1]; back = ""; visualCue = ""; side = "front";
    } else if (backMatch && front) {
      back = backMatch[1]; side = "back";
    } else if (side === "front" && line) {
      front += " " + line;
    } else if (side === "back" && line) {
      back += " " + line;
    }
  }
  if (front && back) cards.push({ front: clean(front), back: clean(back), visualCue });
  return cards.filter(card => card.front && card.back).slice(0, 40);
}
type TimetableEntry = { day_of_week: number; subject_name: string; title: string; starts_at: string; ends_at: string; location: string; notes: string };
const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const createWelcome = (profile: StudentProfile, subjects: Subject[], siswati = false): string => {
  // Profile data may come from older offline caches. Treat it as untrusted so a
  // malformed optional field cannot crash the entire MIΛ screen during render.
  const preferredName = typeof profile?.preferredName === "string" ? profile.preferredName.trim() : "";
  const fullName = typeof profile?.fullName === "string" ? profile.fullName.trim() : "";
  const name = preferredName || fullName.split(/\s+/)[0] || "";
  const subjectNames = (Array.isArray(subjects) ? subjects : [])
    .filter((subject): subject is Subject => Boolean(subject && typeof subject.name === "string"))
    .map(subject => subject.name.trim()).filter(Boolean).slice(0, 5);
  const level = typeof profile?.level === "string" ? profile.level.trim() : "";
  const grade = typeof profile?.grade === "string" ? profile.grade.trim() : "";
  const context = [level, grade].filter(Boolean).join(" · ") || (siswati ? "tifundvo takho" : "your studies");
  if (siswati) {
    return "Sawubona" + (name ? " " + name : "") + ". NginguMIΛ, umngani wakho wekufundza. Ngikulungele kukusita nge " + context + (subjectNames.length ? " ku " + subjectNames.join(", ") : "") + ". Khetsa lusito loludzingako lapha ngentasi, noma ungibute nganoma yini lephathelene nekufundza kwakho.";
  }
  return "Hello" + (name ? " " + name : "") + ". I’m MIΛ, your personal learning companion. I’m ready to help with " + context + (subjectNames.length ? " in " + subjectNames.join(", ") : "") + ". Choose the kind of help you need below, or ask me anything related to your learning.";
};
type HelpOption = { id: string; title: string; description: string; icon: typeof BookOpen; prompt: string; tertiaryOnly?: boolean };
const helpOptions: HelpOption[] = [
  { id: "topic", title: "Understand a topic", description: "Step-by-step explanations at your level.", icon: BookOpen, prompt: "Help me understand a topic in one of my registered subjects. Use my grade, curriculum and learning history to explain it at the right level. Ask me for the subject and exact topic if needed, use a clear example, and finish with one short understanding check." },
  { id: "homework", title: "Homework help", description: "Work through a question without skipping the learning.", icon: CheckCircle2, prompt: "Help me understand and work through my homework. I will paste or attach the question. Explain what it is asking, guide me through the steps, and help me produce my own answer rather than simply doing the work for me." },
  { id: "practice", title: "Practice a topic", description: "Request a saved, marked practice test for one of your subjects.", icon: Target, prompt: "I want to practise a topic using a saved assessment. Direct me to Study & Exams > Practice & exams. I should select one of my registered subjects, enter a topic if I want to focus the test, choose the number of questions and difficulty, then request a stored practice assessment. Keep the assessment in the central StudySpace practice system so it can be saved, attempted, marked and monitored. Do not create a quiz or test inside this MIΛ chat." },
  { id: "revision", title: "Exam revision", description: "Focus on topics and skills that need practice.", icon: Brain, prompt: "Help me prepare for an upcoming test or exam. Use my registered subjects, grade, curriculum and recorded learning difficulties to suggest relevant revision. Ask for the subject, topic and exam date only if needed, then make a focused revision sequence." },
  { id: "weak-areas", title: "Find my weak areas", description: "Use recent results to decide what to practise next.", icon: Target, prompt: "Review my recent assigned-assessment results, saved learning difficulties, strengths and study goals. Identify the two or three topics or skills that would benefit most from practice, explain the evidence briefly, and suggest one manageable next activity for each. Do not guess results that are not recorded." },
  { id: "materials", title: "My study materials", description: "Find teacher-assigned lessons, notes and resources.", icon: Paperclip, prompt: "Find the StudySpace learning materials assigned to me that are relevant to the subject or topic I want to study, including teacher-assigned lesson notes and other resources. Show the exact resource titles and secure links available to my account, then help me decide which one to use. Do not claim to have read a file unless its contents are actually available in this chat. Ask for the subject or topic if it is not clear." },
  { id: "exam-materials", title: "Past papers & mark schemes", description: "Revise with authentic exam material when available.", icon: FileText, prompt: "Help me prepare using official past papers and marking schemes. First check the teacher-assigned StudySpace resources and any documents I attach. Identify authentic past-paper or marking-scheme material only when the actual source is available. Never invent an official paper, question, marking scheme or citation. If no authentic source is available, say so clearly and direct me to Study & Exams > Practice & exams to create a saved, centrally generated practice assessment. Do not generate a test or question set in MIΛ chat." },
  { id: "summary", title: "Summarise my notes", description: "Turn a lesson or uploaded notes into a clear summary.", icon: FileText, prompt: "Summarise the lesson notes or document I have attached or pasted. Keep the summary faithful to the source, use headings and key terms, explain difficult ideas at my grade and curriculum level, include important definitions and a short self-check. Do not add unsupported syllabus facts. If no notes are attached, ask me to provide them." },
  { id: "plan", title: "Plan my study week", description: "Build a realistic plan around your study goals.", icon: CalendarDays, prompt: "Help me organise my study week using my saved goal, target mark, weekly study hours, preferred days, registered subjects and recent learning needs. Suggest a balanced plan with realistic blocks and breaks." },
  { id: "research", title: "Research & references", description: "Learn to find, assess and cite academic sources.", icon: BookOpen, prompt: "Coach me through academic research for my college or university work. Help refine my question, develop search terms, evaluate source quality, structure an outline and format citations using sources I provide. Do not invent references or claim to have searched the live web. Do not write an assignment for submission. Ask for my course, question and referencing style only when essential.", tertiaryOnly: true },
  { id: "flashcards", title: "Create flashcards", description: "Turn a topic into active-recall cards.", icon: Brain, prompt: "Create 8 concise study flashcards about a topic from my registered subjects, matched to my grade and curriculum. Use exactly this format for every card, with one pair per card: Front: [short question or term]\nBack: [clear answer, definition or worked step]\nVisual cue: [short memory clue]. Do not add an introduction or conclusion." },
  { id: "notes", title: "Make revision notes", description: "Organise key ideas, definitions and examples.", icon: FileText, prompt: "Create clear, exam-ready revision notes for the topic I name. Match my grade, curriculum and registered subject. Include a short overview, key definitions, essential facts or formulas, one worked example, common mistakes and a 5-point self-check with answers. Use headings and concise language. Do not invent syllabus requirements." },
  { id: "language", title: "Language practice", description: "Build vocabulary, grammar and writing skills.", icon: MessageCircle, prompt: "Act as my syllabus-first language tutor. Use my registered language subject, grade, curriculum and the verified ECESWA syllabus where one exists: EPC English 111, SiSwati 414 and French 434; JC English 101, SiSwati 207 and French 202; EGCSE English 6873 and SiSwati 6870/6871. The Language Studio embeds verified summaries and official links, not every page of each syllabus PDF. Do not claim to have read a full PDF unless I attach it. Never invent syllabus topics, set texts, exam weightings or paper formats. If a detail is not in the embedded summary, or my course has no verified syllabus in StudySpace, ask for the current school or exam-board syllabus before exam-specific work. Uploaded class notes are supplementary and must be checked against the official syllabus; identify conflicts instead of silently replacing the official curriculum. Start with one short exercise, let me answer, then correct my work and explain the correction clearly." },
  { id: "writing", title: "Improve my writing", description: "Get feedback on structure, clarity and grammar.", icon: BookOpen, prompt: "Help me improve my own school or academic writing. Review the text I provide for clarity, structure, grammar, argument and evidence. Show specific suggested edits and explain why they help. Preserve my ideas and voice; do not write a complete assignment for submission. If I have not attached or pasted my writing, ask me to provide it." },
  { id: "coding", title: "Coding & ICT help", description: "Understand code and solve learning exercises.", icon: Sparkles, prompt: "Help me learn a computing or coding concept. Explain it at my level, inspect any code or error I provide, identify the cause, show a corrected example and explain each important change. Use safe educational examples and do not ask for passwords, API keys or private credentials." },
];

const helpOptionGroups = [
  {
    id: "learn",
    title: "Understand and learn",
    description: "Get a clear explanation, guided help or feedback on your work.",
    options: ["topic", "homework", "language", "writing", "coding"],
  },
  {
    id: "practise",
    title: "Practise and prepare",
    description: "Strengthen difficult topics and get ready for tests and examinations.",
    options: ["practice", "weak-areas", "revision", "exam-materials"],
  },
  {
    id: "study-tools",
    title: "Build your study tools",
    description: "Turn your learning into notes, flashcards and organised materials.",
    options: ["flashcards", "notes", "summary", "materials"],
  },
  {
    id: "plan",
    title: "Plan and research",
    description: "Organise your study time or develop academic research skills.",
    options: ["plan", "research"],
  },
] as const;

const siswatiHelpCopy: Record<string, { title: string; description: string }> = {
  topic: { title: "Chaza sihloko", description: "Tichazelo letihamba tinyatselo ngetinyatselo ezingeni lakho." },
  homework: { title: "Lusito ngemsebenti wasekhaya", description: "Sebenta umbuto ngaphandle kwekweqa kufundza." },
  practice: { title: "Tetayeta sihloko", description: "Cela sivivinyo lesigciniwe esifundvweni sakho." },
  revision: { title: "Kulungiselela tivivinyo", description: "Gcila etihlokweni nasemakhonweni ladzinga kutetayeta." },
  "weak-areas": { title: "Tfola lapho usadzinga kutfutfuka", description: "Sebentisa imiphumela yakamuva ukhetse lokufanele kutetayetwe." },
  materials: { title: "Tintfo takho tekufundza", description: "Tfola tifundvo, emanotsi netinsita letabelwe wena." },
  "exam-materials": { title: "Emaphepha etivivinyo nemihlahlandlela yekumaka", description: "Sebentisa emaphepha eliciniso uma atfolakala." },
  summary: { title: "Finyeta emanotsi akho", description: "Yenta sifinyeto lesicacile sesifundvo noma emanotsi." },
  plan: { title: "Hlela liviki lakho lekufundza", description: "Yakha luhlelo loluhambisana netinjongo takho." },
  research: { title: "Lucwaningo nemitfombo", description: "Fundza kutfola, kuhlola nekucaphuna imithombo yetemfundvo." },
  flashcards: { title: "Yakha emakhadi ekukhumbula", description: "Guqula sihloko sibe yimibuto yekutikhumbuta." },
  notes: { title: "Bhala emanotsi ekubuyeketa", description: "Hlela imibono lebalulekile, tinchazelo netibonelo." },
  language: { title: "Kutetayeta lulwimi", description: "Tfutfukisa silulumagama, luhlelo nelikhono lekubhala." },
  writing: { title: "Tfutfukisa kubhala kwakho", description: "Tfola timphendvulo ngesakhiwo, kucaca nelulwimi." },
  coding: { title: "Kubhala tinhlelo ne-ICT", description: "Condza khodi bese ulungisa imisebenti yekufundza." },
};
const siswatiGroupCopy: Record<string, { title: string; description: string }> = {
  learn: { title: "Funda uphindze ucondze", description: "Tfola inchazelo lecacile, lusito loluholwa noma timphendvulo ngemsebenti wakho." },
  practise: { title: "Tetayeta uphindze ulungiselele", description: "Cinisa tihloko letimatima ulungele tivivinyo." },
  "study-tools": { title: "Yakha emathuluzi ekufundza", description: "Guqula tifundvo takho tibe emanotsi, emakhadi netinsita letihlelekile." },
  plan: { title: "Hlela uphindze wente lucwaningo", description: "Hlela sikhatsi sakho noma utfutfukise emakhono elucwaningo." },
};

function extractOfficeText(buffer: ArrayBuffer, extension: string): string {
  const archive = unzipSync(new Uint8Array(buffer));
  const readXml = (path: string) => {
    const bytes = archive[path];
    if (!bytes) return null;
    const document = new DOMParser().parseFromString(strFromU8(bytes), "application/xml");
    if (document.getElementsByTagName("parsererror").length) throw new Error("This office document contains invalid XML.");
    return document;
  };
  if (extension === "docx") {
    const document = readXml("word/document.xml");
    if (!document) throw new Error("The Word document could not be read.");
    return Array.from(document.getElementsByTagName("w:p")).map(paragraph =>
      Array.from(paragraph.getElementsByTagName("w:t")).map(node => node.textContent || "").join("")
    ).filter(Boolean).join("\n");
  }
  if (extension === "pptx") {
    const slides = Object.keys(archive).filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path)).sort((a,b) =>
      Number(a.match(/slide(\d+)/)?.[1] || 0) - Number(b.match(/slide(\d+)/)?.[1] || 0)
    );
    return slides.map(path => {
      const document = readXml(path);
      return document ? Array.from(document.getElementsByTagName("a:p")).map(paragraph =>
        Array.from(paragraph.getElementsByTagName("a:t")).map(node => node.textContent || "").join("")
      ).filter(Boolean).join(" ") : "";
    }).filter(Boolean).join("\n");
  }
  const sharedDocument = readXml("xl/sharedStrings.xml");
  const shared = sharedDocument ? Array.from(sharedDocument.getElementsByTagName("si")).map(item =>
    Array.from(item.getElementsByTagName("t")).map(node => node.textContent || "").join("")
  ) : [];
  const sheets = Object.keys(archive).filter(path => /^xl\/worksheets\/sheet\d+\.xml$/.test(path)).sort((a,b) =>
    Number(a.match(/sheet(\d+)/)?.[1] || 0) - Number(b.match(/sheet(\d+)/)?.[1] || 0)
  );
  return sheets.map(path => {
    const document = readXml(path);
    if (!document) return "";
    return Array.from(document.getElementsByTagName("row")).map(row =>
      Array.from(row.getElementsByTagName("c")).map(cell => {
        const value = cell.getElementsByTagName("v")[0]?.textContent || "";
        if (cell.getAttribute("t") === "s") return shared[Number(value)] || "";
        if (cell.getAttribute("t") === "inlineStr") return Array.from(cell.getElementsByTagName("t")).map(node => node.textContent || "").join("");
        return value;
      }).join("\t")
    ).join("\n");
  }).filter(Boolean).join("\n");
}

async function filePayload(file: File): Promise<MiaAttachment> {
  const buffer = await file.arrayBuffer();
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  const mimeType = file.type || ({
    pdf: "application/pdf", txt: "text/plain", md: "text/markdown", csv: "text/csv",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  }[extension] ?? "application/octet-stream");

  if (["docx", "pptx", "xlsx"].includes(extension)) {
    const textContent = extractOfficeText(buffer, extension).trim();
    if (!textContent) throw new Error("No readable text was found in this office document.");
    return { name: file.name, mimeType: "text/plain", textContent: textContent.slice(0, 50000) };
  }

  if (extension === "pdf" || mimeType === "application/pdf") {
    const document = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
    try {
      const pages: string[] = [];
      for (let number = 1; number <= Math.min(document.numPages, 30); number += 1) {
        const page = await document.getPage(number);
        const text = await page.getTextContent();
        const extracted = text.items.map((item: unknown) => {
          if (!item || typeof item !== "object" || !("str" in item)) return "";
          const value = (item as { str?: unknown }).str;
          return typeof value === "string" ? value : "";
        }).filter(Boolean);
        pages.push(extracted.join(" "));
        if (pages.join("\n").length >= 48000) break;
      }
      const textContent = pages.join("\n").slice(0, 50000).trim();
      if (textContent.length < 30) {
        throw new Error("This PDF has no selectable text. Scanned PDFs are not readable here yet; use a text-based PDF or paste the relevant text.");
      }
      return { name: file.name, mimeType: "text/plain", textContent };
    } finally {
      await document.destroy();
    }
  }

  if (mimeType.startsWith("text/") || ["text/plain", "text/markdown", "text/csv", "application/json", "application/xml"].includes(mimeType)) {
    return { name: file.name, mimeType, textContent: (await file.text()).slice(0, 50000) };
  }

  if (["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { name: file.name, mimeType, data: btoa(binary) };
  }

  throw new Error("This attachment format is not supported by MIΛ.");
}

async function functionErrorMessage(error: unknown): Promise<string> {
  const value = error as { message?: string; context?: Response };
  const context = value?.context;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json();
      if (typeof body?.error === "string" && body.error.trim()) return body.error;
      if (typeof body?.message === "string" && body.message.trim()) return body.message;
    } catch {
      try {
        const body = await context.clone().text();
        if (body.trim()) return body.trim().slice(0, 500);
      } catch { /* Use the original client error below. */ }
    }
    return "MIΛ returned HTTP " + context.status + ". Please try again.";
  }
  return typeof value?.message === "string" && value.message.trim()
    ? value.message
    : "MIΛ could not complete the request. Check your connection and retry.";
}

async function invokeMiaAssistant(body: Record<string, unknown>) {
  if (!supabase) throw new Error("The secure StudySpace connection is unavailable.");
  const current = await supabase.auth.getSession();
  if (current.error) throw current.error;
  let session = current.data.session;
  if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 120_000)) {
    const refreshed = await supabase.auth.refreshSession();
    if (refreshed.error) throw refreshed.error;
    session = refreshed.data.session;
  }
  if (!session?.access_token) throw new Error("Your StudySpace session has expired. Sign in again to use MIΛ.");

  const invoke = (accessToken: string) => supabase!.functions.invoke("mia-assistant", {
    body,
    headers: { Authorization: "Bearer " + accessToken },
  });
  const firstAttempt = await invoke(session.access_token);
  const firstStatus = (firstAttempt.error as { context?: Response } | null)?.context?.status;
  if (firstStatus !== 401) return firstAttempt;

  // A session can be revoked or rotated between getSession() and the Edge Function call.
  // Refresh once and retry so a stale token never leaves MIΛ stuck for the whole session.
  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error || !refreshed.data.session?.access_token) return firstAttempt;
  return invoke(refreshed.data.session.access_token);
}

export default function MiaChat({ profile, subjects: suppliedSubjects, variant = "studio", onClose, onExit, initialAttachment, initialPrompt, onAttachmentConsumed }: {
  profile: StudentProfile;
  subjects: Subject[];
  variant?: "studio" | "floating";
  onClose?: () => void;
  onExit?: () => void;
  initialAttachment?: File | null;
  initialPrompt?: string;
  onAttachmentConsumed?: () => void;
}) {
  // Guard all rendering paths against stale or partially migrated offline data.
  const subjects: Subject[] = Array.isArray(suppliedSubjects)
    ? suppliedSubjects.filter((subject): subject is Subject => Boolean(subject && typeof subject.name === "string"))
    : [];
  const learnerLevel = typeof profile?.level === "string" ? profile.level : "";
  const learnerGrade = typeof profile?.grade === "string" ? profile.grade : "";
  const learnerCurriculum = typeof profile?.curriculum === "string" ? profile.curriculum : "";
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<MiaConversation[]>([]);
  const [historySearch, setHistorySearch] = useState("");
  const [navigationOpenLocal, setNavigationOpenLocal] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [siswatiMode, setSiswatiMode] = useState(() => subjects.length === 1 && /siswati/i.test(subjects[0]?.name || ""));
  const welcomeText = createWelcome(profile, subjects, siswatiMode);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [restoring, setRestoring] = useState(true);
  const [restoreNotice, setRestoreNotice] = useState("");
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [draft, setDraft] = useState<TimetableEntry[]>([]);
  const [timetableKind, setTimetableKind] = useState<"school" | "personal" | "">("");
  const [saved, setSaved] = useState(false);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const keepTranscriptAtBottomRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const isFloating = variant === "floating";
  const isTertiaryLearner = /college|university|tertiary/i.test(learnerLevel);

  const [learningNoticeVisible, setLearningNoticeVisible] = useState(true);
  const [learningNoticeFading, setLearningNoticeFading] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  const [welcomeFading, setWelcomeFading] = useState(false);
  const welcomeFadeTimer = useRef<number | null>(null);
  const welcomeDismissTimer = useRef<number | null>(null);

  function dismissWelcome() {
    if (welcomeFadeTimer.current !== null) {
      window.clearTimeout(welcomeFadeTimer.current);
      welcomeFadeTimer.current = null;
    }
    setWelcomeFading(true);
    if (welcomeDismissTimer.current !== null) window.clearTimeout(welcomeDismissTimer.current);
    welcomeDismissTimer.current = window.setTimeout(() => {
      setWelcomeVisible(false);
      welcomeDismissTimer.current = null;
    }, 420);
  }

  async function refreshConversationHistory() {
    if (!supabase) return;
    setHistoryLoading(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw userError || new Error("Sign in again to view your MIΛ history.");
      const { data, error: listError } = await supabase.from("mia_conversations")
        .select("id,title,updated_at").eq("learner_id", userData.user.id)
        .order("updated_at", { ascending: false }).limit(100);
      if (listError) throw listError;
      setConversations((data || []) as MiaConversation[]);
      setHistoryError("");
    } catch (reason) {
      setHistoryError(reason instanceof Error ? reason.message : "Your conversation history could not be loaded.");
    } finally { setHistoryLoading(false); }
  }

  async function openSavedConversation(id: string) {
    if (!supabase || busy) return;
    setBusy(true); setError(""); setHistoryError("");
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw userError || new Error("Sign in again to open this conversation.");
      const { data: conversation, error: conversationError } = await supabase.from("mia_conversations")
        .select("id,title").eq("id", id).eq("learner_id", userData.user.id).single();
      if (conversationError || !conversation) throw conversationError || new Error("This conversation is no longer available.");
      const { data, error: messagesError } = await supabase.from("mia_messages")
        .select("id,role,content").eq("conversation_id", id).eq("learner_id", userData.user.id)
        .order("created_at", { ascending: true }).limit(40);
      if (messagesError) throw messagesError;
      const restored = (data || []).map(row => ({ id: String(row.id), role: row.role as "user" | "assistant", content: row.content }));
      const latestCardReply = [...restored].reverse().find(row => row.role === "assistant" && extractFlashcards(row.content).length);
      setFlashcards(latestCardReply ? extractFlashcards(latestCardReply.content) : []);
      setFlashcardIndex(0); setFlashcardFlipped(false);
      setConversationId(id); setMessages(restored.filter(row => !(row.role === "assistant" && extractFlashcards(row.content).length)));
      setSiswatiMode(restored.slice(-4).some(row => isSiSwatiActivity(row.content)));
      setDraft([]); setError(""); setRestoreNotice(""); setNavigationOpenLocal(false);
      keepTranscriptAtBottomRef.current = true;
    } catch (reason) {
      setHistoryError(reason instanceof Error ? reason.message : "This conversation could not be opened.");
    } finally { setBusy(false); }
  }

  async function saveConversationTitle(id: string) {
    if (!supabase) return;
    const title = renameValue.trim().slice(0, 80);
    if (!title) { setHistoryError("Enter a conversation title."); return; }
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error: updateError } = await supabase.from("mia_conversations").update({ title, updated_at: new Date().toISOString() })
      .eq("id", id).eq("learner_id", userData.user.id);
    if (updateError) { setHistoryError(updateError.message); return; }
    setRenamingId(null); setRenameValue(""); await refreshConversationHistory();
  }

  async function deleteSavedConversation(id: string) {
    if (!supabase || !window.confirm("Delete this MIΛ conversation? This cannot be undone.")) return;
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return;
    const { error: deleteError } = await supabase.from("mia_conversations").delete().eq("id", id).eq("learner_id", userData.user.id);
    if (deleteError) { setHistoryError(deleteError.message); return; }
    if (conversationId === id) newChat();
    await refreshConversationHistory();
  }

  useEffect(() => { void refreshConversationHistory(); }, []);

  useEffect(() => {
    if (messages.length === 0 && subjects.length === 1 && /siswati/i.test(subjects[0]?.name || "")) {
      setSiswatiMode(true);
    }
  }, [subjects.length, subjects[0]?.name, messages.length]);

  useEffect(() => {
    if (!initialAttachment && !initialPrompt) return;
    if (initialAttachment) setAttachment(initialAttachment);
    if (initialPrompt) setText(initialPrompt);
    setError("");
    onAttachmentConsumed?.();
  }, [initialAttachment, initialPrompt, onAttachmentConsumed]);

  useEffect(() => {
    let alive = true;
    async function restore() {
      setRestoring(true);
      setRestoreNotice("");
      if (!supabase) {
        if (alive) setRestoreNotice("MIΛ cannot reach StudySpace right now. You can still retry or contact your administrator.");
        if (alive) setRestoring(false);
        return;
      }
      try {
        const current = await supabase.auth.getSession();
        if (current.error) throw current.error;
        let session = current.data.session;
        if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 120_000)) {
          const refreshed = await supabase.auth.refreshSession();
          if (refreshed.error) throw refreshed.error;
          session = refreshed.data.session;
        }
        if (!session?.access_token) throw new Error("Your sign-in has expired. Sign in again to use MIΛ.");
        const { data: userData, error: userError } = await supabase.auth.getUser(session.access_token);
        if (userError) throw userError;
        const userId = userData.user?.id;
        if (!userId) throw new Error("Your sign-in has expired. Sign in again to use MIΛ.");

        const { data: conv, error: conversationError } = await supabase.from("mia_conversations").select("id")
          .eq("learner_id", userId).order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (conversationError) throw conversationError;
        if (!alive) return;
        if (!conv?.id) {
          setConversationId(null);
          setMessages([]);
          return;
        }
        const { data, error: messagesError } = await supabase.from("mia_messages").select("id,role,content")
          .eq("conversation_id", conv.id).eq("learner_id", userId)
          .order("created_at", { ascending: false }).limit(20);
        if (messagesError) throw messagesError;
        if (!alive) return;
        setConversationId(conv.id);
        if (data?.length) {
          // Fetch the newest messages first, then display them in chronological order.
          const restored = [...data].reverse().map(row => ({ id: String(row.id), role: row.role as "user" | "assistant", content: row.content }));
          setSiswatiMode(restored.slice(-4).some(row => isSiSwatiActivity(row.content)));
          const latestCardReply = [...restored].reverse().find(row => row.role === "assistant" && extractFlashcards(row.content).length);
          if (latestCardReply) {
            setFlashcards(extractFlashcards(latestCardReply.content));
            setFlashcardIndex(0);
            setFlashcardFlipped(false);
          }
          setMessages(restored.filter(row => !(row.role === "assistant" && extractFlashcards(row.content).length)));
        }
      } catch (reason) {
        if (alive) {
          const detail = reason instanceof Error ? reason.message : "Your previous chat could not be restored.";
          setRestoreNotice("Your saved chat could not be loaded. Your learning space is still available; retry loading your history or start a new chat. " + detail);
        }
      } finally {
        if (alive) setRestoring(false);
      }
    }
    void restore();
    return () => { alive = false; };
  }, [restoreAttempt]);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setLearningNoticeFading(true), 4200);
    const removeTimer = window.setTimeout(() => setLearningNoticeVisible(false), 4620);
    return () => { window.clearTimeout(fadeTimer); window.clearTimeout(removeTimer); };
  }, []);

  useEffect(() => {
    welcomeFadeTimer.current = window.setTimeout(dismissWelcome, 4200);
    return () => {
      if (welcomeFadeTimer.current !== null) window.clearTimeout(welcomeFadeTimer.current);
      if (welcomeDismissTimer.current !== null) window.clearTimeout(welcomeDismissTimer.current);
    };
  }, []);

  const handleTranscriptScroll = () => {
    const node = scrollRef.current;
    if (!node) return;
    keepTranscriptAtBottomRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 88;
  };

  useEffect(() => {
    const node = scrollRef.current;
    if (!node || !keepTranscriptAtBottomRef.current) return;
    const frame = window.requestAnimationFrame(() => {
      node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, busy, draft]);

  async function sendMessage(overrideText?: string) {
    const value = (overrideText ?? text).trim();
    if ((!value && !attachment) || busy) return;
    const explicitlySwitchesToEnglish = /\b(?:switch|change|use|reply|answer|speak)\b.{0,35}\benglish\b|\benglish\b.{0,35}\b(?:instead|please|now)\b/i.test(value);
    const nextSiswatiMode = isSiSwatiActivity(value) ? true : explicitlySwitchesToEnglish ? false : siswatiMode;
    if (value) setSiswatiMode(nextSiswatiMode);
    if (!supabase) {
      setError(nextSiswatiMode ? "MIΛ ayitfolakali kwesikhashana ngoba luchumano loluphephile lweStudySpace alukakhoni kuvulwa. Vuselela i-app noma utsintse umphatsi weStudySpace." : "MIΛ is temporarily unavailable because the secure StudySpace connection could not be loaded. Refresh the app or contact your StudySpace administrator.");
      return;
    }
    setError("");
    setBusy(true);
    setText("");
    const file = attachment;
    const displayMessage = value || (file ? "Please review the attached file: " + file.name : "");
    const outgoingId = crypto.randomUUID();
    keepTranscriptAtBottomRef.current = true;
    setMessages(current => [...current, { id: outgoingId, role: "user", content: displayMessage + (file ? " · " + file.name : "") }]);
    try {
      const uploaded = file ? await filePayload(file) : null;
      if (uploaded?.textContent && !value) setText("");
      const { data, error: invokeError } = await invokeMiaAssistant({
        action: "chat", message: displayMessage + (uploaded?.textContent ? "\n\nATTACHED FILE (" + uploaded.name + "):\n" + uploaded.textContent : ""), attachment: uploaded?.data ? uploaded : null, conversationId, learningLanguage: nextSiswatiMode ? "SiSwati" : undefined,
      });
      if (invokeError) throw new Error(await functionErrorMessage(invokeError));
      if (!data?.success || typeof data.reply !== "string") throw new Error(data?.error || (nextSiswatiMode ? "MIΛ ayikakhoni kuphendvula. Phindza wetame." : "MIΛ could not reply. Please try again."));
      setConversationId(data.conversationId);
      if (data.learningLanguage === "SiSwati") setSiswatiMode(true);
      void refreshConversationHistory();
      const providerNotice = typeof data.providerNotice === "string" && data.providerNotice.trim() ? [{ id: crypto.randomUUID(), role: "assistant" as const, content: data.providerNotice }] : [];
      const cards = extractFlashcards(data.reply);
      const groundingSources = Array.isArray(data.sources)
        ? data.sources.filter((source: any) => source && typeof source.title === "string"
          && typeof source.uri === "string" && source.uri.startsWith("https://"))
          .slice(0, 6)
          .map((source: any) => ({ title: source.title.slice(0, 160), uri: source.uri, kind: source.kind === "studyspace_material" ? "studyspace_material" as const : undefined, subject: typeof source.subject === "string" ? source.subject.slice(0, 100) : undefined, topic: typeof source.topic === "string" ? source.topic.slice(0, 120) : undefined }))
        : [];
      const searchSuggestionsHtml = typeof data.searchSuggestionsHtml === "string"
        && data.searchSuggestionsHtml.length <= 30000 ? data.searchSuggestionsHtml : undefined;
      if (cards.length) {
        setFlashcards(cards);
        setFlashcardIndex(0);
        setFlashcardFlipped(false);
        if (groundingSources.length || searchSuggestionsHtml) {
          setMessages(current => [...current, ...providerNotice, {
            id: crypto.randomUUID(),
            role: "assistant",
            content: "I checked current sources for this syllabus-related request.",
            sources: groundingSources,
            searchSuggestionsHtml,
          }]);
        } else if (providerNotice.length) {
          setMessages(current => [...current, ...providerNotice]);
        }
      } else {
        setMessages(current => [...current, ...providerNotice, {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reply,
          sources: groundingSources,
          searchSuggestionsHtml,
        }]);
      }
      setAttachment(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "MIΛ could not reply. Check your connection.");
      setMessages(current => current.filter(item => item.id !== outgoingId));
      setText(value);
      setAttachment(file);
    } finally { setBusy(false); inputRef.current?.focus(); }
  }

  async function reviewTimetable() {
    if (!attachment || busy || !supabase) return;
    setError(""); setBusy(true); setDraft([]); setSaved(false); setTimetableKind("");
    try {
      if (!attachment.type.startsWith("image/")) throw new Error("Timetable import currently needs a photo or image file.");
      const image = await filePayload(attachment);
      const { data, error: invokeError } = await invokeMiaAssistant({
        action: "parse_timetable", image: { mimeType: image.mimeType, data: image.data }, conversationId, message: text.trim(),
      });
      if (invokeError) throw new Error(await functionErrorMessage(invokeError));
      if (!data?.success) throw new Error(data?.error || "The timetable could not be read.");
      setConversationId(data.conversationId);
      setDraft(Array.isArray(data.timetableDraft) ? data.timetableDraft : []);
      setMessages(current => [...current, ...(typeof data.providerNotice === "string" && data.providerNotice.trim() ? [{ id: crypto.randomUUID(), role: "assistant" as const, content: data.providerNotice }] : []), { id: crypto.randomUUID(), role: "assistant", content: data.reply }]);
      setAttachment(null);
      setText("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "MIΛ could not read this timetable.");
    } finally { setBusy(false); }
  }

  async function saveTimetable() {
    if (!supabase || !draft.length || !timetableKind || busy) return;
    setBusy(true); setError("");
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Your session expired. Sign in again.");
      const rows = draft.map(item => ({
        learner_id: userData.user!.id,
        timetable_kind: timetableKind,
        subject_name: item.subject_name,
        title: item.title,
        day_of_week: item.day_of_week,
        starts_at: item.starts_at,
        ends_at: item.ends_at,
        location: item.location,
        notes: item.notes,
        source: "mia_image_import",
      }));
      const { error: insertError } = await supabase.from("student_timetable_entries").insert(rows);
      if (insertError) throw insertError;
      setSaved(true);
      setDraft([]);
      setMessages(current => [...current, { id: crypto.randomUUID(), role: "assistant", content: "Done. I've saved the confirmed " + (timetableKind === "school" ? "school timetable" : "personal study timetable") + " separately. You can review or edit its entries in your timetable." }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The timetable could not be saved.");
    } finally { setBusy(false); }
  }

  function newChat() {
    keepTranscriptAtBottomRef.current = false;
    setNavigationOpenLocal(false);
    setSiswatiMode(false);
    setConversationId(null); setMessages([]); setDraft([]); setError(""); setRestoreNotice(""); setSaved(false); setFlashcards([]); setFlashcardIndex(0); setFlashcardFlipped(false);
  }

  return <section className={"mia-shell " + (isFloating ? "mia-floating-shell" : "mia-studio-shell")} aria-label={siswatiMode ? "Umsiti wekufundza weMIΛ" : "MIΛ learning assistant"}>
    <header className="mia-header">
      <div className="mia-header-leading">
        {onExit && <button type="button" className="mia-icon-button mia-exit-button" onClick={onExit} aria-label={siswatiMode ? "Buyela ekhasini lasekhaya leStudySpace" : "Back to StudySpace home"} title={siswatiMode ? "Buyela eStudySpace" : "Back to StudySpace"}><Home size={18}/><span>{siswatiMode ? "Buyela" : "Study Space"}</span></button>}
        <button type="button" className="mia-icon-button mia-navigation-menu" onClick={() => setNavigationOpenLocal(true)} aria-expanded={navigationOpenLocal} aria-controls="mia-history-drawer" aria-label={siswatiMode ? "Vula imenyu yeMIΛ" : "Open MIΛ navigation"} title={siswatiMode ? "Vula imenyu" : "Open navigation"}><Menu size={19}/></button>
        <div className="mia-brand-mark">Λ</div>
        <div className="mia-brand-copy"><strong>MIΛ</strong><span>{siswatiMode ? "UMNGANI WAKHO WEKUFUNDZA · IMODI YESISWATI" : "YOUR LEARNING COMPANION · STUDY SPACE"}</span></div>
      </div>
      <div className="mia-header-actions">
        {onExit && <button type="button" className="mia-icon-button mia-back-button" onClick={onExit} aria-label={siswatiMode ? "Buyela ekhasini lebelivuliwe" : "Return to previous page"} title={siswatiMode ? "Buyela ekhasini lebelivuliwe" : "Return to previous page"}><ArrowLeft size={17}/><span>{siswatiMode ? "Emuva" : "Back"}</span></button>}
        <button type="button" className="mia-icon-button mia-new-chat-button" onClick={newChat} title={siswatiMode ? "Cala incociswano lensha" : "New chat"} aria-label={siswatiMode ? "Cala incociswano lensha" : "Start a new chat"}><Plus size={17}/><span>{siswatiMode ? "Incociswano lensha" : "New chat"}</span></button>
        {onClose && <button type="button" className="mia-icon-button" onClick={onClose} aria-label={siswatiMode ? "Vala MIΛ" : "Close MIΛ"}><X size={18}/></button>}
      </div>
    </header>
    {navigationOpenLocal && <div className="mia-navigation-layer">
      <button type="button" className="mia-navigation-backdrop" aria-label={siswatiMode ? "Vala imenyu yeMIΛ" : "Close MIΛ navigation"} onClick={() => setNavigationOpenLocal(false)}/>
      <aside id="mia-history-drawer" className="mia-history-drawer" aria-label={siswatiMode ? "Imenyu yeMIΛ nemlandvo wetincociswano" : "MIΛ navigation and conversation history"}>
        <div className="mia-history-top"><div className="mia-history-brand"><span>Λ</span><div><strong>MIΛ</strong><small>STUDYSPACE</small></div></div><button type="button" className="mia-icon-button" onClick={() => setNavigationOpenLocal(false)} aria-label={siswatiMode ? "Vala imenyu" : "Close navigation"}><PanelLeftClose size={18}/></button></div>
        <button type="button" className="mia-history-home" onClick={() => { setNavigationOpenLocal(false); onExit?.(); }}><ArrowLeft size={16}/> {siswatiMode ? "Buyela ekhasini lebelivuliwe" : "Return to previous page"}</button>
        <button type="button" className="mia-history-new" onClick={newChat}><Plus size={17}/> {siswatiMode ? "Cala incociswano lensha" : "New chat"}</button>
        <label className="mia-history-search"><Search size={16}/><input value={historySearch} onChange={event => setHistorySearch(event.target.value)} placeholder={siswatiMode ? "Funa tincociswano…" : "Search conversations…"} aria-label={siswatiMode ? "Funa umlando weMIΛ" : "Search MIΛ history"}/></label>
        <div className="mia-history-section-label"><span>{siswatiMode ? "KWANYALO" : "RECENT"}</span><span>{conversations.length}</span></div>
        <div className="mia-history-list">
          {historyLoading && <div className="mia-history-empty">{siswatiMode ? "Kulayishwa tincociswano takho…" : "Loading your conversations…"}</div>}
          {!historyLoading && conversations.filter(item => item.title.toLowerCase().includes(historySearch.trim().toLowerCase())).map(item => <div key={item.id} className={"mia-history-item" + (conversationId === item.id ? " is-current" : "")}>
            {renamingId === item.id ? <form className="mia-history-rename" onSubmit={event => { event.preventDefault(); void saveConversationTitle(item.id); }}><input autoFocus value={renameValue} maxLength={80} onChange={event => setRenameValue(event.target.value)} aria-label={siswatiMode ? "Sihloko sencociswano" : "Conversation title"}/><button type="submit" aria-label={siswatiMode ? "Gcina sihloko" : "Save title"}>{siswatiMode ? "Gcina" : "Save"}</button><button type="button" onClick={() => setRenamingId(null)} aria-label={siswatiMode ? "Khansela kushintja libito" : "Cancel rename"}>×</button></form> : <>
              <button type="button" className="mia-history-open" onClick={() => void openSavedConversation(item.id)} disabled={busy}><MessageCircle size={15}/><span>{item.title || "New MIΛ chat"}<small><Clock3 size={11}/> {new Date(item.updated_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</small></span></button>
              <div className="mia-history-item-actions"><button type="button" onClick={() => {setRenamingId(item.id);setRenameValue(item.title);}} aria-label={siswatiMode ? "Shintja sihloko sencociswano" : "Rename conversation"} title={siswatiMode ? "Shintja libito" : "Rename"}><Pencil size={13}/></button><button type="button" onClick={() => void deleteSavedConversation(item.id)} aria-label={siswatiMode ? "Susa incociswano" : "Delete conversation"} title={siswatiMode ? "Susa" : "Delete"}><Trash2 size={13}/></button></div>
            </>}
          </div>)}
          {!historyLoading && conversations.filter(item => item.title.toLowerCase().includes(historySearch.trim().toLowerCase())).length === 0 && <div className="mia-history-empty">{historySearch ? siswatiMode ? "Kute tincociswano letihambisana nalokufunile." : "No conversations match your search." : siswatiMode ? "Tincociswano takho titawuvela lapha nawucala kukhuluma naMIΛ." : "Your conversations will appear here after you chat with MIΛ."}</div>}
        </div>
        {historyError && <div className="mia-history-error" role="status">{historyError}<button type="button" onClick={() => setHistoryError("")}>{siswatiMode ? "Vala" : "Dismiss"}</button></div>}
        <div className="mia-history-footer"><span className="mia-history-status-dot"/><span>{siswatiMode ? "Umlando wakho uyimfihlo ku-akhawunti yakho yeStudySpace" : "Your history is private to your StudySpace account"}</span></div>
      </aside>
    </div>}
    <div className="mia-context-strip"><BookOpen size={14}/><span>{learnerLevel || (siswatiMode ? "Kufundza kwakho" : "Your learning")} · {learnerGrade || (siswatiMode ? "Libanga alikakhetswa" : "Grade not set")} · {learnerCurriculum || (siswatiMode ? "Kharikhulamu ayikakhetswa" : "Curriculum not set")}</span><span className="mia-context-dot"/> <span>{subjects.length} {siswatiMode ? "tifundvo" : "subjects"}</span></div>
    {learningNoticeVisible && <div className={"mia-learning-only-notice" + (learningNoticeFading ? " is-fading" : "")} role="note"><strong>{siswatiMode ? "Kusetjentiswa ekufundzeni kuphela." : "Educational use only."}</strong> {siswatiMode ? "Sebentisa MIΛ kuchaza tifundvo, kucondza umsebenti wasekhaya, kulungiselela tivivinyo nekukhuluma ngekufundza. Yakha uphindze wente tivivinyo letigcinwako kuStudy & Exams. Ungafaki emagama, tinombolo tebafundzi, imininingwane yekutsintsana noma lenye imininingwane yemuntfu." : "Use MIΛ for explanations, homework understanding, revision guidance and study conversations. Create and complete saved tests and examinations in Study & Exams. Do not enter names, Student IDs, contact details or other personal information."}</div>}
    {welcomeVisible && <div className={"mia-welcome-toast" + (welcomeFading ? " is-fading" : "")} role="status" aria-live="polite">
      <span className="mia-welcome-toast-mark"><Sparkles size={16}/></span>
      <span className="mia-welcome-toast-copy">{welcomeText}</span>
      <button type="button" className="mia-icon-button" onClick={dismissWelcome} aria-label={siswatiMode ? "Vala umlayeto wekwemukela" : "Dismiss welcome message"}><X size={15}/></button>
    </div>}
    {messages.length > 0 && <nav className="mia-quick-actions" aria-label={siswatiMode ? "Tindlela tekufundza teMIΛ" : "MIΛ learning actions"}>
      {helpOptions.filter(option => !option.tertiaryOnly || isTertiaryLearner).map(option => (
        <button type="button" key={option.id} disabled={busy} title={siswatiMode ? (siswatiHelpCopy[option.id]?.description || option.description) : option.description} onClick={() => { void sendMessage(option.prompt); }}>{siswatiMode ? (siswatiHelpCopy[option.id]?.title || option.title) : option.title}</button>
      ))}
    </nav>}
    <div className="mia-messages" ref={scrollRef} onScroll={handleTranscriptScroll} tabIndex={0} aria-label={siswatiMode ? "Umlando wetincociswano teMIΛ" : "MIΛ conversation history"}>
      {messages.map(message => <article key={message.id} className={"mia-message-row " + (message.role === "user" ? "is-user" : "is-assistant")}>
        {message.role === "assistant" && <div className="mia-message-avatar">Λ</div>}
        <div className="mia-message-bubble">
          {message.content}
          {message.role === "assistant" && !!message.sources?.length && <div className="mia-grounding-sources">
            <strong>{message.sources.some(source => source.kind === "studyspace_material") ? (siswatiMode ? "Tintfo teStudySpace lotabelwe wena" : "Your assigned StudySpace materials") : (siswatiMode ? "Imitfombo lehloliwe" : "Sources checked")}</strong>
            {message.sources.map((source, index) => <a key={source.uri + index} href={source.uri} target="_blank" rel="noopener noreferrer"><span>{source.title}</span>{(source.subject || source.topic) && <small>{[source.subject, source.topic].filter(Boolean).join(" · ")}</small>}</a>)}
          </div>}
          {message.role === "assistant" && message.searchSuggestionsHtml && <iframe
            className="mia-search-suggestions-frame"
            title={siswatiMode ? "Tiphakamiso tekusesha kuGoogle" : "Google Search suggestions"}
            srcDoc={message.searchSuggestionsHtml}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            loading="lazy"
          />}
        </div>
      </article>)}
      {restoring && messages.length === 0 && <div className="mia-message-row is-assistant" role="status"><div className="mia-message-avatar">Λ</div><div className="mia-message-bubble mia-thinking"><LoaderCircle size={15}/> {siswatiMode ? "Silungiselela indzawo yakho yekufundza…" : "Preparing your learning space…"}</div></div>}
      {restoreNotice && <div className="mia-error mia-restore-notice" role="status"><span>{restoreNotice}</span><button type="button" onClick={() => setRestoreAttempt(value => value + 1)}>{siswatiMode ? "Phindza wetame" : "Retry"}</button><button type="button" onClick={() => setRestoreNotice("")} aria-label={siswatiMode ? "Vala umlayeto" : "Dismiss message"}>{siswatiMode ? "Vala" : "Dismiss"}</button></div>}
      {busy && <div className="mia-message-row is-assistant"><div className="mia-message-avatar">Λ</div><div className="mia-message-bubble mia-thinking"><LoaderCircle size={15}/> {siswatiMode ? "MIΛ uyacabanga…" : "MIΛ is thinking…"}</div></div>}
      {draft.length > 0 && <section className="mia-timetable-review">
        <div className="mia-review-heading"><CalendarDays size={17}/><div><strong>{siswatiMode ? "Hlola luhlelo lwetifundvo lolutfolakele" : "Review extracted timetable"}</strong><span>{draft.length} {siswatiMode ? "tintfo letitfolakele · Akukagcinwa lutfo" : "entries detected · Nothing saved yet"}</span></div></div>
        <div className="mia-table-scroll"><table><thead><tr><th>{siswatiMode ? "Lilanga" : "Day"}</th><th>{siswatiMode ? "Sifundvo / umsebenti" : "Subject / activity"}</th><th>{siswatiMode ? "Sikhatsi" : "Time"}</th></tr></thead><tbody>{draft.map((entry,i)=><tr key={i}>
          <td><select aria-label={siswatiMode ? "Lungisa lilanga leluhlelo" : "Edit timetable day"} value={entry.day_of_week} onChange={e=>setDraft(current=>current.map((row,index)=>index===i?{...row,day_of_week:Number(e.target.value)}:row))}>{days.map((day,index)=><option key={day} value={index}>{siswatiMode ? ["Lisontfo","uMsombuluko","uLwesibili","uLwesitsatfu","uLwesine","uLwesihlanu","uMgcibelo"][index] : day}</option>)}</select></td>
          <td><select aria-label={siswatiMode ? "Lungisa sifundvo seluhlelo" : "Edit timetable subject"} value={entry.subject_name || entry.title} onChange={e=>setDraft(current=>current.map((row,index)=>index===i?{...row,subject_name:e.target.value,title:e.target.value}:row))}><option value={entry.subject_name || entry.title}>{entry.subject_name || entry.title || (siswatiMode ? "Khetsa sifundvo" : "Choose subject")}</option>{subjects.filter(subject=>subject.name!==(entry.subject_name||entry.title)).map(subject=><option key={subject.id} value={subject.name}>{subject.name}</option>)}</select></td>
          <td><div className="mia-time-edit"><input aria-label={siswatiMode ? "Sikhatsi sekucala" : "Start time"} type="time" value={entry.starts_at} onChange={e=>setDraft(current=>current.map((row,index)=>index===i?{...row,starts_at:e.target.value}:row))}/><input aria-label={siswatiMode ? "Sikhatsi sekuphela" : "End time"} type="time" value={entry.ends_at} onChange={e=>setDraft(current=>current.map((row,index)=>index===i?{...row,ends_at:e.target.value}:row))}/></div></td>
          <td><button type="button" className="mia-remove-entry" onClick={()=>setDraft(current=>current.filter((_,index)=>index!==i))} aria-label={siswatiMode ? "Susa lokufakiwe eluhlelweni" : "Remove timetable entry"}>×</button></td>
        </tr>)}</tbody></table></div>
        <p>{siswatiMode ? "Ngaphambi kwekugcina, tjela MIΛ kutsi lolu luhlobo luni lweluhlelo. Tifundvo tesikolo netikhatsi takho tekufundza titawugcinwa ngehlukana." : "Before saving, tell MIΛ which timetable this is. School lessons and your own study sessions will be stored separately."}</p>
        <div className="mia-kind-options"><button className={timetableKind === "school" ? "selected" : ""} onClick={()=>setTimetableKind("school")}><BookOpen size={15}/>{siswatiMode ? "Luhlelo lwesikolo" : "School timetable"}</button><button className={timetableKind === "personal" ? "selected" : ""} onClick={()=>setTimetableKind("personal")}><CalendarDays size={15}/>{siswatiMode ? "Luhlelo lwakho lwekufundza" : "Personal study timetable"}</button></div>
        <button className="mia-confirm-button" disabled={!timetableKind || busy} onClick={()=>void saveTimetable()}><CheckCircle2 size={16}/>{siswatiMode ? "Cinisekisa uphindze ugcine luhlelo" : "Confirm and save timetable"}</button>
      </section>}
      {flashcards.length > 0 && <section className="mia-visual-flashcards" aria-label={siswatiMode ? "Emakhadi ekukhumbula" : "Interactive flashcards"}>
        <div className="mia-flashcard-heading"><div><span><Brain size={15}/> {siswatiMode ? "KUKHUMBULA NGEKUTIJWAYETA" : "ACTIVE RECALL"}</span><strong>{siswatiMode ? "Emakhadi ekukhumbula" : "Visual flashcards"}</strong><small>{siswatiMode ? "Cindzetela likhadi kute ubone imphendvulo" : "Tap the card to reveal the answer"}</small></div><span className="mia-flashcard-count">{flashcardIndex+1} / {flashcards.length}</span></div>
        <button type="button" className={"mia-flashcard "+(flashcardFlipped?"flipped":"")} onClick={()=>setFlashcardFlipped(value=>!value)} aria-label={siswatiMode ? "Phendvula likhadi" : "Flip flashcard"}>
          <span className="mia-flashcard-decoration"><Sparkles size={19}/><i/><i/><i/></span>
          <span className="mia-flashcard-cue">{flashcards[flashcardIndex].visualCue || "🧠"} <small>{siswatiMode ? "LUSITO LWESITHOMBE SEKUKHUMBULA" : "VISUAL MEMORY CUE"}</small></span>
          <span className="mia-flashcard-side">{flashcardFlipped?(siswatiMode?"KHUMBULA LOKU":"REMEMBER THIS"):(siswatiMode?"CABANGA NGALOKU":"THINK ABOUT IT")}</span>
          <strong>{flashcardFlipped?flashcards[flashcardIndex].back:flashcards[flashcardIndex].front}</strong>
          <small>{flashcardFlipped?(siswatiMode?"Imphendvulo · Cindzetela ubone umbuto":"Answer · Tap to see question"):(siswatiMode?"Umbuto · Cindzetela ubone imphendvulo":"Question · Tap to reveal")}</small>
        </button>
        <div className="mia-flashcard-controls">
          <button type="button" onClick={()=>{setFlashcardIndex(value=>(value-1+flashcards.length)%flashcards.length);setFlashcardFlipped(false);}}><ChevronLeft size={16}/>{siswatiMode ? "Emuva" : "Previous"}</button>
          <button type="button" onClick={()=>setFlashcardFlipped(value=>!value)}><RotateCw size={15}/>{siswatiMode ? "Phendvula" : "Flip"}</button>
          <button type="button" onClick={()=>{setFlashcardIndex(value=>(value+1)%flashcards.length);setFlashcardFlipped(false);}}>{siswatiMode ? "Lokulandzelako" : "Next"} <ChevronRight size={16}/></button>
        </div>
      </section>}
      {saved && <div className="mia-saved-note"><CheckCircle2 size={15}/> {siswatiMode ? "Luhlelo lugcinwe ngemphumelelo." : "Timetable saved successfully."}</div>}
      {error && <div className="mia-error" role="alert">{error}</div>}
    {!restoring && messages.length === 0 && draft.length === 0 && <section className="mia-help-options" aria-label={siswatiMode ? "Khetsa lusito lwekufundza lweMIΛ" : "Choose MIΛ learning support"}>
      <div className="mia-help-options-heading"><div><span className="eyebrow">{siswatiMode ? "KUFUNDZA KWAKHO, NGENDLELA YAKHO" : "YOUR LEARNING, YOUR WAY"}</span><strong>{siswatiMode ? "Sifundza ini lamuhla?" : "What are we learning today?"}</strong><small>{siswatiMode ? "Khetsa lusito loludzingako. MIΛ isebentisa lizinga lakho, tifundvo, kharikhulamu kanye nekuchubeka kwakho ekufundzeni kute ikusize." : "Choose what you need. MIΛ uses your level, subjects, curriculum and learning progress to tailor its support."}</small></div><span className="mia-help-options-context">{subjects.length} {siswatiMode ? "tifundvo" : "subjects"}</span></div>
      <div className="mia-help-groups">
        {helpOptionGroups.map(group => {
          const options = helpOptions.filter(option => group.options.includes(option.id as never) && (!option.tertiaryOnly || isTertiaryLearner));
          if (!options.length) return null;
          return <section className="mia-help-group" key={group.id}>
            <div className="mia-help-group-heading"><strong>{siswatiMode ? (siswatiGroupCopy[group.id]?.title || group.title) : group.title}</strong><span>{siswatiMode ? (siswatiGroupCopy[group.id]?.description || group.description) : group.description}</span></div>
            <div className="mia-help-options-grid">
              {options.map(option=>{
                const Icon=option.icon;
                return <button type="button" className="mia-help-option" key={option.id} disabled={busy} aria-busy={busy} onClick={()=>{void sendMessage(option.prompt);}}>
                  <span className={"mia-help-option-icon "+option.id}><Icon size={18}/></span>
                  <span className="mia-help-option-copy"><strong>{siswatiMode ? (siswatiHelpCopy[option.id]?.title || option.title) : option.title}</strong><small>{siswatiMode ? (siswatiHelpCopy[option.id]?.description || option.description) : option.description}</small></span>
                  <span className="mia-help-option-arrow" aria-hidden="true">↗</span>
                </button>;
              })}
            </div>
          </section>;
        })}
      </div>
      {subjects.length>0&&<p className="mia-help-options-subjects">{siswatiMode ? "Ngikulungele kukusita nge:" : "Ready to support:"} {subjects.map(subject=>subject.name).join(" · ")}</p>}
    </section>}
    </div>
    {attachment && <div className="mia-attachment-preview"><Paperclip size={15}/><span>{attachment.name}</span>{attachment.type.startsWith("image/") && <button type="button" onClick={()=>void reviewTimetable()} title={siswatiMode ? "Sebentisa lesitfombe njengeluhlelo" : "Import this image as a timetable"}>{siswatiMode ? "Funda luhlelo" : "Read timetable"}</button>}<button type="button" onClick={()=>setAttachment(null)} aria-label={siswatiMode ? "Susa lifayela" : "Remove attachment"}><X size={14}/></button></div>}
    <form className="mia-composer" onSubmit={event=>{event.preventDefault(); void sendMessage();}}>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown,text/csv,application/json,application/xml,.txt,.md,.csv,.json,.xml,.html,.pdf,.docx,.pptx,.xlsx" hidden onChange={event=>{const file=event.target.files?.[0];if(file){const ext=file.name.split(".").pop()?.toLowerCase()||"";const allowed=file.type.startsWith("image/")&&["image/jpeg","image/png","image/webp"].includes(file.type)||["pdf","txt","md","csv","json","xml","html","docx","pptx","xlsx"].includes(ext);if(!allowed){setError(siswatiMode ? "Namatsisela sitfombe noma lifayela le-PDF, DOCX, PPTX, XLSX, TXT, Markdown, CSV, JSON noma XML." : "Attach an image, PDF, DOCX, PPTX, XLSX, TXT, Markdown, CSV, JSON or XML file.");}else if(file.size>4*1024*1024){setError(siswatiMode ? "Khetsa lifayela lelingaphansi kwa-4 MB." : "Choose a file smaller than 4 MB.");}else{setError("");setAttachment(file);}}event.currentTarget.value="";}}/>
      <button type="button" className="mia-attach-button" onClick={()=>fileRef.current?.click()} title={siswatiMode ? "Namatsisela sitfombe, PDF noma lifayela lombhalo" : "Attach an image, PDF or text file"} aria-label={siswatiMode ? "Namatsisela lifayela" : "Attach a file"}><Paperclip size={19}/></button>
      <textarea ref={inputRef} value={text} onChange={event=>setText(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void sendMessage();}}} placeholder={siswatiMode ? "Bhalela MIΛ ngaloko lokufundzako…" : "Message MIΛ about your studies…"} rows={1} maxLength={3000}/>
      <button type="submit" className="mia-send-button" disabled={busy || (!text.trim() && !attachment)} title={attachment ? (siswatiMode ? "Tfumela lifayela" : "Send attachment") : (siswatiMode ? "Tfumela umlayeto" : "Send message")} aria-label={attachment ? (siswatiMode ? "Tfumela lifayela" : "Send attachment") : (siswatiMode ? "Tfumela umlayeto" : "Send message")}>{busy?<LoaderCircle size={18} className="mia-spin"/>:<Send size={18}/>}</button>
    </form>
    <div className="mia-footnote">{siswatiMode ? "Kugcilisa ekufundzeni · Timphendvulo letimfisha · Lusito lwekufundza" : "Study-focused · Short answers · Learning support"}</div>
  </section>;
}
