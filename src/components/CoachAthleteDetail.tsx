import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isDanishCountry } from "@/lib/danishFederation";
import { PhysicalTesting } from "@/components/PhysicalTesting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { useSportProfile } from "@/hooks/useSportProfile";
import { GradePicker } from "@/components/GradePicker";
import { gradeLabelFor, gradeToSave } from "@/lib/sportGrade";
import { DisciplinePicker } from "@/components/DisciplinePicker";
import { disciplineFieldLabel, disciplineToSave, hasDisciplinePicker } from "@/lib/sportDiscipline";
import { AIPlanCard } from "@/components/AIPlanCard";
import { AssistantDisclosure } from "@/components/AssistantDisclosure";
import { StrengthTemplateAssign } from "@/components/coach/StrengthTemplateAssign";
import { strengthTemplateAvailable } from "@/lib/strengthTemplate";
import { RehabPlanCard } from "@/components/RehabPlanCard";
import { WeekSchedulePicker, type DaySchedule } from "@/components/WeekSchedulePicker";
import { Loader2, Plus, Zap, Heart, Save, Calendar, UserCog, Target, CalendarRange, Brain, Activity as ActivityIcon, ListChecks, Pencil, Lock, Scale } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SendReminderDialog } from "@/components/SendReminderDialog";
import { ReminderHistory } from "@/components/ReminderHistory";
import { CoachNotes } from "@/components/coach/CoachNotes";
import { AssignCoachCard } from "@/components/coach/AssignCoachCard";
import { AthleteRecoveryTrend } from "@/components/coach/AthleteRecoveryTrend";
import { CoachAthleteMental } from "@/components/coach/CoachAthleteMental";
import { CoachAthleteReflections } from "@/components/coach/CoachAthleteReflections";
import { PhysicalTestComparison } from "@/components/coach/PhysicalTestComparison";
import { AthleteRunningProgress } from "@/components/coach/AthleteRunningProgress";
import { FormCurveChart } from "@/components/FormCurveChart";
import { useNavigate } from "react-router-dom";
import { Video as VideoIcon } from "lucide-react";
import { WeightModule } from "@/components/weight/WeightModule";
import { CollapsiblePanel } from "@/components/coach/CollapsiblePanel";
import { SetBirthDateDialog } from "@/components/coach/SetBirthDateDialog";
import { weeklyScheduleHintFor } from "@/lib/sportTerms";

/** High-contrast save button — must stand out everywhere in the system. */
const SAVE_BTN = "bg-foreground text-background hover:bg-foreground/90 border-transparent font-semibold";



const COUNTRIES = [
  "Afghanistan","Albania","Algeria","Andorra","Angola","Argentina","Armenia","Australia","Austria","Azerbaijan",
  "Bahrain","Bangladesh","Belarus","Belgium","Bhutan","Bolivia","Bosnia and Herzegovina","Brazil","Brunei","Bulgaria",
  "Cambodia","Cameroon","Canada","Chad","Chile","China","Colombia","Costa Rica","Croatia","Cuba","Cyprus","Czech Republic",
  "Denmark","Dominican Republic","Ecuador","Egypt","El Salvador","Estonia","Ethiopia",
  "Finland","France","Georgia","Germany","Ghana","Greece","Guatemala","Honduras","Hungary",
  "Iceland","India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Jamaica","Japan","Jordan",
  "Kazakhstan","Kenya","Kuwait","Kyrgyzstan","Laos","Latvia","Lebanon","Libya","Lithuania","Luxembourg",
  "Malaysia","Maldives","Mali","Malta","Mexico","Moldova","Monaco","Mongolia","Montenegro","Morocco","Myanmar",
  "Nepal","Netherlands","New Zealand","Nigeria","North Korea","North Macedonia","Norway",
  "Oman","Pakistan","Palestine","Panama","Paraguay","Peru","Philippines","Poland","Portugal",
  "Qatar","Romania","Russia","Rwanda","Saudi Arabia","Senegal","Serbia","Singapore","Slovakia","Slovenia",
  "Somalia","South Africa","South Korea","Spain","Sri Lanka","Sudan","Sweden","Switzerland","Syria",
  "Taiwan","Tajikistan","Tanzania","Thailand","Tunisia","Turkey","Turkmenistan",
  "Uganda","Ukraine","United Arab Emirates","United Kingdom","United States","Uruguay","Uzbekistan",
  "Venezuela","Vietnam","Yemen","Zambia","Zimbabwe"
];

