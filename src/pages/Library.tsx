import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { AppFooter } from "@/components/AppFooter";
import { Watermark } from "@/components/Watermark";
import { ExerciseLibrary } from "@/components/ExerciseLibrary";
import { MentalLibrary } from "@/components/MentalLibrary";
import { NutritionLibrary } from "@/components/NutritionLibrary";
import { WeightModule } from "@/components/weight/WeightModule";
import { TestLibrary } from "@/components/TestLibrary";
import { HiitLibrary } from "@/components/HiitLibrary";
import { SupplementChecker } from "@/components/SupplementChecker";
import { DrillLibrary } from "@/components/DrillLibrary";
import { RunningLibrary } from "@/components/RunningLibrary";
import { TaekwondoRules } from "@/components/TaekwondoRules";
import { useTaekwondoRulesAccess } from "@/hooks/useTaekwondoRulesAccess";
import { Dumbbell, Brain, UtensilsCrossed, ClipboardList, ArrowLeft, BookOpen, Zap, Scale, ShieldCheck, Swords, Footprints, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { supabase } from "@/integrations/supabase/client";
import type { TranslationKey } from "@/i18n/translations";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { drillsLabel } from "@/lib/sportTerms";

const TITLE_KEYS: Record<string, TranslationKey> = {
  exercise: "exercisesTitle",
  running: "runningTitle",
  mental: "hubMentalTitle",
  nutrition: "hubNutritionTitle",
  testing: "libTestingLabel",
  hiit: "libHiitLabel",
  supplement: "libSupplementLabel",
  drills: "drillsTitle",
  rules: "libRulesLabel",
};

const ICONS: Record<string, typeof Dumbbell> = {
  exercise: Dumbbell,
  running: Footprints,
  mental: Brain,
  nutrition: UtensilsCrossed,
  testing: ClipboardList,
  hiit: Zap,
  supplement: ShieldCheck,
  drills: Swords,
  rules: Scale,
};

const COLORS: Record<string, string> = {
  exercise: "text-primary",
  running: "text-sky-500",
  mental: "text-tab-mental",
  nutrition: "text-tab-nutrition",
  testing: "text-primary",
  hiit: "text-destructive",
  supplement: "text-emerald-500",
  drills: "text-amber-500",
  rules: "text-violet-500",
};

type NutritionView = "home" | "weight" | "recipes";

export default function Library({ forcedSection }: { forcedSection?: string } = {}) {
  const { section: paramSection } = useParams<{ section: string }>();
  const section = forcedSection ?? paramSection;
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { profile: sportProfile } = useMySportProfile();
  const rulesAccess = useTaekwondoRulesAccess();
  const Icon = ICONS[section || ""] || BookOpen;
  const titleKey = TITLE_KEYS[section || ""];

  const [nutritionView, setNutritionView] = useState<NutritionView>(() => {
    try {
      const v = sessionStorage.getItem("scanner:nutrition_view");
      if (v === "weight" || v === "recipes" || v === "home") return v;
    } catch { /* ignore */ }
    return "home";
  });

  // Persist nutritionView across WKWebView reloads (iOS may kill the web
  // content process while the native camera UI is on top).
  useEffect(() => {
    try {
      if (section === "nutrition") {
        sessionStorage.setItem("scanner:nutrition_view", nutritionView);
      }
    } catch { /* ignore */ }
  }, [section, nutritionView]);

  useEffect(() => {
    return () => {
      try { sessionStorage.removeItem("scanner:nutrition_view"); } catch { /* ignore */ }
    };
  }, []);
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (section !== "nutrition") return;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("profiles")
        .select("age, weight_kg, belt_level, discipline, sessions_per_week, experience_years, current_injury, custom_calories, birth_date")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data && data.age == null && data.birth_date) {
        const bd = new Date(data.birth_date);
        const today = new Date();
        let a = today.getFullYear() - bd.getFullYear();
        const m = today.getMonth() - bd.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) a--;
        if (a > 0) data.age = a;
      }
      setProfile(data);
    })();
  }, [section]);

  const nutritionCards = [
    {
      key: "weight" as const,
      label: t("wpTitle"),
      desc: t("wpDesc"),
      icon: Scale,
      color: "text-emerald-500",
    },
    {
      key: "recipes" as const,
      label: t("libNutritionRecipesLabel") || "Opskrifter",
      desc: t("libNutritionRecipesDesc") || "Sund mad tilpasset atleter",
      icon: BookOpen,
      color: "text-amber-500",
    },
  ];

  const onHeaderBack = () => {
    if (section === "nutrition" && nutritionView !== "home") {
      setNutritionView("home");
    } else {
      navigate("/library");
    }
  };

  // Competition rules are taekwondo only. Never redirect while the sport is still loading.
  if (section === "rules" && rulesAccess === "denied") return <Navigate to="/library" replace />;

  return (
    <div className="min-h-screen bg-background relative">
      <Watermark />
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10 pt-safe">
        <div className="container max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onHeaderBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Icon className={`h-5 w-5 ${COLORS[section || ""] || "text-primary"}`} />
            <span className="text-base font-extrabold text-card-foreground">
              {section === "drills" ? drillsLabel(sportProfile.slug, t, locale) : titleKey ? t(titleKey) : t("library")}
            </span>
          </div>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 py-6 space-y-6">
        {section === "exercise" && <ExerciseLibrary />}
        {section === "running" && <RunningLibrary />}
        {section === "mental" && <MentalLibrary />}
        {section === "testing" && <TestLibrary />}
        {section === "hiit" && <HiitLibrary />}
        {section === "supplement" && <SupplementChecker />}
        {section === "drills" && <DrillLibrary />}
        {section === "rules" && (rulesAccess === "allowed" ? <TaekwondoRules /> : <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>)}

        {section === "nutrition" && nutritionView === "home" && (
          <div className="grid gap-4">
            {nutritionCards.map((c) => (
              <button
                key={c.key}
                onClick={() => setNutritionView(c.key)}
                className="flex items-center gap-4 p-5 rounded-xl border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800/80 hover:border-zinc-700 transition-all cursor-pointer text-left"
              >
                <div className="h-12 w-12 rounded-lg bg-zinc-950/60 border border-zinc-800 flex items-center justify-center shrink-0">
                  <c.icon className={`h-6 w-6 ${c.color}`} />
                </div>
                <div>
                  <div className="font-bold text-zinc-100 text-base">{c.label}</div>
                  <div className="text-sm text-zinc-400">{c.desc}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {section === "nutrition" && nutritionView === "weight" && (
          <WeightModule profile={profile} />
        )}
        {section === "nutrition" && nutritionView === "recipes" && (
          <NutritionLibrary />
        )}
      </main>
      <AppFooter />
    </div>
  );
}
