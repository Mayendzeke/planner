import { Component, lazy, Suspense, type ReactNode, useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";
import {
  AlarmClock, ArrowDownRight, BookOpen, CalendarDays, Check, Cloud, RefreshCw, Gift,
  ChevronRight, CircleHelp, Clock3, Download, GraduationCap, ClipboardList, LayoutDashboard, LockKeyhole,
  LifeBuoy, PanelLeftClose, ChevronLeft, Plus, Search, Settings2, Target, MessageCircle, FlaskConical, Menu,
  Trash2, TrendingUp, Upload, X, CreditCard, ShieldCheck, UserRound, Users, Languages, Copy, Gamepad2, Trophy
} from "lucide-react";
import { plannerDb, setPlannerDbUser, type PlannerTask, type Subject, type StudySession } from "./data/db";
import { setStudentStorageOwner, studentStorageKey } from "./lib/studentStorage";
import { clearVerifiedOfflineAccessSnapshot, readVerifiedOfflineAccessSnapshot, saveVerifiedOfflineAccessSnapshot } from "./lib/offlineAccessSnapshot";
import { prepareAssessmentProgramme, prepareAssignedTeacherStudyPacks, syncStudentWorkspace } from "./lib/cloudSync";
import { isTertiaryLevel, normalizeEducationLevel, normalizeInstitutionType } from "./lib/educationPathways";
import { calculateProfileCompletion } from "./lib/profileCompletion.js";
import type { StudentProfile } from "./components/StudentOnboarding";

import OfflineDeviceLock from "./components/OfflineDeviceLock";

import StudentAssignmentNotifications from "./components/StudentAssignmentNotifications";
import NotificationPreferencesPanel from "./components/NotificationPreferencesPanel";
import StudyspaceNotificationListener from "./components/StudyspaceNotificationListener";
import StudyspaceDailyNudges from "./components/StudyspaceDailyNudges";
import StudentAccess from "./components/StudentAccess";
import MiaAvatar from "./components/MiaAvatar";
import AccessPromotionNotice from "./components/AccessPromotionNotice";
import { isJanuaryAccessPromotionActive, JANUARY_ACCESS_PROMOTION_END_UTC } from "./lib/accessPromotion";



import { StudyExamsErrorBoundary } from "./components/StudyExamsErrorBoundary";
import ConnectionStatus from "./components/ConnectionStatus";
import "./brand-home-link.css";
import "./onboarding-flow-polish.css";

import TermsAndConditions, { TERMS_VERSION, isAcceptedTermsVersion, type TermsAcceptanceRole } from "./components/TermsAndConditions";
import SplashScreen from "./components/SplashScreen";
import StartupStatus from "./components/StartupStatus";
import { getStudentOAuthOriginError, STUDENT_AUTH_REDIRECT_URL, supabase } from "./lib/supabase";
import { runLogoHandoff } from "./lib/logoTransition";
import { withTimeout } from "./lib/withTimeout.js";
import { recoverableLazyImport } from "./lib/lazyImportRecovery";
import DailyXpRewardToast from "./components/DailyXpRewardToast";
import CookieConsentBanner from "./components/CookieConsentBanner";
import StudentLiveSessionFocus, { type LiveFocusSession } from "./components/StudentLiveSessionFocus";
import "./student-focus-mode.css";

const StudentProfileEditor = lazy(() => recoverableLazyImport(() => import("./components/StudentProfileEditor"), "components-studentprofileeditor"));
const StudentProfileEngagementCard = lazy(() => recoverableLazyImport(() => import("./components/StudentProfileEngagementCard"), "components-studentprofileengagementcard"));
const StudentAnnualAwards = lazy(() => recoverableLazyImport(() => import("./components/StudentAnnualAwards"), "components-studentannualawards"));
const StudentAccountSecurity = lazy(() => recoverableLazyImport(() => import("./components/StudentAccountSecurity"), "components-studentaccountsecurity"));
const StudentLibrary = lazy(() => recoverableLazyImport(() => import("./components/StudentLibrary"), "components-studentlibrary"));
const ReadingLibrary = lazy(() => recoverableLazyImport(() => import("./components/ReadingLibrary"), "components-readinglibrary"));
const LearningStudio = lazy(() => recoverableLazyImport(() => import("./components/LearningStudio"), "components-learningstudio"));
const AcademicCalendar = lazy(() => recoverableLazyImport(() => import("./components/AcademicCalendar"), "components-academiccalendar"));
const UpcomingCalendar = lazy(() => recoverableLazyImport(() => import("./components/UpcomingCalendar"), "components-upcomingcalendar"));
const StudyReminders = lazy(() => recoverableLazyImport(() => import("./components/StudyReminders"), "components-studyreminders"));
const SubjectManager = lazy(() => recoverableLazyImport(() => import("./components/SubjectManager"), "components-subjectmanager"));
const SubjectLabs = lazy(() => recoverableLazyImport(() => import("./components/SubjectLabs"), "components-subjectlabs"));
const TodaySession = lazy(() => recoverableLazyImport(() => import("./components/TodaySession"), "components-todaysession"));
const StudentFeedback = lazy(() => recoverableLazyImport(() => import("./components/StudentFeedback"), "components-studentfeedback"));
const StudentOnboarding = lazy(() => recoverableLazyImport(() => import("./components/StudentOnboarding"), "components-studentonboarding"));
const GoogleRegistrationPage = lazy(() => recoverableLazyImport(() => import("./components/GoogleRegistrationPage"), "components-googleregistration"));
const GuardianConsentPage = lazy(() => recoverableLazyImport(() => import("./components/GuardianConsentPage"), "components-guardianconsent"));
const TermsReviewPage = lazy(() => recoverableLazyImport(() => import("./components/TermsReviewPage"), "components-termsreview"));
const StudyExamsPage = lazy(() => recoverableLazyImport(() => import("./components/StudyExamsPage"), "components-studyexamspage"));
const OfflineReadinessCard = lazy(() => recoverableLazyImport(() => import("./components/OfflineReadinessCard"), "components-offlinereadinesscard"));
const OfflineContentManager = lazy(() => recoverableLazyImport(() => import("./components/OfflineContentManager"), "components-offlinecontentmanager"));
type MiaChatModule = typeof import("./components/MiaChat");
let miaChatModulePromise: Promise<MiaChatModule> | undefined;

function loadMiaChatModule(): Promise<MiaChatModule> {
  if (!miaChatModulePromise) {
    miaChatModulePromise = recoverableLazyImport(
      () => import("./components/MiaChat"),
      "components-miachat",
    );
  }
  return miaChatModulePromise;
}

// Share the exact same in-flight module request with React.lazy so hover/focus
// preloading and the eventual screen render never download MIΛ twice.
function preloadMiaChat(): void {
  void loadMiaChatModule().catch(() => undefined);
}

const MiaChat = lazy(loadMiaChatModule);
const AcademicProgressionPrompt = lazy(() => recoverableLazyImport(() => import("./components/AcademicProgressionPrompt"), "academic-progression-prompt"));
const LanguageLearningHub = lazy(() => recoverableLazyImport(() => import("./components/LanguageLearningHub"), "components-languagelearninghub"));
const StudentTimetable = lazy(() => recoverableLazyImport(() => import("./components/StudentTimetable"), "components-studenttimetable"));
const StudentProgressPage = lazy(() => recoverableLazyImport(() => import("./components/StudentProgressPage"), "components-studentprogresspage"));
const StudentReferralPage = lazy(() => recoverableLazyImport(() => import("./components/StudentReferralPage"), "components-studentreferralpage"));
const StudentGamificationPage = lazy(() => recoverableLazyImport(() => import("./components/StudentGamificationPage"), "components-studentgamificationpage"));
const GamesHub = lazy(() => recoverableLazyImport(() => import("./games/GamesHub"), "games-gameshub"));
const StudentMessagesPage = lazy(() => recoverableLazyImport(() => import("./components/StudentMessagesPage"), "components-studentmessagespage"));
const StudentFriendsPage = lazy(() => recoverableLazyImport(() => import("./components/StudentFriendsPage"), "components-studentfriendspage"));
const StudentNotificationCenter = lazy(() => recoverableLazyImport(() => import("./components/StudentNotificationCenter"), "components-studentnotificationcenter"));
const StudentSubscription = lazy(() => recoverableLazyImport(() => import("./components/StudentSubscription"), "components-studentsubscription"));


class MiaChatErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("[MIΛ] The learning companion failed to render:", error);
  }

  render() {
    if (this.state.hasError) {
      return <section className="mia-render-error" role="alert">
        <div className="mia-render-error-mark"><MiaAvatar size={52}/></div>
        <h2>MIΛ could not open correctly</h2>
        <p>Your learning records are still saved. Reload the student app to try opening MIΛ again.</p>
        <button type="button" onClick={() => window.location.reload()}>Reload MIΛ</button>
      </section>;
    }
    return this.props.children;
  }
}

type Page = "Overview" | "Today's Session" | "Labs" | "MIΛ" | "Learning Studio" | "Languages" | "Subjects" | "Planner" | "Timetable" | "Study & Exams" | "Study Materials & Resources" | "Reading Library" | "Academic Calendar" | "Progress" | "My Level & Badges" | "Games" | "Rewards & referrals" | "Messages" | "Friends" | "Testimonials" | "Help & feedback" | "My profile" | "Settings" | "Subscription";
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type TaskForm = { title: string; subjectId: string; dueAt: string; minutes: string; priority: PlannerTask["priority"]; kind: PlannerTask["kind"]; notes: string };
const blankTask: TaskForm = { title: "", subjectId: "", dueAt: "", minutes: "30", priority: "Medium", kind: "Study", notes: "" };
const colors = ["#7c9cff", "#6bd7bd", "#c4a4ff", "#f2bd70", "#f28ca6", "#77c8ed"];

const pages: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Today's Session", icon: Clock3 },
  { name: "Learning Studio", icon: Target },
  { name: "MIΛ", icon: GraduationCap },
  { name: "Subjects", icon: BookOpen },
  { name: "Labs", icon: FlaskConical },
  { name: "Study & Exams", icon: GraduationCap },
  { name: "Study Materials & Resources", icon: BookOpen },
  { name: "Reading Library", icon: BookOpen },
  { name: "Languages", icon: Languages },
  { name: "Planner", icon: CalendarDays },
  { name: "Timetable", icon: CalendarDays },
  { name: "Academic Calendar", icon: CalendarDays },
  { name: "Progress", icon: TrendingUp },
  { name: "My Level & Badges", icon: Trophy },
  { name: "Games", icon: Gamepad2 },
  { name: "Rewards & referrals", icon: Gift },
  { name: "Messages", icon: MessageCircle },
  { name: "Friends", icon: Users },
  { name: "Testimonials", icon: MessageCircle },
  { name: "Help & feedback", icon: LifeBuoy },
  { name: "My profile", icon: UserRound },
  { name: "Settings", icon: Settings2 },
  { name: "Subscription", icon: CreditCard }
];
function isOfflineSnapshotExpired(snapshot: { subscriptionTier: string | null; subscriptionExpiresAt: string | null; trialExpiresAt: string | null }): boolean {
  const expiry = snapshot.subscriptionTier ? snapshot.subscriptionExpiresAt : snapshot.trialExpiresAt;
  return !expiry || !Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= Date.now();
}

