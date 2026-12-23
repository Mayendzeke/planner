import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, X, Plus, LoaderCircle, CalendarDays, CheckCircle2, BookOpen, ChevronLeft, ChevronRight, RotateCw, Brain, Sparkles, MessageCircle, FileText, Target, Search, Pencil, Trash2, Clock3, ArrowLeft, GraduationCap, ChevronDown, Copy, Check, Volume2, Mic } from "lucide-react";
import "./MiaFullscreen.css";
import "./MiaEmbedded.css";
import "./MiaViewportPolish.css";
import MiaMessageContent from "./MiaMessageContent";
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
type MiaTeachingMode = "adaptive" | "step_by_step" | "socratic" | "visual" | "revision";
type MiaSpeechAlternative = { transcript: string };
type MiaSpeechResult = ArrayLike<MiaSpeechAlternative>;
type MiaSpeechEvent = { resultIndex: number; results: ArrayLike<MiaSpeechResult> };
type MiaSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: MiaSpeechEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type MiaSpeechWindow = Window & {
  SpeechRecognition?: new () => MiaSpeechRecognition;
  webkitSpeechRecognition?: new () => MiaSpeechRecognition;
};
const miaTeachingModeValues: MiaTeachingMode[] = ["adaptive", "step_by_step", "socratic", "visual", "revision"];
function initialMiaTeachingMode(): MiaTeachingMode {
  try {
    const saved = window.localStorage.getItem("studyspace-mia-teaching-mode");
    return miaTeachingModeValues.includes(saved as MiaTeachingMode) ? saved as MiaTeachingMode : "adaptive";
  } catch { return "adaptive"; }
}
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
  const subjectNames = (Array.isArray(subjects) ? subjects : [])
    .filter((subject): subject is Subject => Boolean(subject && typeof subject.name === "string"))
    .map(subject => subject.name.trim()).filter(Boolean).slice(0, 5);
  const level = typeof profile?.level === "string" ? profile.level.trim() : "";
  const grade = typeof profile?.grade === "string" ? profile.grade.trim() : "";
  const context = [level, grade].filter(Boolean).join(" · ") || (siswati ? "tifundvo takho" : "your studies");
  if (siswati) {
    return "NginguMIΛ, umngani wakho wekufundza. Ngikulungele kukusita nge " + context + (subjectNames.length ? " ku " + subjectNames.join(", ") : "") + ". Khetsa lusito loludzingako lapha ngentasi, noma ungibute nganoma yini lephathelene nekufundza kwakho.";
  }
  return "I’m MIΛ, your personal learning companion. I’m ready to help with " + context + (subjectNames.length ? " in " + subjectNames.join(", ") : "") + ". Choose a starting point below, or ask me anything related to your learning.";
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

const featuredHelpIds = new Set(["topic", "homework", "practice", "revision", "materials", "plan"]);
const additionalHelpIds = new Set(["weak-areas", "exam-materials", "summary", "research", "flashcards", "notes", "language", "writing", "coding"]);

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

