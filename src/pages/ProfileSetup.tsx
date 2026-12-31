import { useEffect, useMemo, useRef, useState } from "react";
import { useAvatarUrl } from "@/hooks/useAvatarUrl";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Zap, Camera, Loader2, Home } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { WeekSchedulePicker, type DaySchedule } from "@/components/WeekSchedulePicker";
import { useLanguage } from "@/i18n/LanguageContext";
import type { Locale } from "@/i18n/translations";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AccountDangerZone } from "@/components/AccountDangerZone";
import { ParentInviteSection } from "@/components/ParentInviteSection";
import { MyTrainingStatusCard } from "@/components/TrainingStatusCard";
import { PasskeySettings } from "@/components/PasskeySettings";
import { PublicProfileSettings } from "@/components/profile/PublicProfileSettings";
import { Switch } from "@/components/ui/switch";
import { isPushSupported, getCurrentSubscriptionStatus, subscribeToPush, unsubscribeFromPush } from "@/lib/pushNotifications";
import { useSportProfile } from "@/hooks/useSportProfile";
import { GradePickerNative } from "@/components/GradePicker";
import { gradeLabelFor, gradeToSave } from "@/lib/sportGrade";
import { cn } from "@/lib/utils";



import { COUNTRIES } from "@/data/countries";
import { PHONE_CODES } from "@/data/phoneCodes";
import { startDateLabel, disciplineHintFor } from "@/lib/sportTerms";
import { DisciplinePicker } from "@/components/DisciplinePicker";
import { disciplineAllowsUnset, disciplineFieldLabel, disciplineToSave, hasDisciplinePicker } from "@/lib/sportDiscipline";
import { weeklyScheduleHintFor } from "@/lib/sportTerms";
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

const DEFAULT_SCHEDULE: DaySchedule[] = [
  { day: "Monday", type: "tkd" },
  { day: "Tuesday", type: "gym" },
  { day: "Wednesday", type: "tkd" },
  { day: "Thursday", type: "gym" },
  { day: "Friday", type: "tkd" },
  { day: "Saturday", type: "gym" },
  { day: "Sunday", type: "rest" },
];

interface ClubOption {
  id: string;
  name: string;
}

