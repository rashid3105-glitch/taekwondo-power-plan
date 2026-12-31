import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isBelowConsentAge, ageFromBirthDate, CONSENT_TOKEN_DAYS, POLICY_VERSION } from "../_shared/age.ts";
import { getSportProfile, isValidDiscipline } from "../_shared/sportProfiles.ts";
import { sendTemplateEmail } from "../_shared/transactional-email-templates/send-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const APP_URL = "https://sportstalent.dk";

function randomToken(bytes = 32) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing auth header");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: hasCoachRole } = await adminClient.rpc("has_role", {
      _user_id: user.id, _role: "coach",
    });
    const { data: isAdmin } = await adminClient.rpc("is_admin", {
      _user_id: user.id,
    });
    if (!hasCoachRole && !isAdmin) throw new Error("Not a coach");

    const {
      name, email, password, age, belt_level, experience_years, discipline,
      birth_date, parent_email, club_id: requestedClubId,
    } = await req.json();

    // Resolve target club: prefer client-supplied (active club from ClubSwitcher),
    // fall back to coach's primary profile.club_id for backwards compatibility.
    let targetClubId: string | null = typeof requestedClubId === "string" && requestedClubId
      ? requestedClubId
      : null;

    if (!targetClubId) {
      const { data: coachProfile, error: coachProfileError } = await adminClient
        .from("profiles").select("club_id").eq("user_id", user.id).maybeSingle();
      if (coachProfileError) throw coachProfileError;
      if (!coachProfile?.club_id) throw new Error("COACH_CLUB_REQUIRED");
      targetClubId = coachProfile.club_id as string;
    }

    // Caller must be admin or active coach/admin in the target club
    if (!isAdmin) {
      const { data: m } = await adminClient
        .from("club_memberships")
        .select("role_in_club, status")
        .eq("user_id", user.id)
        .eq("club_id", targetClubId)
        .maybeSingle();
      const ok = (m as any)?.status === "active" &&
        ((m as any)?.role_in_club === "coach" || (m as any)?.role_in_club === "admin");
      if (!ok) throw new Error("NOT_COACH_OF_CLUB");
    }

    // License check — per-club athlete count
    if (!isAdmin) {
      const { data: club } = await adminClient
        .from("clubs").select("max_athletes").eq("id", targetClubId).single();
      const limit = (club as any)?.max_athletes ?? 5;
      const { data: countRes } = await adminClient.rpc("club_athlete_count", { _club_id: targetClubId });
      const current = typeof countRes === "number" ? countRes : 0;
      if (current >= limit) throw new Error("MAX_ATHLETES_REACHED");
    }

    if (!name || !email || !password) throw new Error("Missing required fields");
    const hasLetter = /\p{L}/u.test(password);
    const hasDigit = /\d/.test(password);
    if (typeof password !== "string" || password.length < 8 || !hasLetter || !hasDigit) {
      throw new Error("WEAK_PASSWORD");
    }

    // NEW athletes must have a verifiable birth date (Release A3).
    if (!birth_date || typeof birth_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birth_date)) {
      throw new Error("BIRTH_DATE_REQUIRED");
    }
    const computedAge = ageFromBirthDate(birth_date);
    if (computedAge == null || computedAge < 3 || computedAge > 100) {
      throw new Error("BIRTH_DATE_INVALID");
    }

    // Country-aware consent threshold (GDPR Art. 8), resolved in the database
    // from the club's own setting / the club's country. Falls back to 18.
    let consentAge = 18;
    try {
      const { data: ageData, error: ageErr } = await adminClient.rpc("consent_age_for_club", {
        _club_id: targetClubId,
      });
      if (!ageErr && typeof ageData === "number" && ageData >= 1 && ageData <= 25) {
        consentAge = ageData;
      }
    } catch (e) {
      console.warn("consent_age_for_club failed, using default 18:", e);
    }

    const minor = isBelowConsentAge(birth_date, consentAge) === true;


    if (minor) {
      if (!parent_email || typeof parent_email !== "string" || !EMAIL_RE.test(parent_email.trim())) {
        throw new Error("PARENT_EMAIL_REQUIRED");
      }
    }

    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { display_name: name, wants_demo: true },
    });
    if (createError) {
      const msg = (createError.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
        throw new Error("EMAIL_ALREADY_EXISTS");
      }
      throw createError;
    }

    let profileExists = false;
    for (let i = 0; i < 10; i++) {
      const { data: check } = await adminClient
        .from("profiles").select("user_id").eq("user_id", newUser.user!.id).maybeSingle();
      if (check) { profileExists = true; break; }
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!profileExists) console.error("Profile not created by trigger after retries");

    const profileUpdates: Record<string, any> = {
      club_id: targetClubId,
      is_approved: true,
    };

    const { data: clubDefault } = await adminClient
      .from("clubs").select("default_weekly_schedule, sport").eq("id", targetClubId).maybeSingle();
    if (clubDefault?.default_weekly_schedule) {
      profileUpdates.weekly_schedule = clubDefault.default_weekly_schedule;
    }

    profileUpdates.age = computedAge;
    profileUpdates.birth_date = birth_date;
    if (belt_level && typeof belt_level === "string") profileUpdates.belt_level = belt_level;
    if (experience_years != null && typeof experience_years === "number" && experience_years >= 0 && experience_years <= 50) profileUpdates.experience_years = experience_years;
    // Discipline / position must belong to the target club's sport. Anything
    // else is ignored, so the column keeps its default ("not set" for football).
    const clubSport = getSportProfile((clubDefault as any)?.sport);
    if (isValidDiscipline(clubSport, discipline)) profileUpdates.discipline = discipline;
    if (minor && typeof parent_email === "string" && EMAIL_RE.test(parent_email.trim())) {
      profileUpdates.parent_email = parent_email.trim();
    }


    const { error: updateError } = await adminClient.from("profiles")
      .update(profileUpdates).eq("user_id", newUser.user!.id);
    if (updateError) console.error("Profile update error:", updateError);

    // Active athlete membership in the target club
    await adminClient.from("club_memberships").upsert(
      {
        user_id: newUser.user!.id,
        club_id: targetClubId,
        role_in_club: "athlete",
        status: "active",
      },
      { onConflict: "user_id,club_id,role_in_club" },
    );

    await adminClient.from("coach_athletes").insert({
      coach_id: user.id, athlete_id: newUser.user!.id, club_id: targetClubId,
    });

    // ─── Consent handling ───
    let consentSent = false;
    if (minor) {
      const token = randomToken(32);
      const expiresAt = new Date(Date.now() + CONSENT_TOKEN_DAYS * 24 * 3600 * 1000).toISOString();

      // pending consent record
      await adminClient.from("consent_records").upsert({
        athlete_id: newUser.user!.id,
        consent_type: "health_data_processing",
        status: "pending",
        club_id: targetClubId,
      }, { onConflict: "athlete_id,consent_type" });

      // consent token
      const { data: tokenRow } = await adminClient.from("consent_tokens").insert({
        token,
        athlete_id: newUser.user!.id,
        parent_email: parent_email.trim(),
        consent_type: "health_data_processing",
        expires_at: expiresAt,
      }).select("id").maybeSingle();
      if (tokenRow?.id) {
        await adminClient.from("consent_token_events").insert({
          token_id: tokenRow.id,
          athlete_id: newUser.user!.id,
          club_id: targetClubId,
          event: "sent",
          meta: { source: "create_athlete" },
        });
      }

      // Email parent through the managed email API.
      try {
        const consentUrl = `${APP_URL}/consent/${token}`;
        const { data: clubRow } = await adminClient
          .from("clubs").select("name").eq("id", targetClubId).maybeSingle();
        const { data: coachRow } = await adminClient
          .from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
        const { data: athProf } = await adminClient
          .from("profiles").select("default_locale").eq("user_id", newUser.user!.id).maybeSingle();
        const result = await sendTemplateEmail("parental-consent-request", parent_email.trim(), {
          idempotencyKey: `parental-consent-${newUser.user!.id}-${token.slice(0, 8)}`,
          fromName: (clubRow as any)?.name || undefined,
          templateData: {
            athleteName: name,
            consentUrl,
            expiresInDays: CONSENT_TOKEN_DAYS,
            clubName: (clubRow as any)?.name || null,
            coachName: (coachRow as any)?.display_name || null,
            reminderNumber: 0,
            locale: (athProf as any)?.default_locale || "da",
          },
        });
        if (result.sent) consentSent = true;
        else console.warn("consent email not sent:", result.reason);
      } catch (e) {
        console.warn("consent email send failed:", e);
      }
    } else {
      // Adult — record PENDING self-consent. The athlete must actively confirm
      // via the in-app login gate before health-data processing is enabled.
      await adminClient.from("consent_records").upsert({
        athlete_id: newUser.user!.id,
        consent_type: "health_data_processing",
        status: "pending",
        granted_by_relation: "self",
        club_id: targetClubId,
      }, { onConflict: "athlete_id,consent_type" });
    }

    return new Response(
      JSON.stringify({
        success: true,
        athlete_id: newUser.user!.id,
        minor,
        consent_email_sent: consentSent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("create-athlete error", err);
    const code = (err as any)?.message || "server_error";
    // Surface known, non-sensitive error codes so the UI can show a helpful hint.
    const KNOWN = new Set([
      "EMAIL_ALREADY_EXISTS",
      "WEAK_PASSWORD",
      "PARENT_EMAIL_REQUIRED",
      "COACH_CLUB_REQUIRED",
      "NOT_COACH_OF_CLUB",
      "MAX_ATHLETES_REACHED",
    ]);
    const payload = KNOWN.has(code) ? { error: code } : { error: "server_error" };
    return new Response(
      JSON.stringify(payload),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
