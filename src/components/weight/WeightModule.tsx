import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { useActiveClub } from "@/contexts/ActiveClubContext";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";
import { WeightStatusCard } from "./WeightStatusCard";
import { WeightTrendChart } from "./WeightTrendChart";
import { WeightGoalDialog } from "./WeightGoalDialog";
import { CompetitionWeightCard } from "./CompetitionWeightCard";
import { WeightOnboarding } from "./onboarding/WeightOnboarding";
import { DailyOverview } from "./today/DailyOverview";
import { NutritionPlan } from "@/components/NutritionPlan";
import { useIsMinor } from "@/hooks/useIsMinor";
import { useSportProfile } from "@/hooks/useSportProfile";
import { isHealthConsentError, useHealthConsent } from "@/lib/healthConsent";
import { HealthConsentNotice } from "@/components/HealthConsentNotice";
import {
  dailyCalorieDelta, goalForSport, sportAllowsWeightLoss,
  estimateMaintenanceCalories, milestones, movingAverage, todayISO,
  type WeightGoal, type WeightPoint,
} from "@/lib/weightPlanner";

interface Props {
  /** Athlete whose data is shown. Defaults to the signed-in user. */
  userId?: string;
  profile?: any;
  readOnly?: boolean;
  canEditGoal?: boolean;
  /** Hide the food-logging / nutrition-plan tabs (used in the coach panel). */
  compact?: boolean;
}

