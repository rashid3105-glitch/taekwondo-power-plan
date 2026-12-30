import { useNavigate } from "react-router-dom";
import { AppFooter } from "@/components/AppFooter";
import { Watermark } from "@/components/Watermark";
import { Dumbbell, Brain, UtensilsCrossed, ClipboardList, ArrowLeft, BookOpen, Zap, ShieldCheck, FileText, Swords, Footprints, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { useRole } from "@/contexts/RoleContext";
import type { TranslationKey } from "@/i18n/translations";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { drillsLabel } from "@/lib/sportTerms";
import { useTaekwondoRulesAccess } from "@/hooks/useTaekwondoRulesAccess";
import { isRulesSeen } from "@/lib/taekwondoRulesAccess";

const libraries: {
  id: string;
  labelKey: TranslationKey;
  descKey: TranslationKey;
  icon: typeof Dumbbell;
  color: string;
}[] = [
  { id: "exercise", labelKey: "libExerciseLabel", descKey: "libExerciseDesc", icon: Dumbbell, color: "text-primary" },
  { id: "running", labelKey: "libRunningLabel", descKey: "libRunningDesc", icon: Footprints, color: "text-sky-500" },
  { id: "drills", labelKey: "libDrillsLabel", descKey: "libDrillsDesc", icon: Swords, color: "text-amber-500" },
  { id: "rules", labelKey: "libRulesLabel", descKey: "libRulesDesc", icon: Scale, color: "text-violet-500" },
  { id: "mental", labelKey: "libMentalLabel", descKey: "libMentalDesc", icon: Brain, color: "text-tab-mental" },
  { id: "nutrition", labelKey: "libNutritionLabel", descKey: "libNutritionDesc", icon: UtensilsCrossed, color: "text-tab-nutrition" },
  { id: "testing", labelKey: "libTestingLabel", descKey: "libTestingDesc", icon: ClipboardList, color: "text-primary" },
  { id: "hiit", labelKey: "libHiitLabel", descKey: "libHiitDesc", icon: Zap, color: "text-destructive" },
  { id: "supplement", labelKey: "libSupplementLabel", descKey: "libSupplementDesc", icon: ShieldCheck, color: "text-emerald-500" },
];

export default function LibraryChooser() {
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { profile: sportProfile } = useMySportProfile();
  const { hasCoachRole } = useRole();
  // Competition rules are taekwondo only; hidden until the sport is known.
  const showRules = useTaekwondoRulesAccess() === "allowed";
  const baseLibraries = libraries.filter((l) => l.id !== "rules" || showRules);
  const rulesIsNew = showRules && !isRulesSeen();

  const visibleLibraries = hasCoachRole
    ? [
        ...baseLibraries,
        {
          id: "reports",
          labelKey: "libReportsLabel" as TranslationKey,
          descKey: "libReportsDesc" as TranslationKey,
          icon: FileText,
          color: "text-primary",
        },
        {
          id: "surveys",
          labelKey: "libSurveysLabel" as TranslationKey,
          descKey: "libSurveysDesc" as TranslationKey,
          icon: FileText,
          color: "text-primary",
        },
      ]
    : baseLibraries;


  return (
    <div className="min-h-screen bg-background relative">
      <Watermark />
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10 pt-safe">
        <div className="container max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <span className="text-base font-extrabold text-card-foreground">{t("library")}</span>
          </div>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-xl font-bold text-foreground mb-2">{t("chooseLibrary")}</h1>
        <p className="text-sm text-muted-foreground mb-6">
          {t("chooseLibraryDesc")}
        </p>

        <div className="grid gap-4">
          {visibleLibraries.map((lib) => (
            <button
              key={lib.id}
              onClick={() => navigate(`/library/${lib.id}`)}
              className="relative flex items-center gap-4 p-5 rounded-xl border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/80 hover:border-zinc-700 transition-all cursor-pointer text-left"
            >
              {lib.id === "rules" && rulesIsNew && (
                <span aria-hidden className="absolute top-2 end-2 h-2 w-2 rounded-full bg-destructive" />
              )}
              <div className="h-12 w-12 rounded-lg bg-zinc-950/60 border border-zinc-800 flex items-center justify-center shrink-0">
                <lib.icon className={`h-6 w-6 ${lib.color}`} />
              </div>
              <div>
                <div className="font-bold text-zinc-100 text-base">{lib.id === "drills" ? drillsLabel(sportProfile.slug, t, locale) : t(lib.labelKey)}</div>
                <div className="text-sm text-zinc-400">{t(lib.descKey)}</div>
              </div>
            </button>
          ))}
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