function learnerMeetsApprovedAge(dateOfBirth?: string | null): boolean {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return false;
  const [year, month, day] = dateOfBirth.split("-").map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return false;
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Mbabane", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (key: string) => Number(parts.find(item => item.type === key)?.value || 0);
  let age = part("year") - year;
  if (part("month") < month || (part("month") === month && part("day") < day)) age--;
  return age >= 9;
}
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const localDay = (value: string) => { const d = new Date(value); if (Number.isNaN(d.getTime())) return ""; return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const dateLabel = (value: string) => {
  if (!value) return "No deadline";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "No deadline";
  const date = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const today = todayISO();
  const day = localDay(value);
  if (day === today) return "Today" + (value.length > 10 ? " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  if (day === (() => { const x = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 10); })()) return "Tomorrow";
  return date + (value.length > 10 ? " · " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
};
const dueValue = (value: string) => value ? new Date(value).toISOString() : "";
const downloadJson = (filename: string, value: unknown) => {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = filename; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export default function App() {
  const [page, setPage] = useState<Page>("Overview");
  const [pageMotionEnabled, setPageMotionEnabled] = useState(true);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const currentPageRef = useRef<Page>("Overview");
  const navigateToPage = useCallback((nextPage: Page) => {
    if (nextPage === "MIΛ" && !isOnline) return;
    if (nextPage === "MIΛ") preloadMiaChat();
    const isMiaHandoff = nextPage === "MIΛ" || currentPageRef.current === "MIΛ";
    currentPageRef.current = nextPage;
    startTransition(() => {
      setPage(nextPage);
      // Keep the shared page reveal for normal tab-to-tab navigation, but do
      // not clip or animate the full window when entering or leaving MIΛ.
      setPageMotionEnabled(!isMiaHandoff);
    });
    setMobileMenu(false);
  }, [isOnline]);
  const mainAreaRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!isOnline && page === "MIΛ") navigateToPage("Overview");
  }, [isOnline, page, navigateToPage]);


  // Disable browser scroll restoration for this single-page workspace. Older
  // fixed-panel layouts could restore a stale inner scroll offset and leave
  // the dashboard apparently displaced below a large blank region.
  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  // Each workspace route starts at its own top edge, whether the browser is
  // using document scrolling or a legacy nested main-area scroll container.
  useEffect(() => {
    mainAreaRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [page]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try { return localStorage.getItem("studyspace-sidebar-collapsed") === "true"; }
    catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem("studyspace-sidebar-collapsed", String(sidebarCollapsed)); }
    catch { /* Sidebar preference remains available for this session. */ }
  }, [sidebarCollapsed]);
  const [messageInitialContactId, setMessageInitialContactId] = useState<string | undefined>(undefined);
  const [miaResourceStart, setMiaResourceStart] = useState<{ file: File | null; prompt: string } | null>(null);
  const startMiaWithResource = useCallback((file: File, prompt: string) => {
    if (!isOnline) {
      setError("MIΛ and AI-assisted tools need an internet connection. Your downloaded learning materials and local study tools remain available offline.");
      return;
    }
    setMiaResourceStart({ file, prompt });
    navigateToPage("MIΛ");
  }, [isOnline, navigateToPage]);
  const startMiaWithPrompt = useCallback((prompt: string) => {
    if (!isOnline) {
      setError("MIΛ and AI-assisted tools need an internet connection. Your downloaded learning materials and local study tools remain available offline.");
      return;
    }
    setMiaResourceStart({ file: null, prompt });
    navigateToPage("MIΛ");
  }, [isOnline, navigateToPage]);
  const consumeMiaResourceStart = useCallback(() => setMiaResourceStart(null), []);
  const [cloudAuthReady, setCloudAuthReady] = useState(!supabase);
  const [authInitializationError, setAuthInitializationError] = useState("");
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [liveFocusSession, setLiveFocusSession] = useState<LiveFocusSession | null>(null);
  const handleLiveFocusChange = useCallback((session: LiveFocusSession | null) => setLiveFocusSession(session), []);
  const [cloudUserName, setCloudUserName] = useState("");
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const cloudAuthenticated = Boolean(cloudUserId);
  useEffect(() => {
    if (liveFocusSession && ["Games", "My Level & Badges", "Rewards & referrals", "Friends", "Testimonials"].includes(page)) {
      navigateToPage("Today's Session");
    }
  }, [liveFocusSession, page, navigateToPage]);
  const [profileOwnerId, setProfileOwnerId] = useState<string | null>(null);
  const [studentNumber,setStudentNumber] = useState("");
  const [studentNumberCopied,setStudentNumberCopied] = useState(false);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [profileSetupPromptOpen, setProfileSetupPromptOpen] = useState(false);
  const [profileGoalDataSaved, setProfileGoalDataSaved] = useState(false);
  const [googleLinkPromptOpen, setGoogleLinkPromptOpen] = useState(false);
  const [googleLinkPromptBusy, setGoogleLinkPromptBusy] = useState(false);
  const [googleLinkPromptError, setGoogleLinkPromptError] = useState("");
  const [googleRegistrationRequired, setGoogleRegistrationRequired] = useState(false);
  const [dailyLoginRewardComplete, setDailyLoginRewardComplete] = useState(false);
  const [dailyLoginRewardOpen, setDailyLoginRewardOpen] = useState(false);
  const [dailyLoginRewardPoints, setDailyLoginRewardPoints] = useState(0);
  const [dailyLoginRewardTotal, setDailyLoginRewardTotal] = useState(0);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [ready, setReady] = useState(false);
  const [splashElapsed, setSplashElapsed] = useState(false);
  const [splashDelayElapsed, setSplashDelayElapsed] = useState(false);
  const splashHandoffStartedRef = useRef(false);
  const [expiredAccess, setExpiredAccess] = useState(false);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);
  const [accessLoading, setAccessLoading] = useState(false);
  const [adminAccountDetected, setAdminAccountDetected] = useState(false);
  const [accessStatusError, setAccessStatusError] = useState("");
  const [profileRestoreError, setProfileRestoreError] = useState("");
  const [accessRetry, setAccessRetry] = useState(0);
  const [termsAccepted, setTermsAccepted] = useState<boolean | null>(null);
  const [termsConsentChecked, setTermsConsentChecked] = useState(false);
  const [termsAcceptedByName, setTermsAcceptedByName] = useState("");
  const [termsAcceptanceRole, setTermsAcceptanceRole] = useState<TermsAcceptanceRole>("parent_guardian");
  const [trialReminder, setTrialReminder] = useState(false);
  const [error, setError] = useState("");
  const theme: "dark" = "dark";
  const [goal, setGoal] = useState(8);
  const [search, setSearch] = useState("");
  const [globalSearchOpen,setGlobalSearchOpen] = useState(false);
  const [globalSearchQuery,setGlobalSearchQuery] = useState("");
  const [globalSearchMaterials,setGlobalSearchMaterials] = useState<{id:string;label:string;description:string;page:Page;kind:"resource"|"assessment"|"institution"|"curriculum";value:string}[]>([]);
  const [librarySearchTerm,setLibrarySearchTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [plannerMode, setPlannerMode] = useState<"list" | "week">("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [taskOpen, setTaskOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<number | null>(null);
  const [taskForm, setTaskForm] = useState<TaskForm>(blankTask);
  const [mobileMenu, setMobileMenu] = useState(false);
  const mobileMenuTriggerRef = useRef<HTMLElement | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [importMessage, setImportMessage] = useState("");
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"checking" | "syncing" | "synced" | "offline" | "error">("checking");
  const [syncMessage, setSyncMessage] = useState("");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncRequested, setSyncRequested] = useState(0);
  const suppressCloudSyncRef = useRef(false);
  const lastAuthUserIdRef = useRef<string | null>(null);
  const googlePromptScheduledUserRef = useRef<string | null>(null);
  const dailyLoginRewardUserRef = useRef<string | null>(null);
  const googleOAuthEnabled = import.meta.env.VITE_STUDYSPACE_GOOGLE_OAUTH_ENABLED === "true";
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const incoming = (params.get("ref") || params.get("referral") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
      if (/^[A-Z0-9]{10}$/.test(incoming)) {
        localStorage.setItem("studyspace-pending-referral-code", incoming);
        params.delete("ref");
        params.delete("referral");
        const remainingQuery = params.toString();
        window.history.replaceState(window.history.state, "", window.location.pathname + (remainingQuery ? "?" + remainingQuery : "") + window.location.hash);
      }
    } catch { /* A referral can still be entered manually from Rewards & referrals. */ }
  }, []);
  useEffect(() => {
    if (!supabase) { setCloudAuthReady(true); return; }
    let alive = true;
    let authEventReceived = false;

    // Subscribe before reading the persisted session. This prevents an OAuth
    // callback event from being overwritten by a slower initial getSession().
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true;
      setAuthInitializationError("");
      const nextUserId = session?.user.id ?? null;
      const identityChanged = nextUserId !== lastAuthUserIdRef.current;
      if (identityChanged) {
        lastAuthUserIdRef.current = nextUserId;
        googlePromptScheduledUserRef.current = null;
        dailyLoginRewardUserRef.current = null;
        setDailyLoginRewardComplete(false);
        setDailyLoginRewardOpen(false);
        setDailyLoginRewardPoints(0);
        setDailyLoginRewardTotal(0);
        if (session) {
          suppressCloudSyncRef.current = false;
          setExpiredAccess(false);
          setProfileGoalDataSaved(false);
          setGoogleLinkPromptOpen(false);
          setGoogleLinkPromptError("");
          setGoogleRegistrationRequired(false);
          setTermsAccepted(null);
          setAccessStatusError("");
        } else {
          setTermsAccepted(null);
          setExpiredAccess(false);
          setProfileGoalDataSaved(false);
          setGoogleLinkPromptOpen(false);
          setGoogleLinkPromptError("");
          setGoogleRegistrationRequired(false);
          setTrialReminder(false);
        }
      }
      // Token refreshes for the same user must not clear the already-checked
      // terms state or restart the initial splash sequence.
      const nextName = session?.user.user_metadata?.full_name ?? session?.user.user_metadata?.fullName ?? "";
      // Auth events can reveal a workspace containing lazy-loaded routes.
      // Keep that reveal non-urgent so a pending chunk does not suspend an
      // urgent render during the sign-in callback.
      startTransition(() => {
        setCloudUserId(nextUserId);
        setCloudUserName(typeof nextName === "string" ? nextName : "");
        setMustChangePassword(session?.user.app_metadata?.must_change_password === true);
        setCloudAuthReady(true);
      });
    });

    void withTimeout(
      supabase.auth.getSession(),
      12000,
      "The secure sign-in check timed out. Refresh the page to try again.",
    ).then(({ data, error: sessionError }) => {
      if (!alive || authEventReceived) return;
      if (sessionError) throw sessionError;
      const initialUserId = data.session?.user.id ?? null;
      const initialName = data.session?.user.user_metadata?.full_name ?? data.session?.user.user_metadata?.fullName ?? "";
      lastAuthUserIdRef.current = initialUserId;
      setAuthInitializationError("");
      startTransition(() => {
        setCloudUserId(initialUserId);
        setCloudUserName(typeof initialName === "string" ? initialName : "");
        setMustChangePassword(data.session?.user.app_metadata?.must_change_password === true);
      });
    }).catch(reason => {
      if (!alive || authEventReceived) return;
      setAuthInitializationError(reason instanceof Error ? reason.message : "The secure sign-in check could not be completed.");
    }).finally(() => {
      if (alive && !authEventReceived) startTransition(() => setCloudAuthReady(true));
    });

    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  // Session metadata can be stale in a tab that was already open when Monitor
  // resets a learner's password. Ask Auth for the current user and re-check
  // periodically so an existing tab is also moved to the password gate.
  useEffect(() => {
    const authClient = supabase;
    if (!authClient || !cloudUserId) {
      setMustChangePassword(false);
      return;
    }
    let active = true;
    const checkPasswordReset = async () => {
      const { data, error: userError } = await authClient.auth.getUser();
      if (!active || userError || !data.user || data.user.id !== cloudUserId) return;
      setMustChangePassword(data.user.app_metadata?.must_change_password === true);
    };
    void checkPasswordReset();
    const interval = window.setInterval(() => void checkPasswordReset(), 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [cloudUserId]);

  useEffect(() => {
    if (!cloudUserId || !supabase) {
      setStudentNumber("");
      setAccessLoading(false);
      setTermsAccepted(null);
      setExpiredAccess(false);
      setSubscriptionExpired(false);
      setAdminAccountDetected(false);
      setAccessStatusError("");
      setGoogleRegistrationRequired(false);
      return;
    }
    let alive = true;
    setAccessLoading(true);
    setAccessStatusError("");

    const checkAccess = async () => {
      if (!navigator.onLine) {
        const cachedAccess = readVerifiedOfflineAccessSnapshot(cloudUserId);
        if (cachedAccess) {
          setStudentNumber(cachedAccess.studentId);
          setTermsAccepted(cachedAccess.termsAccepted && isAcceptedTermsVersion(cachedAccess.termsVersion));
          setExpiredAccess(false);
          setSubscriptionExpired(isOfflineSnapshotExpired(cachedAccess));
          setAccessStatusError("");
          setAccessLoading(false);
          suppressCloudSyncRef.current = true;
          setError("Offline mode: your previously verified learning space is available. Changes will sync after the server verifies your account again.");
          return;
        }
      }
      try {
      const { data, error: checkError } = await withTimeout(supabase!
        .from("profiles")
        .select("role,student_id,account_status,date_of_birth,subscription_tier,subscription_expires_at,trial_started_at,trial_expires_at,trial_reminder_shown_at,terms_accepted_at,terms_version")
        .eq("id", cloudUserId)
        .single(), 15000, "The account access check timed out. Please retry.");

      if (!alive) return;
      if (checkError || !data) {
        const cachedAccess = readVerifiedOfflineAccessSnapshot(cloudUserId);
        if (cachedAccess) {
          setStudentNumber(cachedAccess.studentId);
          setTermsAccepted(cachedAccess.termsAccepted && isAcceptedTermsVersion(cachedAccess.termsVersion));
          setExpiredAccess(false);
          setSubscriptionExpired(isOfflineSnapshotExpired(cachedAccess));
          setAccessStatusError("");
          setAccessLoading(false);
          // Cached access is for continuity only. Keep cloud operations paused
          // until a fresh server verification succeeds.
          suppressCloudSyncRef.current = true;
          setError("Using your previously verified Study Space access. Your offline work will sync after the server verifies your account again.");
          return;
        }
        setStudentNumber("");
        setAccessStatusError("Study Space could not verify this account’s access status. Reconnect and retry. This device has no previously verified offline access record.");
        setAccessLoading(false);
        setExpiredAccess(true);
        suppressCloudSyncRef.current = true;
        return;
      }

      setStudentNumber(String(data.student_id || ""));
      if (data.role === "admin") {
        clearVerifiedOfflineAccessSnapshot(cloudUserId);
        setAdminAccountDetected(true);
        setTermsAccepted(true);
        setExpiredAccess(false);
        setAccessLoading(false);
        suppressCloudSyncRef.current = true;
        return;
      }
      setAdminAccountDetected(false);

      // A first-time Google identity receives a pending learner profile from the
      // Auth trigger. Route it through the dedicated registration completion gate;
      // never open the learning workspace before the server grants a Student ID.
      if (data.role === "learner" && data.account_status === "pending" && !data.student_id) {
        clearVerifiedOfflineAccessSnapshot(cloudUserId);
        setGoogleRegistrationRequired(true);
        setTermsAccepted(true);
        setExpiredAccess(false);
        setAccessLoading(false);
        suppressCloudSyncRef.current = true;
        return;
      }
      setGoogleRegistrationRequired(false);
      if (!data.student_id) {
        clearVerifiedOfflineAccessSnapshot(cloudUserId);
        setAccessStatusError("This Google account is not linked to a Study Space learner profile. Sign in with your Student ID and password first, then connect Google from Settings → Account security.");
        setTermsAccepted(true);
        setExpiredAccess(true);
        setAccessLoading(false);
        suppressCloudSyncRef.current = true;
        return;
      }

      if (!learnerMeetsApprovedAge(data.date_of_birth)) {
        clearVerifiedOfflineAccessSnapshot(cloudUserId);
        setAccessStatusError("Study Space can only be used by learners aged 9 or older. This account’s date of birth has not yet been verified. Please contact the administrator to record it using the approved age-verification method. Access is paused until eligibility is confirmed.");
        setTermsAccepted(false);
        setExpiredAccess(true);
        setAccessLoading(false);
        suppressCloudSyncRef.current = true;
        return;
      }

      const now = Date.now();
      const paidExpiry = data.subscription_expires_at ? Date.parse(data.subscription_expires_at) : NaN;
      const trialStart = data.trial_started_at ? Date.parse(data.trial_started_at) : NaN;
      const trialExpiry = data.trial_expires_at ? Date.parse(data.trial_expires_at) : NaN;
      const hasPaidPlan = Boolean(data.subscription_tier && Number.isFinite(paidExpiry) && paidExpiry > now);
      const hasTrial = Boolean(!data.subscription_tier && Number.isFinite(trialStart) && Number.isFinite(trialExpiry) && trialStart <= now && trialExpiry > now);
      const promotionActive = isJanuaryAccessPromotionActive(now);
      const currentEntitlementExpiry = hasPaidPlan ? paidExpiry : hasTrial ? trialExpiry : NaN;
      const promotionExtendsAccess = promotionActive && (!Number.isFinite(currentEntitlementExpiry) || currentEntitlementExpiry < Date.parse(JANUARY_ACCESS_PROMOTION_END_UTC));
      const isActiveAccount = data.account_status === "active";
      // Subscription expiry is not an account suspension. Keep the workspace available.
      const locked = !isActiveAccount;
      setSubscriptionExpired(!hasPaidPlan && !hasTrial && !promotionActive);
      if (!isActiveAccount) clearVerifiedOfflineAccessSnapshot(cloudUserId);
      const acceptedCurrentTerms = Boolean(data.terms_accepted_at && isAcceptedTermsVersion(data.terms_version));

      // Persist a minimal offline continuity record only after the authenticated
      // server has confirmed learner role, active status and age eligibility.
      if (data.role === "learner" && isActiveAccount && learnerMeetsApprovedAge(data.date_of_birth)) {
        try {
          saveVerifiedOfflineAccessSnapshot({
            version: 1,
            userId: cloudUserId,
            studentId: String(data.student_id),
            role: "learner",
            accountStatus: "active",
            ageVerified: true,
            termsAccepted: acceptedCurrentTerms,
            termsVersion: data.terms_version ? String(data.terms_version) : null,
            subscriptionTier: promotionExtendsAccess ? "promotion" : (data.subscription_tier ? String(data.subscription_tier) : null),
            subscriptionExpiresAt: promotionExtendsAccess ? JANUARY_ACCESS_PROMOTION_END_UTC : (data.subscription_expires_at ? String(data.subscription_expires_at) : null),
            trialStartedAt: data.trial_started_at ? String(data.trial_started_at) : null,
            trialExpiresAt: data.trial_expires_at ? String(data.trial_expires_at) : null,
            verifiedAt: new Date().toISOString(),
          });
        } catch (snapshotError) {
          console.warn("Study Space could not refresh the offline access snapshot:", snapshotError);
        }
      }

      setTermsAccepted(acceptedCurrentTerms);
      setExpiredAccess(locked);
      suppressCloudSyncRef.current = locked;
      setAccessStatusError("");
      setAccessLoading(false);

      if (!promotionActive && hasTrial && acceptedCurrentTerms && !data.trial_reminder_shown_at && now >= trialExpiry - 24 * 60 * 60 * 1000) {
        const { data: marked, error: reminderError } = await supabase!.rpc("mark_studyspace_trial_reminder_shown");
        if (alive && !reminderError && marked === true) setTrialReminder(true);
      }
      } catch (reason) {
        if (!alive) return;
        const cachedAccess = readVerifiedOfflineAccessSnapshot(cloudUserId);
        if (cachedAccess) {
          setStudentNumber(cachedAccess.studentId);
          setTermsAccepted(cachedAccess.termsAccepted && isAcceptedTermsVersion(cachedAccess.termsVersion));
          setExpiredAccess(false);
          setSubscriptionExpired(isOfflineSnapshotExpired(cachedAccess));
          setAccessStatusError("");
          setAccessLoading(false);
          suppressCloudSyncRef.current = true;
          setError("Using your previously verified Study Space access. Your offline work will sync after the server verifies your account again.");
          return;
        }
        setStudentNumber("");
        setAccessStatusError("Study Space could not verify this account’s access status. "
          + (reason instanceof Error ? reason.message : "Reconnect and retry.")
          + " This device has no previously verified offline access record.");
        setAccessLoading(false);
        setExpiredAccess(true);
        suppressCloudSyncRef.current = true;
      }
    };

    void checkAccess();
    const timer = window.setInterval(() => void checkAccess(), 30000);
    const onVisibility = () => { if (document.visibilityState === "visible") void checkAccess(); };
    window.addEventListener("focus", onVisibility);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisibility);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cloudUserId, accessRetry]);
  useEffect(() => {
    const timer = window.setTimeout(() => setSplashDelayElapsed(true), 10_000);
    return () => window.clearTimeout(timer);
  }, []);

  const splashDestinationReady = cloudAuthReady && (
    !cloudAuthenticated ||
    (!accessLoading && (
      adminAccountDetected ||
      mustChangePassword ||
      Boolean(accessStatusError) ||
      termsAccepted === false ||
      (termsAccepted === true && profileOwnerId === cloudUserId && ready)
    ))
  );

  useEffect(() => {
    if (!splashDelayElapsed || splashElapsed || splashHandoffStartedRef.current) return;
    // Guard the logo transition itself, not just its completion callback. This
    // prevents destination readiness changes from starting a second handoff.
    splashHandoffStartedRef.current = true;
    if (splashDestinationReady) {
      runLogoHandoff(() => setSplashElapsed(true));
      return;
    }
    // The animated intro is shown once only. If account/profile checks take
    // longer than the intro, move to a compact status view instead of replaying
    // the full splash or leaving the welcome screen looking frozen.
    setSplashElapsed(true);
  }, [splashDelayElapsed, splashDestinationReady, splashElapsed]);

  const profileReady = Boolean(cloudUserId && profile && profileOwnerId === cloudUserId);
  useEffect(() => {
    if (!cloudUserId) return;
    const remaining = Date.parse(JANUARY_ACCESS_PROMOTION_END_UTC) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) return;
    const timer = window.setTimeout(() => setAccessRetry(value => value + 1), remaining + 1500);
    return () => window.clearTimeout(timer);
  }, [cloudUserId]);

  const profileProgressReady = Boolean(profileReady && ready);

  // Award the existing, server-guarded daily login reward after the learner's
  // account and profile are ready. The RPC is idempotent per Eswatini calendar day.
  useEffect(() => {
    // Subscription expiry pauses reward claims, but completes this entry step so
    // later account prompts do not remain blocked behind a reward that cannot run.
    if (subscriptionExpired) {
      setDailyLoginRewardComplete(true);
      return;
    }
    if (!supabase || !cloudUserId || !profileProgressReady || !splashElapsed
      || profileSetupPromptOpen || expiredAccess || accessLoading || accessStatusError
      || termsAccepted !== true || adminAccountDetected || googleRegistrationRequired || dailyLoginRewardComplete
      || dailyLoginRewardUserRef.current === cloudUserId) return;

    const learnerId = cloudUserId;
    dailyLoginRewardUserRef.current = learnerId;
    let active = true;
    let timer: number | undefined;
    const claimDailyReward = async () => {
      try {
        const { data, error: rewardError } = await supabase!.rpc("claim_studyspace_daily_login_reward");
        if (!active) return;
        if (rewardError) {
          setDailyLoginRewardComplete(true);
          return;
        }
        const reward = Array.isArray(data) ? data[0] : data;
        if (reward?.awarded === true && Number(reward.points) > 0) {
          setDailyLoginRewardPoints(Number(reward.points));
          setDailyLoginRewardTotal(Number(reward.total_xp) || 0);
          setDailyLoginRewardOpen(true);
          timer = window.setTimeout(() => {
            if (!active) return;
            setDailyLoginRewardOpen(false);
            setDailyLoginRewardComplete(true);
          }, 2400);
        } else {
          setDailyLoginRewardComplete(true);
        }
      } catch {
        if (active) setDailyLoginRewardComplete(true);
      }
    };
    void claimDailyReward();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
      if (!dailyLoginRewardComplete && dailyLoginRewardUserRef.current === learnerId) dailyLoginRewardUserRef.current = null;
    };
  }, [cloudUserId, profileProgressReady, splashElapsed, profileSetupPromptOpen, expiredAccess, subscriptionExpired, accessLoading, accessStatusError, termsAccepted, adminAccountDetected, googleRegistrationRequired, dailyLoginRewardComplete]);

  // Only offer Google after the daily XP reward has finished. If today's reward
  // was already claimed, the server returns awarded=false and this prompt follows
  // the normal entry sequence without replaying the XP animation.
  useEffect(() => {
    if (!googleOAuthEnabled || !supabase || !cloudUserId || !profileProgressReady || !splashElapsed
      || !dailyLoginRewardComplete || profileSetupPromptOpen || expiredAccess || accessLoading || accessStatusError
      || termsAccepted !== true || adminAccountDetected || googleRegistrationRequired || page !== "Overview"
      || googlePromptScheduledUserRef.current === cloudUserId) return;

    const learnerId = cloudUserId;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const { data, error: userError } = await supabase!.auth.getUser();
        if (!active || userError || !data.user || data.user.id !== learnerId) return;
        const alreadyLinked = Boolean(data.user.identities?.some(identity => identity.provider === "google"));
        if (alreadyLinked) {
          googlePromptScheduledUserRef.current = learnerId;
          return;
        }
        googlePromptScheduledUserRef.current = learnerId;
        setGoogleLinkPromptError("");
        setGoogleLinkPromptOpen(true);
      } catch {
        // A transient identity lookup failure must not interrupt sign-in or learning.
      }
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [googleOAuthEnabled, cloudUserId, profileProgressReady, splashElapsed, dailyLoginRewardComplete, profileSetupPromptOpen, expiredAccess, accessLoading, accessStatusError, termsAccepted, adminAccountDetected, googleRegistrationRequired, page]);

  // Maintain the learner's stored assessment queue and assigned study packs even when
  // Study & Exams or the Library is not opened manually.
  useEffect(() => {
    if (!profileProgressReady || !cloudUserId || termsAccepted !== true || expiredAccess || accessStatusError || !supabase) return;
    void prepareAssessmentProgramme();
    void prepareAssignedTeacherStudyPacks();
    const interval = window.setInterval(() => {
      void prepareAssessmentProgramme();
      void prepareAssignedTeacherStudyPacks();
    }, 15 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void prepareAssessmentProgramme();
        void prepareAssignedTeacherStudyPacks();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [cloudUserId, profileProgressReady, termsAccepted, expiredAccess, accessStatusError]);


  // Restore the cloud profile when a student signs in on a new device.
  // The local profile remains a fast cache, not the only copy of account setup.
  useEffect(() => {
    if (!cloudUserId) {
      setProfile(null);
      setProfileSetupPromptOpen(false);
      setProfileOwnerId(null);
      setProfileGoalDataSaved(false);
      setProfileRestoreError("");
      return;
    }
    if (termsAccepted !== true) {
      setProfile(null);
      setProfileSetupPromptOpen(false);
      setProfileOwnerId(cloudUserId);
      setProfileGoalDataSaved(false);
      setProfileRestoreError("");
      return;
    }
    let alive = true;
    setProfileRestoreError("");
    setProfileOwnerId(null);
    const loadProfile = async () => {
      const key = "studyspace-profile:" + cloudUserId;
      let cached: StudentProfile | null = null;
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<StudentProfile>;
          if (parsed && typeof parsed.fullName === "string" && typeof parsed.preferredName === "string"
            && Array.isArray(parsed.subjects) && Array.isArray(parsed.preferredDays)) {
            cached = {
              ...(parsed as StudentProfile),
              level: normalizeEducationLevel(String(parsed.level || ""), String(parsed.grade || ""), String(parsed.course || ""), String(parsed.institutionType || "")),
              institutionType: normalizeInstitutionType(String(parsed.level || ""), String(parsed.institutionType || "")),
              qualificationLevel: String(parsed.qualificationLevel || ""),
            };
          }
        }
      } catch {
        cached = null;
      }

      // A previously saved learner profile is sufficient to render the local
      // workspace while offline. Do not wait for the cloud request timeout.
      // When online, the cloud profile below remains authoritative.
      if (cached && !navigator.onLine) {
        const cachedLevel = normalizeEducationLevel(cached.level, cached.grade, cached.course, cached.institutionType);
        const cachedProfile = {
          ...cached,
          level: cachedLevel,
          institutionType: normalizeInstitutionType(cached.level, cached.institutionType),
        };
        const cachedComplete = Boolean(
          (cachedProfile.fullName.trim() || cachedProfile.preferredName.trim())
          && cachedProfile.grade.trim()
          && cachedProfile.academicYear.trim()
          && cachedProfile.subjects.length > 0
          && (isTertiaryLevel(cachedLevel)
            ? cachedProfile.institutionType && cachedProfile.qualificationLevel && cachedProfile.course
            : cachedProfile.curriculum)
        );
        setProfile(cachedProfile);
        setProfileSetupPromptOpen(!cachedComplete);
        setProfileOwnerId(cloudUserId);
        setProfileRestoreError("");
        setError("Offline mode: your saved learning profile is ready. Changes will sync after the server verifies your account again.");
        return;
      }

      try {
        if (!supabase) throw new Error("Study Space is not connected.");
        // Always refresh from the cloud when online. A local cache must not
        // silently overwrite profile changes made on another signed-in device.
        const [profileResult, goalResult, subjectsResult] = await withTimeout(Promise.all([
          supabase.from("profiles").select("full_name,preferred_name,country,institution,course,education_level,institution_type,qualification_level,grade,curriculum,academic_year,avatar_path,date_of_birth,sex,profile_setup_dismissed_at").eq("id", cloudUserId).single(),
          supabase.from("student_goals").select("goal_text,target_mark,weekly_hours,preferred_days").eq("learner_id", cloudUserId).maybeSingle(),
          supabase.from("student_subjects").select("name").eq("learner_id", cloudUserId).order("name"),
        ]), 15000, "The learning profile request timed out. Your saved profile will be used when available.");
        if (profileResult.error) throw profileResult.error;
        if (goalResult.error) throw goalResult.error;
        if (subjectsResult.error) throw subjectsResult.error;
        const cloud = profileResult.data;
        const goalData = goalResult.data;
        if (alive) setProfileGoalDataSaved(Boolean(goalData));
        const fullName = String(cloud.full_name || "");
        const preferredName = String(cloud.preferred_name || "");
        const cloudSubjects = (subjectsResult.data || []).map(item => String(item.name)).filter(Boolean);
        const educationLevel = String(cloud.education_level || "").trim();
        const normalizedEducationLevel = normalizeEducationLevel(educationLevel, String(cloud.grade || ""), String(cloud.course || ""), String(cloud.institution_type || ""));
        const tertiary = isTertiaryLevel(normalizedEducationLevel);
        const academicSetupComplete = Boolean(
          (fullName.trim() || preferredName.trim())
          && Boolean(normalizedEducationLevel)
          && String(cloud.grade || "").trim()
          && String(cloud.academic_year || "").trim()
          && cloudSubjects.length > 0
          && (tertiary
            ? String(cloud.institution_type || "").trim()
              && String(cloud.qualification_level || "").trim()
              && String(cloud.course || "").trim()
            : String(cloud.curriculum || "").trim())
        );
        if (alive) setProfileSetupPromptOpen(!academicSetupComplete);
        if (!fullName.trim() && !preferredName.trim()) {
          if (alive) {
            setProfile(null);
            setProfileSetupPromptOpen(false);
            setProfileOwnerId(cloudUserId);
            setError("");
          }
          return;
        }
        const restored: StudentProfile = {
          fullName,
          preferredName,
          country: String(cloud.country || ""),
          institution: String(cloud.institution || ""),
          course: String(cloud.course || ""),
          level: normalizeEducationLevel(educationLevel, String(cloud.grade || ""), String(cloud.course || ""), String(cloud.institution_type || "")),
          institutionType: normalizeInstitutionType(educationLevel, String(cloud.institution_type || "")),
          qualificationLevel: String(cloud.qualification_level || ""),
          grade: String(cloud.grade || ""),
          curriculum: String(cloud.curriculum || "Other / Not sure"),
          academicYear: String(cloud.academic_year || new Date().getFullYear()),
          avatarPath: String(cloud.avatar_path || ""),
          dateOfBirth: String(cloud.date_of_birth || ""),
          sex: cloud.sex === "male" || cloud.sex === "female" ? cloud.sex : "",
          termCount: cached?.termCount || "3",
          goals: String(goalData?.goal_text || "Improve my marks"),
          targetMark: String(goalData?.target_mark ?? 75),
          weeklyHours: String(goalData?.weekly_hours ?? 6),
          preferredDays: Array.isArray(goalData?.preferred_days) ? goalData.preferred_days.filter((day: unknown): day is string => typeof day === "string") : ["Saturday", "Sunday"],
          subjects: cloudSubjects,
        };
        if (alive) {
          localStorage.setItem(key, JSON.stringify(restored));
          setProfile(restored);
          setProfileOwnerId(cloudUserId);
          setError("");
        }
      } catch (reason) {
        if (!alive) return;
        if (cached) {
          const cachedLevel = normalizeEducationLevel(cached.level, cached.grade, cached.course, cached.institutionType);
          const cachedProfile = { ...cached, level: cachedLevel, institutionType: normalizeInstitutionType(cached.level, cached.institutionType) };
          const cachedComplete = Boolean((cachedProfile.fullName.trim() || cachedProfile.preferredName.trim()) && cachedProfile.grade.trim() && cachedProfile.academicYear.trim()
            && cachedProfile.subjects.length > 0
            && (isTertiaryLevel(cachedLevel)
              ? cachedProfile.institutionType && cachedProfile.qualificationLevel && cachedProfile.course
              : cachedProfile.curriculum));
          setProfile(cachedProfile);
          setProfileSetupPromptOpen(!cachedComplete);
          setProfileOwnerId(cloudUserId);
          setProfileRestoreError("");
          setError(reason instanceof Error
            ? "Using your saved offline profile. Cloud refresh failed: " + reason.message
            : "Using your saved offline profile. Cloud refresh failed; your local copy is retained.");
        } else {
          setProfile(null);
          setProfileSetupPromptOpen(false);
          setProfileOwnerId(cloudUserId);
          setProfileRestoreError(reason instanceof Error
            ? "Your saved profile could not be verified: " + reason.message
            : "Your saved profile could not be verified. Check your connection and retry.");
          setError("");
        }
      }
    };
    void loadProfile();
    return () => { alive = false; };
  }, [cloudUserId, termsAccepted, accessRetry]);

  useEffect(() => {
    let alive = true;
    const loadAvatar = async () => {
      if (!supabase || !cloudUserId || !profile?.avatarPath) { setAvatarUrl(""); return; }
      const { data, error: avatarError } = await supabase.storage.from("studyspace-avatars").createSignedUrl(profile.avatarPath, 3600);
      if (!alive) return;
      setAvatarUrl(avatarError ? "" : data?.signedUrl || "");
    };
    void loadAvatar();
    return () => { alive = false; };
  }, [cloudUserId, profile?.avatarPath]);

  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
    document.documentElement.style.colorScheme = "dark";
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = "#0A1931";
    try { localStorage.setItem("studyspace-theme", "dark"); } catch { /* Dark mode remains active for this session. */ }
  }, []);

  useEffect(() => {
    try { localStorage.setItem("studyspace-sidebar-collapsed", String(sidebarCollapsed)); }
    catch { /* The compact navigation preference remains available for this session. */ }
  }, [sidebarCollapsed]);

  useEffect(() => {
    if (!mobileMenu) return;
    const drawer = document.getElementById("student-navigation-drawer");
    const trigger = mobileMenuTriggerRef.current ?? document.querySelector<HTMLElement>('.mobile-bottom-nav [aria-controls="student-navigation-drawer"]');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const getFocusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? []).filter(element => element.getAttribute("aria-hidden") !== "true");

    const focusable = getFocusable();
    focusable[0]?.focus();

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileMenu(false);
      }
      if (event.key !== "Tab") return;
      const current = getFocusable();
      if (!current.length) {
        event.preventDefault();
        drawer?.focus();
        return;
      }
      const first = current[0];
      const last = current[current.length - 1];
      if (event.shiftKey && (document.activeElement === first || !drawer?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const closeOnBack = () => setMobileMenu(false);
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("popstate", closeOnBack);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("popstate", closeOnBack);
      if (trigger?.isConnected) trigger.focus();
      mobileMenuTriggerRef.current = null;
    };
  }, [mobileMenu]);

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => { setInstallPrompt(null); setInstallHelpOpen(false); };
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function installStudyspace() {
    if (!installPrompt) { setInstallHelpOpen(value => !value); return; }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstallPrompt(null);
  }

  useEffect(() => {
    const openAssignedWork = () => navigateToPage("Study & Exams");
    window.addEventListener("studyspace-open-assigned-work", openAssignedWork);
    return () => window.removeEventListener("studyspace-open-assigned-work", openAssignedWork);
  }, [navigateToPage]);

  useEffect(() => {
    const handleLocalDataUpdated = () => {
      void refresh();
      setSyncRequested(value => value + 1);
    };
    window.addEventListener("studyspace-local-data-updated", handleLocalDataUpdated);
    return () => window.removeEventListener("studyspace-local-data-updated", handleLocalDataUpdated);
  }, []);

  async function refresh() {
    try {
      const [s, t, l] = await withTimeout(Promise.all([plannerDb.subjects.toArray(), plannerDb.tasks.toArray(), plannerDb.sessions.toArray()]), 12000, "The local study workspace took too long to open.");
      setSubjects(s.sort((a,b) => a.name.localeCompare(b.name)));
      setTasks(t.sort((a,b) => (a.dueAt || "9999").localeCompare(b.dueAt || "9999")));
      setSessions(l.sort((a,b) => b.date.localeCompare(a.date)));
      setError("");
    } catch { setError("Your browser could not open local storage. Try a current browser with site storage enabled."); }
    finally { setReady(true); }
  }
  useEffect(() => {
    // Switch storage before loading records. Both IndexedDB and localStorage
    // are partitioned by the authenticated student on shared devices.
    setReady(false);
    setSubjects([]);
    setTasks([]);
    setSessions([]);
    setPlannerDbUser(cloudUserId);
    setStudentStorageOwner(cloudUserId);
    try {
      const savedGoal = Number(localStorage.getItem(studentStorageKey("studyspace-weekly-goal")));
      setGoal(Number.isFinite(savedGoal) && savedGoal >= 1 && savedGoal <= 168 ? savedGoal : 8);
    } catch {
      setGoal(8);
    }
    if (!cloudUserId) {
      setReady(true);
      return;
    }
    void refresh();
  }, [cloudUserId]);

  // Sync on workspace open, reconnect, tab return and while the app is active.
  // IndexedDB remains the offline cache; Supabase provides cross-device data.
  useEffect(() => {
    if (!cloudUserId || profileOwnerId !== cloudUserId || !profile || !ready || expiredAccess || accessLoading) {
      if (!cloudUserId) setSyncStatus("checking");
      return;
    }
    let alive = true;
    let inFlight = false;
    const runSync = async () => {
      if (inFlight || !alive || suppressCloudSyncRef.current) return;
      if (!navigator.onLine) {
        setSyncStatus("offline");
        setSyncMessage("Your changes are saved on this device and will sync when you reconnect.");
        return;
      }
      inFlight = true;
      setSyncStatus("syncing");
      setSyncMessage("Synchronising subjects, tasks, study history, calendar and personal files…");
      try {
        const result = await syncStudentWorkspace(cloudUserId, profile, goal);
        if (!alive) return;
        setSyncStatus("synced");
        setSyncMessage(result.uploaded || result.downloaded || result.deleted
          ? "Study Space is up to date. " + result.uploaded + " uploaded, " + result.downloaded + " downloaded, " + result.deleted + " deletion(s) applied."
          : "Study Space is up to date on this device and your other signed-in devices.");
        setLastSyncAt(result.syncedAt);
        if (typeof result.weeklyHours === "number" && result.weeklyHours !== goal) setGoal(result.weeklyHours);
        if (result.reminderSettings) {
          const reminderKey = studentStorageKey("studyspace-study-reminders");
          if (localStorage.getItem(reminderKey) === null) {
            localStorage.setItem(reminderKey, JSON.stringify(result.reminderSettings));
          }
          // The sync engine may already have written the cloud value to storage.
          // Notify the mounted reminder control in either case.
          window.dispatchEvent(new Event("studyspace-cloud-preferences-updated"));
        }
        await refresh();
      } catch (reason) {
        if (!alive) return;
        setSyncStatus("error");
        setSyncMessage(reason instanceof Error ? reason.message : "Cloud synchronisation failed. Your device copy has been retained.");
      } finally {
        inFlight = false;
      }
    };
    void runSync();
    const interval = window.setInterval(() => void runSync(), 60000);
    const onOnline = () => void runSync();
    const onVisibility = () => { if (document.visibilityState === "visible") void runSync(); };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      window.clearInterval(interval);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cloudUserId, profileOwnerId, profile, ready, goal, syncRequested, expiredAccess, accessLoading]);


  async function finishOnboarding(nextProfile: StudentProfile, avatarFile?: File | null, skipSetup = false) {
    try {
      if (!supabase) throw new Error("Study Space is not connected. Reconnect and sign in again.");
      const { data: authState, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !authState.session) throw new Error("Your secure session has expired. Sign in again before completing setup.");
      const accountName = String(authState.session.user.user_metadata?.full_name ?? authState.session.user.user_metadata?.fullName ?? cloudUserName ?? "").trim();
      const safeName = nextProfile.fullName.trim() || accountName || "Student";
      const normalizedLevel = normalizeEducationLevel(nextProfile.level, nextProfile.grade, nextProfile.course, nextProfile.institutionType);
      const profileToSave: StudentProfile = {
        ...nextProfile,
        level: normalizedLevel,
        institutionType: normalizeInstitutionType(nextProfile.level, nextProfile.institutionType),
        qualificationLevel: isTertiaryLevel(normalizedLevel) ? nextProfile.qualificationLevel : "",
        fullName: safeName,
        preferredName: nextProfile.preferredName.trim() || safeName
      };
      {
          let profileError: { message: string } | null = null;
          if (skipSetup) {
            const result = await supabase.rpc("update_studyspace_learner_profile", {
              p_full_name: profileToSave.fullName,
              p_preferred_name: profileToSave.preferredName,
              p_country: profileToSave.country,
              p_institution: profileToSave.institution,
              p_education_level: profileToSave.level,
              p_grade: profileToSave.grade || "",
              p_curriculum: profileToSave.curriculum || "",
              p_academic_year: profileToSave.academicYear || ""
            });
            profileError = result.error;
          } else {
            const result = await supabase.rpc("update_studyspace_learner_academic_profile", {
              p_full_name: profileToSave.fullName,
              p_preferred_name: profileToSave.preferredName,
              p_country: profileToSave.country,
              p_institution: profileToSave.institution,
              p_education_level: profileToSave.level,
              p_grade: profileToSave.grade,
              p_curriculum: profileToSave.curriculum,
              p_academic_year: profileToSave.academicYear,
              p_course: isTertiaryLevel(profileToSave.level) ? profileToSave.course : "",
              p_institution_type: isTertiaryLevel(profileToSave.level) ? profileToSave.institutionType : "School",
              p_qualification_level: isTertiaryLevel(profileToSave.level) ? profileToSave.qualificationLevel : ""
            });
            profileError = result.error;
          }
          if (profileError) throw new Error("Your cloud profile could not be saved: " + profileError.message);
          if (profileToSave.subjects.length) {
            const { error: subjectsError } = await supabase.from("student_subjects").upsert(
              profileToSave.subjects.map(name => ({ learner_id: authState.session!.user.id, name })),
              { onConflict: "learner_id,name", ignoreDuplicates: true }
            );
            if (subjectsError) throw new Error("Your cloud profile was saved, but subjects could not be synced: " + subjectsError.message);
          }
      }
      const targetMark = Number(profileToSave.targetMark);
      const weeklyHours = Number(profileToSave.weeklyHours);
      const { error: goalError } = await supabase.from("student_goals").upsert({
        learner_id: authState.session.user.id,
        goal_text: profileToSave.goals.trim() || "Improve my marks",
        target_mark: Number.isFinite(targetMark) ? Math.max(0, Math.min(100, targetMark)) : 75,
        weekly_hours: Number.isFinite(weeklyHours) ? Math.max(1, Math.min(80, weeklyHours)) : 6,
        preferred_days: profileToSave.preferredDays.length ? profileToSave.preferredDays : ["Saturday", "Sunday"],
        updated_at: new Date().toISOString()
      }, { onConflict: "learner_id" });
      if (goalError) throw new Error("Your profile was saved, but your study goals could not be synced: " + goalError.message);
      setProfileGoalDataSaved(true);
      if (profileToSave.timetableEntries?.length) {
        const timetableRows = profileToSave.timetableEntries.map(entry => ({
          learner_id: authState.session!.user.id,
          timetable_kind: entry.timetable_kind || "school",
          subject_name: entry.subject_name,
          title: entry.title,
          day_of_week: entry.day_of_week,
          starts_at: entry.starts_at,
          ends_at: entry.ends_at,
          location: entry.location || "",
          notes: entry.notes || "",
          source: "manual"
        }));
        const { error: timetableError } = await supabase.from("student_timetable_entries").insert(timetableRows);
        if (timetableError) throw new Error("Your profile was saved, but the timetable could not be saved: " + timetableError.message);
      }
      let avatarPath = profileToSave.avatarPath || "";
      if (avatarFile) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(avatarFile.type) || avatarFile.size > 2 * 1024 * 1024) {
          throw new Error("Choose a PNG, JPG or WebP profile picture up to 2 MB.");
        }
        const extension = avatarFile.type === "image/png" ? "png" : avatarFile.type === "image/webp" ? "webp" : "jpg";
        const uploadPath = authState.session.user.id + "/avatar-" + crypto.randomUUID() + "." + extension;
        const { error: uploadError } = await supabase.storage.from("studyspace-avatars").upload(uploadPath, avatarFile, {
          contentType: avatarFile.type, cacheControl: "3600", upsert: false
        });
        if (uploadError) throw new Error("Your profile picture could not be uploaded: " + uploadError.message);
        const { error: avatarSaveError } = await supabase.rpc("update_studyspace_learner_avatar", { p_avatar_path: uploadPath });
        if (avatarSaveError) {
          await supabase.storage.from("studyspace-avatars").remove([uploadPath]);
          throw new Error("Your profile picture could not be saved: " + avatarSaveError.message);
        }
        avatarPath = uploadPath;
      }
      if (skipSetup) {
        const { error: dismissalError } = await supabase.rpc("dismiss_studyspace_learner_profile_setup");
        if (dismissalError) throw new Error("Your details were saved, but Study Space could not remember that setup was skipped. Please try again.");
      }
      const savedProfile: StudentProfile = { ...profileToSave, avatarPath };
      localStorage.setItem("studyspace-profile:" + authState.session.user.id, JSON.stringify(savedProfile));
      setProfile(savedProfile);
      setProfileSetupPromptOpen(false);
      const existing = await plannerDb.subjects.toArray();
      const names = new Set(existing.map(subject => subject.name.toLocaleLowerCase()));
      const additions = profileToSave.subjects.filter(name => !names.has(name.toLocaleLowerCase()));
      if (additions.length) await plannerDb.subjects.bulkAdd(additions.map((name, index) => ({ id: Date.now() + index, name, color: colors[index % colors.length], createdAt: new Date().toISOString() })));
      await refresh();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Your profile could not be saved. Check your connection and try again.";
      setError(message);
      throw new Error(message);
    }
  }

  const subjectById = useMemo(() => new Map(subjects.map(s => [s.id, s])), [subjects]);
  const openTasks = tasks.filter(t => !t.done);
  const completedTasks = tasks.filter(t => t.done);
  const today = todayISO();
  const dueToday = openTasks.filter(t => t.dueAt && localDay(t.dueAt) === today);
  const overdue = openTasks.filter(t => t.dueAt && localDay(t.dueAt) < today);
  const totalMinutes = sessions.reduce((n,s) => n + s.minutes, 0);
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)); weekStart.setHours(0,0,0,0);
  const weekSessions = sessions.filter(s => new Date(s.date) >= weekStart);
  const weekMinutes = weekSessions.reduce((n,s) => n + s.minutes, 0);
  const weeklyHours = weekMinutes / 60;
  const profileCompletion = calculateProfileCompletion(
    profile,
    profileGoalDataSaved,
    subjects.length,
    isTertiaryLevel(profile?.level || "")
  ).percent;
  useEffect(()=>{
    let active=true;
    const query=globalSearchQuery.trim().toLocaleLowerCase();
    if(!globalSearchOpen||query.length<2){setGlobalSearchMaterials([]);return;}
    const timer=window.setTimeout(()=>{void (async()=>{
      try{
        const localResources=await plannerDb.resources.toArray();
        let remoteResources:any[]=[];let remoteAssessments:any[]=[];let remoteInstitutions:any[]=[];let remoteCurriculum:any[]=[];
        if(supabase){
          const {data:authState}=await supabase.auth.getUser();
          if(authState.user){
            const [resourceLinks,assessmentLinks,ownAssessmentRows]=await Promise.all([
              supabase.from("resource_assignments").select("resource_id").eq("learner_id",authState.user.id).limit(100),
              supabase.from("exercise_assignments").select("exercise_set_id").eq("learner_id",authState.user.id).limit(100),
              supabase.from("exercise_sets").select("id,title,subject_name,education_level,grade").eq("created_by",authState.user.id).limit(100),
            ]);
            const resourceIds=[...new Set((resourceLinks.data||[]).map((row:any)=>String(row.resource_id)).filter(Boolean))];
            const assessmentIds=[...new Set((assessmentLinks.data||[]).map((row:any)=>String(row.exercise_set_id)).filter(Boolean))];
            const [resourceRows,assessmentRows,institutionRows,curriculumRows]=await Promise.all([
              resourceIds.length?supabase.from("learning_resources").select("id,title,subject_name,topic,resource_type").in("id",resourceIds):Promise.resolve({data:[]}),
              assessmentIds.length?supabase.from("exercise_sets").select("id,title,subject_name,education_level,grade").in("id",assessmentIds):Promise.resolve({data:[]}),
              supabase.from("studyspace_institutions").select("id,name,institution_type,region,town,registration_status").eq("country","Eswatini").eq("verification_status","verified").limit(100),
              supabase.from("studyspace_curriculum_offerings").select("id,subject_name,course_name,module_name,module_code,curriculum_name,qualification_level,grade_or_form").eq("country","Eswatini").eq("verification_status","verified").limit(500),
            ]);
            remoteResources=resourceRows.data||[];
            remoteAssessments=[...(ownAssessmentRows.data||[]),...(assessmentRows.data||[])].filter((row:any,index:number,all:any[])=>all.findIndex(item=>String(item.id)===String(row.id))===index);
            remoteInstitutions=institutionRows.data||[];remoteCurriculum=curriculumRows.data||[];
          }
        }
        if(!active)return;
        const matches:{id:string;label:string;description:string;page:Page;kind:"resource"|"assessment"|"institution"|"curriculum";value:string}[]=[];
        const seen=new Set<string>();
        for(const item of [...localResources.map(item=>({id:"local-resource-"+item.id,label:item.name,subject:subjects.find(s=>s.id===item.subjectId)?.name||"",topic:item.topic||"",type:item.resourceType||"Personal resource"})),...remoteResources.map(item=>({id:"cloud-resource-"+item.id,label:String(item.title||"Learning resource"),subject:String(item.subject_name||""),topic:String(item.topic||""),type:String(item.resource_type||"Assigned resource")}))]){
          const haystack=[item.label,item.subject,item.topic,item.type].join(" ").toLocaleLowerCase();
          if(haystack.includes(query)&&!seen.has(item.id)){seen.add(item.id);matches.push({id:item.id,label:item.label,description:[item.subject,item.topic,item.type].filter(Boolean).join(" · ")||"Open study resource",page:"Study Materials & Resources",kind:"resource",value:item.label});}
        }
        for(const item of remoteInstitutions){
          const label=String(item.name||"Institution");
          if((label+" "+String(item.region||"")+" "+String(item.town||"")+" "+String(item.registration_status||"")).toLocaleLowerCase().includes(query))matches.push({id:"institution-"+item.id,label,description:[item.institution_type,String(item.registration_status||""),String(item.region||"")].filter(Boolean).join(" · ")||"Eswatini institution",page:"My profile",kind:"institution",value:label});
        }
        for(const item of remoteCurriculum){
          const label=String(item.course_name||item.subject_name||item.module_name||"Curriculum offering");
          const subject=String(item.subject_name||"");const course=String(item.course_name||"");
          const details=[item.curriculum_name,item.qualification_level,item.grade_or_form,item.module_code,item.module_name].filter(Boolean).join(" ");
          if((label+" "+subject+" "+course+" "+details).toLocaleLowerCase().includes(query))matches.push({id:"curriculum-"+item.id,label,description:details||"Verified curriculum subject or programme",page:"Study & Exams",kind:"curriculum",value:label});
        }
        for(const item of remoteAssessments){
          const label=String(item.title||"Assessment");const subject=String(item.subject_name||"");
          if((label+" "+subject+" "+String(item.education_level||"")+" "+String(item.grade||"")).toLocaleLowerCase().includes(query))matches.push({id:"assessment-"+item.id,label,description:[subject,item.grade,item.education_level].filter(Boolean).join(" · ")||"Assigned assessment",page:"Study & Exams",kind:"assessment",value:label});
        }
        setGlobalSearchMaterials(matches.slice(0,8));
      }catch{if(active)setGlobalSearchMaterials([]);}
    })();},220);
    return ()=>{active=false;window.clearTimeout(timer);};
  },[globalSearchOpen,globalSearchQuery,subjects]);

  const globalSearchResults = useMemo(() => {
    const query=globalSearchQuery.trim().toLocaleLowerCase();
    const results:{id:string;label:string;description:string;page:Page;kind:"page"|"subject"|"task"|"resource"|"assessment"|"institution"|"curriculum";value:string}[]=[];
    const navMatches=pages.filter(item=>!query||item.name.toLocaleLowerCase().includes(query));
    for(const item of navMatches.slice(0,query?8:6)) results.push({id:"page-"+item.name,label:item.name,description:"Open this Study Space section",page:item.name,kind:"page",value:item.name});
    if(query){
      for(const subject of subjects.filter(item=>item.name.toLocaleLowerCase().includes(query)).slice(0,4)) results.push({id:"subject-"+subject.id,label:subject.name,description:"Open your registered subjects",page:"Subjects",kind:"subject",value:subject.name});
      for(const task of tasks.filter(item=>(item.title+" "+(subjectById.get(item.subjectId??-1)?.name||"")+" "+item.notes).toLocaleLowerCase().includes(query)).slice(0,4)) results.push({id:"task-"+task.id,label:task.title,description:"Open this planner task",page:"Planner",kind:"task",value:task.title});
      for(const item of globalSearchMaterials.slice(0,8)) results.push(item);
    }
    return results.slice(0,12);
  },[globalSearchQuery,subjects,tasks,subjectById,globalSearchMaterials]);
  function openGlobalSearchResult(result:{page:Page;kind:"page"|"subject"|"task"|"resource"|"assessment"|"institution"|"curriculum";value:string}){
    setGlobalSearchOpen(false);
    if(result.kind==="task"){setSearch(result.value);navigateToPage("Planner");return;}
    if(result.kind==="resource"){setLibrarySearchTerm(result.value);navigateToPage("Study Materials & Resources");return;}
    if(result.kind==="institution"){navigateToPage("My profile");return;}
    if(result.kind==="curriculum"){navigateToPage("Study & Exams");return;}
    navigateToPage(result.page);
  }
  async function copyStudentNumber(){
    if(!studentNumber)return;
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(studentNumber);
      else{
        const field=document.createElement("textarea");
        field.value=studentNumber;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";
        document.body.appendChild(field);field.select();
        const copied=document.execCommand("copy");field.remove();
        if(!copied)throw new Error("Copy is not available in this browser.");
      }
      setStudentNumberCopied(true);
      window.setTimeout(()=>setStudentNumberCopied(false),1800);
    }catch{
      setError("Your Student ID could not be copied. Select and copy it manually from the menu.");
    }
  }
  useEffect(()=>{
    const onKeyDown=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null;
      const typing=Boolean(target&&(target.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(target.tagName)));
      if(event.key==="Escape"){setGlobalSearchOpen(false);return;}
      if((event.metaKey||event.ctrlKey)&&event.key.toLocaleLowerCase()==="k"){event.preventDefault();setGlobalSearchOpen(true);return;}
      if(event.key==="/"&&!typing&&!event.metaKey&&!event.ctrlKey&&!event.altKey){event.preventDefault();setGlobalSearchOpen(true);}
    };
    window.addEventListener("keydown",onKeyDown);
    return()=>window.removeEventListener("keydown",onKeyDown);
  },[]);
  const visibleTasks = tasks.filter(t => {
    const sub = subjectById.get(t.subjectId ?? -1)?.name ?? "";
    const matches = (t.title + " " + sub + " " + t.kind + " " + t.notes).toLowerCase().includes(search.toLowerCase());
    const state = filter === "All" || (filter === "Open" && !t.done) || (filter === "Completed" && t.done) || (filter === "Overdue" && !t.done && !!t.dueAt && localDay(t.dueAt) < today);
    return matches && state;
  });

  function openNewTask(date?: string) { setEditingTask(null); setTaskForm({...blankTask, dueAt: date ? date+"T09:00" : ""}); setTaskOpen(true); }
  function openEditTask(t: PlannerTask) {
    setEditingTask(t.id);
    setTaskForm({ title:t.title, subjectId:t.subjectId == null ? "" : String(t.subjectId), dueAt:t.dueAt ? (() => { const d = new Date(t.dueAt); d.setMinutes(d.getMinutes()-d.getTimezoneOffset()); return d.toISOString().slice(0,16); })() : "", minutes:String(t.minutes), priority:t.priority, kind:t.kind, notes:t.notes });
    setTaskOpen(true);
  }
  async function saveTask(e: React.FormEvent) {
    e.preventDefault();
    const title = taskForm.title.trim(); if (!title) return;
    const minutes = Math.max(5, Math.min(1440, Number(taskForm.minutes) || 30));
    const existing = editingTask == null ? null : tasks.find(t => t.id === editingTask);
    const task: PlannerTask = { id: editingTask ?? Date.now(), title, subjectId: taskForm.subjectId ? Number(taskForm.subjectId) : null, dueAt: dueValue(taskForm.dueAt), minutes, priority:taskForm.priority, kind:taskForm.kind, notes:taskForm.notes.trim(), done:existing?.done ?? false, createdAt:existing?.createdAt ?? new Date().toISOString(), completedAt:existing?.completedAt ?? null };
    try { await plannerDb.tasks.put(task); setTaskOpen(false); await refresh(); } catch { setError("The task could not be saved. Check available device storage."); }
  }
  async function toggleTask(t: PlannerTask) {
    const done = !t.done;
    try { await plannerDb.tasks.put({ ...t, done, completedAt: done ? new Date().toISOString() : null }); await refresh(); }
    catch { setError("The task status could not be saved."); }
  }
  async function deleteTask(id: number) {
    if (!window.confirm("Delete this task permanently from this device?")) return;
    await plannerDb.tasks.delete(id); await refresh();
  }
  async function logSession(subjectId: number | null, minutes: number) {
    try { await plannerDb.sessions.add({ id:Date.now(), subjectId, date:new Date().toISOString(), minutes, notes:"" }); await refresh(); }
    catch { setError("The study session could not be saved."); }
  }
  async function exportData() {
    try {
      const [academicPeriods, events] = await Promise.all([plannerDb.academicPeriods.toArray(), plannerDb.events.toArray()]);
      const sessionWorkspace = (() => { try { return JSON.parse(localStorage.getItem(studentStorageKey("studyspace-current-session-v1")) || "null"); } catch { return null; } })();
      const data = { format:"Study Space backup", version:5, exportedAt:new Date().toISOString(), profile, goal, subjects, tasks, sessions, academicPeriods, events, sessionWorkspace };
      downloadJson("study-space-backup-" + today + ".json", data);
      setImportMessage("Study Space backup exported successfully. Personal library files are kept in your secure cloud library and are not included in this JSON file.");
    } catch (reason) {
      setImportMessage(reason instanceof Error ? "Backup export failed: " + reason.message : "Backup export failed. Check device storage and try again.");
    }
  }
  async function importData(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (!["Studyspace backup", "Study Space backup"].includes(raw?.format) || ![1, 2, 3, 4, 5].includes(raw?.version) || !Array.isArray(raw.subjects) || !Array.isArray(raw.tasks) || !Array.isArray(raw.sessions) || (raw.version >= 2 && !Array.isArray(raw.academicPeriods)) || (raw.version >= 3 && !Array.isArray(raw.events))) throw new Error("This is not a valid Study Space backup.");
      const validSubjects = raw.subjects.every((s: any) => Number.isSafeInteger(s?.id) && typeof s?.name === "string" && s.name.trim().length > 0 && typeof s?.color === "string" && typeof s?.createdAt === "string" && (s.code === undefined || (typeof s.code === "string" && s.code.length <= 20)) && (s.description === undefined || (typeof s.description === "string" && s.description.length <= 500)) && (s.category === undefined || (typeof s.category === "string" && ["Core","Elective","Language","Science","Humanities","Technical / Vocational","Other"].includes(s.category))) && (s.targetMark === undefined || (Number.isInteger(s.targetMark) && s.targetMark >= 0 && s.targetMark <= 100)) && (s.periodIds === undefined || (Array.isArray(s.periodIds) && s.periodIds.every((id: unknown) => Number.isSafeInteger(id)) && new Set(s.periodIds).size === s.periodIds.length)));
      const validTasks = raw.tasks.every((t: any) => Number.isFinite(t?.id) && typeof t?.title === "string" && (t?.subjectId === null || Number.isFinite(t?.subjectId)) && typeof t?.dueAt === "string" && Number.isFinite(t?.minutes) && ["High","Medium","Low"].includes(t?.priority) && ["Study","Assignment","Exam","Reading","Other"].includes(t?.kind) && typeof t?.notes === "string" && typeof t?.done === "boolean" && typeof t?.createdAt === "string" && (t?.completedAt === null || typeof t?.completedAt === "string"));
      const validSessions = raw.sessions.every((s: any) => Number.isFinite(s?.id) && (s?.subjectId === null || Number.isFinite(s?.subjectId)) && typeof s?.date === "string" && !Number.isNaN(Date.parse(s.date)) && Number.isFinite(s?.minutes) && s.minutes > 0 && typeof s?.notes === "string");
      const academicPeriods = raw.version >= 2 ? raw.academicPeriods : [];
      const events = raw.version >= 3 ? raw.events : [];
      const validGoal = raw.version < 5 || (Number.isInteger(raw.goal) && raw.goal >= 1 && raw.goal <= 168);
      const validProfile = raw.profile === undefined || (raw.profile && typeof raw.profile.fullName === "string" && typeof raw.profile.preferredName === "string" && typeof raw.profile.country === "string" && typeof raw.profile.institution === "string" && (raw.profile.course === undefined || typeof raw.profile.course === "string") && typeof raw.profile.level === "string" && typeof raw.profile.grade === "string" && typeof raw.profile.curriculum === "string" && typeof raw.profile.academicYear === "string" && typeof raw.profile.termCount === "string" && typeof raw.profile.goals === "string" && typeof raw.profile.targetMark === "string" && typeof raw.profile.weeklyHours === "string" && Array.isArray(raw.profile.preferredDays) && raw.profile.preferredDays.every((day: unknown) => typeof day === "string") && Array.isArray(raw.profile.subjects) && raw.profile.subjects.every((subject: unknown) => typeof subject === "string"));
      const validEvents = events.every((event: any) => Number.isSafeInteger(event?.id) && typeof event?.title === "string" && event.title.trim().length > 0 && typeof event?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(event.date) && typeof event?.time === "string" && ["Test","School event","Personal","Other"].includes(event?.kind) && typeof event?.notes === "string" && typeof event?.createdAt === "string" && !Number.isNaN(Date.parse(event.createdAt)));
      const validAcademicPeriods = academicPeriods.every((p: any) => Number.isSafeInteger(p?.id) && typeof p?.title === "string" && p.title.trim().length > 0 && ["Term","Holiday","Examination","Other"].includes(p?.kind) && typeof p?.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && typeof p?.endDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.endDate) && p.endDate >= p.startDate && typeof p?.notes === "string" && typeof p?.createdAt === "string" && !Number.isNaN(Date.parse(p.createdAt)));
      const subjectIds = new Set(raw.subjects.map((s: any) => s.id));
      const periodIds = new Set(academicPeriods.map((p: any) => p.id));
      const linkedRecordsValid = raw.tasks.every((t: any) => t.subjectId === null || subjectIds.has(t.subjectId)) && raw.sessions.every((s: any) => s.subjectId === null || subjectIds.has(s.subjectId)) && raw.subjects.every((s: any) => (s.periodIds ?? []).every((id: number) => periodIds.has(id)));
      if (!validGoal || !validProfile || !validSubjects || !validTasks || !validSessions || !validAcademicPeriods || !validEvents || !linkedRecordsValid) throw new Error("The backup contains invalid, incomplete or incorrectly linked records. Nothing was changed.");
      if (!window.confirm("Import this backup and replace all Study Space data on this device? Export a backup first if you need the current data.")) { e.target.value = ""; return; }
      let restoreProfileKey: string | null = null;
      if (raw.profile) {
        if (!supabase) throw new Error("Study Space is not connected. Sign in again before restoring a profile.");
        const { data: sessionState, error: sessionError } = await supabase.auth.getSession();
        const userId = sessionState.session?.user.id;
        if (sessionError || !userId) throw new Error("Your secure session has expired. Sign in again before restoring this profile.");
        restoreProfileKey = "studyspace-profile:" + userId;
      }
      const storageChanges: { key: string; value: string | null }[] = [];
      if (restoreProfileKey && raw.profile) storageChanges.push({key:restoreProfileKey,value:JSON.stringify(raw.profile)});
      if (raw.version >= 4) storageChanges.push({
        key:studentStorageKey("studyspace-current-session-v1"),
        value:raw.sessionWorkspace && typeof raw.sessionWorkspace === "object" && !Array.isArray(raw.sessionWorkspace) ? JSON.stringify(raw.sessionWorkspace) : null,
      });
      storageChanges.push({key:studentStorageKey("studyspace-weekly-goal"),value:String(raw.version >= 5 ? raw.goal : 8)});
      storageChanges.push({key:studentStorageKey("studyspace-weekly-goal-updated-at"),value:new Date().toISOString()});
      const previousStorage = new Map<string,string|null>();
      const rollbackStorage = () => {
        for (const [key,value] of previousStorage) {
          try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key,value); } catch { /* Preserve the original restore error. */ }
        }
      };
      try {
        for (const change of storageChanges) {
          if (!previousStorage.has(change.key)) previousStorage.set(change.key,localStorage.getItem(change.key));
          if (change.value === null) localStorage.removeItem(change.key);
          else localStorage.setItem(change.key,change.value);
        }
      } catch {
        rollbackStorage();
        throw new Error("Browser storage could not save the restored settings. Nothing was imported; free space or enable site storage and try again.");
      }
      try {
        await plannerDb.transaction("rw", plannerDb.subjects, plannerDb.tasks, plannerDb.sessions, plannerDb.academicPeriods, plannerDb.events, async () => {
        await Promise.all([plannerDb.subjects.clear(), plannerDb.tasks.clear(), plannerDb.sessions.clear(), plannerDb.academicPeriods.clear(), plannerDb.events.clear()]);
        await plannerDb.subjects.bulkPut(raw.subjects);
        await plannerDb.tasks.bulkPut(raw.tasks);
        await plannerDb.sessions.bulkPut(raw.sessions);
        if (academicPeriods.length) await plannerDb.academicPeriods.bulkPut(academicPeriods);
        if (events.length) await plannerDb.events.bulkPut(events);
        });
      } catch (reason) {
        rollbackStorage();
        throw reason;
      }
      if (raw.profile && restoreProfileKey) setProfile({ ...(raw.profile as StudentProfile), course: String(raw.profile.course || "") });
      setGoal(raw.version >= 5 ? raw.goal : 8);
      setImportMessage("Backup restored successfully."); await refresh(); setSyncRequested(value => value + 1);
    } catch (err) { setImportMessage(err instanceof Error ? err.message : "Could not read this backup."); }
    e.target.value = "";
  }
  async function clearAll() {
    if (!cloudUserId || !supabase || signOutBusy) return;
    if (syncStatus === "syncing") { setError("Wait for the current cloud synchronisation to finish before clearing this device."); return; }
    if (!window.confirm("Clear this student's offline copy from this device and sign out? Your Study Space account and cloud records will remain safe. They will synchronise again the next time you sign in. Export a backup first if you also need a separate file copy.")) return;
    suppressCloudSyncRef.current = true;
    setSignOutBusy(true);
    try {
      setPlannerDbUser(cloudUserId);
      await Promise.all([plannerDb.subjects.clear(), plannerDb.tasks.clear(), plannerDb.sessions.clear(), plannerDb.academicPeriods.clear(), plannerDb.resources.clear(), plannerDb.teacherResources.clear(), plannerDb.events.clear()]);
      const scopedPrefix = studentStorageKey("");
      try {
        for (let index = localStorage.length - 1; index >= 0; index -= 1) {
          const key = localStorage.key(index);
          if (key?.startsWith(scopedPrefix)) localStorage.removeItem(key);
        }
        localStorage.removeItem("studyspace-profile:" + cloudUserId);
        localStorage.removeItem("studyspace-profile");
        localStorage.removeItem("studyspace-current-session-v1");
      } catch {
        throw new Error("The local study database was cleared, but some browser preferences could not be removed. Sign out and clear this site's storage in your browser settings.");
      }
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      clearVerifiedOfflineAccessSnapshot(cloudUserId);
      setProfile(null);
      setProfileOwnerId(null);
      setError("");
      setSyncStatus("checking");
    } catch (reason) {
      setError(reason instanceof Error ? "Device data clearing needs attention: " + reason.message : "Device data could not be cleared completely.");
    } finally {
      setSignOutBusy(false);
    }
  }
  async function signOutStudent() {
    const signedInUserId = cloudUserId;
    if (!supabase || !signedInUserId || signOutBusy) return;
    if (!window.confirm("Sign out of this Study Space account on this device? Your locally saved study data will remain here for your next sign-in.")) return;
    setSignOutBusy(true);
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      clearVerifiedOfflineAccessSnapshot(signedInUserId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out. Try again.");
    } finally {
      setSignOutBusy(false);
    }
  }

  async function connectGoogleFromPrompt() {
    const originError = getStudentOAuthOriginError();
    if (originError) {
      setGoogleLinkPromptError(originError);
      return;
    }
    if (!supabase || !cloudUserId || googleLinkPromptBusy) {
      setGoogleLinkPromptError("Google connection is unavailable because your Study Space sign-in session is not ready. Refresh the app and try again.");
      return;
    }
    setGoogleLinkPromptBusy(true);
    setGoogleLinkPromptError("");
    try {
      const { data: current, error: currentError } = await supabase.auth.getUser();
      if (currentError || !current.user || current.user.id !== cloudUserId) {
        throw new Error("Your Study Space session could not be verified. Sign in again before connecting Google.");
      }
      if (current.user.identities?.some(identity => identity.provider === "google")) {
        setGoogleLinkPromptOpen(false);
        return;
      }
      const { data, error: linkError } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          redirectTo: STUDENT_AUTH_REDIRECT_URL,
          queryParams: { prompt: "select_account" },
        },
      });
      if (linkError) throw linkError;
      if (!data?.url) throw new Error("Google did not return an authorisation page. Try again from Settings → Account security.");
      window.location.assign(data.url);
    } catch (reason) {
      setGoogleLinkPromptError(reason instanceof Error ? reason.message : "Google could not be connected right now. Try again later.");
      setGoogleLinkPromptBusy(false);
    }
  }

  async function acceptCurrentTerms() {
    if (!supabase || !termsConsentChecked || termsAcceptedByName.trim().length < 2) return;
    setError("");
    const { error: acceptError } = await supabase.rpc("accept_studyspace_terms", {
      p_terms_version: TERMS_VERSION,
      p_accepted_by_name: termsAcceptedByName.trim(),
      p_acceptance_role: termsAcceptanceRole,
    });
    if (acceptError) {
      setError("Your acceptance could not be recorded. Please reconnect and try again.");
      return;
    }
    setTermsAccepted(true);
    setTermsConsentChecked(false);
    setTermsAcceptedByName("");
    setAccessRetry(value => value + 1);
  }

  if (new URLSearchParams(window.location.search).has("studyspace_terms")) return <Suspense fallback={<StartupStatus theme={theme} message="Opening your terms review…" />}><TermsReviewPage /><CookieConsentBanner /></Suspense>;
  if (new URLSearchParams(window.location.search).has("guardian_consent")) return <Suspense fallback={<StartupStatus theme={theme} message="Opening guardian consent…" />}><GuardianConsentPage /><CookieConsentBanner /></Suspense>;
  if (!splashElapsed) return <SplashScreen theme={theme} displayName={profile?.preferredName || cloudUserName} />;
  if (authInitializationError) return <StartupStatus theme={theme} busy={false} message="Your secure sign-in could not be checked." detail={authInitializationError} actionLabel="Refresh and retry" onAction={() => window.location.reload()} />;
  if (!supabase) return <><StudentAccess installAvailable={Boolean(installPrompt)} onInstall={() => void installStudyspace()} /><CookieConsentBanner /></>;
  if (!cloudAuthReady) return <StartupStatus theme={theme} message="Checking your secure sign-in…" />;
  if (!cloudAuthenticated) return <><StudentAccess installAvailable={Boolean(installPrompt)} onInstall={() => void installStudyspace()} /><CookieConsentBanner /></>;
  if (accessLoading) return <StartupStatus theme={theme} message="Verifying your Study Space account…" detail="Your learning space will open as soon as your access is confirmed." />;
  if (adminAccountDetected) return <main className="terms-gate-shell"><section className="terms-gate-card"><div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>Study Space</strong></div>
    <div className="eyebrow"><ShieldCheck size={14}/> ADMINISTRATOR ACCOUNT DETECTED</div>
    <h1>Welcome to Study Space.</h1>
    <p>This is an administrator account, not a learner account. Administrator tools, MIΛ and Classroom Studio are available in Study Space Monitor. You do not need to accept learner terms here.</p>
    <a className="primary-button terms-accept-button" href="https://mayendzeke.github.io/studyspace-monitor/">Open Study Space Monitor</a>
    <button className="secondary-button" onClick={() => void signOutStudent()}>Sign out</button>
  </section></main>;
  if (mustChangePassword) return <main className="terms-gate-shell"><section className="terms-gate-card"><div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>Study Space</strong></div>
    <div className="eyebrow"><ShieldCheck size={14}/> SECURE YOUR ACCOUNT</div>
    <h1>Set your own password.</h1>
    <p>Your Study Space representative has issued a temporary password. Before entering your learning space, replace it with a private password that only you know. Your Student ID will stay the same.</p>
    <StudentAccountSecurity required expectedUserId={cloudUserId ?? undefined} onPasswordChanged={() => setMustChangePassword(false)}/>
    <button className="secondary-button" onClick={() => void signOutStudent()}>Sign out</button>
  </section></main>;
  if (googleRegistrationRequired) return <Suspense fallback={<StartupStatus theme={theme} message="Opening account registration…" />}><GoogleRegistrationPage onComplete={() => { setGoogleRegistrationRequired(false); setAccessRetry(value => value + 1); }} onSignOut={() => void signOutStudent()}/><CookieConsentBanner /></Suspense>;
  if (accessStatusError) return <><main className="terms-gate-shell"><section className="terms-gate-card"><div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>Study Space</strong></div><h1>Unable to verify access</h1><p>{accessStatusError}</p><button className="primary-button" onClick={() => setAccessRetry(value => value + 1)}>Retry access check</button><button className="secondary-button" onClick={() => void signOutStudent()}>Sign out</button></section></main><CookieConsentBanner /></>;
  if (termsAccepted === null) return <StartupStatus theme={theme} message="Preparing your account…" detail="Checking your learner permissions and account agreement." />;
  if (termsAccepted === false) return <><main className="terms-gate-shell"><section className="terms-gate-card"><div className="terms-gate-brand"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/><strong>Study Space</strong></div>
    <div className="eyebrow"><ShieldCheck size={14}/> STUDY SPACE AGREEMENT</div>
    <h1>Before you enter your study space</h1>
    <p>Please review the Terms &amp; Conditions and Privacy Notice. Learners under 18 must have a parent or legal guardian complete this acceptance step.</p>
    <TermsAndConditions
      accepted={termsConsentChecked}
      onAcceptedChange={setTermsConsentChecked}
      acceptedByName={termsAcceptedByName}
      onAcceptedByNameChange={setTermsAcceptedByName}
      acceptanceRole={termsAcceptanceRole}
      onAcceptanceRoleChange={setTermsAcceptanceRole}
    />
    {error && <p className="alert error-alert" role="alert">{error}</p>}
    <button className="primary-button terms-accept-button" disabled={!termsConsentChecked || termsAcceptedByName.trim().length < 2} onClick={() => void acceptCurrentTerms()}>Accept and continue</button>
    <button className="secondary-button" onClick={() => void signOutStudent()}>Sign out</button>
  </section></main><CookieConsentBanner /></>;
  if (profileOwnerId !== cloudUserId) return <StartupStatus theme={theme} message="Restoring your learning profile…" detail="Your saved profile is being synchronised securely." />;
  if (profileRestoreError) return <StartupStatus theme={theme} busy={false} message="Your learning profile could not be restored." detail={profileRestoreError} actionLabel="Try again" onAction={() => setAccessRetry(value => value + 1)} />;
  if (!profile && expiredAccess) return <main className="onboarding-shell">
    <section className="onboarding-card glass-panel access-expired-setup-card">
      <div className="onboarding-brand"><span className="onboarding-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/></span><span>Study Space</span></div>
      <div className="eyebrow"><LockKeyhole size={14}/> ACCESS PAUSED</div>
      <div className="onboarding-heading">
        <h1>Your free trial has ended.</h1>
        <p>Your account and Student ID are saved. Restore access with a renewal PIN or request a plan below. Once access is restored, you can finish setting up your study profile.</p>
      </div>
      <StudentSubscription onAccessRestored={() => setAccessRetry(value => value + 1)}/>
      <button type="button" className="secondary-button" onClick={() => void signOutStudent()}>Sign out</button>
    </section>
  </main>;
  if (!profile) return <Suspense fallback={<StartupStatus theme={theme} message="Opening your profile setup…" />}><StudentOnboarding onComplete={finishOnboarding} initialFullName={cloudUserName} /></Suspense>;
  if (!ready) return <StartupStatus theme={theme} message="Opening your learning space…" detail="Preparing your saved subjects, tasks and study sessions." />;

  return <OfflineDeviceLock appId="student" userId={cloudUserId} displayName={profile?.preferredName || cloudUserName} theme={theme}>
  <div className={"app-shell" + (page === "MIΛ" ? " app-shell-mia" : "") + (sidebarCollapsed ? " app-shell-sidebar-collapsed" : "")} data-theme={theme}>
    <CookieConsentBanner />
    <ConnectionStatus />
    <StudentAssignmentNotifications userId={cloudUserId} />
    <StudyspaceNotificationListener />
    <StudyspaceDailyNudges />
    <DailyXpRewardToast learnerId={cloudUserId} enabled={Boolean(profileProgressReady && !expiredAccess && !subscriptionExpired && termsAccepted === true && !profileSetupPromptOpen)} />
    <div className="ambient ambient-one" /><div className="ambient ambient-two" />
    <aside id="student-navigation-drawer" role={mobileMenu ? "dialog" : undefined} aria-modal={mobileMenu ? true : undefined} aria-label="Student navigation" tabIndex={-1} className={"sidebar glass-panel " + (mobileMenu ? "sidebar-open" : "")}>
      <div className="brand"><button type="button" className="brand-home-link" onClick={() => { navigateToPage("Overview"); setMobileMenu(false); }} aria-label="Go to Study Space home" title="Home"><div className="brand-mark"><img className="brand-logo-image" src={import.meta.env.BASE_URL + "favicon.svg"} alt=""/></div><div><span className="brand-name">Study Space</span><span className="brand-subtitle">YOUR LEARNING COMPANION</span></div></button><button type="button" className="desktop-sidebar-toggle" aria-label={sidebarCollapsed ? "Expand left navigation" : "Collapse left navigation"} aria-expanded={!sidebarCollapsed} aria-controls="student-navigation-drawer" title={sidebarCollapsed ? "Expand left navigation" : "Collapse left navigation"} onClick={() => setSidebarCollapsed(value => !value)}><PanelLeftClose size={18} className={sidebarCollapsed ? "sidebar-panel-icon is-expanded" : "sidebar-panel-icon"}/></button><button type="button" className="icon-button mobile-close" aria-label="Close navigation" title="Close navigation" onClick={() => setMobileMenu(false)}><ChevronLeft size={20}/></button></div>
      <div className="nav-label">STUDY</div>
      <div className="sidebar-nav-slot">
        <nav className="main-nav" aria-label="Main navigation">
          <button type="button" className="nav-item student-sidebar-search" aria-label="Search Study Space" title="Search Study Space" onClick={()=>{setGlobalSearchQuery("");setGlobalSearchOpen(true);setMobileMenu(false);}}><Search size={18}/><span>Search Study Space</span></button>
          {[
            { label: "START HERE", names: ["Overview", "Today's Session"] },
            { label: "LEARN", names: ["Learning Studio", "MIΛ", "Subjects", "Labs", "Study Materials & Resources", "Reading Library", "Languages"] },
            { label: "PRACTISE", names: ["Study & Exams", "Games"] },
            { label: "PLAN", names: ["Planner", "Timetable", "Academic Calendar"] },
            { label: "PROGRESS", names: ["Progress", "My Level & Badges", "Rewards & referrals"] },
            { label: "CONNECT", names: ["Messages", "Friends", "Testimonials", "Help & feedback"] },
            { label: "ACCOUNT", names: ["My profile", "Settings", "Subscription"] },
          ].map(group => {
            const items = pages.filter(({ name }) => group.names.includes(name) && (!expiredAccess || name === "Subscription"));
            if (!items.length) return null;
            return <section className="nav-group" key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {items.map(({ name, icon: Icon }) => {
                const focusRestricted = Boolean(liveFocusSession && ["Games", "My Level & Badges", "Rewards & referrals", "Friends", "Testimonials"].includes(name));
                const miaUnavailable = name === "MIΛ" && !isOnline;
                return <button type="button" key={name} disabled={focusRestricted || miaUnavailable} className={"nav-item nav-item-" + name.toLowerCase().replace(/[^a-z0-9]+/g,"-") + " " + (page === name ? "active" : "")} aria-label={name} title={miaUnavailable ? "MIΛ needs an internet connection" : focusRestricted ? "Paused until your live tutor session ends" : name} aria-current={page === name ? "page" : undefined} onPointerEnter={name === "MIΛ" ? preloadMiaChat : undefined} onFocus={name === "MIΛ" ? preloadMiaChat : undefined} onPointerDown={name === "MIΛ" ? preloadMiaChat : undefined} onClick={() => { navigateToPage(name); setMobileMenu(false); }}>
                  {name === "MIΛ" ? <MiaAvatar size={18}/> : <Icon size={18}/>}<span>{name}</span>{name === "Planner" && openTasks.length > 0 && <span className="nav-count">{openTasks.length}</span>}
                </button>;
              })}
            </section>;
          })}
        </nav>
      </div>
      <div className="sidebar-bottom">{!expiredAccess && <><button type="button" className="nav-item install-app-link" aria-label="Install Study Space" title="Install Study Space" onClick={()=>void installStudyspace()}><Download size={18}/><span>{installPrompt?"Install Study Space":"Install / add to home screen"}</span></button>{installHelpOpen&&<div className="install-help"><strong>Install Study Space</strong><p>For a full app-style install on Android, open this page in an up-to-date Chrome browser, then use the browser menu (⋮) and choose “Install app” when that option is available. Do not choose “Create shortcut” when you want an installed app. On iPhone/iPad Safari, use Share → Add to Home Screen; iOS installs web apps through that flow.</p></div>}</>}<div className="profile-card profile-card-with-id">
        <button type="button" className="profile-card-main" aria-label="Open student profile settings" onClick={()=>{navigateToPage("My profile");setMobileMenu(false);}}>
          <div className="avatar">{avatarUrl ? <img src={avatarUrl} alt=""/> : <span>{(profile?.preferredName || profile?.fullName || "S").trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join("")}</span>}</div>
          <div className="profile-copy">
            <strong>{profile?.preferredName || profile?.fullName || "My study space"}</strong>
            <span>{profile?.institution || profile?.level || (subjects.length + " subjects · " + openTasks.length + " open tasks")}</span>
            <span className="profile-student-number"><span>Student ID</span><strong>{studentNumber || "Pending"}</strong></span>
          </div>
        </button>
        {studentNumber&&<button type="button" className="student-id-copy profile-card-id-copy" onClick={()=>void copyStudentNumber()} aria-label={studentNumberCopied?"Student ID copied":"Copy Student ID"} title={studentNumberCopied?"Copied":"Copy Student ID"}>{studentNumberCopied?<Check size={13}/>:<Copy size={13}/>}</button>}
      </div><div className="offline-status"><span className={"status-dot "+(error?"status-error":"")}/>{expiredAccess?"Account access paused":subscriptionExpired?"Subscription expired · saved work available":error?"Storage issue":syncStatus==="syncing"?"Syncing to Study Space…":syncStatus==="synced"?"Synced to Study Space":syncStatus==="offline"?"Offline · changes saved":syncStatus==="error"?"Sync needs attention":ready?"Synced to Study Space":"Opening workspace"}</div></div>
    </aside>
    {mobileMenu&&<button className="mobile-scrim" aria-label="Close navigation overlay" onClick={()=>setMobileMenu(false)}/>}
    <main ref={mainAreaRef} className={"main-area" + (page === "MIΛ" ? " main-area-mia" : "")}>

      <StudentLiveSessionFocus userId={cloudUserId} onChange={handleLiveFocusChange}/>
      {liveFocusSession && <section className="live-session-focus-banner" role="status" aria-live="polite"><span className="live-session-focus-indicator"/><div><strong>Focus mode is active · {liveFocusSession.title}</strong><span>{liveFocusSession.subject_name} · Your tutor has started the live lesson. Games, rewards and social features are paused until the session ends.</span></div><button type="button" onClick={() => navigateToPage("Today's Session")}>Open session</button></section>}
      <div key={page} data-page={page} className={"page-content "+(pageMotionEnabled ? "ss-motion-reveal " : "")+(expiredAccess && page!=="Subscription" ? "access-locked-content" : "")} aria-disabled={expiredAccess && page!=="Subscription"}>
        {subscriptionExpired && !expiredAccess && page!=="Subscription" && <section className="glass-panel" role="status" aria-live="polite" style={{ marginBottom: 18, padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><div><strong>Your subscription has expired.</strong><p style={{ margin: "5px 0 0" }}>Materials already saved on this device and your offline study work remain available. New downloads and subscription-based online services are paused until renewal.</p></div><button type="button" className="primary-button" onClick={() => navigateToPage("Subscription")}>Review subscription</button></section>}
        {page !== "MIΛ" && <section className="welcome-row"><div><div className="eyebrow"><BookOpen size={14}/> YOUR PERSONAL STUDY SPACE</div><h1>{page==="Learning Studio"?"Your learning studio.":page==="Languages"?"Grow your language skills.":page==="Settings"?"Your account and preferences.":page==="My profile"?"Your profile.":page==="Overview"?`${new Date().getHours()<12?"Good morning":new Date().getHours()<17?"Good afternoon":"Good evening"}, ${profile.preferredName.trim()||profile.fullName.split(" ")[0]||"there"}.`:page==="Today's Session"?"Your classroom is ready.":page==="Subjects"?"Your subjects.":page==="Labs"?"Explore your subject labs.":page==="Planner"?"Your study plan.":page==="Timetable"?"Your timetable, organised.":page==="Testimonials"?"Your Study Space story.":page==="Study & Exams"?"Test your knowledge.":page==="Study Materials & Resources"?"Your study materials, organised.":page==="Reading Library"?"Your reading room.":page==="Academic Calendar"?"Your academic year.":page==="Progress"?"Progress you can measure.":page==="Games"?"Games":page==="My Level & Badges"?"Your level, badges and learner leaderboard.":page==="Rewards & referrals"?"Invite friends and earn rewards.":page==="Messages"?"Your conversations.":page==="Friends"?"Your Study Space friends.":page==="Help & feedback"?"We are here to help.":page==="Subscription"?"Your Study Space plan.":"Make it yours."}</h1><p className="welcome-subtitle">{page==="Learning Studio"?"Study, practise, build visual understanding and keep your revision moving.":page==="Languages"?"Practise SiSwati vocabulary, grammar, reading, writing and examination skills with MIΛ.":page==="Settings"?"Manage reminders, privacy, account security and backups. The shared Study Space 3D design is active.":page==="My profile"?"View and update the details you choose to share.":page==="Overview"?"Welcome back. Let’s make today count.":page==="Today's Session"?"Continue your lesson, work through the worksheet, review notes and manage homework.":page==="Subjects"?"Organise the subjects that shape your learning.":page==="Labs"?"Interactive tools matched to your enrolled subjects and assigned modules.":page==="Planner"?"Keep deadlines, assignments and study tasks together.":page==="Timetable"?"View your school lessons and personal study availability in one place.":page==="Testimonials"?"Share how Study Space has helped you learn. Your testimonial stays private unless separate marketing permission is given and it is approved.":page==="Study & Exams"?"Complete teacher assignments, practise by subject and prepare for examinations.":page==="Study Materials & Resources"?"Keep your own notes and teacher-assigned learning materials together, ready to preview and study.":page==="Reading Library"?"Explore original stories and novels selected for your education level.":page==="Academic Calendar"?"Keep school terms, holidays and examinations in one place.":page==="Progress"?"Your results, learning history and MIΛ guidance.":page==="Games"?"Play, practise and build skills through short challenges.":page==="My Level & Badges"?"Track your level, celebrate earned badges and choose whether to join the learner leaderboard.":page==="Rewards & referrals"?"Share your invitation code, track successful referrals and discover your surprise rewards.":page==="Messages"?"Contact your teacher, ask for help or connect with approved classmates.":page==="Friends"?"Find learners, manage friend requests and message accepted connections.":page==="Help & feedback"?"Send a private report, share an idea or contact the Study Space team directly.":page==="Subscription"?"View your current access and choose a plan to request.":"Control your appearance, privacy and backups."}</p></div>{(page==="Overview"||page==="Planner")&&<button className="primary-button" onClick={() => openNewTask()}><Plus size={17}/> Add a task</button>}{page==="Learning Studio"&&<div className="welcome-actions"><button type="button" className="secondary-button" onClick={()=>navigateToPage("Study Materials & Resources")}><BookOpen size={15}/> Resources</button><button type="button" className="primary-button" onClick={()=>navigateToPage("Study & Exams")}><GraduationCap size={15}/> Assessments</button></div>}{page==="Today's Session"&&<button type="button" className="secondary-button" disabled={!isOnline} title={!isOnline ? "MIΛ needs an internet connection" : "Ask MIΛ"} onClick={()=>navigateToPage("MIΛ")}><MiaAvatar size={16}/> Ask MIΛ</button>}</section>}
        {profileProgressReady && !profileSetupPromptOpen && page !== "Subscription" && (profileCompletion < 100 || page === "Settings") && <section className={"profile-completion-card " + (profileCompletion === 100 ? "is-complete" : "")}>
          <div className="profile-completion-top">
            <div>
              <span className="eyebrow">{profileCompletion === 100 ? "PROFILE COMPLETE" : "YOUR PROFILE"}</span>
              <strong>{profileCompletion}% complete</strong>
              <p>{profileCompletion === 100
                ? "All required identity, academic and study-plan details are saved. This completion summary now lives in Settings."
                : (100 - profileCompletion) + "% left · Complete the missing identity, academic and study-plan details to personalise MIΛ and your timetable."}</p>
            </div>
            {profileCompletion < 100 && page !== "My profile" && page !== "Subjects" && <button type="button" className="secondary-button" onClick={() => navigateToPage(subjects.length ? "My profile" : "Subjects")}>{subjects.length ? "Continue setup" : "Add subjects"}</button>}
            {profileCompletion === 100 && page === "Settings" && <button type="button" className="secondary-button" onClick={() => navigateToPage("My profile")}>Review profile</button>}
          </div>
          <div className="profile-completion-track" role="progressbar" aria-label="Profile setup progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profileCompletion}><span style={{width: profileCompletion + "%"}} /></div>
        </section>}
        {error&&<div className="alert error-alert" role="alert">{error}<button onClick={()=>setError("")} aria-label="Dismiss error"><X size={15}/></button></div>}
        <Suspense fallback={<section data-route-chunk-loading="true" className="glass-panel loading-panel"><div className="loader"/><strong>Opening this page…</strong><p>Your learning tools are loading.</p></section>}>{!ready?<section className="glass-panel loading-panel"><div className="loader"/><strong>Opening your study space…</strong><p>Your local records are being loaded.</p></section>:<>
        {page==="Overview"&&<><section className="stats-grid">
          <Stat label="OPEN TASKS" value={String(openTasks.length)} detail={dueToday.length+" due today"} icon={<ClipboardList size={17}/>} tone="mint"/>
          <Stat label="OVERDUE" value={String(overdue.length)} detail={overdue.length?"Needs your attention":"Nothing overdue"} icon={<AlarmClock size={17}/>} tone={overdue.length?"rose":"violet"}/>
          <Stat label="STUDY TIME THIS WEEK" value={weeklyHours.toFixed(1)+"h"} detail={"Goal: "+goal+"h per week"} icon={<Target size={17}/>} tone="blue"/>
          <Stat label="TASKS COMPLETED" value={String(completedTasks.length)} detail={tasks.length?Math.round(completedTasks.length/tasks.length*100)+"% of all tasks":"Add a task to begin"} icon={<Check size={17}/>} tone="violet"/>
        </section>
          <section className="dashboard-referral-promo glass-panel">
            <span className="dashboard-referral-promo-icon"><Gift size={21}/></span>
            <div><span className="eyebrow">SHARE THE STUDY SPACE EXPERIENCE</span><h2>Invite a study partner. Get a surprise reward.</h2><p>Every successful referral unlocks an automatic reward for both learners.</p></div>
            <button type="button" className="primary-button" onClick={()=>navigateToPage("Rewards & referrals")}>Invite &amp; earn <ChevronRight size={15}/></button>
          </section>
          <section className="dashboard-shortcuts" aria-label="Study Space quick navigation">
            <div className="dashboard-shortcuts-heading">
              <div><span className="eyebrow">YOUR WORKSPACE</span><h2>Choose your next step</h2><p>Move between learning, planning and progress without searching through menus.</p></div>
              <button type="button" className="secondary-button" onClick={()=>navigateToPage("Messages")}><MessageCircle size={15}/> Messages</button>
            </div>
            <div className="dashboard-shortcut-grid">
              <article className="dashboard-shortcut-card ss-motion-tilt">
                <div className="dashboard-shortcut-top"><span className="dashboard-shortcut-icon"><Target size={19}/></span><span className="dashboard-shortcut-index">01</span></div>
                <h3>Learn</h3><p>Lessons, focused practice and personal study support.</p>
                <div className="dashboard-shortcut-actions"><button type="button" onClick={()=>navigateToPage("Learning Studio")}>Learning Studio <ChevronRight size={14}/></button><button type="button" disabled={!isOnline} title={!isOnline ? "MIΛ needs an internet connection" : "Ask MIΛ"} onClick={()=>navigateToPage("MIΛ")}>Ask MIΛ <MiaAvatar size={16}/></button></div>
              </article>
              <article className="dashboard-shortcut-card ss-motion-tilt">
                <div className="dashboard-shortcut-top"><span className="dashboard-shortcut-icon"><BookOpen size={19}/></span><span className="dashboard-shortcut-index">02</span></div>
                <h3>Subjects &amp; resources</h3><p>Keep your subjects, class materials and personal notes together.</p>
                <div className="dashboard-shortcut-actions"><button type="button" onClick={()=>navigateToPage("Subjects")}>My subjects <ChevronRight size={14}/></button><button type="button" onClick={()=>navigateToPage("Study Materials & Resources")}>Resources <ChevronRight size={14}/></button></div>
              </article>
              <article className="dashboard-shortcut-card ss-motion-tilt">
                <div className="dashboard-shortcut-top"><span className="dashboard-shortcut-icon"><CalendarDays size={19}/></span><span className="dashboard-shortcut-index">03</span></div>
                <h3>Plan your week</h3><p>Bring deadlines, lessons and your study time into focus.</p>
                <div className="dashboard-shortcut-actions"><button type="button" onClick={()=>navigateToPage("Planner")}>Study planner <ChevronRight size={14}/></button><button type="button" onClick={()=>navigateToPage("Timetable")}>Timetable <ChevronRight size={14}/></button></div>
              </article>
              <article className="dashboard-shortcut-card ss-motion-tilt">
                <div className="dashboard-shortcut-top"><span className="dashboard-shortcut-icon"><GraduationCap size={19}/></span><span className="dashboard-shortcut-index">04</span></div>
                <h3>Assess &amp; improve</h3><p>Practise for assessments and understand your progress.</p>
                <div className="dashboard-shortcut-actions"><button type="button" onClick={()=>navigateToPage("Study & Exams")}>Assessments <ChevronRight size={14}/></button><button type="button" onClick={()=>navigateToPage("Progress")}>My progress <ChevronRight size={14}/></button></div>
              </article>
            </div>
          </section>
          <section className="dashboard-grid"><div className="glass-panel focus-panel"><div className="section-heading"><div><h2>Up next</h2><p>Your nearest deadlines and priorities.</p></div><button className="icon-button" aria-label="Open planner" onClick={()=>navigateToPage("Planner")}><ChevronRight size={19}/></button></div>{openTasks.length?<TaskList tasks={openTasks.slice(0,5)} subjects={subjectById} onToggle={toggleTask} onEdit={openEditTask} onDelete={deleteTask}/>:<Empty icon={<Check size={21}/>} title="Nothing waiting on you" text="Add a task when you have something to plan." action="Add your first task" onAction={()=>openNewTask()}/>}<button className="text-button" onClick={()=>navigateToPage("Planner")}>Open full planner <ArrowDownRight size={15}/></button></div>
          <div className="glass-panel week-panel"><div className="section-heading"><div><h2>Study time</h2><p>Minutes you have logged this week.</p></div><Clock3 size={20}/></div><div className="week-summary"><div><strong>{Math.floor(weekMinutes/60)}h {weekMinutes%60}m</strong><span>recorded this week</span></div><span className="week-trend">{Math.min(100,Math.round(weeklyHours/Math.max(1,goal)*100))}% of goal</span></div><div className="goal-track"><span style={{width:Math.min(100,weeklyHours/Math.max(1,goal)*100)+"%"}}/></div><div className="goal-label"><span>0h</span><span>{goal}h weekly goal</span></div><div className="session-actions"><label>Log a session<select id="quick-session-subject" defaultValue=""><option value="">General study</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><button className="secondary-button" onClick={()=>{const el=document.getElementById("quick-session-subject") as HTMLSelectElement|null;void logSession(el?.value?Number(el.value):null,25);}}>+25 min</button><button className="secondary-button" onClick={()=>{const el=document.getElementById("quick-session-subject") as HTMLSelectElement|null;void logSession(el?.value?Number(el.value):null,50);}}>+50 min</button></div><p className="subtle-note">Sessions are logged when you choose a duration. This does not run a background timer.</p></div></section>
          <UpcomingCalendar tasks={tasks} compact/>
          <section className="bottom-note"><div className="note-icon"><Check size={15}/></div><p><strong>Your Study Space data travels with your account.</strong> Subjects, tasks, study sessions, academic calendar records and personal files sync to your private Study Space account when online. This device keeps an offline copy so you can continue studying without a connection.</p><span className="note-pill">CLOUD + OFFLINE</span></section></>}
        {page==="Today's Session"&&<TodaySession subjects={subjects}/>}
        {page==="MIΛ"&&profile&&<MiaChatErrorBoundary><MiaChat profile={profile} subjects={subjects} variant="studio" initialAttachment={miaResourceStart?.file} initialPrompt={miaResourceStart?.prompt} onAttachmentConsumed={consumeMiaResourceStart}/></MiaChatErrorBoundary>}
        {page==="Learning Studio"&&profile&&<LearningStudio subjects={subjects} learnerLevel={profile.level} grade={profile.grade} curriculum={profile.curriculum} onAskMia={startMiaWithPrompt} onOpenAssessments={()=>navigateToPage("Study & Exams")} onOpenMaterials={()=>navigateToPage("Study Materials & Resources")}/>}
         {page==="Languages"&&<LanguageLearningHub onStartPractice={startMiaWithPrompt} educationLevel={profile?.level||""} grade={profile?.grade||""} curriculum={profile?.curriculum||""} subjects={profile?.subjects||[]} onOpenProfile={()=>navigateToPage("My profile")}/>}
        {page==="Labs"&&<SubjectLabs subjects={subjects} studentId={cloudUserId}/>}
        {page==="Subjects"&&<SubjectManager profile={profile} onSubjectsChanged={()=>void refresh()} onOpenPlanner={name=>{navigateToPage("Planner");setSearch(name);}} onOpenLabs={()=>navigateToPage("Labs")} onOpenAssessments={()=>navigateToPage("Study & Exams")} onOpenMaterials={()=>navigateToPage("Study Materials & Resources")}/>}
        {page==="Study & Exams"&&<StudyExamsErrorBoundary><StudyExamsPage subjects={subjects} curriculum={profile?.curriculum || ""} educationLevel={profile?.level || ""}/></StudyExamsErrorBoundary>}
        {page==="Testimonials"&&<StudentFeedback currentPage="Testimonials" initialCategory="Testimonial" lockCategory/>}
        {page==="Help & feedback"&&<StudentFeedback currentPage={page}/> }
        {page==="My profile"&&profile&&<><StudentProfileEditor profile={profile} avatarUrl={avatarUrl} onSaved={(next, planSaved) => { setProfile(next); if (planSaved) setProfileGoalDataSaved(true); if (cloudUserId) { try { localStorage.setItem("studyspace-profile:" + cloudUserId, JSON.stringify(next)); } catch { setError("Profile was updated in the cloud, but this device could not cache the new copy."); } } setSyncRequested(value => value + 1); }}/><StudentProfileEngagementCard /><StudentAnnualAwards /></>} 
        {page==="Subscription"&&<StudentSubscription onAccessRestored={() => setAccessRetry(value => value + 1)}/>} 
        {page==="Study Materials & Resources"&&<StudentLibrary subjects={subjects} onAskMia={startMiaWithResource} initialSearchTerm={librarySearchTerm} subscriptionExpired={subscriptionExpired}/>}
        {page==="Reading Library"&&<ReadingLibrary/>}
        {page==="Timetable"&&<StudentTimetable subjects={subjects}/>}
        {page==="Planner"&&<section className="glass-panel planner-panel"><div className="section-heading"><div><h2>Study calendar</h2><p>Plan around your deadlines. Select a day to add a task.</p></div><span className="count-chip">{visibleTasks.length} shown</span></div><div className="filter-row"><div className="filter-tabs">{["All","Open","Overdue","Completed"].map(v=><button key={v} className={filter===v?"selected":""} onClick={()=>setFilter(v)}>{v}</button>)}</div><div className="filter-tabs"><button className={plannerMode==="week"?"selected":""} onClick={()=>setPlannerMode("week")}>Week view</button><button className={plannerMode==="list"?"selected":""} onClick={()=>setPlannerMode("list")}>List view</button><button className="primary-button compact-button" onClick={()=>openNewTask()}><Plus size={15}/> Add task</button></div></div>{plannerMode==="week"&&<WeekCalendar tasks={visibleTasks} subjects={subjectById} offset={weekOffset} onOffset={setWeekOffset} onAdd={openNewTask} onEdit={openEditTask}/ >}{plannerMode==="list"&&(visibleTasks.length?<TaskList tasks={visibleTasks} subjects={subjectById} onToggle={toggleTask} onEdit={openEditTask} onDelete={deleteTask}/>:<Empty icon={<CalendarDays size={22}/>} title={search||filter!=="All"?"No tasks match this view":"Your planner is ready"} text={search||filter!=="All"?"Try changing your search or filter.":"Add a task with a deadline, subject and priority to start planning."} action="Add a task" onAction={()=>openNewTask()}/>)}</section>}
        {page==="Academic Calendar"&&<><UpcomingCalendar tasks={tasks}/><AcademicCalendar/></>}
        {page==="Progress"&&<><div className="section-heading progress-source-heading"><div><span className="eyebrow">YOUR PLANNER RECORDS</span><h2>Study activity you log</h2><p>Tasks, subject activity and study sessions recorded in your personal planner.</p></div><CalendarDays size={20}/></div><section className="stats-grid"><Stat label="TOTAL STUDY TIME" value={Math.floor(totalMinutes/60)+"h "+totalMinutes%60+"m"} detail={sessions.length+" sessions logged"} icon={<Clock3 size={17}/>} tone="blue"/><Stat label="TASKS COMPLETED" value={String(completedTasks.length)} detail={"of "+tasks.length+" total tasks"} icon={<Check size={17}/>} tone="mint"/><Stat label="SUBJECTS" value={String(subjects.length)} detail="In your workspace" icon={<BookOpen size={17}/>} tone="violet"/><Stat label="OVERDUE TASKS" value={String(overdue.length)} detail="Open tasks past their deadline" icon={<AlarmClock size={17}/>} tone="rose"/></section><section className="glass-panel progress-detail"><div className="section-heading"><div><h2>Subject progress</h2><p>Calculated from the tasks you have entered.</p></div><TrendingUp size={21}/></div>{subjects.length?<div className="progress-subject-list">{subjects.map(s=>{const ts=tasks.filter(t=>t.subjectId===s.id);const done=ts.filter(t=>t.done).length;const mins=sessions.filter(l=>l.subjectId===s.id).reduce((n,l)=>n+l.minutes,0);return <div className="progress-subject" key={s.id}><div className="progress-subject-heading"><span className="subject-dot" style={{background:s.color}}/><strong>{s.name}</strong><span>{done}/{ts.length} tasks · {Math.floor(mins/60)}h {mins%60}m</span></div><div className="progress-track"><span style={{width:(ts.length?done/ts.length*100:0)+"%",background:s.color}}/></div></div>})}</div>:<Empty icon={<TrendingUp size={22}/>} title="Progress starts with your data" text="Add subjects and complete tasks to see meaningful progress here." action="Add a subject" onAction={()=>navigateToPage("Subjects")}/>}<div className="progress-total"><strong>{completedTasks.length} of {tasks.length}</strong><span>tasks completed</span><div className="progress-track"><span style={{width:(tasks.length?completedTasks.length/tasks.length*100:0)+"%"}}/></div></div></section><section className="glass-panel session-history"><div className="section-heading"><div><h2>Recent study sessions</h2><p>Sessions you explicitly logged.</p></div><Clock3 size={20}/></div>{sessions.length?<div className="session-list">{sessions.slice(0,12).map(s=><div className="session-row" key={s.id}><div className="session-icon"><Clock3 size={16}/></div><div><strong>{subjectById.get(s.subjectId??-1)?.name??"General study"}</strong><span>{new Date(s.date).toLocaleString()}</span></div><b>{s.minutes} min</b></div>)}</div>:<p className="subtle-note">No study sessions logged yet. Log one from the Overview page.</p>}</section><div className="section-heading progress-source-heading"><div><span className="eyebrow">YOUR ACADEMIC RECORDS</span><h2>Assessment and learning history</h2><p>Teacher-marked results and MIΛ learning notes, shown separately from your planner activity.</p></div><GraduationCap size={20}/></div><StudentProgressPage/></>}
        {page==="My Level & Badges"&&<StudentGamificationPage/>}
        {page==="Games"&&<GamesHub profile={profile} ownerId={cloudUserId}/> }
        {page==="Rewards & referrals"&&<StudentReferralPage/>}
        {page==="Friends"&&<StudentFriendsPage onOpenMessages={learnerId=>{setMessageInitialContactId(learnerId);navigateToPage("Messages");}}/>}
         {page==="Messages"&&<StudentMessagesPage initialContactId={messageInitialContactId}/> }
        {page==="Settings"&&<section className="settings-stack"><div className="glass-panel settings-card student-appearance-card"><div className="section-heading"><div><h2>Appearance</h2><p>One shared visual system across Study Space Student and Monitor. Your interface stays consistent on every device.</p></div><Settings2 size={20}/></div><div className="student-appearance-status" role="status"><span className="student-appearance-symbol"><Settings2 size={18}/></span><div><strong>Study Space 3D</strong><small>Midnight Navy · dimensional surfaces · shared Monitor design</small></div><span className="student-appearance-active"><i/> ACTIVE</span></div></div><div className="glass-panel settings-card"><div className="section-heading"><div><h2>Privacy and browser storage</h2><p>Review or change the privacy choices saved on this device.</p></div><ShieldCheck size={20}/></div><div className="setting-row"><div><strong>Privacy choices</strong><span>Essential storage is always on. Optional choices are saved locally and can be changed here.</span></div><button type="button" className="secondary-button" onClick={()=>window.dispatchEvent(new CustomEvent("studyspace:open-privacy-choices"))}>Review privacy choices <ChevronRight size={15}/></button></div></div><div className="glass-panel settings-card"><div className="section-heading"><div><h2>My profile</h2><p>Manage your name preference, school details, subjects and profile picture.</p></div><UserRound size={20}/></div><div className="setting-row"><div><strong>Profile and academic details</strong><span>Some account identity and guardian details remain protected.</span></div><button type="button" className="secondary-button" onClick={()=>navigateToPage("My profile")}>Open my profile <ChevronRight size={15}/></button></div></div><StudentAccountSecurity/><div className="glass-panel settings-card"><div className="setting-row"><div><strong>Weekly study goal</strong><span>Used to calculate your progress indicator.</span></div><label className="goal-input"><input type="number" min="1" max="168" value={goal} onChange={e=>{const n=Math.max(1,Math.min(168,Number(e.target.value)||1));setGoal(n);try{localStorage.setItem(studentStorageKey("studyspace-weekly-goal"),String(n));localStorage.setItem(studentStorageKey("studyspace-weekly-goal-updated-at"),new Date().toISOString());}catch{/* Goal still works for this session. */}}}/> hours</label></div></div>
          <StudyReminders preferredDays={profile.preferredDays} showSettings={true} userId={cloudUserId}/>
          <div className="glass-panel settings-card student-notifications-settings"><div className="section-heading"><div><h2>Notifications</h2><p>Recent messages, friend requests and learning updates.</p></div><Suspense fallback={<span className="notification-loading" role="status">Loading notifications…</span>}><StudentNotificationCenter onNavigate={destination=>navigateToPage(destination as Page)}/></Suspense></div></div><NotificationPreferencesPanel/>
          <OfflineReadinessCard userId={cloudUserId} displayName={profile?.preferredName || cloudUserName} theme={theme} />
          <OfflineContentManager />
          <div className="glass-panel settings-card"><div className="section-heading"><div><h2>Cloud synchronisation</h2><p>Keep your planner consistent across devices. Offline changes are queued on this device and uploaded when your connection returns.</p></div><Cloud size={20}/></div><div className="setting-row"><div><strong>{syncStatus==="synced"?"Connected and synchronised":syncStatus==="syncing"?"Synchronising your workspace":syncStatus==="offline"?"Offline · safe to keep studying":syncStatus==="error"?"Synchronisation needs attention":"Checking your connection"}</strong><span>{syncMessage || "Study Space is checking your student account and available cloud records."}{lastSyncAt ? " Last successful sync: " + new Date(lastSyncAt).toLocaleString() + "." : ""}</span></div><button className="secondary-button" onClick={()=>setSyncRequested(value=>value+1)} disabled={syncStatus==="syncing" || !navigator.onLine}><RefreshCw size={15}/>{syncStatus==="syncing"?"Syncing…":"Sync now"}</button></div></div>
          <div className="glass-panel settings-card"><div className="section-heading"><div><h2>Backup &amp; restore</h2><p>Keep a copy before changing devices or clearing site data.</p></div><Download size={20}/></div><div className="setting-row"><div><strong>Export backup</strong><span>Downloads your profile, subjects, tasks, study sessions, calendar periods and personal events as a JSON file.</span></div><button className="secondary-button" onClick={()=>void exportData()}><Download size={15}/> Export data</button></div><div className="setting-row"><div><strong>Restore backup</strong><span>Replaces local data with a valid Study Space backup file.</span></div><label className="secondary-button upload-button"><Upload size={15}/> Choose file<input type="file" accept="application/json,.json" onChange={importData}/></label></div>{importMessage&&<p className="inline-message" role="status">{importMessage}</p>}</div>
          <div className="glass-panel settings-card"><div className="section-heading"><div><h2>Study Space account</h2><p>Your student account is authenticated by Supabase. Sign out before handing this device to another learner.</p></div><LockKeyhole size={20}/></div><div className="setting-row"><div><strong>Sign out of this device</strong><span>Your study data remains in this student's separate local workspace and will be available after signing in again.</span></div><button className="secondary-button" onClick={()=>void signOutStudent()} disabled={signOutBusy}><LockKeyhole size={15}/>{signOutBusy?"Signing out…":"Sign out"}</button></div></div>
          <div className="glass-panel settings-card"><div className="section-heading"><div><h2>Privacy &amp; local data</h2><p>Your Study Space account is secured online. Subjects, tasks, study sessions, calendar records and personal library files synchronise to your account; this browser keeps an offline copy.</p></div><CircleHelp size={20}/></div><div className="privacy-list"><p><Check size={16}/> Subjects, tasks and sessions are synchronised to your Study Space account and cached on this device for offline use.</p><p><Check size={16}/> Each student has a separate cloud account and a separate local offline database.</p><p><Check size={16}/> Your profile and planner records synchronise with the signed-in student account when online.</p><p><CircleHelp size={16}/> Clearing browser/site data can erase your records. Export backups regularly.</p></div><div className="danger-row"><div><strong>Clear this device's offline copy</strong><span>Clears this device's offline copy and signs you out. Your secure cloud copy remains intact and returns after your next sign-in.</span></div><button className="danger-button" onClick={()=>void clearAll()} disabled={signOutBusy}><Trash2 size={15}/>{signOutBusy?"Clearing…":"Clear device copy & sign out"}</button></div></div></section>}
        </>}
        </Suspense>
        <footer className="page-footer"><span>STUDY SPACE <span className="footer-dot">●</span> BUILT FOR YOUR NEXT STEP</span><span><span className={"status-dot "+(error?"status-error":"")}/>{error?"Storage issue":syncStatus==="synced"?"Signed in · Cloud synced":syncStatus==="offline"?"Signed in · Offline cache":syncStatus==="syncing"?"Synchronising…":syncStatus==="error"?"Signed in · Sync needs attention":"Signed in · Connecting"}</span></footer>
      </div>
    </main>
    {!expiredAccess && <nav className="mobile-bottom-nav" aria-label="Quick navigation">
      {[
        { label: "Home", page: "Overview" as Page, icon: LayoutDashboard, active: page === "Overview" },
        { label: "Learn", page: "Learning Studio" as Page, icon: Target, active: ["Learning Studio", "Today's Session", "Subjects", "Labs", "Study Materials & Resources", "Reading Library", "Languages"].includes(page) },
        { label: "Planner", page: "Planner" as Page, icon: CalendarDays, active: ["Planner", "Timetable", "Academic Calendar"].includes(page) },
        { label: "Tests", page: "Study & Exams" as Page, icon: GraduationCap, active: page === "Study & Exams" },
      ].map(item => <button type="button" key={item.label} className={"mobile-bottom-nav-item" + (item.active ? " active" : "")} aria-current={item.active ? "page" : undefined} onClick={() => navigateToPage(item.page)}>
        <item.icon size={19}/><span>{item.label}</span>
      </button>)}
      <button type="button" className={"mobile-bottom-nav-item ss-motion-gooey" + (mobileMenu ? " active" : "")} aria-label={mobileMenu ? "Close More menu" : "More"} title={mobileMenu ? "Close navigation menu" : "Open navigation menu"} aria-expanded={mobileMenu} aria-controls="student-navigation-drawer" onClick={(event) => { mobileMenuTriggerRef.current = event.currentTarget; setMobileMenu(value => !value); }}>
        {mobileMenu ? <X size={19}/> : <Menu size={19}/>}<span>More</span>
      </button>
    </nav>}
    {globalSearchOpen&&<div className="global-search-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setGlobalSearchOpen(false);}}>
      <section className="global-search-dialog glass-panel" role="dialog" aria-modal="true" aria-labelledby="global-search-title">
        <div className="global-search-heading"><span className="global-search-mark"><Search size={18}/></span><div><span className="eyebrow">STUDY SPACE SEARCH</span><h2 id="global-search-title">Where would you like to go?</h2></div><button type="button" className="icon-button" onClick={()=>setGlobalSearchOpen(false)} aria-label="Close search"><X size={18}/></button></div>
        <input className="global-search-input" autoFocus value={globalSearchQuery} onChange={event=>setGlobalSearchQuery(event.target.value)} placeholder="Search pages, subjects, tasks, materials or tests…" aria-label="Search pages, subjects, tasks, materials or tests" onKeyDown={event=>{if(event.key==="Enter"&&globalSearchResults[0])openGlobalSearchResult(globalSearchResults[0]);}}/>
        <div className="global-search-hint">Search Study Space sections, registered subjects, planner tasks, saved resources and assigned tests. Press Enter to open the first match.</div>
        <div className="global-search-results" aria-label="Search results">
          {globalSearchResults.length?globalSearchResults.map(result=><button type="button" key={result.id} className="global-search-result" onClick={()=>openGlobalSearchResult(result)}>
            <span className="global-search-result-icon">{result.kind==="page"?<LayoutDashboard size={16}/>:result.kind==="institution"?<GraduationCap size={16}/>:result.kind==="subject"||result.kind==="resource"||result.kind==="curriculum"?<BookOpen size={16}/>:<ClipboardList size={16}/>}</span>
            <span><strong>{result.label}</strong><small>{result.description}</small></span><ChevronRight size={15}/>
          </button>):<div className="global-search-no-results">No matching pages, subjects or tasks. Try another search.</div>}
        </div>
        <div className="global-search-footer"><kbd>Esc</kbd><span>Close</span><kbd>Ctrl</kbd><kbd>K</kbd><span>Open search</span></div>
      </section>
    </div>}
    {taskOpen&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setTaskOpen(false);}}><section className="task-modal glass-panel" role="dialog" aria-modal="true" aria-labelledby="task-modal-title"><div className="modal-heading"><div><span className="eyebrow">YOUR NEXT STEP</span><h2 id="task-modal-title">{editingTask===null?"Add a study task":"Edit study task"}</h2></div><button className="icon-button" aria-label="Close form" onClick={()=>setTaskOpen(false)}><X size={19}/></button></div><form onSubmit={e=>void saveTask(e)}><label className="field-label">Task title<input autoFocus required maxLength={160} value={taskForm.title} onChange={e=>setTaskForm({...taskForm,title:e.target.value})} placeholder="e.g. Revise chapter 3"/></label><div className="form-grid"><label className="field-label">Subject<select value={taskForm.subjectId} onChange={e=>setTaskForm({...taskForm,subjectId:e.target.value})}><option value="">No subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="field-label">Task type<select value={taskForm.kind} onChange={e=>setTaskForm({...taskForm,kind:e.target.value as PlannerTask["kind"]})}>{["Study","Assignment","Exam","Reading","Other"].map(v=><option key={v}>{v}</option>)}</select></label><label className="field-label">Deadline<input type="datetime-local" value={taskForm.dueAt} onChange={e=>setTaskForm({...taskForm,dueAt:e.target.value})}/></label><label className="field-label">Estimated minutes<input type="number" min="5" max="1440" step="5" value={taskForm.minutes} onChange={e=>setTaskForm({...taskForm,minutes:e.target.value})}/></label><label className="field-label">Priority<select value={taskForm.priority} onChange={e=>setTaskForm({...taskForm,priority:e.target.value as PlannerTask["priority"]})}>{["High","Medium","Low"].map(v=><option key={v}>{v}</option>)}</select></label></div><label className="field-label">Notes (optional)<textarea rows={3} maxLength={1500} value={taskForm.notes} onChange={e=>setTaskForm({...taskForm,notes:e.target.value})} placeholder="Add instructions or details"/></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setTaskOpen(false)}>Cancel</button><button type="submit" className="primary-button"><Check size={16}/>{editingTask===null?"Save task":"Save changes"}</button></div></form><p className="privacy-hint"><span className="status-dot"/> Saved on this device and synchronised to your Study Space account when online.</p></section></div>}
    {dailyLoginRewardOpen && !expiredAccess && <div className="daily-login-reward-backdrop" role="status" aria-live="polite" aria-label={"Daily login reward: plus " + dailyLoginRewardPoints + " XP"}>
      <section className="daily-login-reward-card">
        <div className="daily-login-reward-burst"><span>+{dailyLoginRewardPoints}</span><small>XP</small></div>
        <span className="eyebrow">DAILY LOGIN REWARD</span>
        <h2>Welcome back!</h2>
        <p>You earned {dailyLoginRewardPoints} XP for showing up to learn today.</p>
        <strong className="daily-login-reward-total">{dailyLoginRewardTotal.toLocaleString()} total XP</strong>
      </section>
    </div>}
    {googleLinkPromptOpen && !expiredAccess && <div className="google-link-prompt-backdrop student-setup-overlay" role="dialog" aria-modal="true" aria-labelledby="google-link-prompt-title">
      <section className="google-link-prompt student-setup-dialog">
        <button type="button" className="icon-button google-link-prompt-close" aria-label="Close Google connection prompt" onClick={() => setGoogleLinkPromptOpen(false)}><X size={18}/></button>
        <div className="google-link-prompt-mark" aria-hidden="true">G</div>
        <span className="eyebrow">ACCOUNT CONNECTION</span>
        <h2 id="google-link-prompt-title">Connect Google to Study Space</h2>
        <p>Link one Google identity to this existing Study Space learner account. This is a sign-in connection, not an account merge: your Student ID, profile, subscription, learning history and saved Study Space work remain with the same learner account.</p>
        <div className="google-link-benefits">
          <div><span className="google-link-benefit-kicker">CONNECTED IN THIS STEP</span><strong>Google sign-in identity</strong><span>Your Google identity is linked to the Study Space account already open on this device. You can use it to sign in to this same learner profile.</span></div>
          <div><span className="google-link-benefit-kicker">STAYS IN STUDY SPACE</span><strong>Your learner records</strong><span>Your Student ID, profile, subjects, goals, subscriptions, learning history and saved Study Space work remain attached to this one account.</span></div>
        </div>
        <div className="google-link-storage-state">
          <Cloud size={18}/>
          <div><strong>Google Drive storage · Not connected</strong><span>This sign-in link does not grant access to your personal Drive. A separate Drive permission is required before Study Space can save files there. No Drive files are read, copied, moved or uploaded by this step.</span></div>
        </div>
        {googleLinkPromptError && <p className="inline-message error-message" role="alert">{googleLinkPromptError}</p>}
        <button type="button" className="primary-button google-link-prompt-primary" disabled={googleLinkPromptBusy} onClick={() => void connectGoogleFromPrompt()}>{googleLinkPromptBusy ? "Opening Google…" : "Link Google account"}</button>
        <button type="button" className="text-button google-link-prompt-later" onClick={() => setGoogleLinkPromptOpen(false)}>Finish later</button>
      </section>
    </div>}
    {profileSetupPromptOpen && profile && !expiredAccess && page !== "MIΛ" && page !== "My profile" && <div className="profile-setup-overlay student-setup-overlay" role="dialog" aria-modal="true" aria-labelledby="profile-setup-title">
      <section className="profile-setup-dialog student-setup-dialog">
        <div className="profile-setup-dialog-heading student-setup-heading">
          <div>
            <span className="eyebrow">YOUR LEARNING PROFILE · 3 GUIDED STEPS</span>
            <h2 id="profile-setup-title">Build your learning space</h2>
            <p>Set your school or programme, choose the subjects you are taking, then create a study plan. Each completed step is saved to the same Study Space learner account linked to your Student ID.</p>
          </div>
          <button type="button" className="secondary-button student-setup-later" onClick={() => setProfileSetupPromptOpen(false)}>Finish later</button>
        </div>
        <div className="student-setup-progress">
          <div><span>Profile completion</span><strong>{profileCompletion}%</strong></div>
          <div className="student-setup-progress-track" role="progressbar" aria-label="Overall profile completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={profileCompletion}><span style={{ width: profileCompletion + "%" }}/></div>
          <p>Academic details and subjects are saved as you continue. Your study plan is saved when you finish the final step. You can return to My profile at any time.</p>
        </div>
        <div className="profile-setup-account-note">
          <div><strong>One learner account</strong><span>Your Student ID, personal details, academic profile and learning records stay linked together.</span></div>
          <div><strong>Google Drive storage</strong><span>Drive access is separate from profile setup and is not granted by Google sign-in.</span></div>
        </div>
        <Suspense fallback={<section className="glass-panel loading-panel" role="status"><div className="loader"/><strong>Opening your profile…</strong><p>Loading your saved profile details.</p></section>}>
        <StudentProfileEditor profile={profile} avatarUrl={avatarUrl} startEditing={true} guidedSetup={true} onSaved={(next, planSaved) => {
          setProfile(next);
          if (planSaved) setProfileGoalDataSaved(true);
          const nextCompletion = calculateProfileCompletion(next, Boolean(planSaved || profileGoalDataSaved), next.subjects.length, isTertiaryLevel(next.level));
          if (nextCompletion.percent === 100) setProfileSetupPromptOpen(false);
          if (cloudUserId) {
            try { localStorage.setItem("studyspace-profile:" + cloudUserId, JSON.stringify(next)); }
            catch { setError("Profile was updated in the cloud, but this device could not cache the new copy."); }
          }
          setSyncRequested(value => value + 1);
        }}/>
        </Suspense>
      </section>
    </div>}
    {expiredAccess && page !== "Subscription" && <div className="access-lock-overlay" role="dialog" aria-modal="true" aria-labelledby="access-lock-title">
      <section className="access-lock-dialog">
        <div className="access-lock-symbol"><LockKeyhole size={24}/></div>
        <span className="eyebrow">STUDY SPACE ACCESS PAUSED</span>
        <h2 id="access-lock-title">Your learning space is locked</h2>
        <p>Your free trial or paid plan has ended. Your Student ID, profile and saved work remain linked to your account, but learning features are paused until a paid plan is activated.</p>
        <p>Open Subscriptions to choose a plan. You will be taken to WhatsApp to send your Student ID and selected plan to Study Space.</p>
        <button className="primary-button" onClick={() => { navigateToPage("Subscription"); setMobileMenu(false); }}>Choose a subscription plan</button>
      </section>
    </div>}
    {trialReminder && !expiredAccess && <div className="trial-reminder-overlay" role="dialog" aria-modal="true" aria-labelledby="trial-reminder-title">
      <section className="trial-reminder-dialog">
        <div className="access-lock-symbol"><Clock3 size={23}/></div>
        <span className="eyebrow">24-HOUR TRIAL REMINDER</span>
        <h2 id="trial-reminder-title">Your free trial ends tomorrow</h2>
        <p>You have enjoyed 6 days of free Study Space access. There are 24 hours remaining. Choose a plan now to avoid interruption when your trial ends.</p>
        <button className="primary-button" onClick={() => { setTrialReminder(false); navigateToPage("Subscription"); }}>Choose a plan</button>
        <button className="access-expiry-secondary" onClick={() => setTrialReminder(false)}>Continue studying</button>
      </section>
    </div>}
    {profile && cloudUserId && profileProgressReady && !profileSetupPromptOpen && !expiredAccess && !accessLoading && !accessStatusError && termsAccepted === true && !adminAccountDetected && !googleRegistrationRequired && page !== "MIΛ" && <Suspense fallback={null}><AcademicProgressionPrompt key={cloudUserId} profile={profile} subjects={subjects} learnerId={cloudUserId} onProfileUpdated={next => { setProfile(next); setSyncRequested(value => value + 1); }} onReviewSubjects={() => navigateToPage("Subjects")} /></Suspense>}
    <AccessPromotionNotice ownerId={cloudUserId} theme={theme} visible={Boolean(isJanuaryAccessPromotionActive() && cloudUserId && profileProgressReady && !expiredAccess && !accessLoading && !accessStatusError && termsAccepted === true && !adminAccountDetected && !googleRegistrationRequired && !profileSetupPromptOpen)}/>
  </div>
  </OfflineDeviceLock>;
}


