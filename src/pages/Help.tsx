import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import {
  UserCircle, ClipboardList, HeartPulse, Brain, Users, BarChart3, Clock, ChevronDown,
  Activity, Apple, TrendingUp, BookOpen, BookHeart, Download, Video, CalendarRange,
  MessageSquare, MessageCircle, NotebookPen, Search, X, Dumbbell, Heart, Sparkles, UserCog, Settings, FileText, ArrowLeft,
  ShieldCheck, ShieldAlert, ClipboardCheck, Trash2, CreditCard, Lock, UserX, Bell,
  Footprints, Trophy, ListChecks, LayoutGrid, LifeBuoy, Scale, CalendarDays,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { useTeamEventsSubject } from "@/hooks/useTeamEventsSubject";
import { seasonCalendarHelpSteps, dayDotsHelpText, sessionTypeLabel, sportT } from "@/lib/sportTerms";
import { Button } from "@/components/ui/button";
import { PageMeta } from "@/components/PageMeta";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

import { useTaekwondoRulesAccess } from "@/hooks/useTaekwondoRulesAccess";

type TopicKey =
  | "helpProfile" | "helpSeasonPlan" | "helpSeasonCalendar" | "helpWearables" | "helpCoachFeedback"
  | "helpMatchAnalysis" | "helpMatchReport" | "helpTrainingPlan" | "helpPhysicalTesting" | "helpProgress"
  | "helpNutrition" | "helpRehabPlan" | "helpMentalPlan" | "helpLibrary" | "helpDiary"
  | "helpReflection" | "helpParentPortal"
  | "helpAddStudents" | "helpStudentProgress" | "helpChat" | "helpWeeklyReport"
  | "helpRoles" | "helpRoleSwitcher"
  | "helpConsents" | "helpAttendance" | "helpDeleteAthlete" | "helpCoachMentalReview"
  | "helpSubscription" | "helpSecurity" | "helpDeleteAccount" | "helpNotifications"
  | "helpTodayCard" | "helpRunning" | "helpCompetitions" | "helpCoachChecklist"
  | "helpRules" | "helpFormCurve" | "helpModuleAccess" | "helpSurveys" | "helpTeamTests" | "helpCompliance" | "helpClubAssessment" | "helpTeamCalendar" | "helpMyTeamEvents" | "helpWeightPlanner" | "helpNutritionFaq" | "helpFootball";

type Topic = { key: TopicKey; icon: typeof UserCircle; isNew?: boolean };

const TOPICS: Record<TopicKey, Topic> = {
  helpProfile: { key: "helpProfile", icon: UserCircle },
  helpSeasonPlan: { key: "helpSeasonPlan", icon: CalendarRange },
  helpWearables: { key: "helpWearables", icon: NotebookPen },
  helpCoachFeedback: { key: "helpCoachFeedback", icon: MessageSquare },
  helpMatchAnalysis: { key: "helpMatchAnalysis", icon: Video },
  helpMatchReport: { key: "helpMatchReport", icon: FileText },
  helpTrainingPlan: { key: "helpTrainingPlan", icon: ClipboardList },
  helpPhysicalTesting: { key: "helpPhysicalTesting", icon: Activity },
  helpProgress: { key: "helpProgress", icon: TrendingUp },
  helpNutrition: { key: "helpNutrition", icon: Apple },
  helpRehabPlan: { key: "helpRehabPlan", icon: HeartPulse },
  helpMentalPlan: { key: "helpMentalPlan", icon: Brain },
  helpLibrary: { key: "helpLibrary", icon: BookOpen },
  helpDiary: { key: "helpDiary", icon: BookHeart, isNew: true },
  helpReflection: { key: "helpReflection", icon: NotebookPen },
  helpParentPortal: { key: "helpParentPortal", icon: Users },
  helpAddStudents: { key: "helpAddStudents", icon: Users },
  helpStudentProgress: { key: "helpStudentProgress", icon: BarChart3 },
  helpChat: { key: "helpChat", icon: MessageCircle },
  helpWeeklyReport: { key: "helpWeeklyReport", icon: FileText },
  helpSeasonCalendar: { key: "helpSeasonCalendar", icon: CalendarRange },
  helpRoles: { key: "helpRoles", icon: UserCircle },
  helpRoleSwitcher: { key: "helpRoleSwitcher", icon: Settings },
  helpConsents: { key: "helpConsents", icon: ShieldCheck, isNew: true },
  helpAttendance: { key: "helpAttendance", icon: ClipboardCheck, isNew: true },
  helpDeleteAthlete: { key: "helpDeleteAthlete", icon: UserX, isNew: true },
  helpCoachMentalReview: { key: "helpCoachMentalReview", icon: Sparkles, isNew: true },
  helpSubscription: { key: "helpSubscription", icon: CreditCard, isNew: true },
  helpSecurity: { key: "helpSecurity", icon: Lock, isNew: true },
  helpDeleteAccount: { key: "helpDeleteAccount", icon: Trash2, isNew: true },
  helpNotifications: { key: "helpNotifications", icon: Bell, isNew: true },
  helpTodayCard: { key: "helpTodayCard", icon: Clock, isNew: true },
  helpRunning: { key: "helpRunning", icon: Footprints, isNew: true },
  helpCompetitions: { key: "helpCompetitions", icon: Trophy, isNew: true },
  helpCoachChecklist: { key: "helpCoachChecklist", icon: ListChecks, isNew: true },
  helpFormCurve: { key: "helpFormCurve", icon: Activity, isNew: true },
  helpModuleAccess: { key: "helpModuleAccess", icon: LayoutGrid, isNew: true },
  helpSurveys: { key: "helpSurveys", icon: ClipboardList, isNew: true },
  helpTeamTests: { key: "helpTeamTests", icon: Activity, isNew: true },
  helpCompliance: { key: "helpCompliance", icon: ShieldAlert, isNew: true },
  helpClubAssessment: { key: "helpClubAssessment", icon: LifeBuoy, isNew: true },
  helpWeightPlanner: { key: "helpWeightPlanner", icon: Scale, isNew: true },
  helpNutritionFaq: { key: "helpNutritionFaq", icon: Apple, isNew: true },
  helpRules: { key: "helpRules", icon: Scale, isNew: true },
  helpFootball: { key: "helpFootball", icon: Users, isNew: true },
  helpTeamCalendar: { key: "helpTeamCalendar", icon: Users, isNew: true },
  helpMyTeamEvents: { key: "helpMyTeamEvents", icon: CalendarDays, isNew: true },
};

type SectionDef = {
  id: string;
  titleKey: string;
  icon: typeof Dumbbell;
  /** Tailwind class fragment for the colored chip background, e.g. 'bg-primary' */
  chipBg: string;
  chipFg: string;
  accent: string; // border color class
  topics: TopicKey[];
};

const ALL_SECTIONS: SectionDef[] = [
  {
    id: "training",
    titleKey: "helpSectionTraining",
    icon: Dumbbell,
    chipBg: "bg-primary",
    chipFg: "text-primary-foreground",
    accent: "bg-primary",
    topics: ["helpTodayCard", "helpTrainingPlan", "helpSeasonPlan", "helpRunning", "helpPhysicalTesting", "helpCompetitions", "helpRules", "helpMatchAnalysis", "helpMatchReport", "helpProgress", "helpFormCurve"],
  },
  {
    id: "health",
    titleKey: "helpSectionHealth",
    icon: Heart,
    chipBg: "bg-tab-rehab",
    chipFg: "text-white",
    accent: "bg-tab-rehab",
    topics: ["helpWeightPlanner", "helpNutritionFaq", "helpRehabPlan", "helpNutrition", "helpWearables"],
  },
  {
    id: "mental",
    titleKey: "helpSectionMental",
    icon: Sparkles,
    chipBg: "bg-tab-mental",
    chipFg: "text-white",
    accent: "bg-tab-mental",
    topics: ["helpMentalPlan", "helpDiary", "helpReflection", "helpCoachMentalReview"],
  },
  {
    id: "coach",
    titleKey: "helpSectionCoach",
    icon: UserCog,
    chipBg: "bg-tab-progress",
    chipFg: "text-white",
    accent: "bg-tab-progress",
    topics: ["helpCoachChecklist", "helpAddStudents", "helpAttendance", "helpTeamCalendar", "helpConsents", "helpStudentProgress", "helpModuleAccess", "helpTeamTests", "helpSurveys", "helpClubAssessment", "helpDeleteAthlete", "helpSeasonCalendar", "helpCoachFeedback", "helpChat", "helpWeeklyReport"],
  },
  {
    id: "account",
    titleKey: "helpSectionAccount",
    icon: Settings,
    chipBg: "bg-tab-nutrition",
    chipFg: "text-white",
    accent: "bg-tab-nutrition",
    topics: ["helpMyTeamEvents", "helpFootball", "helpProfile", "helpLibrary", "helpParentPortal", "helpRoles", "helpRoleSwitcher", "helpNotifications", "helpCompliance", "helpSecurity", "helpSubscription", "helpDeleteAccount"],
  },
];

const SECTION_FALLBACK: Record<string, string> = {
  helpSectionTraining: "Training & Plans",
  helpSectionHealth: "Health & Recovery",
  helpSectionMental: "Mental & Diary",
  helpSectionCoach: "Coach Tools",
  helpSectionAccount: "Account & Setup",
  helpSearchPlaceholder: "Search help topics…",
  helpNoResults: "No matching topics",
  helpClear: "Clear",
  helpResults: "Results",
  helpClubAssessmentTitle: "Klubanalysen (offentlig selvevaluering)",
  helpClubAssessmentSteps:
    "1. Åbn sportstalent.dk/klubanalyse — ingen login nødvendig.\n2. Besvar 15 spørgsmål fordelt på fem områder: rød tråd, trænerkapacitet, data og dokumentation, kultur og fastholdelse samt ledelse og retning.\n3. Angiv e-mail og samtykke for at se resultatet.\n4. Klubbens niveau (1-5) sættes af det svageste område — ikke af gennemsnittet.\n5. Resultatet viser de tre huller, der koster mest, med et konkret første skridt til hvert.\n6. Du kan frivilligt tilføje klubnavn, sportsgren og rolle efter resultatet — det skal ske i samme browserfane inden for 30 minutter, ellers kan oplysningerne ikke gemmes.\n7. Rapportmail: når afsenderdomænet er DNS-verificeret og flaget slås til, sendes rapporten straks efter gennemførsel til den angivne adresse — med niveau, fordeling på de fem områder og de tre skridt i den rækkefølge, de skal tages (Dag 1-30, 31-60, 61-90). Mailen indeholder et afmeld-link, der virker uden login.\nBemærk: siden er offentlig og må gerne deles med bestyrelse og trænerteam.",

};

const normalize = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function Help() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { profile: sportProfile } = useMySportProfile();
  const { subjects: eventSubjects } = useTeamEventsSubject(true);
  const showPlayerEventsHelp = sportProfile.hasTeamEvents || eventSubjects.length > 0;
  const [activeTopic, setActiveTopic] = useState<TopicKey | null>(null);
  const [query, setQuery] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [showAllChangelog, setShowAllChangelog] = useState(false);
  const showRulesTopic = useTaekwondoRulesAccess() === "allowed";
  const SECTIONS = useMemo(
    () => showRulesTopic ? ALL_SECTIONS : ALL_SECTIONS.map((s) => ({ ...s, topics: s.topics.filter((k) => k !== "helpRules") })),
    [showRulesTopic],
  );
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      setIsLoggedIn(!!user);
      setAuthChecked(true);
      if (!user) { navigate("/auth", { replace: true }); return; }
      const { data } = await supabase.rpc("is_admin", { _user_id: user.id });
      if (!cancelled && data === true) setIsAdmin(true);
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setIsLoggedIn(!!session?.user);
      setAuthChecked(true);
      if (!session?.user) navigate("/auth", { replace: true });
    });
    return () => { cancelled = true; sub.subscription.unsubscribe(); };
  }, [navigate]);


  // Translation helper with safe fallback for new section keys
  const tr = (key: string) => {
    const val = t(key as Parameters<typeof t>[0]);
    if (typeof val === "string" && val && val !== key) return val;
    return SECTION_FALLBACK[key] ?? key;
  };

  // Deep link support: /help#helpNutritionFaq opens and scrolls to that topic
  useEffect(() => {
    const key = window.location.hash.replace("#", "") as TopicKey;
    if (!key || !TOPICS[key]) return;
    setActiveTopic(key);
    const timer = window.setTimeout(() => {
      document.getElementById(`help-topic-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 250);
    return () => window.clearTimeout(timer);
  }, []);

  // Focus search on "/" key

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === inputRef.current) {
        setQuery("");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const q = normalize(query.trim());
  const isSearching = q.length > 0;

  const matches = useMemo(() => {
    if (!isSearching) return null;
    const all: { topic: Topic; section: SectionDef }[] = [];
    SECTIONS.forEach((section) => {
      section.topics.forEach((tk) => {
        if (tk === "helpMyTeamEvents" && !showPlayerEventsHelp) return;
        const topic = TOPICS[tk];
        const title = normalize(tr(`${tk}Title`));
        const steps = normalize(tr(`${tk}Steps`));
        if (title.includes(q) || steps.includes(q)) {
          all.push({ topic, section });
        }
      });
    });
    return all;
  }, [isSearching, q, showPlayerEventsHelp, SECTIONS]);

  const scrollToSection = (id: string) => {
    document.getElementById(`help-section-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderTopicCard = (topic: Topic, section: SectionDef) => {
    if (topic.key === "helpMyTeamEvents" && !showPlayerEventsHelp) return null;
    const Icon = topic.icon;
    const isActive = activeTopic === topic.key;
    const titleRaw = tr(`${topic.key}Title`);
    return (
      <div key={topic.key} id={`help-topic-${topic.key}`} className="space-y-2 scroll-mt-24">
        <button
          onClick={() => setActiveTopic(isActive ? null : topic.key)}
          className={cn(
            "relative w-full flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-all min-h-[64px]",
            isActive
              ? "border-primary bg-card shadow-md ring-2 ring-primary/30"
              : "border-border bg-card hover:bg-muted/50 hover:-translate-y-0.5 shadow-sm hover:shadow-md"
          )}
        >
          <div className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            section.chipBg,
            section.chipFg
          )}>
            <Icon className="h-5 w-5" />
          </div>
          <span className="font-semibold text-sm text-foreground flex-1 leading-tight">
            {titleRaw.includes("\n") ? (
              <span className="flex flex-col">
                {titleRaw.split("\n").map((line, i) => (
                  <span key={i} className={i === 0 ? "text-[10px] text-muted-foreground leading-tight uppercase tracking-wide" : ""}>
                    {line}
                  </span>
                ))}
              </span>
            ) : (
              titleRaw
            )}
          </span>
          {topic.isNew && (
            <span className="absolute -top-1.5 -right-1.5 rounded-full bg-primary text-primary-foreground px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide shadow-sm">
              {t("newBadge")}
            </span>
          )}
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform shrink-0", isActive && "rotate-180")} />
        </button>
        {isActive && (
          <div className={cn(
            "rounded-xl border bg-card px-5 py-4 animate-in fade-in-0 slide-in-from-top-2 shadow-sm border-t-4",
            "border-border"
          )}
          style={{ borderTopColor: "currentColor" }}
          >
            <div className={cn("h-1 -mt-4 -mx-5 mb-4 rounded-t-xl", section.accent)} />
            <div className="space-y-2 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {topic.key === "helpSeasonCalendar"
                ? seasonCalendarHelpSteps(sportProfile.slug, tr(`${topic.key}Steps`), t as (k: string) => string)
                : topic.key === "helpAttendance"
                  ? sportT(sportProfile.slug, tr)("helpAttendanceSteps")
                  : tr(`${topic.key}Steps`)}
              {topic.key === "helpTrainingPlan" && <p className="mt-3">{t("helpPlanPdfSteps")}</p>}
              {topic.key === "helpLibrary" && <p className="mt-3">{t("helpLibDaySteps")}</p>}
            </div>
            {topic.key === "helpSeasonCalendar" && (
              <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                <p className="text-xs font-semibold text-foreground">{t("helpDayDotsTitle")}</p>
                <div className="flex flex-wrap gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full" style={{ width: 5, height: 5, backgroundColor: "#3b82f6" }} />
                    <span className="text-xs text-muted-foreground">{sessionTypeLabel("tkd", sportProfile.slug, t as (k: string) => string)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full" style={{ width: 5, height: 5, backgroundColor: "#10b981" }} />
                    <span className="text-xs text-muted-foreground">{t("sessionTypeGym")} / {t("sessionTypeStyrke")}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full" style={{ width: 7, height: 7, backgroundColor: "#ef4444" }} />
                    <span className="text-xs text-muted-foreground">{sessionTypeLabel("stævne", sportProfile.slug, t as (k: string) => string)}</span>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {dayDotsHelpText(sportProfile.slug, t as (k: string) => string)}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10 pt-safe">
          <div className="container max-w-3xl mx-auto px-3 sm:px-4 py-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-md bg-muted animate-pulse" />
            <div className="h-5 w-28 rounded bg-muted animate-pulse" />
          </div>
        </header>
        <main className="container max-w-3xl mx-auto px-3 sm:px-4 py-4 space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
          ))}
        </main>
      </div>
    );
  }

  if (!isLoggedIn) return null;

  return (
    <div className="min-h-screen bg-background relative">
      <PageMeta title="Help Center" description="Get help with Sportstalent features and training tools." noindex />

      {/* Header — same shell as the rest of the app */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-30 pt-safe">
        <div className="container max-w-3xl mx-auto px-3 sm:px-4 py-3 flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")} aria-label={t("backToDashboard")} title={t("backToDashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-gradient-energy flex items-center justify-center shrink-0">
              <LifeBuoy className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-card-foreground truncate">{t("helpTitle")}</h1>
              <p className="text-[11px] text-muted-foreground truncate">{t("helpSubtitle")}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container max-w-3xl mx-auto px-3 sm:px-4 pb-16">
        <div>
          {/* Sticky search + chips */}
          <div className="sticky top-[61px] z-20 -mx-3 sm:-mx-4 px-3 sm:px-4 py-3 bg-background/95 backdrop-blur-md border-b border-border">

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr("helpSearchPlaceholder")}
                className="h-11 pl-9 pr-10 bg-card border-border rounded-xl shadow-sm"
                aria-label={tr("helpSearchPlaceholder")}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => { setQuery(""); inputRef.current?.focus(); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted transition-colors"
                  aria-label={tr("helpClear")}
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {!isSearching && (
              <div className={cn("mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none", sportProfile.hasTeamEvents ? "-mx-3 px-3" : "-mx-4 px-4")}>
                {SECTIONS.map((s) => {
                  const SIcon = s.icon;
                  return (
                    <button
                      key={s.id}
                      onClick={() => scrollToSection(s.id)}
                      className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-sm"
                    >
                      <SIcon className="h-3.5 w-3.5" />
                      {tr(s.titleKey)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-6 space-y-10">
            {/* Search results */}
            {isSearching && matches && (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold text-foreground">
                    {tr("helpResults")} <span className="text-muted-foreground font-medium">({matches.length})</span>
                  </h2>
                </div>
                {matches.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-card/50 px-6 py-10 text-center">
                    <p className="text-sm text-muted-foreground">{tr("helpNoResults")}</p>
                    <button
                      onClick={() => setQuery("")}
                      className="mt-3 text-sm font-semibold text-primary hover:underline"
                    >
                      {tr("helpClear")}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {matches.map(({ topic, section }) => (
                      <div key={topic.key}>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5 ml-1">
                          {tr(section.titleKey)}
                        </div>
                        {renderTopicCard(topic, section)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Sections */}
            {!isSearching && SECTIONS.map((section) => {
              const SIcon = section.icon;
              return (
                <section key={section.id} id={`help-section-${section.id}`} className="scroll-mt-24">
                  <div className="flex items-center gap-3 mb-4">
                    <div className={cn("w-1 h-7 rounded-full", section.accent)} />
                    <SIcon className="h-5 w-5 text-foreground" />
                    <h2 className="text-xl font-extrabold text-foreground">{tr(section.titleKey)}</h2>
                    <span className="ml-auto text-xs font-medium text-muted-foreground">
                      {section.topics.filter((tk) => tk !== "helpMyTeamEvents" || showPlayerEventsHelp).length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {section.topics.map((tk) => renderTopicCard(TOPICS[tk], section))}
                  </div>
                </section>
              );
            })}

            {/* Install as app */}
            {!isSearching && (
              <button
                onClick={() => navigate("/install")}
                className="w-full flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 px-4 py-4 text-left transition-colors shadow-sm"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Download className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <div className="font-semibold text-sm text-foreground">{t("installLink")}</div>
                  <div className="text-xs text-muted-foreground">{t("installSubtitle")}</div>
                </div>
              </button>
            )}

            {/* Changelog */}
            {!isSearching && (
              <Collapsible>
                <CollapsibleTrigger className="flex items-center gap-2 w-full group cursor-pointer">
                  <Clock className="h-5 w-5 text-primary" />
                  <h2 className="text-xl font-extrabold text-foreground">{t("changelogTitle")}</h2>
                  <ChevronDown className="h-4 w-4 text-muted-foreground ml-auto transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-4 space-y-3">
                  {(() => {
                    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
                    const visible = (isAdmin || showAllChangelog)
                      ? CHANGELOG
                      : CHANGELOG.filter(({ dateKey }) => {
                          const m = dateKey.match(/^changelog_(\d{4})_(\d{2})_(\d{2})$/);
                          if (!m) return true;
                          return new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`).getTime() >= cutoff;
                        });
                    return (
                      <>
                        {visible.map(({ dateKey, entries, build }) => (
                          <div key={dateKey} className="rounded-xl border border-border bg-card px-5 py-4 space-y-3 shadow-sm">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <h3 className="text-sm font-bold text-foreground">{t(dateKey as Parameters<typeof t>[0])}</h3>
                              {build && (
                                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30">
                                  {build}
                                </span>
                              )}
                            </div>
                            <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
                              {entries.filter((e) => e !== "changelogTeamEventsPlayer" || showPlayerEventsHelp).map((e) => (
                                <li key={e}>{t(e as Parameters<typeof t>[0])}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {!isAdmin && !showAllChangelog && visible.length < CHANGELOG.length && (
                          <button
                            type="button"
                            onClick={() => setShowAllChangelog(true)}
                            className="w-full rounded-xl border border-dashed border-border bg-card/50 px-4 py-3 text-sm font-semibold text-primary hover:bg-muted/50 transition-colors"
                          >
                            {t("changelogShowAll")}
                          </button>
                        )}
                      </>
                    );
                  })()}
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        </div>
      </main>
    </div>

  );
}

// Build numbers start at v1.0.0 on 2026-05-29 (first build with semantic versioning).
// MINOR bumps for new features, PATCH bumps for small tweaks/fixes. Older releases left unversioned.
const CHANGELOG: { dateKey: string; entries: string[]; build?: string }[] = [
  { dateKey: "changelog_2026_12_31", entries: ["changelogLibDay", "changelogLibDayCoach", "changelogPlanPdf"] },
  { dateKey: "changelog_2026_12_30", entries: ["changelogTeamEventsPlayer", "changelogTeamCalendar", "changelogFootball", "changelogRules"] },
  { dateKey: "outreachTitle", entries: ["changelogOutreach"] },
  { dateKey: "changelog_2026_10_18", entries: ["changelogPublicLight"] },
  { dateKey: "changelog_2026_09_29", entries: ["changelogEntry260"], build: "v1.5.76" },
  { dateKey: "changelog_2026_09_28", entries: ["changelogEntry258", "changelogEntry259"], build: "v1.5.75" },
  { dateKey: "changelog_2026_09_21", entries: ["changelogEntry257"], build: "v1.5.74" },
  { dateKey: "changelog_2026_09_17", entries: ["changelogEntry256", "changelogEntry255", "changelogEntry254", "changelogEntry253"], build: "v1.5.73" },
  { dateKey: "changelog_2026_09_15", entries: ["changelogEntry252", "changelogEntry251"], build: "v1.5.69" },
  { dateKey: "changelog_2026_09_14", entries: ["changelogEntry250", "changelogEntry249", "changelogEntry248", "changelogEntry247", "changelogEntry246", "changelogEntry245"], build: "v1.5.68" },
  { dateKey: "changelog_2026_09_08", entries: ["changelogEntry244", "changelogEntry243"], build: "v1.5.62" },
  { dateKey: "changelog_2026_09_02", entries: ["changelogEntry242", "changelogEntry241", "changelogEntry240"], build: "v1.5.60" },
  { dateKey: "changelog_2026_09_01", entries: ["changelogEntry239", "changelogEntry238"], build: "v1.5.59" },
  { dateKey: "changelog_2026_08_31", entries: ["changelogEntry237"], build: "v1.5.57" },

  { dateKey: "changelog_2026_08_26", entries: ["changelogEntry236"], build: "v1.5.54" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry235"], build: "v1.5.53" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry234"], build: "v1.5.52" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry233"], build: "v1.5.51" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry232"], build: "v1.5.50" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry231"], build: "v1.5.49" },
  { dateKey: "changelog_2026_08_25", entries: ["changelogEntry230"], build: "v1.5.48" },

  { dateKey: "changelog_2026_08_23", entries: ["changelogEntry229"], build: "v1.5.47" },
  { dateKey: "changelog_2026_08_23", entries: ["changelogEntry228", "changelogEntry227", "changelogEntry226", "changelogEntry225", "changelogEntry224"], build: "v1.5.46" },
  { dateKey: "changelog_2026_08_22", entries: ["changelogEntry223"], build: "v1.5.41" },
  { dateKey: "changelog_2026_08_22", entries: ["changelogEntry222"], build: "v1.5.40" },
  { dateKey: "changelog_2026_08_22", entries: ["changelogEntry221"], build: "v1.5.39" },
  { dateKey: "changelog_2026_08_19", entries: ["changelogEntry220", "changelogEntry219"], build: "v1.5.38" },
  { dateKey: "changelog_2026_08_18", entries: ["changelogEntry218"], build: "v1.5.36" },
  { dateKey: "changelog_2026_08_17", entries: ["changelogEntry217"], build: "v1.5.35" },
  { dateKey: "changelog_2026_08_16", entries: ["changelogEntry216"], build: "v1.5.34" },
  { dateKey: "changelog_2026_08_16", entries: ["changelogEntry215"], build: "v1.5.33" },
  { dateKey: "changelog_2026_08_16", entries: ["changelogEntry214"], build: "v1.5.32" },
  { dateKey: "changelog_2026_08_13", entries: ["changelogEntry213"], build: "v1.5.31" },
  { dateKey: "changelog_2026_08_10", entries: ["changelogEntry212"], build: "v1.5.30" },
  { dateKey: "changelog_2026_08_08", entries: ["changelogEntry211"], build: "v1.5.29" },
  { dateKey: "changelog_2026_08_08", entries: ["changelogEntry210"], build: "v1.5.28" },
  { dateKey: "changelog_2026_08_08", entries: ["changelogEntry209"], build: "v1.5.27" },
  { dateKey: "changelog_2026_08_07", entries: ["changelogEntry208"], build: "v1.5.26" },
  { dateKey: "changelog_2026_08_07", entries: ["changelogEntry207"], build: "v1.5.25" },
  { dateKey: "changelog_2026_08_06", entries: ["changelogEntry206"], build: "v1.5.24" },
  { dateKey: "changelog_2026_08_06", entries: ["changelogEntry205"], build: "v1.5.23" },
  { dateKey: "changelog_2026_08_06", entries: ["changelogEntry204"], build: "v1.5.22" },
  { dateKey: "changelog_2026_08_06", entries: ["changelogEntry203"], build: "v1.5.20" },
  { dateKey: "changelog_2026_08_05", entries: ["changelogEntry201", "changelogEntry202"], build: "v1.5.19" },

  { dateKey: "changelog_2026_08_04", entries: ["changelogEntry200"], build: "v1.5.18" },
  { dateKey: "changelog_2026_08_04", entries: ["changelogEntry199"], build: "v1.5.17" },
  { dateKey: "changelog_2026_08_04", entries: ["changelogEntry198", "changelogEntry197", "changelogEntry196"], build: "v1.5.16" },
  { dateKey: "changelog_2026_08_03", entries: ["changelogEntry195"], build: "v1.5.14" },
  { dateKey: "changelog_2026_08_01", entries: ["changelogEntry194"], build: "v1.5.13" },
  { dateKey: "changelog_2026_08_01", entries: ["changelogEntry193"], build: "v1.5.12" },
  { dateKey: "changelog_2026_07_30", entries: ["changelogEntry192"], build: "v1.5.11" },
  { dateKey: "changelog_2026_07_30", entries: ["changelogEntry191"], build: "v1.5.10" },
  { dateKey: "changelog_2026_07_29", entries: ["changelogEntry190"], build: "v1.5.9" },
 { dateKey: "changelog_2026_07_28", entries: ["changelogEntry186"], build: "v1.5.5" },
 { dateKey: "changelog_2026_07_27", entries: ["changelogEntry185"], build: "v1.5.4" },
  { dateKey: "changelog_2026_07_26", entries: ["changelogEntry184"], build: "v1.5.3" },
 { dateKey: "changelog_2026_07_26", entries: ["changelogEntry183", "changelogEntry182", "changelogEntry181"], build: "v1.5.2" },

 { dateKey: "changelog_2026_07_23", entries: ["changelogEntry180"], build: "v1.4.4" },

 { dateKey: "changelog_2026_07_22", entries: ["changelogEntry179", "changelogEntry178"], build: "v1.4.3" },
 { dateKey: "changelog_2026_07_21", entries: ["changelogEntry177"], build: "v1.4.1" },
  { dateKey: "changelog_2026_07_16", entries: ["changelogEntry176"], build: "v1.4.0" },
  { dateKey: "changelog_2026_07_15", entries: ["changelogEntry175", "changelogEntry174"], build: "v1.3.9" },
  { dateKey: "changelog_2026_07_14", entries: ["changelogEntry173"], build: "v1.3.7" },

  { dateKey: "changelog_2026_07_14", entries: ["changelogEntry172", "changelogEntry171"], build: "v1.3.6" },
  { dateKey: "changelog_2026_07_13", entries: ["changelogEntry170"], build: "v1.3.4" },
  { dateKey: "changelog_2026_07_28", entries: ["changelogEntry189"], build: "v1.5.8" },
  { dateKey: "changelog_2026_07_28", entries: ["changelogEntry188", "changelogEntry187"], build: "v1.5.7" },
  { dateKey: "changelog_2026_07_09", entries: ["changelogEntry169"], build: "v1.3.3" },
  { dateKey: "changelog_2026_07_09", entries: ["changelogEntry168"], build: "v1.3.2" },
  { dateKey: "changelog_2026_07_06", entries: ["changelogEntry167"], build: "v1.3.1" },
  { dateKey: "changelog_2026_07_04", entries: ["changelogEntry162", "changelogEntry163", "changelogEntry164", "changelogEntry165", "changelogEntry166"], build: "v1.3.0" },
  { dateKey: "changelog_2026_07_02", entries: ["changelogEntry161"], build: "v1.2.9" },
  { dateKey: "changelog_2026_06_27", entries: ["changelogEntry160", "changelogEntry159", "changelogEntry158", "changelogEntry157"], build: "v1.2.8" },
  { dateKey: "changelog_2026_06_26", entries: ["changelogEntry156"], build: "v1.2.6" },
  { dateKey: "changelog_2026_06_25", entries: ["changelogEntry155"], build: "v1.2.5" },
  { dateKey: "changelog_2026_06_23", entries: ["changelogEntry154", "changelogEntry153", "changelogEntry152"], build: "v1.2.4" },
  { dateKey: "changelog_2026_06_17", entries: ["changelogEntry151", "changelogEntry150", "changelogEntry149"], build: "v1.2.1" },
  { dateKey: "changelog_2026_06_12", entries: ["changelogEntry148", "changelogEntry147", "changelogEntry146"], build: "v1.2.0" },
  { dateKey: "changelog_2026_06_08", entries: ["changelogEntry145", "changelogEntry144"], build: "v1.1.4" },
  { dateKey: "changelog_2026_06_06", entries: ["changelogEntry143"], build: "v1.1.2" },
  { dateKey: "changelog_2026_06_05", entries: ["changelogEntry142", "changelogEntry141", "changelogEntry140"], build: "v1.1.1" },
  { dateKey: "changelog_2026_06_04", entries: ["changelogEntry139", "changelogEntry138", "changelogEntry137"], build: "v1.0.8" },
  { dateKey: "changelog_2026_06_03", entries: ["changelogEntry136", "changelogEntry135"], build: "v1.0.5" },
  { dateKey: "changelog_2026_06_02", entries: ["changelogEntry134", "changelogEntry133"], build: "v1.0.3" },
  { dateKey: "changelog_2026_06_01", entries: ["changelogEntry132", "changelogEntry131"], build: "v1.0.1" },
  { dateKey: "changelog_2026_05_29", entries: ["changelogEntry126", "changelogEntry127", "changelogEntry128", "changelogEntry129", "changelogEntry130"], build: "v1.0.0" },
  { dateKey: "changelog_2026_05_28", entries: ["changelogEntry122", "changelogEntry123", "changelogEntry124", "changelogEntry125"] },
  { dateKey: "changelog_2026_05_21", entries: ["changelogEntry119", "changelogEntry120", "changelogEntry121"] },
  { dateKey: "changelog_2026_05_17", entries: ["changelogEntry117"] },
  { dateKey: "changelog_2026_05_15", entries: ["changelogEntry116"] },
  { dateKey: "changelog_2026_05_14b", entries: ["changelogEntry115"] },
  { dateKey: "changelog_2026_05_14", entries: ["changelogEntry112", "changelogEntry113", "changelogEntry114"] },
  { dateKey: "changelog_2026_05_11", entries: ["changelogEntry110"] },
  { dateKey: "changelog_2026_05_10b", entries: ["changelogEntry109"] },
  { dateKey: "changelog_2026_05_10", entries: ["changelogEntry106", "changelogEntry107", "changelogEntry108"] },
  { dateKey: "changelog_2026_05_09", entries: ["changelogEntry102", "changelogEntry103", "changelogEntry104", "changelogEntry105"] },
  { dateKey: "changelog_2026_05_06", entries: ["changelogEntry98", "changelogEntry99", "changelogEntry100", "changelogEntry101"] },
  { dateKey: "changelog_2026_05_04", entries: ["changelogEntry95", "changelogEntry96", "changelogEntry97"] },
  { dateKey: "changelog_2026_05_01", entries: ["changelogEntry92", "changelogEntry93", "changelogEntry94"] },
  { dateKey: "changelog_2026_04_27", entries: ["changelogEntry89", "changelogEntry90", "changelogEntry91"] },
  { dateKey: "changelog_2026_04_26", entries: ["changelogEntry86", "changelogEntry87", "changelogEntry88"] },
  { dateKey: "changelog_2026_04_23", entries: ["changelogEntry74","changelogEntry75","changelogEntry76","changelogEntry77","changelogEntry78","changelogEntry79","changelogEntry80","changelogEntry81","changelogEntry82","changelogEntry83","changelogEntry84","changelogEntry85"] },
  { dateKey: "changelog_2026_04_22", entries: ["changelogEntry67","changelogEntry68","changelogEntry69","changelogEntry70","changelogEntry71","changelogEntry72","changelogEntry73"] },
  { dateKey: "changelog_2026_04_20", entries: ["changelogEntry63","changelogEntry64","changelogEntry65","changelogEntry66"] },
  { dateKey: "changelog_2026_04_16", entries: ["changelogEntry57","changelogEntry58","changelogEntry59","changelogEntry60","changelogEntry61","changelogEntry62"] },
  { dateKey: "changelog_2026_04_10", entries: ["changelogEntry52","changelogEntry53","changelogEntry54","changelogEntry55","changelogEntry56"] },
  { dateKey: "changelog_2026_04_06", entries: ["changelogEntry46","changelogEntry47","changelogEntry48","changelogEntry49","changelogEntry50","changelogEntry51"] },
  { dateKey: "changelog_2026_04_01", entries: ["changelogEntry40","changelogEntry41","changelogEntry42","changelogEntry43","changelogEntry44","changelogEntry45"] },
  { dateKey: "changelog_2026_03_30", entries: ["changelogEntry35","changelogEntry36","changelogEntry37","changelogEntry38","changelogEntry39"] },
  { dateKey: "changelog_2026_03_28", entries: ["changelogEntry29","changelogEntry30","changelogEntry31","changelogEntry32","changelogEntry33","changelogEntry34"] },
  { dateKey: "changelog_2026_03_25", entries: ["changelogEntry17","changelogEntry18","changelogEntry19","changelogEntry20","changelogEntry21","changelogEntry22","changelogEntry23","changelogEntry24","changelogEntry25","changelogEntry26","changelogEntry27","changelogEntry28"] },
  { dateKey: "changelog_2026_03_24", entries: ["changelogEntry9","changelogEntry10","changelogEntry11","changelogEntry12","changelogEntry13","changelogEntry14","changelogEntry15","changelogEntry16"] },
  { dateKey: "changelog_2026_03_23", entries: ["changelogEntry1","changelogEntry2","changelogEntry3","changelogEntry4","changelogEntry5","changelogEntry6","changelogEntry7","changelogEntry8"] },
];
