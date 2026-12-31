import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChevronLeft, Save, Loader2, Camera, User as UserIcon, Plus, X } from "lucide-react";
import { PageMeta } from "@/components/PageMeta";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAvatarUrl } from "@/hooks/useAvatarUrl";
import { toast } from "sonner";
import { useSportProfile } from "@/hooks/useSportProfile";
import { gradeLabelFor, gradeOptions, gradeOptionLabel, gradeToSave } from "@/lib/sportGrade";
import { DisciplinePicker } from "@/components/DisciplinePicker";
import { disciplineFieldLabel, disciplineToSave, hasDisciplinePicker } from "@/lib/sportDiscipline";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GOAL_OPTIONS } from "@/config/goals";

const cardCls = "rounded-xl bg-white/[0.03] border border-white/10 p-5 sm:p-6";
const sectionTitleCls = "text-xs uppercase tracking-wider text-white mb-4";
const inputCls = "bg-white/[0.04] border-white/10 text-white placeholder:text-white/70 focus-visible:ring-white/20";

const heightOptions = Array.from({ length: 121 }, (_, i) => String(100 + i)); // 100-220 cm
const weightOptions = Array.from({ length: 261 }, (_, i) => String(20 + i * 0.5)); // 20-150 kg

/** Dropdown that keeps an existing (legacy / off-list) value selectable. */
function SelectField({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const list = value && !options.some((o) => o.value === value)
    ? [{ value, label: value }, ...options]
    : options;
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={inputCls}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {list.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp", "gif"];

interface LicenseField { id: string; field_name: string; sort_order: number; }
interface LicenseValue { value?: string | null; expires_at?: string | null; }

export default function ProfileEdit() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [userId, setUserId] = useState<string>("");
  const [clubId, setClubId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [beltLevel, setBeltLevel] = useState("");
  const [weightKg, setWeightKg] = useState<string>("");
  const [heightCm, setHeightCm] = useState<string>("");
  const [discipline, setDiscipline] = useState<string | null>("sparring");
  const [storedDiscipline, setStoredDiscipline] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [newGoal, setNewGoal] = useState("");

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isCoach, setIsCoach] = useState(false);
  const [licenseFieldsOwnerId, setLicenseFieldsOwnerId] = useState<string | null>(null);
  const [licenseFields, setLicenseFields] = useState<LicenseField[]>([]);
  const [licenseValues, setLicenseValues] = useState<Record<string, LicenseValue>>({});
  const [newFieldName, setNewFieldName] = useState("");

  const signedExisting = useAvatarUrl(avatarUrl);
  const displayedAvatar = pendingPreview || signedExisting;

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }
      setUserId(user.id);
      const { data: p } = await supabase
        .from("profiles")
        .select("display_name, birth_date, belt_level, weight_kg, height_cm, discipline, goals, avatar_url, roles, license_values, club_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (p) {
        setDisplayName(p.display_name ?? "");
        setBirthDate(p.birth_date ?? "");
        setBeltLevel(p.belt_level ?? "");
        setWeightKg(p.weight_kg != null ? String(p.weight_kg) : "");
        setHeightCm((p as any).height_cm != null ? String((p as any).height_cm) : "");
        setDiscipline(p.discipline ?? "sparring");
        setStoredDiscipline(p.discipline ?? null);
        setGoals(Array.isArray(p.goals) ? (p.goals as string[]).filter(Boolean) : []);
        setAvatarUrl(p.avatar_url ?? null);
        setLicenseValues(((p as any).license_values ?? {}) as Record<string, LicenseValue>);
        setClubId((p as any).club_id ?? null);
      }

      const roles: string[] = (p as any)?.roles ?? [];
      const userIsCoach = roles.includes("coach");
      setIsCoach(userIsCoach);

      const { data: ca } = await supabase
        .from("coach_athletes")
        .select("coach_id")
        .eq("athlete_id", user.id)
        .limit(1)
        .maybeSingle();
      const ownerId = ca?.coach_id ?? (userIsCoach ? user.id : null);
      setLicenseFieldsOwnerId(ownerId);

      if (ownerId) {
        const { data: lf } = await supabase
          .from("coach_license_fields")
          .select("id, field_name, sort_order")
          .eq("coach_id", ownerId)
          .order("sort_order", { ascending: true });
        setLicenseFields((lf ?? []) as LicenseField[]);
      }

      setLoading(false);
    })();
  }, [navigate]);

  const { profile: sportProfile } = useSportProfile(clubId);
  const beltOptions = gradeOptions(sportProfile.slug);
  const { locale } = useLanguage();

  useEffect(() => {
    return () => {
      if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    };
  }, [pendingPreview]);

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      toast.error("Kun JPG, PNG, WEBP eller GIF er tilladt");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Billedet er for stort — maks 10 MB");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    // Auto-downscale large images (most phone photos are >2000px) to stay
    // within the server-side limit instead of rejecting them.
    let processed: Blob = file;
    try {
      const bmp = await createImageBitmap(file);
      const MAX = 1600;
      if (bmp.width > MAX || bmp.height > MAX) {
        const scale = Math.min(MAX / bmp.width, MAX / bmp.height);
        const w = Math.round(bmp.width * scale);
        const h = Math.round(bmp.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(bmp, 0, 0, w, h);
          const blob: Blob | null = await new Promise((resolve) =>
            canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9),
          );
          if (blob) processed = blob;
        }
      }
      bmp.close?.();
    } catch {
      // ignore — fall back to original file
    }

    const safeName = ext === "jpeg" ? "avatar.jpg" : `avatar.${ext}`;
    const safeType = processed.type || file.type || "image/jpeg";
    const resized = processed instanceof File
      ? processed
      : new File([processed], safeName, { type: safeType });

    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(resized);
    setPendingPreview(URL.createObjectURL(resized));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSave = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      // 1. Upload avatar til storage (RLS tillader bruger at uploade i egen mappe).
      //    Selve persistens af avatar_url på profiles sker via edge function neden for,
      //    så vi går igennem service role og undgår tavse RLS-fejl på profiles UPDATE.
      let newAvatarPath: string | null = null;
      let avatarExtToPersist: string | null = null;
      if (pendingFile && userId) {
        const rawExt = (pendingFile.name.split(".").pop() || "jpg").toLowerCase();
        const ext = rawExt === "jpeg" ? "jpg" : rawExt;
        const path = `${userId}/avatar.${ext}`;
        const contentType = pendingFile.type || `image/${ext === "jpg" ? "jpeg" : ext}`;

        avatarExtToPersist = ext;

        const cleanupExts = ["jpg", "jpeg", "png", "webp", "gif"].filter((candidate) => candidate !== ext);
        await Promise.all(
          cleanupExts.map((candidate) =>
            supabase.storage.from("avatars").remove([`${userId}/avatar.${candidate}`]).catch(() => ({ error: null }))
          )
        );

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(path, pendingFile, { upsert: true, contentType });

        if (uploadError) {
          toast.error(`Billede kunne ikke uploades: ${uploadError.message}`);
          setSaving(false);
          return false;
        }
        newAvatarPath = path;
      }

      // 2. Gem profilen (inkl. avatar_url) via edge function — service role bypasser RLS.
      const cleanGoals = goals.map((g) => g.trim()).filter(Boolean);
      const weight = weightKg ? parseFloat(weightKg) : null;
      const height = heightCm ? parseFloat(heightCm) : null;

      const cleanedLicenseValues: Record<string, LicenseValue> = {};
      for (const f of licenseFields) {
        const v = licenseValues[f.id];
        if (!v) continue;
        const val = (v.value ?? "").trim();
        const exp = v.expires_at && /^\d{4}-\d{2}-\d{2}$/.test(v.expires_at) ? v.expires_at : null;
        if (val || exp) {
          cleanedLicenseValues[f.id] = { value: val || null, expires_at: exp };
        }
      }

      const disciplineValue = disciplineToSave(sportProfile.slug, discipline, storedDiscipline);
      const body: Record<string, unknown> = {
        display_name: displayName || null,
        birth_date: birthDate || null,
        belt_level: beltLevel ? gradeToSave(sportProfile.slug, beltLevel) : null,
        weight_kg: weight,
        height_cm: height,
        ...(disciplineValue !== undefined ? { discipline: disciplineValue } : {}),
        goals: cleanGoals,
        license_values: cleanedLicenseValues,
      };
      if (newAvatarPath) {
        body.avatar_url = newAvatarPath;
      }

      const { data: fnData, error: profileError } = await supabase.functions.invoke("update-my-profile", { body });
      if (profileError || !(fnData as any)?.success) {
        const msg =
          (profileError as any)?.context?.error ||
          profileError?.message ||
          (fnData as any)?.error ||
          "Profil kunne ikke gemmes";
        toast.error(msg);
        setSaving(false);
        return false;
      }

      // 3. Verificér mod databasen at avatar_url faktisk blev gemt, så vi aldrig
      //    viser en falsk "Profil gemt" mens billedet ikke er persistet.
      if (newAvatarPath) {
        const { data: verify } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("user_id", userId)
          .maybeSingle();
        if (!verify || verify.avatar_url !== newAvatarPath) {
          toast.error("Profilbillede kunne ikke gemmes på profilen");
          setSaving(false);
          return false;
        }
        if (avatarExtToPersist) {
          const { data: assetCheck } = await supabase.storage
            .from("avatars")
            .createSignedUrl(newAvatarPath, 60);
          if (!assetCheck?.signedUrl) {
            toast.error("Profilbillede blev gemt, men kunne ikke læses tilbage");
            setSaving(false);
            return false;
          }
        }
        // Cache-bust så ny avatar ses med det samme overalt
        setAvatarUrl(`${newAvatarPath}?t=${Date.now()}`);
        setPendingFile(null);
        if (pendingPreview) URL.revokeObjectURL(pendingPreview);
        setPendingPreview(null);
      }

      return true;
    } catch (e: any) {
      toast.error(e?.message || "Ukendt fejl");
      return false;
    } finally {
      setSaving(false);
    }
  };


  const handleBack = async () => {
    const ok = await handleSave();
    if (ok) navigate("/dashboard");
  };

  const handleSaveClick = async () => {
    const ok = await handleSave();
    if (ok) toast.success("Profil gemt");
  };

  const updateLicenseValue = (fieldId: string, patch: Partial<LicenseValue>) => {
    setLicenseValues((prev) => ({ ...prev, [fieldId]: { ...prev[fieldId], ...patch } }));
  };

  const addLicenseField = async () => {
    if (!isCoach || !userId) return;
    const name = newFieldName.trim();
    if (!name) return;
    if (licenseFields.length >= 3) {
      toast.error("Maks 3 felter");
      return;
    }
    const sort_order = licenseFields.length;
    const { data, error } = await supabase
      .from("coach_license_fields")
      .insert({ coach_id: userId, field_name: name, sort_order } as any)
      .select("id, field_name, sort_order")
      .single();
    if (error || !data) {
      toast.error("Kunne ikke tilføje felt");
      return;
    }
    setLicenseFields((arr) => [...arr, data as LicenseField]);
    setNewFieldName("");
  };

  const removeLicenseField = async (id: string) => {
    if (!isCoach) return;
    const prev = licenseFields;
    setLicenseFields((arr) => arr.filter((f) => f.id !== id));
    setLicenseValues((vals) => {
      const next = { ...vals };
      delete next[id];
      return next;
    });
    const { error } = await supabase.from("coach_license_fields").delete().eq("id", id);
    if (error) {
      toast.error("Kunne ikke slette");
      setLicenseFields(prev);
    }
  };


  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-white" style={{ backgroundColor: "#0a0a0a" }}>
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white" style={{ backgroundColor: "#0a0a0a" }}>
      <PageMeta title={`${t("profileEdit" as any)} · Sportstalent`} description="Edit profile" noindex />
      <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBack}
            disabled={saving}
            className="-ml-2 text-white hover:text-white hover:bg-white/5"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t("profileBack" as any)}
          </Button>
          <Button
            size="sm"
            onClick={handleSaveClick}
            disabled={saving}
            className="text-black font-medium"
            style={{ backgroundColor: "var(--accent-hex)" }}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            {t("save" as any) || "Gem"}
          </Button>
        </div>

        <div className={cardCls}>
          <h2 className={sectionTitleCls}>{t("profileTitle" as any)}</h2>

          <div className="flex justify-center mb-6">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handlePickFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="relative group rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              aria-label="Skift profilbillede"
            >
              <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-white/15 bg-white/[0.04] flex items-center justify-center">
                {displayedAvatar ? (
                  <img src={displayedAvatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserIcon className="h-10 w-10 text-white" />
                )}
              </div>
              <span
                className="absolute bottom-0 right-0 h-8 w-8 rounded-full flex items-center justify-center border-2 border-[#0a0a0a]"
                style={{ backgroundColor: "var(--accent-hex)" }}
              >
                <Camera className="h-4 w-4 text-black" />
              </span>
            </button>
          </div>

          <div className="space-y-4">
            <Field label={t("profileNoName" as any) || "Navn"}>
              <Input className={inputCls} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("profileBirthDate" as any)}>
                <Input type="date" className={inputCls} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
              </Field>
              <Field label={gradeLabelFor(sportProfile.slug, t, locale)}>
                <SelectField
                  value={beltLevel}
                  onChange={setBeltLevel}
                  placeholder="—"
                  options={beltOptions.map((o) => ({
                    value: o,
                    label: gradeOptionLabel(sportProfile.slug, o, t),
                  }))}
                />
              </Field>
              <Field label={t("profileHeight" as any)}>
                <SelectField
                  value={heightCm}
                  onChange={setHeightCm}
                  placeholder="cm"
                  options={heightOptions.map((o) => ({ value: o, label: `${o} cm` }))}
                />
              </Field>
              <Field label={t("profileWeight" as any)}>
                <SelectField
                  value={weightKg}
                  onChange={setWeightKg}
                  placeholder="kg"
                  options={weightOptions.map((o) => ({ value: o, label: `${o} kg` }))}
                />
              </Field>

            </div>
          </div>
        </div>

        <div className={cardCls}>
          <h2 className={sectionTitleCls}>{t("profileSportDiscipline" as any)}</h2>
          <div className="space-y-4">
            <Field label={t("profileSport" as any)}>
              <Input className={inputCls} value={locale === "da" ? sportProfile.name : sportProfile.nameEn} disabled />
            </Field>

            {hasDisciplinePicker(sportProfile.slug) && (
              <Field label={disciplineFieldLabel(sportProfile.slug, t, "profileDiscipline")}>
                <DisciplinePicker
                  sport={sportProfile.slug}
                  value={discipline}
                  onChange={setDiscipline}
                  variant="chips"
                  ariaLabel={disciplineFieldLabel(sportProfile.slug, t, "profileDiscipline")}
                />
              </Field>
            )}
          </div>
        </div>

        {(licenseFieldsOwnerId || isCoach) && (

          <div className={cardCls}>
            <div className="flex items-center justify-between mb-4">
              <h2 className={sectionTitleCls + " mb-0"}>{t("profileLicensesTitle" as any)}</h2>
            </div>

            {licenseFields.length === 0 && !isCoach && (
              <p className="text-sm text-white py-2">
                {t("profileLicensesNoFields" as any)}
              </p>
            )}

            <div className="space-y-4">
              {licenseFields.map((f) => {
                const v = licenseValues[f.id] || {};
                return (
                  <div key={f.id} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs uppercase tracking-wider text-white truncate">{f.field_name}</p>
                      {isCoach && (
                        <button
                          type="button"
                          onClick={() => removeLicenseField(f.id)}
                          className="text-xs text-white hover:text-red-400 px-2 py-1"
                          aria-label="Fjern felt"
                        >
                          Fjern
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Værdi / nummer">
                        <Input
                          className={inputCls}
                          value={v.value ?? ""}
                          onChange={(e) => updateLicenseValue(f.id, { value: e.target.value })}
                          placeholder="f.eks. DTaF-12345"
                        />
                      </Field>
                      <Field label={t("profileLicenseExpires" as any)}>
                        <Input
                          type="date"
                          className={inputCls}
                          value={v.expires_at ?? ""}
                          onChange={(e) => updateLicenseValue(f.id, { expires_at: e.target.value || null })}
                        />
                      </Field>
                    </div>
                  </div>
                );
              })}
            </div>

            {isCoach && licenseFields.length < 3 && (
              <div className="mt-4 flex gap-2">
                <Input
                  className={inputCls}
                  value={newFieldName}
                  onChange={(e) => setNewFieldName(e.target.value)}
                  placeholder="Nyt feltnavn (f.eks. GAL-licens)"
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLicenseField(); } }}
                />
                <Button
                  type="button"
                  onClick={addLicenseField}
                  disabled={!newFieldName.trim()}
                  className="text-black font-medium shrink-0"
                  style={{ backgroundColor: "var(--accent-hex)" }}
                >
                  Tilføj
                </Button>
              </div>
            )}

            <p className="text-xs text-white pt-3">
              {isCoach
                ? "Du definerer selv hvilke licens- og registreringsfelter der vises."
                : t("profileLicensesFooter" as any)}
            </p>
          </div>
        )}



        <div className={cardCls}>
          <h2 className={sectionTitleCls}>{t("profileGoalsTitle" as any)}</h2>

          {goals.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {goals.map((g) => (
                <span
                  key={g}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-black"
                  style={{ backgroundColor: "var(--accent-hex)" }}
                >
                  {t(g as any) || g}
                  <button
                    type="button"
                    onClick={() => setGoals((prev) => prev.filter((x) => x !== g))}
                    aria-label={t("delete" as any)}
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <p className="text-xs text-white/70 mb-2">{t("selectAllThatApply" as any)}</p>
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.filter((g) => !goals.includes(g)).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGoals((prev) => [...prev, g])}
                className="rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/80 hover:text-white hover:border-white/30 transition-colors"
              >
                {t(g as any) || g}
              </button>
            ))}
          </div>

          <div className="flex gap-2 mt-4">
            <Input
              className={inputCls}
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const v = newGoal.trim();
                  if (v && !goals.includes(v)) setGoals((prev) => [...prev, v]);
                  setNewGoal("");
                }
              }}
              placeholder={t("addGoalPlaceholder" as any) || "Tilføj eget mål"}
            />
            <Button
              type="button"
              onClick={() => {
                const v = newGoal.trim();
                if (v && !goals.includes(v)) setGoals((prev) => [...prev, v]);
                setNewGoal("");
              }}
              disabled={!newGoal.trim()}
              className="text-black font-medium shrink-0"
              style={{ backgroundColor: "var(--accent-hex)" }}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs uppercase tracking-wider text-white">{label}</Label>
      {children}
    </div>
  );
}
