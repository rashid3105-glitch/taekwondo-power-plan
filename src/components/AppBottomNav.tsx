import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home, Zap, CalendarRange, Heart, Video as VideoIcon, Trophy,
  MessageCircle, User as UserIcon, BookOpen, HelpCircle, Repeat, ClipboardList,
  CalendarCheck, NotebookPen, Menu, Settings, Users, Timer, Brain, ShieldCheck,
  Package, BarChart3, Salad, HeartPulse,
} from "lucide-react";
import { useAthleteModuleAccess } from "@/hooks/useEntitlements";
import { useLanguage } from "@/i18n/LanguageContext";
import { useRole } from "@/contexts/RoleContext";
import { useCoachMode } from "@/contexts/CoachModeContext";
import { useMatchAnalysisEnabled } from "@/hooks/useMatchAnalysisEnabled";
import { useThreads } from "@/hooks/useThreads";
import { usePostTrainingLog } from "@/hooks/usePostTrainingLog";
import { useCoachLogCount } from "@/hooks/useCoachLogCount";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useTeamEventsGate } from "@/hooks/useTeamEventsGate";
import { useTeamEventsT } from "@/i18n/teamEvents";

import { useTaekwondoRulesAccess } from "@/hooks/useTaekwondoRulesAccess";
import { isRulesSeen } from "@/lib/taekwondoRulesAccess";

// Paths that should NOT show the persistent bottom nav.
// Public marketing / auth / onboarding only — every signed-in surface keeps
// the bar, including chat.
const HIDDEN_PREFIXES = [
  "/auth", "/login", "/signup", "/invite", "/join", "/parent-join",
  "/reset-password", "/pending-approval", "/onboarding", "/consent",
  "/blog", "/pricing", "/priser", "/privacy", "/terms", "/about", "/contact", "/fordele", "/klubanalyse",
  "/programs", "/platform", "/methodology", "/for-traenere", "/draft-home",
  "/funktioner", "/features", "/poomsae", "/staevneforberedelse",
  "/tekniktraening", "/traeningsprogram", "/fysiske-test",
  "/unsubscribe", "/payment-success", "/mockup", "/athlete", "/match/share",
  "/admin", "/parent-dashboard", "/install", "/kostplan",
];


const EXACT_HIDDEN = new Set(["/"]);

/** Release whose new items carry a red dot in the menu: football support. */
const RELEASE_DOT = "football_2026_12";