export default function ProfileSetup() {
  const [step, setStep] = useState(1);
  const [age, setAge] = useState("");

  const [weight, setWeight] = useState("");
  const [belt, setBelt] = useState("white");
  const [experience, setExperience] = useState("");
  const [discipline, setDiscipline] = useState<string | null>("sparring");
  const [storedDiscipline, setStoredDiscipline] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [schedule, setSchedule] = useState<DaySchedule[]>(DEFAULT_SCHEDULE);
  const [programWeeks, setProgramWeeks] = useState(8);
  const [currentInjury, setCurrentInjury] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [savedAvatarUrl, setSavedAvatarUrl] = useState<string | null>(null);
  const avatarDisplayUrl = useAvatarUrl(avatarUrl);
  const [clubs, setClubs] = useState<ClubOption[]>([]);
  const [clubId, setClubId] = useState("");
  const [country, setCountry] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState("+45");
  const [customCalories, setCustomCalories] = useState("");
  const [defaultLocale, setDefaultLocale] = useState<Locale | "">("");
  const [galLicense, setGalLicense] = useState("");
  const [galLicenseExpires, setGalLicenseExpires] = useState("");
  const [hasMyFightBook, setHasMyFightBook] = useState(false);
  const [myFightBookExpires, setMyFightBookExpires] = useState("");
  const [tkdStartDate, setTkdStartDate] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, locale, setLocale } = useLanguage();
  const { profile: sportProfile } = useSportProfile(clubId || null);

  const isBirthdayToday = useMemo(() => {
    if (!birthDate) return false;
    const today = new Date();
    const bd = new Date(birthDate);
    return bd.getDate() === today.getDate() && bd.getMonth() === today.getMonth();
  }, [birthDate]);

  const derivedAge = useMemo(() => {
    if (!birthDate) return age;
    const today = new Date();
    const bd = new Date(birthDate);
    let a = today.getFullYear() - bd.getFullYear();
    const m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) a--;
    return a > 0 ? String(a) : "";
  }, [birthDate, age]);

  const derivedExperience = useMemo(() => {
    if (!tkdStartDate) return experience;
    const start = new Date(tkdStartDate);
    const today = new Date();
    const years = today.getFullYear() - start.getFullYear();
    const m = today.getMonth() - start.getMonth();
    const adj = m < 0 || (m === 0 && today.getDate() < start.getDate()) ? 1 : 0;
    const y = Math.max(0, years - adj);
    return y > 0 ? String(y) : "0";
  }, [tkdStartDate, experience]);

  useEffect(() => {
    const loadProfileSetupData = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          navigate("/auth");
          return;
        }

        const [clubsRes, profileRes] = await Promise.all([
          supabase.from("clubs" as any).select("id, name").is("deleted_at", null).order("name"),
          supabase
            .from("profiles")
            .select("age, weight_kg, belt_level, experience_years, discipline, goals, weekly_schedule, program_weeks, current_injury, avatar_url, club_id, country, custom_calories, default_locale, gal_license, gal_license_expires_at, has_myfightbook, myfightbook_expires_at, sport_start_date, birth_date, is_parent, phone, phone_country_code")
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);

        if (clubsRes.error) throw clubsRes.error;
        if (profileRes.error) throw profileRes.error;

        setClubs((clubsRes.data ?? []) as unknown as ClubOption[]);

        const profileData = profileRes.data as any;
        if (profileData?.is_parent === true) {
          navigate("/parent-dashboard");
          return;
        }
        if (profileData) {
          setAge(profileData.age?.toString() || "");
          setWeight(profileData.weight_kg?.toString() || "");
          setBelt(profileData.belt_level || "white");
          setExperience(profileData.experience_years?.toString() || "");
          setDiscipline(profileData.discipline || "sparring");
          setStoredDiscipline(profileData.discipline || null);
          setGoals(profileData.goals || []);
          setSchedule((profileData.weekly_schedule as DaySchedule[]) || DEFAULT_SCHEDULE);
          setProgramWeeks(profileData.program_weeks || 8);
          setCurrentInjury(profileData.current_injury || "");
          setAvatarUrl(profileData.avatar_url || null);
          setSavedAvatarUrl(profileData.avatar_url || null);
          setClubId(profileData.club_id || "");
          setCountry(profileData.country || "");
          setPhone((profileData as any).phone || "");
          setPhoneCountryCode((profileData as any).phone_country_code || "+45");
          setCustomCalories(profileData.custom_calories?.toString() || "");
          setDefaultLocale((profileData.default_locale as Locale) || "");
          setGalLicense(profileData.gal_license || "");
          setGalLicenseExpires(profileData.gal_license_expires_at || "");
          setHasMyFightBook(!!profileData.has_myfightbook);
          setMyFightBookExpires(profileData.myfightbook_expires_at || "");
          setTkdStartDate(profileData.sport_start_date || "");
          setBirthDate(profileData.birth_date || "");
          
        }
      } catch (err: any) {
        toast({ title: t("error"), description: err.message, variant: "destructive" });
      } finally {
        setInitialLoading(false);
      }
    };

    loadProfileSetupData();

    setPushSupported(isPushSupported());
    if (isPushSupported()) {
      getCurrentSubscriptionStatus().then(setPushEnabled);
    }
  }, [navigate, t, toast]);

  const handlePushToggle = async (enabled: boolean) => {
    if (enabled) {
      const ok = await subscribeToPush();
      setPushEnabled(ok);
      if (!ok) toast({ title: t("pushDenied"), variant: "destructive" });
      else toast({ title: t("pushEnabled") });
    } else {
      await unsubscribeFromPush();
      setPushEnabled(false);
      toast({ title: t("pushDisabled") });
    }
  };


  const toggleGoal = (goal: string) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const tkdCount = schedule.filter((s) => s.type === "tkd").length;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    if (!original) return;

    if (!original.type.startsWith("image/") && !/\.(heic|heif)$/i.test(original.name)) {
      toast({ title: t("selectImageFile"), variant: "destructive" });
      return;
    }

    setUploading(true);

    let file: File = original;
    let ext = (original.name.split(".").pop() || "").toLowerCase();
    // Normalize common variants
    if (ext === "jpeg" || ext === "jpe") ext = "jpg";

    // Auto-convert HEIC/HEIF → JPEG in-browser
    const isHeic =
      ext === "heic" ||
      ext === "heif" ||
      original.type === "image/heic" ||
      original.type === "image/heif";

    if (isHeic) {
      try {
        const heic2any = (await import("heic2any")).default;
        const converted = await heic2any({
          blob: original,
          toType: "image/jpeg",
          quality: 0.85,
        });
        const blob = Array.isArray(converted) ? converted[0] : converted;
        file = new File([blob], original.name.replace(/\.(heic|heif)$/i, ".jpg"), {
          type: "image/jpeg",
        });
        ext = "jpg";
      } catch (err: any) {
        console.error("[avatar] HEIC conversion failed", { name: original.name, type: original.type, size: original.size, err });
        toast({
          title: t("uploadFailed"),
          description: "Could not convert HEIC photo. Please use a JPG or PNG instead.",
          variant: "destructive",
          duration: 10000,
        });
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
    } else if (!ext) {
      ext = original.type === "image/png" ? "png" : "jpg";
    }

    // Allowlist: only formats browsers can reliably display
    const ALLOWED_EXT = ["jpg", "png", "webp", "gif"];
    if (!ALLOWED_EXT.includes(ext)) {
      toast({
        title: t("uploadFailed"),
        description: `Unsupported image format (.${ext}). Please use JPG, PNG, WEBP or GIF.`,
        variant: "destructive",
        duration: 10000,
      });
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Size guard (10 MB) — checked after conversion
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: t("uploadFailed"),
        description: "Image too large (max 10 MB).",
        variant: "destructive",
        duration: 10000,
      });
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const filePath = `${user.id}/avatar.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, { upsert: true, contentType: file.type || undefined });

      if (uploadError) {
        console.error("[avatar] storage upload failed", {
          message: uploadError.message,
          name: file.name,
          type: file.type,
          size: file.size,
        });
        throw uploadError;
      }

      // Local state only — persisted to DB via update-my-profile on form submit
      setAvatarUrl(filePath + "?t=" + Date.now());
      toast({ title: t("photoUploaded") });
    } catch (err: any) {
      toast({
        title: t("uploadFailed"),
        description: err?.message || "Unknown error",
        variant: "destructive",
        duration: 10000,
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Prevent saving while the avatar is still uploading — otherwise the
    // profile would be saved with the old/null avatar_url and the picture
    // is silently lost after navigation.
    if (uploading) {
      toast({
        title: t("uploadFailed"),
        description: "Vent til profilbilledet er færdig-uploadet før du gemmer.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      await supabase.auth.getSession();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      // Strip cache-busting suffix before persisting
      const cleanAvatarUrl = avatarUrl ? avatarUrl.split("?")[0] : null;

      const disciplineValue = disciplineToSave(sportProfile.slug, discipline, storedDiscipline);
      const payload = {
        age: derivedAge ? parseInt(derivedAge) : null,
        weight_kg: weight ? parseFloat(weight) : null,
        belt_level: gradeToSave(sportProfile.slug, belt),
        experience_years: derivedExperience ? parseInt(derivedExperience) : null,
        sessions_per_week: tkdCount,
        goals,
        weekly_schedule: schedule,
        program_weeks: programWeeks,
        current_injury: currentInjury || null,
        ...(disciplineValue !== undefined ? { discipline: disciplineValue } : {}),
        // club_id is managed via invite code flow (apply_invite_to_my_profile), not editable here
        country: country || null,
        phone: phone.trim() || null,
        phone_country_code: phoneCountryCode || "+45",
        custom_calories: customCalories ? parseInt(customCalories) : null,
        default_locale: defaultLocale || null,
        gal_license: galLicense.trim() || null,
        gal_license_expires_at: galLicenseExpires || null,
        has_myfightbook: hasMyFightBook,
        myfightbook_expires_at: hasMyFightBook && myFightBookExpires ? myFightBookExpires : null,
        sport_start_date: tkdStartDate || null,
        birth_date: birthDate || null,
        avatar_url: cleanAvatarUrl,
      };

      const { data, error } = await supabase.functions.invoke("update-my-profile", {
        body: payload,
      });

      if (error) throw error;

      if (!data?.success) {
        console.error("Profile update function returned unexpected response", { userId: user.id, data });
        toast({ title: t("error"), description: t("profileSaveFailedSession"), variant: "destructive" });
        return;
      }

      // Verificér at avatar_url faktisk blev persisteret på profilen,
      // så vi aldrig viser "Profil gemt" mens billedet er faldet på gulvet.
      if (cleanAvatarUrl) {
        const { data: verify } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("user_id", user.id)
          .maybeSingle();
        if (!verify || verify.avatar_url !== cleanAvatarUrl) {
          console.error("Avatar verification failed", { expected: cleanAvatarUrl, got: verify?.avatar_url });
          toast({
            title: t("error"),
            description: "Profilbillede kunne ikke gemmes på profilen — prøv igen.",
            variant: "destructive",
          });
          return;
        }
      }

      setSavedAvatarUrl(cleanAvatarUrl);
      toast({ title: t("profileSaved") });

      // Determine where to navigate after save
      const redirectAfterSetup = new URLSearchParams(window.location.search).get("redirect");
      const targetRoute = redirectAfterSetup || "/dashboard";

      // Notify admin if user is pending approval
      try {
        const { data: protectedFields } = await supabase.rpc("get_profile_protected_fields", { _user_id: user.id });
        const pf = Array.isArray(protectedFields) ? protectedFields[0] : protectedFields;
        if (pf && !pf.is_approved) {
          await supabase.functions.invoke("notify-profile-ready", { body: {} });
        }
      } catch {
        // Non-critical — don't block the user
      }

      navigate(targetRoute);
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const stepLabels = [t("profileStepBasics"), t("profileStepTraining"), t("profileStepSettings")];

  return (
    <div className="min-h-screen bg-background">
      <div className="container max-w-lg mx-auto px-4 py-6 sm:py-8">
        <div className="flex justify-end items-center gap-2 mb-4">
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} title={t("home")} aria-label={t("home")}>
            <Home className="h-4 w-4" />
          </Button>
        </div>
        <div className="text-center mb-6">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-energy mb-3">
            <Zap className="h-5 w-5 text-primary-foreground" />
          </div>
          <h1 className="text-xl font-extrabold text-foreground">{t("athleteProfile")}</h1>
          <p className="text-sm text-muted-foreground">{t("profileSubtitle")}</p>
        </div>

        {/* Step indicator */}
        <div className="mb-6">
          <div className="flex items-center gap-2">
            {stepLabels.map((label, i) => (
              <button
                key={label}
                type="button"
                onClick={() => setStep(i + 1)}
                className="flex-1 text-left"
                aria-current={step === i + 1}
              >
                <div className={cn("h-1.5 rounded-full transition-colors", step >= i + 1 ? "bg-primary" : "bg-muted")} />
                <span className={cn("mt-1 block text-[10px] font-semibold uppercase tracking-wide", step === i + 1 ? "text-primary" : "text-muted-foreground")}>
                  {label}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("profileStepOf").replace("{n}", String(step))}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className={step === 1 ? "space-y-5" : "hidden"}>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative group cursor-pointer"
            >
              <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-full border-2 border-border bg-muted overflow-hidden flex items-center justify-center transition-all group-hover:border-primary">
                {avatarDisplayUrl ? (
                  <img src={avatarDisplayUrl} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
                )}
              </div>
              {uploading && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/60 rounded-full">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              )}
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-muted-foreground font-medium whitespace-nowrap">
                {avatarUrl ? t("changePhoto") : t("addPhoto")}
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div>
            <Label htmlFor="country">{t("country") || "Country"}</Label>
            <select
              id="country"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t("chooseCountry") || "Choose country"}</option>
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="club">{t("club")}</Label>
            <select
              id="club"
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t("chooseClub")}</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>{club.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <Label htmlFor="birthDate">{t("birthDate")}</Label>
              <p className="text-xs text-muted-foreground mb-1">{t("birthDateHint")}</p>
              <Input
                id="birthDate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
              />
              {birthDate && derivedAge && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t("profileAge")}: <span className="font-semibold text-foreground">{derivedAge} {t("years")}</span>
                  {isBirthdayToday && (
                    <span className="ml-2 text-primary font-semibold">🎂 {t("happyBirthday")}</span>
                  )}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="tkdStartDate">{startDateLabel(sportProfile.slug, t, locale)}</Label>
              <p className="text-xs text-muted-foreground mb-1">{t("tkdStartDateHint")}</p>
              <Input
                id="tkdStartDate"
                type="date"
                value={tkdStartDate}
                onChange={(e) => setTkdStartDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
              />
              {tkdStartDate && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t("profileExperience")}: <span className="font-semibold text-foreground">{derivedExperience} {t("years")}</span>
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="weight">{t("weightKg")}</Label>
            <Input id="weight" type="number" inputMode="decimal" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="70" />
          </div>

          <div>
            <Label htmlFor="phone">{t("phoneNumber") || "Phone number"}</Label>
            <div className="flex gap-2">
              <select
                id="phoneCode"
                aria-label={t("phoneCountryCode") || "Country code"}
                value={phoneCountryCode}
                onChange={(e) => setPhoneCountryCode(e.target.value)}
                className="h-10 w-28 flex-shrink-0 rounded-md border border-input bg-background px-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PHONE_CODES.map(({ code, flag, country }) => (
                  <option key={code + country} value={code}>{flag} {code}</option>
                ))}
              </select>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/[^0-9\s\-\+\(\)]/g, ""))}
                placeholder="12 34 56 78"
                className="flex-1"
              />
            </div>
          </div>
          </div>

          {/* ---------- Step 2: Training ---------- */}
          <div className={step === 2 ? "space-y-5" : "hidden"}>
            <div>
              <Label htmlFor="belt">{gradeLabelFor(sportProfile.slug, t, locale)}</Label>
              <GradePickerNative
                id="belt"
                profile={sportProfile}
                value={belt}
                onChange={setBelt}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            {hasDisciplinePicker(sportProfile.slug) && (
              <div>
                <Label>{disciplineFieldLabel(sportProfile.slug, t)}</Label>
                {disciplineAllowsUnset(sportProfile.slug)
                  ? <div className="mb-2" />
                  : <p className="text-xs text-muted-foreground mb-2">{disciplineHintFor(sportProfile.slug, t)}</p>}
                <DisciplinePicker
                  sport={sportProfile.slug}
                  value={discipline}
                  onChange={setDiscipline}
                  variant="segmented"
                  ariaLabel={disciplineFieldLabel(sportProfile.slug, t)}
                />
              </div>
            )}

            <div>
              <Label>{t("programLength")}</Label>
              <p className="text-xs text-muted-foreground mb-3">
                {programWeeks} {t("weeks")}
              </p>
              <Slider
                value={[programWeeks]}
                onValueChange={(v) => setProgramWeeks(v[0])}
                min={4}
                max={12}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                <span>4 {t("weeks")}</span>
                <span>12 {t("weeks")}</span>
              </div>
            </div>

            <div>
              <Label>{t("weeklySchedule")}</Label>
              <p className="text-xs text-muted-foreground mb-2">{weeklyScheduleHintFor(sportProfile.slug, t)}</p>
              <WeekSchedulePicker schedule={schedule} onChange={setSchedule} sportSlug={sportProfile.slug} />
            </div>

            <div>
              <Label>{t("trainingGoals")}</Label>
              <p className="text-xs text-muted-foreground mb-2">{t("selectAllThatApply")}</p>
              <div className="flex flex-wrap gap-2">
                {GOAL_OPTIONS.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => toggleGoal(goal)}
                    data-active={goals.includes(goal)}
                    className="rounded-full px-3 py-1.5 text-xs font-medium border border-border transition-colors cursor-pointer
                      data-[active=true]:bg-primary data-[active=true]:text-primary-foreground
                      data-[active=false]:text-muted-foreground hover:text-foreground"
                  >
                    {t(goal)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ---------- Step 3: Settings ---------- */}
          <div className={step === 3 ? "space-y-5" : "hidden"}>
            <div>
              <Label htmlFor="defaultLocale">{t("defaultLanguage")}</Label>
              <p className="text-xs text-muted-foreground mb-1">{t("defaultLanguageHint")}</p>
              <select
                id="defaultLocale"
                value={defaultLocale}
                onChange={(e) => {
                  const v = e.target.value as Locale | "";
                  setDefaultLocale(v);
                  if (v) setLocale(v);
                }}
                className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{`— ${t("defaultLanguage")} —`}</option>
                <option value="en">🇬🇧 English</option>
                <option value="da">🇩🇰 Dansk</option>
                <option value="sv">🇸🇪 Svenska</option>
                <option value="no">🇳🇴 Norsk</option>
                <option value="de">🇩🇪 Deutsch</option>
                <option value="ar">🇸🇦 العربية</option>
                <option value="es">🇪🇸 Español</option>
              </select>
            </div>

            {pushSupported && (
              <div className="space-y-2">
                <Label>{t("pushNotifications")}</Label>
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">{t("pushNotificationsTitle")}</p>
                    <p className="text-xs text-muted-foreground">{t("pushNotificationsDesc")}</p>
                  </div>
                  <Switch checked={pushEnabled} onCheckedChange={handlePushToggle} />
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="customCalories">{t("dailyCalorieTarget")}</Label>
              <p className="text-xs text-muted-foreground mb-1">{t("dailyCalorieHint")}</p>
              <Input
                id="customCalories"
                type="number"
                value={customCalories}
                onChange={(e) => setCustomCalories(e.target.value)}
                placeholder="2500"
                min={500}
                max={10000}
              />
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-3">
              <div>
                <Label className="text-sm font-semibold">{t("licenses") || "Licenses"}</Label>
                <p className="text-xs text-muted-foreground">{t("licensesHint") || "Optional — for competition eligibility"}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="gal_license" className="text-xs">{t("galLicense") || "GAL license"}</Label>
                  <Input
                    id="gal_license"
                    value={galLicense}
                    onChange={(e) => setGalLicense(e.target.value)}
                    placeholder="—"
                    maxLength={50}
                  />
                </div>
                <div>
                  <Label htmlFor="gal_expires" className="text-xs">{t("expiresAt") || "Expires"}</Label>
                  <Input
                    id="gal_expires"
                    type="date"
                    value={galLicenseExpires}
                    onChange={(e) => setGalLicenseExpires(e.target.value)}
                  />
                </div>
              </div>

              {country === "Denmark" && (
                <div className="space-y-2 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="has_mfb"
                      checked={hasMyFightBook}
                      onCheckedChange={(c) => setHasMyFightBook(!!c)}
                    />
                    <Label htmlFor="has_mfb" className="text-sm font-normal cursor-pointer">
                      {t("hasMyFightBook") || "MyFightBook"}
                    </Label>
                  </div>
                  {hasMyFightBook && (
                    <div>
                      <Label htmlFor="mfb_expires" className="text-xs">{t("expiresAt") || "Expires"}</Label>
                      <Input
                        id="mfb_expires"
                        type="date"
                        value={myFightBookExpires}
                        onChange={(e) => setMyFightBookExpires(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {avatarUrl && avatarUrl.split("?")[0] !== (savedAvatarUrl || "") && !uploading && (
            <p className="text-[10px] text-destructive font-medium text-center">⚠ {t("saveProfileContinue")}</p>
          )}

          <div className="flex gap-2">
            {step > 1 && (
              <Button type="button" variant="outline" className="flex-1" onClick={() => setStep((s) => s - 1)}>
                {t("back")}
              </Button>
            )}
            {step < 3 ? (
              <Button type="button" className="flex-1" onClick={() => setStep((s) => s + 1)}>
                {t("next")}
              </Button>
            ) : (
              <Button type="submit" className="flex-1" disabled={loading || uploading}>
                {uploading || loading ? t("saving") : t("saveProfileContinue")}
              </Button>
            )}
          </div>

          {step < 3 && (
            <Button type="submit" variant="ghost" className="w-full" disabled={loading || uploading}>
              {uploading || loading ? t("saving") : t("save")}
            </Button>
          )}
        </form>

        {step === 3 && (
          <>
            <div className="mt-6">
              <MyTrainingStatusCard />
            </div>

            <div className="mt-6">
              <PublicProfileSettings />
            </div>

            {(!derivedAge || parseInt(derivedAge, 10) < 18) && (
              <div className="mt-6">
                <ParentInviteSection />
              </div>
            )}
            <PasskeySettings />

            <AccountDangerZone />
          </>
        )}
      </div>

    </div>
  );
}

