import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, CalendarPlus, Check, Loader2, Plus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser } from "@/lib/authSession";
import { useLanguage } from "@/i18n/LanguageContext";
import { useCoachMode } from "@/contexts/CoachModeContext";
import { useRole } from "@/contexts/RoleContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Exercise } from "@/data/exercises";
import {
  BUILD_DAYS, MAX_REPS_LENGTH, MAX_SETS, buildDayLabel, canBuildDay, capitalize, cleanReps, cleanSets,
  countExistingExercises, parseBuildDay, saveDayExercises, type BuildDay, type DayItem,
} from "@/lib/libraryDayBuilder";

const QUERY_KEY = ["library-day-builder"];

/** State for building a training day from the library; athletes and coaches get it for their own plan. */
export function useDayBuilder() {
  const { t, locale } = useLanguage();
  const { toast } = useToast();
  const { isCoachMode, isCoachRoute } = useCoachMode();
  const { hasCoachRole } = useRole();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<DayItem[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);

  const { data } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return null;
      const [profile, plan] = await Promise.all([
        supabase.from("profiles").select("is_parent").eq("user_id", user.id).maybeSingle(),
        supabase.from("training_plans").select("id, plan_data").eq("user_id", user.id).eq("is_active", true)
          .order("created_at", { ascending: false }).limit(1),
      ]);
      if (profile.error) throw profile.error;
      if (plan.error) throw plan.error;
      return { userId: user.id, isParent: Boolean(profile.data?.is_parent), planData: plan.data?.[0]?.plan_data ?? null };
    },
  });

  const enabled = canBuildDay(data);
  // A coach is told the day lands in their own programme, not in an athlete's.
  const coachView = (isCoachMode || isCoachRoute) && hasCoachRole;
  const day = enabled ? parseBuildDay(params.get("day")) : null;

  const setDay = useCallback((next: BuildDay | null) => {
    setParams((prev) => {
      const copy = new URLSearchParams(prev);
      if (next) copy.set("day", next); else copy.delete("day");
      return copy;
    }, { replace: true });
  }, [setParams]);

  const has = (id: string) => items.some((item) => item.id === id);
  const toggle = (exercise: Exercise) => setItems((prev) => prev.some((item) => item.id === exercise.id)
    ? prev.filter((item) => item.id !== exercise.id)
    : [...prev, {
        id: exercise.id, name: exercise.name, category: exercise.category, muscleGroups: exercise.muscleGroups,
        sets: cleanSets(exercise.sets), reps: exercise.reps, tempo: exercise.tempo, rest: exercise.rest,
        notes: exercise.notes, whyItMatters: exercise.whyItMatters, alternatives: exercise.alternatives,
      }]);
  const update = (id: string, patch: Partial<Pick<DayItem, "sets" | "reps">>) =>
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  const remove = (id: string) => setItems((prev) => prev.filter((item) => item.id !== id));
  const move = (id: string, step: -1 | 1) => setItems((prev) => {
    const from = prev.findIndex((item) => item.id === id);
    const to = from + step;
    if (from === -1 || to < 0 || to >= prev.length) return prev;
    const copy = [...prev];
    [copy[from], copy[to]] = [copy[to], copy[from]];
    return copy;
  });

  const dayLong = day ? buildDayLabel(day, locale) : "";
  const save = useMutation({
    mutationFn: async () => {
      if (!data?.userId || !day || items.length === 0) throw new Error("Nothing to save");
      await saveDayExercises({
        userId: data.userId, day, items, strengthLabel: t("sessionTypeStrength"), planName: t("libDayPlanName"),
      });
      return items.length;
    },
    onSuccess: async (count) => {
      setItems([]);
      setReviewOpen(false);
      toast({ title: t("libDaySaved").replace("{day}", dayLong).replace("{n}", String(count)) });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: () => toast({ title: t("libDaySaveFailed"), variant: "destructive" }),
  });

  return {
    enabled, coachView, day, setDay, dayLong, items, has, toggle, update, remove, move,
    existing: day ? countExistingExercises(data?.planData, day) : 0,
    reviewOpen, setReviewOpen, save: () => save.mutate(), saving: save.isPending,
  };
}

export type DayBuilder = ReturnType<typeof useDayBuilder>;

/** Day chooser shown above the exercise list. */
export function DayBuilderPanel({ builder }: { builder: DayBuilder }) {
  const { t, locale } = useLanguage();
  const { day, setDay, dayLong, existing, coachView } = builder;
  return (
    <section aria-labelledby="day-builder-title" className="space-y-3 rounded-xl border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <CalendarPlus aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
        <h2 id="day-builder-title" className="text-sm font-bold text-card-foreground">{t("libDayBuildTitle")}</h2>
      </div>
      <div role="group" aria-labelledby="day-builder-title" className="grid grid-cols-7 gap-1">
        {BUILD_DAYS.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={day === d}
            aria-label={capitalize(buildDayLabel(d, locale))}
            title={capitalize(buildDayLabel(d, locale))}
            onClick={() => setDay(day === d ? null : d)}
            className={cn(
              "h-11 min-w-0 truncate rounded-lg border px-0.5 text-[11px] font-semibold transition-colors",
              day === d
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {capitalize(buildDayLabel(d, locale, "short")).replace(/\.$/, "")}
          </button>
        ))}
      </div>
      {day ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p role="status" className="text-xs text-muted-foreground">
            {t("libDayExisting").replace("{day}", dayLong).replace("{n}", String(existing))}
          </p>
          <Link to="/dashboard?tab=plan" className="text-xs font-semibold text-primary underline-offset-2 hover:underline">
            {t("libDayOpenPlan")}
          </Link>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">{t("libDayBuildHint")}</p>
      )}
      {coachView && <p className="text-xs font-medium text-foreground">{t("libDayCoachNote")}</p>}
    </section>
  );
}