const GOAL_OPTIONS = [
  "Faster kicks",
  "More explosive footwork",
  "Competition prep",
  "Build lean muscle",
  "Injury prevention",
  "Stronger hips",
  "Improve flexibility",
  "General fitness",
  "Improve balance",
  "Better stance transitions",
  "Movement flow",
];

interface AthleteProfile {
  user_id: string;
  display_name: string;
  athlete_code: string | null;
  age: number | null;
  birth_date?: string | null;
  weight_kg: number | null;
  belt_level: string;
  experience_years: number | null;
  goals: string[] | null;
  sessions_per_week: number;
  current_injury: string | null;
  program_weeks: number | null;
  weekly_schedule: any;
  avatar_url: string | null;
  discipline: string;
  country: string | null;
  gal_license: string | null;
  gal_license_expires_at: string | null;
  has_myfightbook: boolean | null;
  myfightbook_expires_at: string | null;
  antidoping_course_date: string | null;
  club_id: string | null;
}

interface AthletePlan {
  id: string;
  name: string;
  plan_data: any;
  is_active: boolean;
  created_at: string;
  user_id: string;
}

interface RehabPlan {
  id: string;
  name: string;
  plan_data: any;
  is_active: boolean;
  created_at: string;
  user_id: string;
  injury_description: string;
}

interface CoachAthleteDetailProps {
  athlete: AthleteProfile;
  plans: AthletePlan[];
  rehabPlans: RehabPlan[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_SCHEDULE: DaySchedule[] = [
  { day: "Monday", type: "tkd" },
  { day: "Tuesday", type: "gym" },
  { day: "Wednesday", type: "tkd" },
  { day: "Thursday", type: "gym" },
  { day: "Friday", type: "tkd" },
  { day: "Saturday", type: "gym" },
  { day: "Sunday", type: "rest" },
];

const EXPERIENCE_LEVELS = ["beginner", "intermediate", "elite"];

export function CoachAthleteDetail({ athlete, plans, rehabPlans, onRefresh }: CoachAthleteDetailProps) {
  const { toast } = useToast();
  const { t, locale } = useLanguage();
  const { profile: sportProfile, loading: sportLoading } = useSportProfile(athlete.club_id ?? null);
  const navigate = useNavigate();
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [editing, setEditing] = useState(false);
  const [generatingRehab, setGeneratingRehab] = useState(false);
  const [rehabDescription, setRehabDescription] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [schedule, setSchedule] = useState<DaySchedule[]>(
    (athlete.weekly_schedule as DaySchedule[]) || DEFAULT_SCHEDULE
  );

  // Profile fields
  const [age, setAge] = useState<string>(athlete.age?.toString() || "");
  const [birthDate, setBirthDate] = useState<string>(athlete.birth_date || "");
  const [beltLevel, setBeltLevel] = useState(athlete.belt_level || "white");
  const [experienceYears, setExperienceYears] = useState<string>(athlete.experience_years?.toString() || "");
  const [weightKg, setWeightKg] = useState<string>(athlete.weight_kg?.toString() || "");
  const [discipline, setDiscipline] = useState<string | null>(athlete.discipline || "sparring");
  const [selectedGoals, setSelectedGoals] = useState<string[]>(athlete.goals || []);
  const [programWeeks, setProgramWeeks] = useState(athlete.program_weeks || 8);
  const [country, setCountry] = useState(athlete.country || "");
  const [galLicense, setGalLicense] = useState(athlete.gal_license || "");
  const [galLicenseExpires, setGalLicenseExpires] = useState(athlete.gal_license_expires_at || "");
  const [hasMyFightBook, setHasMyFightBook] = useState(!!athlete.has_myfightbook);
  const [myFightBookExpires, setMyFightBookExpires] = useState(athlete.myfightbook_expires_at || "");
  const [antidopingDate, setAntidopingDate] = useState(athlete.antidoping_course_date || "");

  const toggleGoal = (goal: string) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const activePlan = plans.find(p => p.is_active);
  const activeRehab = rehabPlans.find(p => p.is_active);

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const disciplineValue = disciplineToSave(sportProfile.slug, discipline, athlete.discipline);
      const updates: Record<string, any> = {
        belt_level: gradeToSave(sportProfile.slug, beltLevel),
        ...(disciplineValue !== undefined ? { discipline: disciplineValue } : {}),
        goals: selectedGoals,
        program_weeks: programWeeks,
        country: country || null,
        gal_license: galLicense.trim() || null,
        gal_license_expires_at: galLicenseExpires || null,
        has_myfightbook: hasMyFightBook,
        myfightbook_expires_at: hasMyFightBook && myFightBookExpires ? myFightBookExpires : null,
        antidoping_course_date: antidopingDate || null,
      };
      if (age) updates.age = Math.min(Math.max(parseInt(age), 5), 99);
      // Age is derived from birth date (saved via SetBirthDateDialog) — no manual age input.

      if (experienceYears) updates.experience_years = Math.min(Math.max(parseInt(experienceYears), 0), 50);
      if (weightKg) updates.weight_kg = Math.min(Math.max(parseFloat(weightKg), 20), 200);

      const { error } = await supabase
        .from("profiles")
        .update(updates as any)
        .eq("user_id", athlete.user_id);
      if (error) throw error;
      toast({ title: t("profileSaved") });
      await onRefresh();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveSchedule = async () => {
    setSavingSchedule(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ weekly_schedule: schedule as any })
        .eq("user_id", athlete.user_id);
      if (error) throw error;
      toast({ title: t("profileSaved") });
      await onRefresh();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setSavingSchedule(false);
    }
  };

