import { type TrainingDay } from "@/data/exercises";
import { ExerciseCard } from "./ExerciseCard";
import { Shield, Dumbbell, Battery, User } from "lucide-react";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { useLanguage } from "@/i18n/LanguageContext";
import { clubSessionHint, clubSessionName } from "@/lib/sportTerms";

const TYPE_BADGES: Record<string, { labelKey: string; className: string; icon: typeof Shield }> = {
  tkd: { labelKey: "sessionTypeTkd", className: "bg-gradient-energy", icon: Shield },
  gym: { labelKey: "gymSession", className: "bg-gradient-power", icon: Dumbbell },
  selftraining: { labelKey: "sessionTypeSelftraining", className: "bg-self/20 text-self", icon: User },
  recovery: { labelKey: "sessionTypeRecovery", className: "bg-speed/20 text-speed", icon: Battery },
};

export function DayDetail({ day }: { day: TrainingDay }) {
  const badge = TYPE_BADGES[day.type];
  const Icon = badge.icon;
  const { profile: sport } = useMySportProfile();
  const { locale, t } = useLanguage();

  // "tkd" is the legacy key for "a session in the club's own sport".
  const clubSessionLabel = clubSessionName(sport.slug, t, locale);
  const label = day.type === "tkd" ? clubSessionLabel : t(badge.labelKey as any);

  return (
    <div className="rounded-xl border border-border bg-card p-6 shadow-card">
      <div className="flex items-center gap-3 mb-1">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${badge.className}`}>
          <Icon className="h-3 w-3" />
          {label}
        </span>
        <h3 className="text-lg font-bold text-card-foreground">{day.dayOfWeek}</h3>
      </div>
      {day.focus && (
        <p className="text-sm text-muted-foreground mb-6">{day.focus}</p>
      )}

      {day.exercises.length > 0 ? (
        <div className="space-y-3">
          {day.exercises.map((exercise, i) => (
            <ExerciseCard key={exercise.id} exercise={exercise} index={i + 1} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-border/50 bg-muted/30 p-8 text-center">
          <p className="text-muted-foreground text-sm">
            {day.type === "tkd"
              ? clubSessionHint(sport.slug, t, locale)
              : t("dayRestHint")}
          </p>
        </div>
      )}
    </div>
  );
}