export function WeightModule({ userId, profile, readOnly = false, canEditGoal = true, compact = false }: Props) {
  const { t } = useLanguage();
  const { activeClubId } = useActiveClub();
  const [resolvedId, setResolvedId] = useState<string | null>(userId ?? null);
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<WeightPoint[]>([]);
  const [storedGoal, setGoal] = useState<(WeightGoal & { id: string }) | null>(null);
  // The athlete's own club decides the sport (a coach may be viewing from another club).
  const { profile: sportProfile } = useSportProfile(profile?.club_id ?? activeClubId);
  const allowLoss = sportAllowsWeightLoss(sportProfile.slug);
  // Football: a stored weight-loss goal counts as maintenance everywhere below.
  const goal = useMemo(() => goalForSport(storedGoal, sportProfile.slug), [storedGoal, sportProfile.slug]);
  const [competition, setCompetition] = useState<any>(null);
  const [weighIn, setWeighIn] = useState("");
  const [saving, setSaving] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [rerunOnboarding, setRerunOnboarding] = useState(false);
  // Fixed 18-year product-safety limit: no numeric weight/calorie targets.
  const { isMinor, loading: minorLoading } = useIsMinor(resolvedId);
  const consent = useHealthConsent(resolvedId);
  const [consentBlocked, setConsentBlocked] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setViewerId(data.user?.id ?? null)); }, []);
  const noConsent = consent === false || consentBlocked;
  const viewingOther = !!viewerId && !!resolvedId && viewerId !== resolvedId;

  useEffect(() => {
    if (userId) { setResolvedId(userId); return; }
    supabase.auth.getUser().then(({ data }) => setResolvedId(data.user?.id ?? null));
  }, [userId]);

  const load = useCallback(async () => {
    if (!resolvedId) return;
    setLoading(true);
    const [logRes, goalRes, compRes] = await Promise.all([
      supabase.from("weight_logs").select("log_date, weight_kg").eq("user_id", resolvedId).order("log_date", { ascending: true }).limit(400),
      supabase.from("weight_goals").select("*").eq("user_id", resolvedId).eq("is_active", true).order("created_at", { ascending: false }).limit(1),
      supabase.from("competitions").select("id, name, event_date, weight_class_kg").eq("user_id", resolvedId).gte("event_date", todayISO()).order("event_date", { ascending: true }).limit(1),
    ]);
    setLogs((logRes.data ?? []).map((l: any) => ({ log_date: l.log_date, weight_kg: Number(l.weight_kg) })));
    const g = goalRes.data?.[0];
    setGoal(g ? ({ ...g, start_weight_kg: Number(g.start_weight_kg), target_weight_kg: Number(g.target_weight_kg), rate_kg_per_week: Number(g.rate_kg_per_week) } as any) : null);
    setCompetition(compRes.data?.[0] ?? null);
    setLoading(false);
  }, [resolvedId]);

  useEffect(() => { void load(); }, [load]);

  const ma = useMemo(() => movingAverage(logs), [logs]);
  const currentWeight = ma.length ? Number(ma[ma.length - 1].weight_kg) : (profile?.weight_kg ? Number(profile.weight_kg) : null);
  const maintenance = useMemo(
    () => estimateMaintenanceCalories({
      weightKg: currentWeight ?? 65,
      age: profile?.age ?? null,
      sessionsPerWeek: profile?.sessions_per_week ?? null,
      activityLevel: (goal?.activity_level as any) ?? null,
      sex: (goal?.sex as any) ?? null,
    }),
    [profile, currentWeight, goal],
  );
  // custom_calories is the athlete's own daily *intake* target — it already
  // includes any deficit/surplus, so never subtract the goal delta from it.
  const dailyTarget = profile?.custom_calories
    ? Math.max(1200, Number(profile.custom_calories))
    : Math.max(1200, maintenance + (goal ? dailyCalorieDelta(goal) : 0));



  const saveWeighIn = async () => {
    if (!resolvedId) return;
    if (noConsent) { setConsentBlocked(true); return; }
    const w = parseFloat(weighIn.replace(",", "."));
    if (isNaN(w) || w < 20 || w > 250) { toast.error(t("wpInvalidWeight")); return; }
    setSaving(true);
    const clubId = activeClubId ?? profile?.club_id ?? null;
    const { error } = await supabase.from("weight_logs").upsert(
      { user_id: resolvedId, log_date: todayISO(), weight_kg: w, ...(clubId ? { club_id: clubId } : {}) },
      { onConflict: "user_id,log_date" },
    );
    setSaving(false);
    if (error) {
      if (isHealthConsentError(error)) { setConsentBlocked(true); return; }
      toast.error(error.message); return;
    }
    setWeighIn("");
    toast.success(t("wpWeightSaved"));
    void load();
  };

  const saveGoal = async (g: Omit<WeightGoal, "id">) => {
    if (!resolvedId) return;
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    const payload: any = {
      ...g,
      user_id: resolvedId,
      set_by: auth.user?.id ?? null,
      ...((activeClubId ?? profile?.club_id) ? { club_id: activeClubId ?? profile.club_id } : {}),
    };
    const { error } = goal
      ? await supabase.from("weight_goals").update(payload).eq("id", goal.id)
      : await supabase.from("weight_goals").insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setGoalOpen(false);
    setRerunOnboarding(false);
    toast.success(t("wpGoalSaved"));
    void load();
  };

  const deleteGoal = async () => {
    if (!goal) return;
    setSaving(true);
    const { error } = await supabase.from("weight_goals").update({ is_active: false }).eq("id", goal.id);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setGoalOpen(false);
    void load();
  };

  const stones = !isMinor && goal && currentWeight != null ? milestones(goal, currentWeight) : [];
  const setByCoach = !!(goal?.set_by && resolvedId && goal.set_by !== resolvedId);

  if (loading || minorLoading) {
    return <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  }

  // Under 18: weight goals and calorie targets are not offered at all.
  if (isMinor) {
    return (
      <div className="space-y-4">
        {noConsent && <HealthConsentNotice coach={viewingOther} />}
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">{t("minorNumbersHidden")}</p>
        </Card>
        <Tabs defaultValue="today">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="today">{t("wpTabToday")}</TabsTrigger>
            <TabsTrigger value="plan">{t("wpTabPlan")}</TabsTrigger>
          </TabsList>
          <TabsContent value="today" className="mt-4">
            {resolvedId && (
              <DailyOverview
                userId={resolvedId}
                goal={null}
                currentWeight={currentWeight}
                dailyTargetKcal={0}
                readOnly={readOnly}
                weighIn={weighIn}
                onWeighInChange={setWeighIn}
                onWeighInSave={saveWeighIn}
                saving={saving}
                hideNumbers
              />
            )}
          </TabsContent>
          <TabsContent value="plan" className="mt-4">
            <NutritionPlan
              profile={profile}
              readOnly={readOnly}
              userId={resolvedId ?? undefined}
              goal={null}
              dailyTargetKcal={null}
            />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  const showOnboarding = canEditGoal && !readOnly && (rerunOnboarding || !goal);
  if (showOnboarding && !noConsent) {
    return (
      <div className="max-w-md mx-auto py-2">
        <WeightOnboarding
          currentWeight={currentWeight}
          age={profile?.age ?? null}
          saving={saving}
          onCancel={rerunOnboarding ? () => setRerunOnboarding(false) : undefined}
          onComplete={saveGoal}
          allowLoss={allowLoss}
        />
      </div>
    );
  }

  const statusView = (
    <div className="space-y-4">
      <WeightStatusCard
        goal={goal}
        logs={logs}
        maintenanceKcal={maintenance}
        dailyTargetKcal={dailyTarget}
        weighIn={weighIn}
        onWeighInChange={setWeighIn}
        onWeighInSave={saveWeighIn}
        saving={saving}
        canEditGoal={canEditGoal && !readOnly}
        onEditGoal={() => setGoalOpen(true)}
        setByCoach={setByCoach}
      />
      <WeightTrendChart logs={logs} goal={goal} />
      <CompetitionWeightCard competition={competition} logs={logs} age={profile?.age ?? null} />
      {stones.length > 0 && (
        <Card className="p-4 space-y-2">
          <p className="text-sm font-bold">{t("wpMilestones")}</p>
          <div className="flex flex-wrap gap-1.5">
            {stones.map((s) => (
              <span
                key={s.weight}
                className={`text-[11px] px-2 py-1 rounded-full border ${s.reached ? "bg-primary/15 border-primary/40 text-primary" : "border-border text-muted-foreground"}`}
              >
                {s.weight} {t("wpKg")}
              </span>
            ))}
          </div>
        </Card>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {noConsent && <HealthConsentNotice coach={viewingOther} />}
      {compact ? statusView : (
        <Tabs defaultValue="today">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="today">{t("wpTabToday")}</TabsTrigger>
            <TabsTrigger value="status">{t("wpTabStatus")}</TabsTrigger>
            <TabsTrigger value="plan">{t("wpTabPlan")}</TabsTrigger>
          </TabsList>
          <TabsContent value="today" className="mt-4">
            {resolvedId && (
              <DailyOverview
                userId={resolvedId}
                goal={goal}
                currentWeight={currentWeight}
                dailyTargetKcal={dailyTarget}
                readOnly={readOnly}
                weighIn={weighIn}
                onWeighInChange={setWeighIn}
                onWeighInSave={saveWeighIn}
                saving={saving}
              />
            )}
          </TabsContent>
          <TabsContent value="status" className="mt-4">{statusView}</TabsContent>
          <TabsContent value="plan" className="mt-4">
            <NutritionPlan
              profile={profile}
              readOnly={readOnly}
              userId={resolvedId ?? undefined}
              goal={goal}
              dailyTargetKcal={dailyTarget}
              onSetGoals={canEditGoal && !readOnly ? () => setRerunOnboarding(true) : undefined}
            />

          </TabsContent>
        </Tabs>
      )}


      <WeightGoalDialog
        open={goalOpen}
        onOpenChange={setGoalOpen}
        goal={goal}
        currentWeight={currentWeight}
        age={profile?.age ?? null}
        saving={saving}
        onSave={saveGoal}
        onDelete={goal ? deleteGoal : undefined}
        onRerunSetup={canEditGoal && !readOnly ? () => setRerunOnboarding(true) : undefined}
        allowLoss={allowLoss}
      />
    </div>
  );
}

export default WeightModule;