export function AppBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { hasCoachRole, loading: roleLoading } = useRole();
  const { isCoachMode, isCoachRoute } = useCoachMode();
  const { matchAnalysisEnabled } = useMatchAnalysisEnabled();
  const { totalUnread } = useThreads();
  const { enabled: labEnabled } = usePostTrainingLog();
  const coachModeActive = (isCoachMode || isCoachRoute) && hasCoachRole;
  const { count: logCount } = useCoachLogCount(labEnabled && coachModeActive);
  const [meOpen, setMeOpen] = useState(false);
  // Sports with team events (football): the calendar of trainings and matches is the coach's third tab.
  const { enabled: teamEventsOn } = useTeamEventsGate();
  const { tt } = useTeamEventsT();
  // Red "new" dots for the latest release, remembered per device like the
  // dashboard header dots (same storage key).
  const [seenDots, setSeenDots] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem("navDots_seen") || "[]")); } catch { return new Set(); }
  });
  const markDotSeen = (dot: string) => setSeenDots((prev) => {
    if (prev.has(dot)) return prev;
    const next = new Set(prev).add(dot);
    try { localStorage.setItem("navDots_seen", JSON.stringify([...next])); } catch { /* ignore */ }
    return next;
  });

  const { isModuleEnabled, loading: modulesLoading } = useAthleteModuleAccess();

  const rulesDot = useTaekwondoRulesAccess() === "allowed" && !isRulesSeen();

  const path = location.pathname;
  const hidden =
    EXACT_HIDDEN.has(path) ||
    HIDDEN_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));

  // Lets sticky bottom bars (chat composer etc.) reserve space via .pb-nav-safe.
  useEffect(() => {
    if (hidden) {
      document.body.classList.remove("has-bottom-nav");
      return;
    }
    document.body.classList.add("has-bottom-nav");
    return () => document.body.classList.remove("has-bottom-nav");
  }, [hidden]);

  if (hidden) return null;
  // Avoid flashing the athlete nav before the role/club state has resolved.
  if (roleLoading) return null;

  const coachMode = coachModeActive;

  // Route-based active state — the dashboard keeps its tab in ?tab=
  const onDashboard = path === "/dashboard";
  const dashboardTab = onDashboard
    ? new URLSearchParams(location.search).get("tab") || "hub"
    : null;

  const chatItem = {
    key: "chat",
    label: t("navChat"),
    icon: MessageCircle,
    iconClassName: "text-primary",
    active: path.startsWith("/messages"),
    badge: totalUnread,
    onClick: () => navigate("/messages"),
  };

  const moreItem = {
    key: "more",
    label: coachMode ? t("navClub") : t("navMore"),
    icon: coachMode ? Settings : Menu,
    iconClassName: "text-muted-foreground",
    active: meOpen,
    badge: coachMode && labEnabled ? logCount : 0,
    onClick: () => setMeOpen(true),
  };

  const items = coachMode
    ? [
        { key: "coach-today", label: t("today") || "I dag", icon: Home, iconClassName: "text-primary", active: path.startsWith("/coach/today"), badge: 0, onClick: () => navigate("/coach/today") },
        { key: "coach-team", label: t("navSquad"), icon: Users, iconClassName: "text-tab-plan", active: path === "/coach" || path.startsWith("/coach/athlete"), badge: 0, onClick: () => navigate("/coach") },
        teamEventsOn
          ? { key: "coach-team-calendar", label: tt("navCalendar"), icon: CalendarRange, iconClassName: "text-primary", active: path.startsWith("/coach/team-"), badge: 0, onClick: () => navigate("/coach/team-calendar") }
          : { key: "coach-season", label: t("navSeason"), icon: Trophy, iconClassName: "text-primary", active: path.startsWith("/coach/season-calendar") || path.startsWith("/coach/competitions"), badge: 0, onClick: () => navigate("/coach/season-calendar") },
        chatItem,
        moreItem,
      ]
    : [
        { key: "idag", label: t("today") || "I dag", icon: Home, iconClassName: "text-primary", active: dashboardTab === "hub", badge: 0, onClick: () => navigate("/dashboard?tab=hub") },
        { key: "traen", label: t("navTraining"), icon: Zap, iconClassName: "text-tab-plan", active: dashboardTab === "plan", badge: 0, onClick: () => navigate("/dashboard?tab=plan") },
        { key: "dagbog", label: t("diary") || "Dagbog", icon: NotebookPen, iconClassName: "text-tab-progress", active: path.startsWith("/diary"), badge: 0, onClick: () => navigate("/diary") },
        chatItem,
        moreItem,
      ];

  type MoreLink = { key: string; label: string; icon: typeof Home; to: string; badge?: number; dotKey?: string; dot?: boolean };
  const accountLinks: MoreLink[] = [
    { key: "profile", label: t("profile") || "Profil", icon: UserIcon, to: "/profile", dotKey: `${RELEASE_DOT}_profile` },
    ...(hasCoachRole
      ? [{ key: "switch", label: coachMode ? t("navAthleteView") : (t("coachNav") || "Træner"), icon: Repeat, to: coachMode ? "/dashboard?tab=hub" : "/coach/today" }]
      : []),
    { key: "help", label: t("helpTitle") || "Hjælp", icon: HelpCircle, to: "/help", dotKey: teamEventsOn ? `${RELEASE_DOT}_step9_help` : `${RELEASE_DOT}_help` },
  ];
  const hasUnseenDot = accountLinks.some((l) => l.dotKey && !seenDots.has(l.dotKey));
  const on = (m: string) => modulesLoading || isModuleEnabled(m);
  const moreSections: { title: string; links: MoreLink[] }[] = coachMode
    ? [
        { title: t("navCoachTools"), links: [
          ...(teamEventsOn ? [
            { key: "season", label: tt("seasonPlan"), icon: CalendarRange, to: "/coach/season-calendar" },
            { key: "team-load", label: tt("loadTitle"), icon: BarChart3, to: "/coach/team-load" },
          ] : []),
          { key: "comp", label: t("competitionsTitle") || "Stævner", icon: Trophy, to: "/coach/competitions" },
          ...(labEnabled ? [{ key: "logs", label: t("labLogsNav"), icon: ClipboardList, to: "/coach/logs", badge: logCount }] : []),
          { key: "tests", label: t("navTestSessions"), icon: Timer, to: "/coach/testing/sessions" },
          { key: "mental", label: t("navMentalReview"), icon: Brain, to: "/coach/mental" },
          { key: "library", label: t("library"), icon: BookOpen, to: "/library", dot: rulesDot },
        ] },
        { title: t("navClubAdmin"), links: [
          { key: "consents", label: t("navConsents"), icon: ShieldCheck, to: "/coach/consents" },
          { key: "modules", label: t("navModules"), icon: Package, to: "/hold/moduler" },
        ] },
        { title: t("navAccount"), links: accountLinks },
      ]
    : [
        { title: t("navMyModules"), links: [
          { key: "calendar", label: t("seasonCalendar") || "Kalender", icon: CalendarRange, to: "/dashboard?tab=calendar" },
          ...(on("progress") ? [{ key: "progress", label: t("progress"), icon: BarChart3, to: "/dashboard?tab=progress" }] : []),
          ...(on("nutrition") ? [{ key: "nutrition", label: t("nutrition"), icon: Salad, to: "/dashboard?tab=nutrition" }] : []),
          ...(on("mental") ? [{ key: "mental", label: t("mental"), icon: Brain, to: "/dashboard?tab=mental" }] : []),
          ...(on("rehab") ? [{ key: "rehab", label: t("injuryRehabPlan"), icon: HeartPulse, to: "/dashboard?tab=rehab" }] : []),
          { key: "health", label: t("healthNav"), icon: Heart, to: "/health" },
          ...(matchAnalysisEnabled ? [{ key: "video", label: t("hubMatchTitle") || "Video", icon: VideoIcon, to: "/match-analysis/me" }] : []),
          { key: "library", label: t("library"), icon: BookOpen, to: "/library", dot: rulesDot },
        ] },
        { title: t("navAccount"), links: accountLinks },
      ];

  return (
    <>
      <nav
        // Physical edges stay pinned in RTL; the global RTL rules swap both left-0 and right-0 to auto.
        style={teamEventsOn ? { left: 0, right: 0 } : undefined}
        className={cn(
          "fixed bottom-0 left-0 right-0 z-20 border-t border-border bg-card/95 backdrop-blur-sm pb-safe",
          // On the dashboard the desktop layout has its own top tab bar
          onDashboard && "sm:hidden"
        )}
      >
        <div className="flex items-stretch justify-around px-1 pt-1.5">
          {items.map(({ key, label, icon: Icon, active, onClick, iconClassName, badge }) => (
            <button
              key={key}
              onClick={() => {
                import("@/lib/haptics").then((h) => h.tap()).catch(() => {});
                onClick();
              }}
              aria-label={label}
              className={cn(
                "relative flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 transition-colors active:scale-95",
                active ? "text-primary" : "text-muted-foreground"
              )}
              style={{ minHeight: 48 }}
            >
              <span className="relative">
                <Icon className={cn("h-5 w-5", iconClassName)} />
                {key === "more" && (hasUnseenDot || rulesDot) && !(badge > 0) && (
                  <span aria-hidden="true" className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-destructive" />
                )}
                {badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
                    {badge > 9 ? "9+" : badge}
                  </span>
                )}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wide leading-tight truncate max-w-full">{label}</span>
            </button>
          ))}
        </div>
      </nav>

      <Sheet open={meOpen} onOpenChange={setMeOpen}>
        <SheetContent side="bottom" className="pb-safe">
          <SheetHeader>
            <SheetTitle>{coachMode ? t("navClub") : t("navMore")}</SheetTitle>
          </SheetHeader>
          <div className="mt-3 space-y-4 max-h-[70vh] overflow-y-auto">
            {moreSections.map((sec) => (
              <section key={sec.title}>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">{sec.title}</p>
                <div className="grid grid-cols-3 gap-2">
                  {sec.links.map(({ key, label, icon: Icon, to, badge, dotKey, dot }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => { if (dotKey) markDotSeen(dotKey); setMeOpen(false); navigate(to); }}
                      className="relative rounded-xl border border-border bg-background p-3 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-muted transition-colors"
                      style={{ minHeight: 72 }}
                    >
                      <Icon className="h-5 w-5 text-primary" />
                      <span className="text-[11px] font-semibold text-foreground leading-tight">{label}</span>
                      {(dot || (dotKey && !seenDots.has(dotKey))) && !(badge && badge > 0) && (
                        <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-destructive" />
                      )}
                      {!!badge && badge > 0 && (
                        <span className="absolute right-1.5 top-1.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">{badge > 9 ? "9+" : badge}</span>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