function WeekCalendar({tasks,subjects,offset,onOffset,onAdd,onEdit}:{tasks:PlannerTask[];subjects:Map<number,Subject>;offset:number;onOffset:(n:number)=>void;onAdd:(date?:string)=>void;onEdit:(t:PlannerTask)=>void}) {
  const monday = new Date(); monday.setHours(0,0,0,0); monday.setDate(monday.getDate()-((monday.getDay()+6)%7)+offset*7);
  const days = Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);return d;});
  const iso = (d:Date)=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const sameDay = (t:PlannerTask,d:Date)=>!!t.dueAt&&localDay(t.dueAt)===iso(d);
  const range = days[0].toLocaleDateString(undefined,{month:"short",day:"numeric"})+" – "+days[6].toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
  return <div className="calendar-wrap"><div className="calendar-toolbar"><button className="secondary-button" onClick={()=>onOffset(offset-1)} aria-label="Previous week">‹ Previous</button><strong>{range}</strong><button className="secondary-button" onClick={()=>onOffset(offset+1)} aria-label="Next week">Next ›</button><button className="text-button" onClick={()=>onOffset(0)}>Today</button></div><div className="week-grid">{days.map(d=>{const dayTasks=tasks.filter(t=>sameDay(t,d));const today=iso(d)===todayISO();return <section key={iso(d)} className={"calendar-day "+(today?"calendar-today":"")}><button className="calendar-day-heading" onClick={()=>onAdd(iso(d))}><span>{d.toLocaleDateString(undefined,{weekday:"short"})}</span><strong>{d.getDate()}</strong><small>+ Add</small></button><div className="calendar-day-tasks">{dayTasks.map(t=>{const subject=subjects.get(t.subjectId??-1);return <button key={t.id} className={"calendar-task "+(t.done?"calendar-task-done":"")} style={{"--subject-color":subject?.color??"var(--blue)"} as React.CSSProperties} onClick={()=>onEdit(t)} title={t.title}><span className="calendar-task-time">{t.dueAt.length>10?new Date(t.dueAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):t.kind}</span><strong>{t.title}</strong>{subject&&<small>{subject.name}</small>}</button>})}{dayTasks.length===0&&<button className="calendar-empty-add" onClick={()=>onAdd(iso(d))}>Add task <Plus size={12}/></button>}</div></section>})}</div><div className="calendar-unscheduled"><strong>Without a deadline</strong><span>{tasks.filter(t=>!t.dueAt).length} tasks</span><div>{tasks.filter(t=>!t.dueAt).slice(0,6).map(t=><button key={t.id} className="unscheduled-task" onClick={()=>onEdit(t)}>{t.title}<ChevronRight size={13}/></button>)}</div><p>Give these tasks a deadline to place them on the calendar.</p></div></div>;
}