type MiaGuidedFollowUp = {
  id: "simpler" | "example" | "check";
  title: string;
  prompt: string;
  icon: typeof BookOpen;
};
const miaGuidedFollowUps: MiaGuidedFollowUp[] = [
  {
    id: "simpler",
    title: "Explain more simply",
    prompt: "Re-explain the key idea in your immediately previous answer using simpler words and a different everyday analogy. Keep it appropriate to my grade and curriculum, define any essential term, and do not repeat the whole previous answer.",
    icon: Sparkles,
  },
  {
    id: "example",
    title: "Show a worked example",
    prompt: "Give me one fresh worked example of the idea in your immediately previous answer. Show each important step and explain why it is taken. Include units and check the final result where relevant. Do not turn this into a formal quiz or assessment.",
    icon: BookOpen,
  },
  {
    id: "check",
    title: "Check my understanding",
    prompt: "Ask me one short, age-appropriate question to check whether I understand the main idea in your immediately previous answer. Wait for my attempt before revealing the answer. Give a small hint only if I ask. This is one conversational learning check, not a quiz or formal assessment.",
    icon: Brain,
  },
];
const siswatiGuidedFollowUpTitles: Record<MiaGuidedFollowUp["id"], string> = {
  simpler: "Chaza ngendlela lelula",
  example: "Bonisa sibonelo lesisebentako",
  check: "Hlola kucondza kwami",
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

export default function MiaChat({ profile, subjects: suppliedSubjects, variant = "studio", onClose, initialAttachment, initialPrompt, onAttachmentConsumed }: {
  profile: StudentProfile;
  subjects: Subject[];
  variant?: "studio" | "floating";
  onClose?: () => void;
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
  const [historyLoading, setHistoryLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [moreToolsOpen, setMoreToolsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [siswatiMode, setSiswatiMode] = useState(() => subjects.length === 1 && /siswati/i.test(subjects[0]?.name || ""));
  const [teachingMode, setTeachingMode] = useState<MiaTeachingMode>(initialMiaTeachingMode);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const recognitionRef = useRef<MiaSpeechRecognition | null>(null);
  const welcomeText = createWelcome(profile, subjects, siswatiMode);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [copyFailedMessageId, setCopyFailedMessageId] = useState<string | null>(null);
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
  const [transcriptResetToken, setTranscriptResetToken] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const isFloating = variant === "floating";
  const isTertiaryLearner = /college|university|tertiary/i.test(learnerLevel);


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
      setDraft([]); setError(""); setRestoreNotice("");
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
    try { window.localStorage.setItem("studyspace-mia-teaching-mode", teachingMode); }
    catch { /* The selected mode remains active for this session when storage is unavailable. */ }
  }, [teachingMode]);

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    recognitionRef.current?.abort();
    recognitionRef.current = null;
  }, []);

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
    async function prepareFreshChat() {
      setRestoring(true);
      setRestoreNotice("");
      // Every visit to MIΛ starts a new, empty conversation. Prior chats are
      // loaded only when the learner explicitly chooses one from the history rail.
      setConversationId(null);
      setMessages([]);
      setDraft([]);
      setFlashcards([]);
      setFlashcardIndex(0);
      setFlashcardFlipped(false);
      if (!supabase) {
        if (alive) setRestoreNotice("MIΛ cannot reach StudySpace to verify your sign-in. Check your connection and retry.");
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
        if (!userData.user?.id) throw new Error("Your sign-in has expired. Sign in again to use MIΛ.");
        if (!alive) return;
        // Deliberately do not query the latest conversation or its messages.
        // History remains available through refreshConversationHistory and
        // openSavedConversation, which require an explicit learner action.
        setConversationId(null);
        setMessages([]);
      } catch (reason) {
        if (alive) {
          const detail = reason instanceof Error ? reason.message : "Your sign-in could not be verified.";
          setRestoreNotice("MIΛ could not verify your sign-in. Check your connection or sign in again, then retry. " + detail);
        }
      } finally {
        if (alive) setRestoring(false);
      }
    }
    void prepareFreshChat();
    return () => { alive = false; };
  }, [restoreAttempt]);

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

  useEffect(() => {
    if (transcriptResetToken === 0) return;
    const frame = window.requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: 0, behavior: "auto" });
      keepTranscriptAtBottomRef.current = false;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [transcriptResetToken]);
  useEffect(() => {
    const node = inputRef.current;
    if (!node) return;
    if (text.length === 0) {
      node.style.height = "48px";
      node.style.overflowY = "hidden";
      return;
    }
    node.style.height = "auto";
    const nextHeight = Math.min(Math.max(node.scrollHeight, 48), 168);
    node.style.height = nextHeight + "px";
    node.style.overflowY = node.scrollHeight > 168 ? "auto" : "hidden";
  }, [text]);

  async function copyAssistantReply(message: ChatMessage) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable.");
      await navigator.clipboard.writeText(message.content);
      setCopiedMessageId(message.id);
      setCopyFailedMessageId(null);
      window.setTimeout(() => setCopiedMessageId(current => current === message.id ? null : current), 1800);
    } catch {
      setCopiedMessageId(null);
      setCopyFailedMessageId(message.id);
      window.setTimeout(() => setCopyFailedMessageId(current => current === message.id ? null : current), 2400);
    }
  }


  function speakAssistantReply(message: ChatMessage) {
    if (speakingMessageId === message.id) {
      window.speechSynthesis?.cancel();
      setSpeakingMessageId(null);
      return;
    }
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setVoiceNotice(siswatiMode ? "Kufundza ngemlomo akusekelwa yilesi siphequluli." : "Read aloud is not supported by this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const spokenText = message.content
      .replace(/\x60\x60\x60[\s\S]*?\x60\x60\x60/g, "Code block omitted.")
      .replace(/https?:\/\/\S+/g, "link")
      .replace(/[#*_\x60>|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!spokenText) return;
    const voices = window.speechSynthesis.getVoices();
    const voice = siswatiMode
      ? voices.find(item => /^ss(?:-|$)/i.test(item.lang))
      : voices.find(item => /^en-GB/i.test(item.lang)) || voices.find(item => /^en-ZA/i.test(item.lang)) || voices.find(item => /^en/i.test(item.lang));
    if (siswatiMode && !voice) {
      setVoiceNotice("Ayikho livi leSiSwati lelifakiwe kule divayisi. Ungafundza umbhalo noma ufake livi leSiSwati kusethingi sedivayisi.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = voice?.lang || (siswatiMode ? "ss-SZ" : "en-GB");
    if (voice) utterance.voice = voice;
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.onend = () => setSpeakingMessageId(current => current === message.id ? null : current);
    utterance.onerror = () => {
      setSpeakingMessageId(current => current === message.id ? null : current);
      setVoiceNotice(siswatiMode ? "Kufundza ngemlomo kuyekiswe yilesi divayisi." : "Read aloud stopped. Try again or check your device audio settings.");
    };
    setVoiceNotice("");
    setSpeakingMessageId(message.id);
    window.speechSynthesis.speak(utterance);
  }

  function toggleVoiceInput() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const speechWindow = window as MiaSpeechWindow;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setVoiceNotice(siswatiMode
        ? "Kufaka umbhalo ngelivi akusekelwa kulesi siphequluli. Ungabhala umlayeto wakho."
        : "Voice typing is not supported in this browser. You can still type your message.");
      return;
    }
    try {
      const recognition = new Recognition();
      recognitionRef.current = recognition;
      recognition.lang = siswatiMode ? "ss-SZ" : "en-ZA";
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onresult = event => {
        const transcript = Array.from({ length: event.results.length - event.resultIndex }, (_, index) =>
          event.results[event.resultIndex + index]?.[0]?.transcript || ""
        ).join(" ").trim();
        if (transcript) setText(current => [current.trim(), transcript].filter(Boolean).join(current.trim() ? " " : ""));
      };
      recognition.onerror = event => {
        const detail = event.error === "not-allowed"
          ? (siswatiMode ? "Vumela imvume yemakrofoni ku-browser kute usebentise live." : "Allow microphone access in your browser to use voice typing.")
          : event.error === "language-not-supported"
            ? (siswatiMode ? "Lulwimi lweSiSwati alusekelwa nguloku kufaka live kule divayisi." : "This device does not support voice typing in the selected language.")
            : (siswatiMode ? "Kufaka umbhalo ngelivi akukaphumeleli. Phindza wetame." : "Voice typing did not complete. Please try again.");
        setVoiceNotice(detail);
      };
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      setVoiceNotice("");
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setVoiceNotice(siswatiMode ? "Makrofoni ayikakhoni kucala. Hlola imvume bese uphindza wetame." : "The microphone could not start. Check permissions and retry.");
    }
  }

  async function sendMessage(overrideText?: string) {
    const value = (overrideText ?? text).trim();
    if ((!value && !attachment) || busy) return;
    window.speechSynthesis?.cancel();
    setSpeakingMessageId(null);
    recognitionRef.current?.stop();
    setListening(false);
    setVoiceNotice("");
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
        action: "chat", message: displayMessage + (uploaded?.textContent ? "\n\nATTACHED FILE (" + uploaded.name + "):\n" + uploaded.textContent.slice(0, 20000) + (uploaded.textContent.length > 20000 ? "\n\n[STUDYSPACE EXTRACTION NOTICE: Only the first 20,000 characters were extracted. This may not include the entire file. Ask for a specific section or provide a shorter extract for complete review.]" : "") : ""), attachment: uploaded?.data ? uploaded : null, conversationId, learningLanguage: nextSiswatiMode ? "SiSwati" : undefined, learningMode: teachingMode,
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
    window.speechSynthesis?.cancel();
    setSpeakingMessageId(null);
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setListening(false);
    setVoiceNotice("");
    keepTranscriptAtBottomRef.current = false;
    setTranscriptResetToken(value => value + 1);
    setSiswatiMode(false);
    setMoreToolsOpen(false);
    setConversationId(null);
    setMessages([]);
    setDraft([]);
    setText("");
    setAttachment(null);
    setHistorySearch("");
    setError("");
    setRestoreNotice("");
    setSaved(false);
    setTimetableKind("");
    setFlashcards([]);
    setFlashcardIndex(0);
    setFlashcardFlipped(false);
  }

  const learnerName = (typeof profile?.preferredName === "string" && profile.preferredName.trim()) || (typeof profile?.fullName === "string" ? profile.fullName.trim().split(/\s+/)[0] : "");
  const activeConversationTitle = conversations.find(item => item.id === conversationId)?.title || (siswatiMode ? "Incociswano lensha" : "New chat");
  const studyPanelMaterials = [...messages].reverse()
    .find(message => message.role === "assistant" && message.sources?.some(source => source.kind === "studyspace_material"))
    ?.sources?.filter(source => source.kind === "studyspace_material") || [];
  const flashcardsPrompt = helpOptions.find(option => option.id === "flashcards")?.prompt
    || "Create a short set of revision flashcards from the most recent explanation in this chat.";

  return <section className={"mia-shell " + (isFloating ? "mia-floating-shell" : "mia-studio-shell mia-history-fixed")} aria-label={siswatiMode ? "Umsiti wekufundza weMIΛ" : "MIΛ learning assistant"}>
    <header className="mia-header">
      <div className="mia-header-leading">
        <div className="mia-brand-copy">
          <strong>MIΛ</strong>
          <span>{siswatiMode ? "UMNGANI WEKUFUNDZA" : "LEARNING COMPANION"}</span>
        </div>
      </div>
      <div className="mia-header-context"><strong>{messages.length ? activeConversationTitle : (siswatiMode ? "Indzawo yakho yekufundza" : "Your learning space")}</strong><span>{learnerLevel || (siswatiMode ? "Kufundza" : "Learning")} · {subjects.length} {siswatiMode ? "tifundvo" : "subjects"}</span></div>
      <div className="mia-header-actions">
        {!isFloating && <button type="button" className="mia-header-new-chat" onClick={newChat} title={siswatiMode ? "Cala incociswano lensha" : "Start a new chat"}><Plus size={16}/><span>{siswatiMode ? "Incociswano lensha" : "New chat"}</span></button>}
        {onClose && <button type="button" className="mia-icon-button" onClick={onClose} aria-label={siswatiMode ? "Vala MIΛ" : "Close MIΛ"}><X size={18}/></button>}
      </div>
    </header>
    <aside id="mia-history-drawer" className="mia-history-drawer" aria-label={siswatiMode ? "Tincociswano letigcinwe kuMIΛ" : "Saved MIΛ conversations"}>
      <div className="mia-history-top">
        <div className="mia-history-heading">
          <strong>{siswatiMode ? "TINCocisWANO" : "Your conversations"}</strong>
          <span>{siswatiMode ? "Khetsa incociswano lofuna kuyichubeka" : "Choose a conversation to continue"}</span>
        </div>
      </div>
      <div className="mia-history-caption">{siswatiMode ? "Imilando yakho iyimfihlo" : "Saved to your StudySpace account"}</div>
      <label className="mia-history-search" title={siswatiMode ? "Funa tincociswano" : "Search conversations"}><Search size={16}/><input value={historySearch} onChange={event => setHistorySearch(event.target.value)} placeholder={siswatiMode ? "Funa tincociswano…" : "Search conversations…"} aria-label={siswatiMode ? "Funa umlando weMIΛ" : "Search conversations"}/></label>
      <div className="mia-history-section-label"><span>{siswatiMode ? "TINCocisWANO TAKAMUVA" : "RECENT CHATS"}</span><span>{conversations.length}</span></div>
      <div className="mia-history-list">
        {historyLoading && <div className="mia-history-empty">{siswatiMode ? "Kulayishwa tincociswano takho…" : "Loading your conversations…"}</div>}
        {!historyLoading && conversations.filter(item => item.title.toLowerCase().includes(historySearch.trim().toLowerCase())).map(item => <div key={item.id} className={"mia-history-item" + (conversationId === item.id ? " is-current" : "")}>
          {renamingId === item.id ? <form className="mia-history-rename" onSubmit={event => { event.preventDefault(); void saveConversationTitle(item.id); }}><input autoFocus value={renameValue} maxLength={80} onChange={event => setRenameValue(event.target.value)} aria-label={siswatiMode ? "Sihloko sencociswano" : "Conversation title"}/><button type="submit" aria-label={siswatiMode ? "Gcina sihloko" : "Save title"}>{siswatiMode ? "Gcina" : "Save"}</button><button type="button" onClick={() => setRenamingId(null)} aria-label={siswatiMode ? "Khansela kushintja libito" : "Cancel rename"}>×</button></form> : <>
            <button type="button" className="mia-history-open" onClick={() => void openSavedConversation(item.id)} disabled={busy} title={item.title || "New MIΛ chat"}><MessageCircle size={15}/><span className="mia-history-copy"><span className="mia-history-title">{item.title || "New MIΛ chat"}</span><small><Clock3 size={11}/> {new Date(item.updated_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</small></span></button>
            <div className="mia-history-item-actions"><button type="button" onClick={() => {setRenamingId(item.id);setRenameValue(item.title);}} aria-label={siswatiMode ? "Shintja sihloko sencociswano" : "Rename conversation"} title={siswatiMode ? "Shintja libito" : "Rename"}><Pencil size={13}/></button><button type="button" onClick={() => void deleteSavedConversation(item.id)} aria-label={siswatiMode ? "Susa incociswano" : "Delete conversation"} title={siswatiMode ? "Susa" : "Delete"}><Trash2 size={13}/></button></div>
          </>}
        </div>)}
        {!historyLoading && conversations.filter(item => item.title.toLowerCase().includes(historySearch.trim().toLowerCase())).length === 0 && <div className="mia-history-empty">{historySearch ? siswatiMode ? "Kute tincociswano letihambisana nalokufunile." : "No conversations match your search." : siswatiMode ? "Kute tincociswano." : "No chats yet."}</div>}
      </div>
      {historyError && <div className="mia-history-error" role="status">{historyError}<button type="button" onClick={() => setHistoryError("")}>{siswatiMode ? "Vala" : "Dismiss"}</button></div>}
      <div className="mia-history-footer"><span className="mia-history-status-dot"/><span>{siswatiMode ? "Umlando wakho uyimfihlo ku-akhawunti yakho yeStudySpace" : "Your history is private to your StudySpace account"}</span></div>
    </aside>
    <div className="mia-chat-main">
    <div className="mia-context-strip">
      <span className="mia-context-profile"><GraduationCap size={14}/>{learnerLevel || (siswatiMode ? "Kufundza kwakho" : "Learning profile")}</span>
      {learnerGrade && <span className="mia-context-chip">{learnerGrade}</span>}
      {learnerCurriculum && <span className="mia-context-chip">{learnerCurriculum}</span>}
      <span className="mia-context-subjects">{subjects.length} {siswatiMode ? "tifundvo letibhalisiwe" : "registered subjects"}</span>
      <label className="mia-teaching-mode">
        <span>{siswatiMode ? "INDLELA YEKUFUNDZISA" : "TEACHING STYLE"}</span>
        <select className="mia-teaching-mode-select" value={teachingMode} onChange={event => {
          const selectedMode = event.target.value as MiaTeachingMode;
          setTeachingMode(selectedMode);
          try { window.localStorage.setItem("studyspace-mia-teaching-mode", selectedMode); }
          catch { /* The selection remains active for this chat session when storage is unavailable. */ }
        }} aria-label={siswatiMode ? "Khetsa indlela yekufundzisa" : "Choose teaching style"}>
          <option value="adaptive">{siswatiMode ? "Kuhambisana nami" : "Adaptive tutor"}</option>
          <option value="step_by_step">{siswatiMode ? "Tinyatselo ngelilodwa" : "Step by step"}</option>
          <option value="socratic">{siswatiMode ? "Ngibute kancane" : "Guided questions"}</option>
          <option value="visual">{siswatiMode ? "Kufundza ngetibonwa" : "Visual learning"}</option>
          <option value="revision">{siswatiMode ? "Kubuyeketa" : "Revision focus"}</option>
        </select>
      </label>
    </div>
    {messages.length > 0 && <nav className="mia-quick-actions" aria-label={siswatiMode ? "Tindlela tekufundza teMIΛ" : "MIΛ learning actions"}>
      <span className="mia-quick-actions-label">{siswatiMode ? "LUSITO LOLWENGEZIWE" : "KEEP LEARNING"}</span>
      {helpOptions.filter(option => ["topic", "revision", "summary", "flashcards"].includes(option.id)).map(option => (
        <button type="button" key={option.id} disabled={busy} title={siswatiMode ? (siswatiHelpCopy[option.id]?.description || option.description) : option.description} onClick={() => { void sendMessage(option.prompt); }}>{siswatiMode ? (siswatiHelpCopy[option.id]?.title || option.title) : option.title}</button>
      ))}
    </nav>}
    <div className="mia-messages" ref={scrollRef} onScroll={handleTranscriptScroll} tabIndex={0} aria-label={siswatiMode ? "Umlando wetincociswano teMIΛ" : "MIΛ conversation history"}>
      {messages.map(message => <article key={message.id} className={"mia-message-row " + (message.role === "user" ? "is-user" : "is-assistant")}>
        {message.role === "assistant" && <div className="mia-message-avatar" aria-hidden="true"><Sparkles size={16}/></div>}
        <div className="mia-message-column">
          <div className="mia-message-header">
            <strong>{message.role === "assistant" ? "MIΛ" : (siswatiMode ? "Wena" : "You")}</strong>
            <span>{message.role === "assistant" ? (siswatiMode ? "UMNGANI WEKUFUNDZA" : "LEARNING COMPANION") : (siswatiMode ? "UMLAYETO WAKHO" : "YOUR MESSAGE")}</span>
          </div>
          <div className="mia-message-bubble">
            {message.role === "assistant"
              ? <MiaMessageContent content={message.content}/>
              : <p className="mia-user-content">{message.content}</p>}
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
          {message.role === "assistant" && message.content.trim() && <div className="mia-message-actions">
            <button type="button" className="mia-copy-answer" onClick={() => void copyAssistantReply(message)} aria-live="polite" aria-label={copiedMessageId === message.id ? (siswatiMode ? "Imphendvulo ikopishiwe" : "Answer copied") : (siswatiMode ? "Kopa imphendvulo" : "Copy answer")} title={copyFailedMessageId === message.id ? (siswatiMode ? "Kukopa akukavumeleki" : "Copy is unavailable") : (siswatiMode ? "Kopa imphendvulo" : "Copy answer")}>
              {copiedMessageId === message.id ? <Check size={14}/> : <Copy size={14}/>}
              <span>{copiedMessageId === message.id ? (siswatiMode ? "Ikopishiwe" : "Copied") : copyFailedMessageId === message.id ? (siswatiMode ? "Akukavumeleki" : "Unavailable") : (siswatiMode ? "Kopa imphendvulo" : "Copy answer")}</span>
            </button>
            <button type="button" className="mia-speak-answer" onClick={() => speakAssistantReply(message)} aria-label={speakingMessageId === message.id ? (siswatiMode ? "Yekelisa kufundza" : "Stop reading answer") : (siswatiMode ? "Fundza imphendvulo ngemlomo" : "Read answer aloud")} title={speakingMessageId === message.id ? (siswatiMode ? "Yekelisa kufundza" : "Stop reading") : (siswatiMode ? "Fundza ngemlomo" : "Read aloud")}>
              <Volume2 size={14}/>
              <span>{speakingMessageId === message.id ? (siswatiMode ? "Yekelisa" : "Stop") : (siswatiMode ? "Lalela" : "Read aloud")}</span>
            </button>
            {!busy && messages[messages.length - 1]?.id === message.id && <div className="mia-guided-followups" role="group" aria-label={siswatiMode ? "Tindlela tekuchubeka nekufundza" : "Continue learning"}>
              {miaGuidedFollowUps.map(option => {
                const Icon = option.icon;
                return <button
                  type="button"
                  key={option.id}
                  className="mia-guided-followup"
                  data-follow-up={option.id}
                  disabled={busy}
                  title={siswatiMode ? siswatiGuidedFollowUpTitles[option.id] : option.title}
                  onClick={() => { void sendMessage(option.prompt); }}
                >
                  <Icon size={13}/>
                  <span>{siswatiMode ? siswatiGuidedFollowUpTitles[option.id] : option.title}</span>
                </button>;
              })}
            </div>}
          </div>}
        </div>
      </article>)}
      {restoring && messages.length === 0 && <div className="mia-message-row is-assistant" role="status"><div className="mia-message-avatar" aria-hidden="true"><Sparkles size={16}/></div><div className="mia-message-bubble mia-thinking"><LoaderCircle size={15}/> {siswatiMode ? "Silungiselela incociswano lensha…" : "Preparing a new chat…"}</div></div>}
      {restoreNotice && <div className="mia-error mia-restore-notice" role="status"><span>{restoreNotice}</span><button type="button" onClick={() => setRestoreAttempt(value => value + 1)}>{siswatiMode ? "Phindza wetame" : "Retry"}</button><button type="button" onClick={() => setRestoreNotice("")} aria-label={siswatiMode ? "Vala umlayeto" : "Dismiss message"}>{siswatiMode ? "Vala" : "Dismiss"}</button></div>}
      {busy && <div className="mia-message-row is-assistant" role="status" aria-live="polite"><div className="mia-message-avatar" aria-hidden="true"><Sparkles size={16}/></div><div className="mia-message-column"><div className="mia-message-header"><strong>MIΛ</strong><span>{siswatiMode ? "UMNGANI WEKUFUNDZA" : "LEARNING COMPANION"}</span></div><div className="mia-message-bubble mia-thinking"><span className="mia-thinking-dots" aria-hidden="true"><i/><i/><i/></span><span>{siswatiMode ? "MIΛ uyacabanga…" : "MIΛ is thinking…"}</span></div></div></div>}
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
      <div className="mia-start-hero">
        <div className="mia-start-kicker"><span className="mia-start-mark"><GraduationCap size={19}/></span><span>{siswatiMode ? "INDZAWO YAKHO YEKUFUNDZA" : "YOUR PERSONAL LEARNING SPACE"}</span><i/></div>
        <h1>{siswatiMode ? (learnerName ? "Sawubona, " + learnerName + "." : "Sawubona.") : (learnerName ? "Good to see you, " + learnerName + "." : "Welcome to MIΛ.")}</h1>
        <p>{welcomeText}</p>
        <div className="mia-start-context">
          {learnerLevel && <span><GraduationCap size={13}/>{learnerLevel}</span>}
          {learnerGrade && <span>{learnerGrade}</span>}
          {learnerCurriculum && <span>{learnerCurriculum}</span>}
          <span><BookOpen size={13}/>{subjects.length} {siswatiMode ? "tifundvo" : "subjects"}{subjects.length ? ": " + subjects.slice(0, 3).map(subject => subject.name).join(" · ") : ""}</span>
        </div>
      </div>
      <div className="mia-start-section-heading">
        <div><span className="eyebrow">{siswatiMode ? "KUCALA LAPHA" : "START HERE"}</span><strong>{siswatiMode ? "Yini longayidzinga lamuhla?" : "What would help you today?"}</strong><small>{siswatiMode ? "Khetsa indlela yekufundza, MIΛ itakuhola." : "Choose a starting point. MIΛ will guide you from there."}</small></div>
        <span className="mia-help-options-context">01 / 06</span>
      </div>
      <div className="mia-help-options-grid mia-featured-grid">
        {helpOptions.filter(option => featuredHelpIds.has(option.id)).map(option=>{
          const Icon=option.icon;
          return <button type="button" className={"mia-help-option mia-featured-option " + option.id} key={option.id} disabled={busy} aria-busy={busy} onClick={()=>{void sendMessage(option.prompt);}}>
            <span className={"mia-help-option-icon "+option.id}><Icon size={19}/></span>
            <span className="mia-help-option-copy"><strong>{siswatiMode ? (siswatiHelpCopy[option.id]?.title || option.title) : option.title}</strong><small>{siswatiMode ? (siswatiHelpCopy[option.id]?.description || option.description) : option.description}</small></span>
            <span className="mia-help-option-arrow" aria-hidden="true"><ArrowLeft size={15}/></span>
          </button>;
        })}
      </div>
      <button type="button" className="mia-more-tools-toggle" aria-expanded={moreToolsOpen} onClick={()=>setMoreToolsOpen(value=>!value)}>
        <span className="mia-more-tools-icon"><Sparkles size={18}/></span>
        <span className="mia-more-tools-copy"><strong>{siswatiMode ? "Lamanye emathuluzi ekufundza" : "Explore more study tools"}</strong><small>{siswatiMode ? "Emakhadi, emanotsi, kufinyeta, kubhala, lulwimi nekufundza ngekhodi." : "Flashcards, notes, summaries, writing, language and coding support."}</small></span>
        <span className="mia-more-tools-count">{helpOptions.filter(option=>additionalHelpIds.has(option.id)&&(!option.tertiaryOnly||isTertiaryLearner)).length} tools</span>
        {moreToolsOpen ? <ChevronDown className="is-open" size={18}/> : <ChevronDown size={18}/>}
      </button>
      {moreToolsOpen && <div className="mia-more-tools-panel">
        <div className="mia-more-tools-heading"><strong>{siswatiMode ? "Emathuluzi ekufundza" : "All study tools"}</strong><span>{siswatiMode ? "Khetsa lilodwa kute ucale." : "Choose a tool to begin a focused session."}</span></div>
        <div className="mia-help-options-grid mia-additional-grid">
          {helpOptions.filter(option=>additionalHelpIds.has(option.id)&&(!option.tertiaryOnly||isTertiaryLearner)).map(option=>{
            const Icon=option.icon;
            return <button type="button" className="mia-help-option mia-additional-option" key={option.id} disabled={busy} aria-busy={busy} onClick={()=>{void sendMessage(option.prompt);}}>
              <span className={"mia-help-option-icon "+option.id}><Icon size={17}/></span>
              <span className="mia-help-option-copy"><strong>{siswatiMode ? (siswatiHelpCopy[option.id]?.title || option.title) : option.title}</strong><small>{siswatiMode ? (siswatiHelpCopy[option.id]?.description || option.description) : option.description}</small></span>
              <span className="mia-help-option-arrow" aria-hidden="true">↗</span>
            </button>;
          })}
        </div>
      </div>}
      <div className="mia-start-footnote"><span className="mia-start-footnote-dot"/>{siswatiMode ? "MIΛ igcila ekuchazeni nasekutfutfukiseni kufundza kwakho." : "MIΛ focuses on understanding, confidence and steady progress."}</div>
    </section>}


    </div>
    {!isFloating && <aside className="mia-study-panel" aria-label={siswatiMode ? "Iphaneli yekufundza" : "Study panel"}>
      <div className="mia-study-panel-heading">
        <div><span>{siswatiMode ? "SIFUNDVO SAMANJE" : "YOUR STUDY SPACE"}</span><strong>{siswatiMode ? "Iphaneli yekufundza" : "Study panel"}</strong></div>
        <span className="mia-study-panel-status"><i/> {siswatiMode ? "Ilungele wena" : "Ready"}</span>
      </div>
      <section className="mia-study-profile-card" aria-label={siswatiMode ? "Iphrofayela yekufundza" : "Learning profile"}>
        <span className="mia-study-card-eyebrow">{siswatiMode ? "IPHROFAYELA YAKHO" : "LEARNING PROFILE"}</span>
        <strong>{learnerGrade || learnerLevel || (siswatiMode ? "Umfundzi" : "Your learning level")}</strong>
        <div className="mia-study-profile-meta">
          {learnerCurriculum && <span>{learnerCurriculum}</span>}
          <span>{subjects.length} {siswatiMode ? "tifundvo" : "subjects"}</span>
        </div>
      </section>
      <section className="mia-study-panel-section" aria-label={siswatiMode ? "Emakhadi ekukhumbula" : "Flashcard practice"}>
        <div className="mia-study-section-heading">
          <span>{siswatiMode ? "KHUMBULA" : "FLASHCARDS"}</span>
          {flashcards.length > 0 && <small>{flashcardIndex + 1} / {flashcards.length}</small>}
        </div>
        {flashcards.length > 0 ? <>
          <button type="button" className={"mia-study-flashcard" + (flashcardFlipped ? " is-flipped" : "")} onClick={() => setFlashcardFlipped(value => !value)} aria-label={siswatiMode ? "Phendvula likhadi" : "Flip study flashcard"}>
            <span className="mia-study-flashcard-top"><Brain size={14}/><span>{flashcardFlipped ? (siswatiMode ? "IMPHENDVULO" : "ANSWER") : (siswatiMode ? "UMBUTO" : "QUESTION")}</span></span>
            <strong>{flashcardFlipped ? flashcards[flashcardIndex].back : flashcards[flashcardIndex].front}</strong>
            <small>{flashcardFlipped ? (siswatiMode ? "Cindzetela ubuyele embutweni" : "Tap to return to the question") : (siswatiMode ? "Cindzetela ubone imphendvulo" : "Tap to reveal the answer")}</small>
          </button>
          <div className="mia-study-flashcard-controls">
            <button type="button" onClick={() => {setFlashcardIndex(value => (value - 1 + flashcards.length) % flashcards.length);setFlashcardFlipped(false);}} aria-label={siswatiMode ? "Likhadi lelendlulile" : "Previous flashcard"}><ChevronLeft size={15}/></button>
            <button type="button" onClick={() => setFlashcardFlipped(value => !value)}><RotateCw size={13}/>{siswatiMode ? "Phendvula" : "Flip"}</button>
            <button type="button" onClick={() => {setFlashcardIndex(value => (value + 1) % flashcards.length);setFlashcardFlipped(false);}} aria-label={siswatiMode ? "Likhadi lelitako" : "Next flashcard"}><ChevronRight size={15}/></button>
          </div>
        </> : <div className="mia-study-empty-card">
          <span className="mia-study-empty-icon"><Brain size={18}/></span>
          <strong>{siswatiMode ? "Yakha emakhadi ekukhumbula" : "Turn this lesson into recall practice"}</strong>
          <p>{siswatiMode ? "Sebentisa imphendvulo yaMIΛ kwakha emakhadi ekubuyeketa." : "Create a focused set of flashcards from your MIΛ lesson."}</p>
          <button type="button" disabled={busy} onClick={() => {void sendMessage(flashcardsPrompt);}}>{siswatiMode ? "Yakha emakhadi" : "Create flashcards"} <ChevronRight size={14}/></button>
        </div>}
      </section>
      <section className="mia-study-panel-section mia-study-materials" aria-label={siswatiMode ? "Tintfo teStudySpace" : "Study materials"}>
        <div className="mia-study-section-heading"><span>{siswatiMode ? "TINTFO TAKHO" : "FROM YOUR MATERIALS"}</span><small>{studyPanelMaterials.length}</small></div>
        {studyPanelMaterials.length > 0 ? <div className="mia-study-material-list">
          {studyPanelMaterials.slice(0, 5).map((source, index) => <a key={source.uri + index} href={source.uri} target="_blank" rel="noopener noreferrer" className="mia-study-material-link">
            <span className="mia-study-material-icon"><FileText size={15}/></span>
            <span><strong>{source.title}</strong><small>{[source.subject, source.topic].filter(Boolean).join(" · ") || (siswatiMode ? "Tintfo teStudySpace" : "StudySpace resource")}</small></span>
            <ChevronRight size={14}/>
          </a>)}
        </div> : <div className="mia-study-material-empty">
          <BookOpen size={17}/>
          <span>{siswatiMode ? "Tintfo lotabelwe wena titawuvela lapha." : "Materials used in this chat will appear here."}</span>
        </div>}
      </section>
      <div className="mia-study-panel-footer"><span className="mia-study-panel-dot"/>{siswatiMode ? "Kufundza kwakho, ngendlela yakho." : "Your learning. Your progress. Your pace."}</div>
    </aside>}
    {attachment && <div className="mia-attachment-preview"><Paperclip size={15}/><span>{attachment.name}</span>{attachment.type.startsWith("image/") && <button type="button" onClick={()=>void reviewTimetable()} title={siswatiMode ? "Sebentisa lesitfombe njengeluhlelo" : "Import this image as a timetable"}>{siswatiMode ? "Funda luhlelo" : "Read timetable"}</button>}<button type="button" onClick={()=>setAttachment(null)} aria-label={siswatiMode ? "Susa lifayela" : "Remove attachment"}><X size={14}/></button></div>}
    <form className="mia-composer" onSubmit={event=>{event.preventDefault(); void sendMessage();}}>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown,text/csv,application/json,application/xml,.txt,.md,.csv,.json,.xml,.html,.pdf,.docx,.pptx,.xlsx" hidden onChange={event=>{const file=event.target.files?.[0];if(file){const ext=file.name.split(".").pop()?.toLowerCase()||"";const allowed=file.type.startsWith("image/")&&["image/jpeg","image/png","image/webp"].includes(file.type)||["pdf","txt","md","csv","json","xml","html","docx","pptx","xlsx"].includes(ext);if(!allowed){setError(siswatiMode ? "Namatsisela sitfombe noma lifayela le-PDF, DOCX, PPTX, XLSX, TXT, Markdown, CSV, JSON noma XML." : "Attach an image, PDF, DOCX, PPTX, XLSX, TXT, Markdown, CSV, JSON or XML file.");}else if(file.size>4*1024*1024){setError(siswatiMode ? "Khetsa lifayela lelingaphansi kwa-4 MB." : "Choose a file smaller than 4 MB.");}else{setError("");setAttachment(file);}}event.currentTarget.value="";}}/>
      <button type="button" className="mia-attach-button" onClick={()=>fileRef.current?.click()} title={siswatiMode ? "Namatsisela sitfombe, PDF noma lifayela lombhalo" : "Attach an image, PDF or text file"} aria-label={siswatiMode ? "Namatsisela lifayela" : "Attach a file"}><Paperclip size={19}/></button>
      <button type="button" className={"mia-mic-button" + (listening ? " is-listening" : "")} onClick={toggleVoiceInput} title={listening ? (siswatiMode ? "Yekelisa kufaka live" : "Stop voice typing") : (siswatiMode ? "Faka umlayeto ngelivi" : "Dictate a message")} aria-label={listening ? (siswatiMode ? "Yekelisa kufaka live" : "Stop voice typing") : (siswatiMode ? "Faka umlayeto ngelivi" : "Dictate a message")}><Mic size={18}/></button>
      <textarea ref={inputRef} value={text} onChange={event=>setText(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void sendMessage();}}} placeholder={siswatiMode ? "Bhalela MIΛ ngaloko lokufundzako…" : "Ask MIΛ about your studies…"} aria-label={siswatiMode ? "Bhala umlayeto kuMIΛ" : "Message MIΛ"} rows={1} maxLength={3000}/>
      <button type="submit" className="mia-send-button" disabled={busy || (!text.trim() && !attachment)} title={attachment ? (siswatiMode ? "Tfumela lifayela" : "Send attachment") : (siswatiMode ? "Tfumela umlayeto" : "Send message")} aria-label={attachment ? (siswatiMode ? "Tfumela lifayela" : "Send attachment") : (siswatiMode ? "Tfumela umlayeto" : "Send message")}>{busy?<LoaderCircle size={18} className="mia-spin"/>:<Send size={18}/>}</button>
    </form>
    {voiceNotice && <div className="mia-voice-notice" role="status">{voiceNotice}<button type="button" onClick={() => setVoiceNotice("")} aria-label={siswatiMode ? "Vala umlayeto welivi" : "Dismiss voice message"}>×</button></div>}
    <div className="mia-footnote mia-mobile-hidden"><span>{listening ? (siswatiMode ? "Lalele live lakho…" : "Listening for your voice…") : (siswatiMode ? "Lusito lwekufundza kuphela · Ungabelani ngemininingwane yemuntfu" : "Study-focused support · Never share personal details")}</span><i/> <span>{siswatiMode ? "Enter kutfumela · Shift + Enter kwemugca lomusha" : "Enter to send · Shift + Enter for a new line"}</span></div>
    </div>
  </section>;
}