/** "Add to Tuesday" button under an exercise card; a second tap takes the exercise out again. */
export function DayBuilderAddButton({ builder, exercise }: { builder: DayBuilder; exercise: Exercise }) {
  const { t } = useLanguage();
  if (!builder.day) return null;
  const added = builder.has(exercise.id);
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={added}
      onClick={() => builder.toggle(exercise)}
      className={cn("mt-1 h-11 w-full gap-2 text-sm", added && "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary")}
    >
      {added ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4" />}
      {added ? t("libDayAdded") : t("libDayAdd").replace("{day}", builder.dayLong)}
    </Button>
  );
}

/** Floating summary above the bottom menu, plus the review sheet with sets, reps and order. */
export function DayBuilderBar({ builder }: { builder: DayBuilder }) {
  const { t, locale } = useLanguage();
  const { day, dayLong, items, reviewOpen, setReviewOpen, saving } = builder;
  if (!day || items.length === 0) return null;
  const dir = locale === "ar" ? "rtl" : "ltr";
  return (
    <>
      {/* Keeps the last cards clear of the floating bar. */}
      <div aria-hidden="true" className="h-20" />
      <div
        // Physical edges are set inline: the global RTL rules turn left-0/right-0 into auto.
        style={{ left: 0, right: 0, bottom: "calc(4.5rem + env(safe-area-inset-bottom, 0px))" }}
        className="pointer-events-none fixed z-20 px-4"
      >
        <div className="pointer-events-auto mx-auto flex max-w-4xl items-center gap-3 rounded-xl border border-border bg-card p-2 ps-4 shadow-lg">
          <p role="status" className="min-w-0 flex-1 truncate text-sm font-semibold text-card-foreground">
            {t("libDaySelected").replace("{day}", capitalize(dayLong)).replace("{n}", String(items.length))}
          </p>
          <Button type="button" className="h-11 shrink-0" onClick={() => setReviewOpen(true)}>
            {t("libDayReview")}
          </Button>
        </div>
      </div>

      <Sheet open={reviewOpen} onOpenChange={setReviewOpen}>
        <SheetContent side="bottom" hideClose dir={dir} className="flex max-h-[85vh] flex-col gap-3 pb-safe">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1 text-start">
              <SheetTitle>{capitalize(dayLong)}</SheetTitle>
              <SheetDescription>{t("libDayAppendNote")}</SheetDescription>
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => setReviewOpen(false)} aria-label={t("close")} title={t("close")}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto">
            {items.map((item, index) => (
              <li key={item.id} className="space-y-2 rounded-lg border border-border bg-secondary/30 p-3">
                <p className="break-words text-sm font-semibold text-foreground">{index + 1}. {item.name}</p>
                <div className="flex items-end gap-2">
                  <label className="w-16 shrink-0 space-y-1 text-[11px] font-semibold text-muted-foreground">
                    <span>{t("libDaySets")}</span>
                    <Input
                      type="number" inputMode="numeric" min={1} max={MAX_SETS} value={item.sets}
                      onChange={(e) => builder.update(item.id, { sets: e.target.value === "" ? ("" as unknown as number) : Number(e.target.value) })}
                      onBlur={() => builder.update(item.id, { sets: cleanSets(item.sets) })}
                      className="h-11 text-base"
                    />
                  </label>
                  <label className="min-w-0 flex-1 space-y-1 text-[11px] font-semibold text-muted-foreground">
                    <span>{t("libDayReps")}</span>
                    <Input
                      dir="auto" value={item.reps} maxLength={MAX_REPS_LENGTH}
                      onChange={(e) => builder.update(item.id, { reps: e.target.value })}
                      onBlur={() => builder.update(item.id, { reps: cleanReps(item.reps, "10") })}
                      className="h-11 text-base"
                    />
                  </label>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-9 shrink-0" disabled={index === 0} onClick={() => builder.move(item.id, -1)} aria-label={`${t("libDayMoveUp")}: ${item.name}`} title={t("libDayMoveUp")}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-9 shrink-0" disabled={index === items.length - 1} onClick={() => builder.move(item.id, 1)} aria-label={`${t("libDayMoveDown")}: ${item.name}`} title={t("libDayMoveDown")}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-9 shrink-0 text-destructive hover:text-destructive" onClick={() => builder.remove(item.id)} aria-label={`${t("remove")}: ${item.name}`} title={t("remove")}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>

          <Button type="button" className="h-11 w-full gap-2" disabled={saving} onClick={builder.save}>
            {saving && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {t("libDaySave").replace("{day}", dayLong)}
          </Button>
        </SheetContent>
      </Sheet>
    </>
  );
}