function Stat({label,value,detail,icon,tone}:{label:string;value:string;detail:string;icon:React.ReactNode;tone:string}) {
  return <article className="stat-card glass-panel"><div className="stat-top"><span className="stat-label">{label}</span><span className={"stat-icon "+tone}>{icon}</span></div><div className="stat-value ss-motion-number">{value}</div><div className="stat-foot"><span className="stat-caption">{detail}</span></div></article>;
}
function Empty({icon,title,text,action,onAction}:{icon:React.ReactNode;title:string;text:string;action:string;onAction:()=>void}) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{text}</p><button className="secondary-button" onClick={onAction}><Plus size={15}/>{action}</button></div>;
}
function TaskList({tasks,subjects,onToggle,onEdit,onDelete}:{tasks:PlannerTask[];subjects:Map<number,Subject>;onToggle:(t:PlannerTask)=>void;onEdit:(t:PlannerTask)=>void;onDelete:(id:number)=>void}) {
  return <div className="task-list">{tasks.map(t=>{const s=subjects.get(t.subjectId??-1);const isOverdue=!t.done&&!!t.dueAt&&localDay(t.dueAt)<todayISO();return <article className={"task-row "+(t.done?"task-done":"")} key={t.id}><button className={"task-check "+(t.done?"checked":"")} aria-label={t.done?"Mark incomplete":"Mark complete"} onClick={()=>onToggle(t)}>{t.done&&<Check size={13}/>}</button><button className="task-copy" onClick={()=>onEdit(t)} aria-label={"Edit "+t.title}><strong>{t.title}</strong><span>{s&&<><i className="subject-dot" style={{background:s.color}}/>{s.name} <i className="separator-dot"/></>}{t.kind} <i className="separator-dot"/><Clock3 size={12}/> {t.minutes} min</span>{t.notes&&<small>{t.notes}</small>}</button><div className="task-meta"><span className={"priority priority-"+t.priority.toLowerCase()}>{t.priority}</span><span className={"task-due "+(isOverdue?"overdue-text":"")}>{isOverdue?"Overdue · ":""}{dateLabel(t.dueAt)}</span></div><div className="task-actions"><button className="icon-button" onClick={()=>onEdit(t)} aria-label={"Edit "+t.title} title="Edit task"><Settings2 size={14}/></button><button className="icon-button" onClick={()=>onDelete(t.id)} aria-label={"Delete "+t.title} title="Delete task"><Trash2 size={14}/></button></div></article>})}</div>;
}