  const generatePlan = async () => {
    setGeneratingPlan(true);
    try {
      const profileWithGoals = { ...athlete, weekly_schedule: schedule, goals: selectedGoals, program_weeks: programWeeks };
      const { data, error } = await supabase.functions.invoke("generate-plan", {
        body: { profile: profileWithGoals, language: locale },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      await supabase
        .from("training_plans")
        .update({ is_active: false })
        .eq("user_id", athlete.user_id);

      const athleteClubId = (athlete as any)?.club_id || null;
      const { error: insertError } = await supabase.from("training_plans").insert({
        user_id: athlete.user_id,
        name: data.plan.planName || "Coach Generated Plan",
        plan_data: data.plan,
        is_active: true,
        ...(athleteClubId ? { club_id: athleteClubId } : {}),
      } as any);
      if (insertError) throw insertError;

      toast({ title: t("planGenerated"), description: `${t("planGeneratedDesc")} - ${athlete.display_name}` });
      await onRefresh();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setGeneratingPlan(false);
    }
  };

  const generateRehabPlan = async () => {
    if (!rehabDescription.trim()) {
      toast({ title: t("error"), description: t("describeInjury"), variant: "destructive" });
      return;
    }
    setGeneratingRehab(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-rehab-plan", {
        body: { injury: rehabDescription, profile: athlete, language: locale, athlete_id: athlete.user_id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Deactivate existing rehab plans
      await supabase
        .from("rehab_plans")
        .update({ is_active: false })
        .eq("user_id", athlete.user_id);

      const rehabClubId = (athlete as any)?.club_id || null;
      const { error: insertError } = await supabase.from("rehab_plans").insert({
        user_id: athlete.user_id,
        name: data.plan.rehabPlanName || "Coach Rehab Plan",
        plan_data: data.plan,
        injury_description: rehabDescription,
        is_active: true,
        ...(rehabClubId ? { club_id: rehabClubId } : {}),
      } as any);
      if (insertError) throw insertError;

      toast({ title: t("rehabGenerated") });
      setRehabDescription("");
      await onRefresh();
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setGeneratingRehab(false);
    }
  };

  return (
    <div className="space-y-4 [&_label]:text-foreground [&_.text-muted-foreground]:text-foreground/85">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground">{athlete.display_name}</h3>
        <SendReminderDialog athleteId={athlete.user_id} athleteName={athlete.display_name} />
      </div>

      <AssignCoachCard athleteId={athlete.user_id} onChanged={onRefresh} />

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="w-full grid grid-cols-4 h-auto p-1">
          <TabsTrigger value="profile" className="flex flex-col gap-0.5 py-2 px-1 text-[11px] sm:text-xs sm:flex-row sm:gap-1.5">
            <UserCog className="h-3.5 w-3.5 text-tab-plan" />
            <span className="leading-tight">{t("tabProfilePlan")}</span>
          </TabsTrigger>
          <TabsTrigger value="mental" className="flex flex-col gap-0.5 py-2 px-1 text-[11px] sm:text-xs sm:flex-row sm:gap-1.5">
            <Brain className="h-3.5 w-3.5 text-tab-mental" />
            <span className="leading-tight">{t("tabMental")}</span>
          </TabsTrigger>
          <TabsTrigger value="performance" className="flex flex-col gap-0.5 py-2 px-1 text-[11px] sm:text-xs sm:flex-row sm:gap-1.5">
            <ActivityIcon className="h-3.5 w-3.5 text-tab-progress" />
            <span className="leading-tight">{t("tabPerformance")}</span>
          </TabsTrigger>
          <TabsTrigger value="activity" className="flex flex-col gap-0.5 py-2 px-1 text-[11px] sm:text-xs sm:flex-row sm:gap-1.5">
            <ListChecks className="h-3.5 w-3.5 text-speed" />
            <span className="leading-tight">{t("tabActivity")}</span>
          </TabsTrigger>
        </TabsList>


        <TabsContent value="profile" className="space-y-4 mt-3">
          {/* Lock / Edit toggle */}
          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2">
            <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
              {editing ? (
                <><Pencil className="h-3.5 w-3.5 text-primary" /> {t("editAction")}</>
              ) : (
                <><Lock className="h-3.5 w-3.5 text-primary" /> {t("readOnly")}</>
              )}
            </span>
            <Button
              size="sm"
              variant={editing ? "default" : "outline"}
              onClick={() => setEditing((v) => !v)}
              aria-label={editing ? t("lockAction") : t("editAction")}
              title={editing ? t("lockAction") : t("editAction")}
              className={editing ? undefined : "text-primary border-primary/50 hover:text-primary"}
            >
              {editing ? <Lock className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
            </Button>
          </div>

          <fieldset disabled={!editing} className="space-y-4 group">
          {/* Athlete Profile */}
          <CollapsiblePanel
            title={t("athleteProfile")}
            icon={UserCog}
            iconClass="text-tab-plan"
            className="group-disabled:opacity-70"
            action={
              <Button size="sm" onClick={saveProfile} disabled={!editing || savingProfile} className={SAVE_BTN}>
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-1" /> {t("save")}</>}
              </Button>
            }
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <Label className="text-xs">
                  {t("birthDate")}
                  {age ? <span className="text-muted-foreground ml-1">({age} {t("age").toLowerCase()})</span> : null}
                </Label>

                <SetBirthDateDialog
                  athleteId={athlete.user_id}
                  athleteName={athlete.display_name}
                  clubId={athlete.club_id}
                  currentBirthDate={birthDate || null}
                  onSaved={(iso, newAge) => {
                    setBirthDate(iso);
                    setAge(String(newAge));
                  }}
                  trigger={
                    <Button variant="outline" size="sm" className="h-9 w-full justify-start font-normal">
                      <Calendar className="h-3.5 w-3.5 mr-1.5 shrink-0" />
                      {birthDate
                        ? new Intl.DateTimeFormat(locale).format(new Date(`${birthDate}T00:00:00`))
                        : t("coachSetBirthDate")}
                    </Button>
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("weightKg")}</Label>
                <Input
                  type="number"
                  min={20}
                  max={200}
                  step={0.1}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="—"
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{gradeLabelFor(sportProfile.slug, t, locale)}</Label>
                <GradePicker
                  profile={sportProfile}
                  value={beltLevel}
                  onChange={setBeltLevel}
                  disabled={!editing}
                  className="h-9"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("yearsOfExperience")}</Label>
                <Input
                  type="number"
                  min={0}
                  max={50}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder="—"
                  className="h-9"
                />
              </div>
            </div>
            <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
              <div>
                <Label className="text-sm font-semibold">{t("licenses") || "Licenses"}</Label>
                <p className="text-xs text-muted-foreground">{t("licensesHint") || "Optional — for competition eligibility"}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{t("galLicense") || "GAL license"}</Label>
                  <Input
                    value={galLicense}
                    onChange={(e) => setGalLicense(e.target.value)}
                    placeholder="—"
                    maxLength={50}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t("expiresAt") || "Expires"}</Label>
                  <Input
                    type="date"
                    value={galLicenseExpires}
                    onChange={(e) => setGalLicenseExpires(e.target.value)}
                    className="h-9"
                  />
                </div>
              </div>
              {country === "Denmark" && (
                <div className="space-y-2 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="coach_has_mfb"
                      checked={hasMyFightBook}
                      onCheckedChange={(c) => setHasMyFightBook(!!c)}
                      disabled={!editing}
                    />
                    <Label htmlFor="coach_has_mfb" className="text-sm font-normal cursor-pointer">
                      {t("hasMyFightBook") || "MyFightBook"}
                    </Label>
                  </div>
                  {hasMyFightBook && (
                    <div className="space-y-1">
                      <Label className="text-xs">{t("expiresAt") || "Expires"}</Label>
                      <Input
                        type="date"
                        value={myFightBookExpires}
                        onChange={(e) => setMyFightBookExpires(e.target.value)}
                        className="h-9"
                      />
                    </div>
                  )}
                </div>
              )}
              {isDanishCountry(country) && (
                <div className="space-y-1 pt-2 border-t border-border/60">
                  <Label className="text-xs">{t("antidopingCourseDate") || "Antidoping-kursus — dato for gennemførsel"}</Label>
                  <Input
                    type="date"
                    value={antidopingDate}
                    onChange={(e) => setAntidopingDate(e.target.value)}
                    disabled={!editing}
                    className="h-9"
                  />
                </div>
              )}
            </div>
            {hasDisciplinePicker(sportProfile.slug) && (
              <div className="space-y-1">
                <Label className="text-xs">{disciplineFieldLabel(sportProfile.slug, t)}</Label>
                <DisciplinePicker
                  sport={sportProfile.slug}
                  value={discipline}
                  onChange={setDiscipline}
                  disabled={!editing}
                  className="h-9"
                  ariaLabel={disciplineFieldLabel(sportProfile.slug, t)}
                />
              </div>
            )}
            <div className="space-y-1">
              <Label className="text-xs">{t("country")}</Label>
              <Select value={country} onValueChange={setCountry} disabled={!editing}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder={t("chooseCountry")} />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CollapsiblePanel>

          {/* Weekly Schedule */}
          <CollapsiblePanel
            title={t("weeklySchedule")}
            icon={Calendar}
            iconClass="text-tab-plan"
            className="group-disabled:opacity-70"
            action={
              <Button size="sm" onClick={saveSchedule} disabled={!editing || savingSchedule} className={SAVE_BTN}>
                {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-1" /> {t("save")}</>}
              </Button>
            }
          >
            <p className="text-xs text-muted-foreground">{weeklyScheduleHintFor(sportProfile.slug, t)}</p>
            <WeekSchedulePicker schedule={schedule} onChange={setSchedule} sportSlug={sportProfile.slug} />
          </CollapsiblePanel>

          {/* Training Goals & Plan */}
          <CollapsiblePanel
            title={t("trainingGoals")}
            icon={Target}
            iconClass="text-tab-nutrition"
            className="group-disabled:opacity-70"
          >
            <p className="text-xs text-muted-foreground">{t("selectAllThatApply")}</p>
            <div className="flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => toggleGoal(goal)}
                  disabled={!editing}
                  data-active={selectedGoals.includes(goal)}
                  className="rounded-full px-3 py-1.5 text-xs font-medium border border-border transition-colors cursor-pointer
                    data-[active=true]:bg-primary data-[active=true]:text-primary-foreground
                    data-[active=false]:text-foreground hover:text-foreground
                    disabled:cursor-not-allowed"
                >
                  {t(goal)}
                </button>
              ))}
            </div>
          </CollapsiblePanel>

          {/* Program Length */}
          <CollapsiblePanel
            title={t("programLength")}
            icon={Calendar}
            iconClass="text-tab-plan"
            className="group-disabled:opacity-70"
          >
            <div className="flex items-center gap-4">
              <Slider
                value={[programWeeks]}
                onValueChange={([v]) => setProgramWeeks(v)}
                min={4}
                max={12}
                step={1}
                disabled={!editing}
                className="flex-1"
              />
              <span className="text-sm font-bold text-foreground min-w-[60px] text-right">{programWeeks} {t("weeks")}</span>
            </div>
          </CollapsiblePanel>
          </fieldset>

          {/* Training Plan */}
          <CollapsiblePanel title={t("plan")} icon={Zap} iconClass="text-primary">
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <span className="text-xs text-muted-foreground">
                {t("generatingFor")} <span className="font-semibold text-foreground">{athlete.display_name}</span>
              </span>
              <Button onClick={generatePlan} disabled={generatingPlan} size="sm">
                {generatingPlan ? (
                  <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> {t("generating")}</>
                ) : (
                  <><Plus className="h-4 w-4 mr-1" /> {t("generatePlan")}</>
                )}
              </Button>
            </div>
            {!sportLoading && strengthTemplateAvailable(sportProfile.slug) && <StrengthTemplateAssign
              athleteUserId={athlete.user_id}
              clubId={(athlete as any)?.club_id || null}
              athleteName={athlete.display_name}
              onAssigned={onRefresh}
            />}
            {activePlan ? (
              <div className="space-y-2">
                <AssistantDisclosure />
                <AIPlanCard plan={activePlan} coachMode athleteUserId={athlete.user_id} />
              </div>
            ) : (
              <div className="text-center py-6">
                <Zap className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">{t("noTrainingPlanYet")}</p>
              </div>
            )}
          </CollapsiblePanel>

          {/* Rehab Plan */}
          <CollapsiblePanel title={t("injuryRehabPlan")} icon={Heart} iconClass="text-tab-rehab">
            <p className="text-xs text-muted-foreground">{t("rehabDescription")}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                value={rehabDescription}
                onChange={(e) => setRehabDescription(e.target.value)}
                placeholder={t("rehabPlaceholder")}
                className="flex-1"
              />
              <Button
                variant="default"
                onClick={generateRehabPlan}
                disabled={generatingRehab || !rehabDescription.trim()}
                size="sm"
                className="w-full sm:w-auto"
              >
                {generatingRehab ? (
                  <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> {t("generating")}</>
                ) : (
                  <><Plus className="h-4 w-4 mr-1" /> {t("generateRehabPlan")}</>
                )}
              </Button>
            </div>
            {activeRehab && (
              <div className="space-y-2">
                <AssistantDisclosure />
                <RehabPlanCard plan={activeRehab.plan_data} onDelete={async () => {
                  await supabase.from("rehab_plans").delete().eq("id", activeRehab.id);
                  onRefresh();
                }} />
              </div>
            )}
          </CollapsiblePanel>

          <CollapsiblePanel title={t("wpTitle")} icon={Scale} iconClass="text-emerald-500">
            <WeightModule userId={athlete.user_id} profile={athlete} compact canEditGoal readOnly={false} />
          </CollapsiblePanel>
        </TabsContent>


        <TabsContent value="mental" className="space-y-4 mt-3">
          <CollapsiblePanel title={t("tabMental")} icon={Brain} iconClass="text-tab-mental">
            <CoachAthleteMental athleteId={athlete.user_id} />
          </CollapsiblePanel>
          <CollapsiblePanel title={t("competitionReflections") || t("tabMental")} icon={Brain} iconClass="text-tab-mental">
            <CoachAthleteReflections athleteId={athlete.user_id} athleteName={athlete.display_name} />
          </CollapsiblePanel>
        </TabsContent>


        <TabsContent value="performance" className="space-y-4 mt-3">
          <AthleteRunningProgress athleteId={athlete.user_id} />
          <FormCurveChart userId={athlete.user_id} />
          <PhysicalTestComparison athleteId={athlete.user_id} />
          <PhysicalTesting mode="coach" athleteId={athlete.user_id} athleteName={athlete.display_name} />
        </TabsContent>

        <TabsContent value="activity" className="space-y-4 mt-3">
          <AthleteRecoveryTrend athleteId={athlete.user_id} />
          {sportProfile.hasMatchAnalysis && (
          <button
            onClick={() => navigate(`/match-analysis/${athlete.user_id}`)}
            className="w-full rounded-xl border border-border bg-card hover:bg-accent/30 transition-colors p-4 sm:p-5 shadow-card text-left flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15">
              <VideoIcon className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground">{t("matchAnalysisTitle")}</div>
              <div className="text-xs text-muted-foreground truncate">{t("matchAnalysisMetaDesc")}</div>
            </div>
          </button>
          )}

          <button
            onClick={() => navigate(`/season?athlete=${athlete.user_id}`)}
            className="w-full rounded-xl border border-border bg-card hover:bg-accent/30 transition-colors p-4 sm:p-5 shadow-card text-left flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15">
              <CalendarRange className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground">{t("seasonPlannerTitle")}</div>
              <div className="text-xs text-muted-foreground truncate">{t("hubSeasonDesc")}</div>
            </div>
          </button>

          <CoachNotes athleteId={athlete.user_id} />
          <ReminderHistory athleteId={athlete.user_id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
