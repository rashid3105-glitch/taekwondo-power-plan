// Generates a short, shareable weekly summary for one athlete based on
// diary entries, readiness check-ins and workout completion for the week.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkAIEntitlement } from "../_shared/checkEntitlement.ts";
import { sanitizePromptText } from "../_shared/sanitizePrompt.ts";
import { resolveAthleteSport, resolveAuthorizedAthleteId } from "../_shared/athleteSport.ts";
import { buildWeeklySummaryPrompts } from "./prompts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) return json({ error: "Unauthorized" }, 401);

    const userId = (claimsData.claims as any).sub as string;
    const notEntitled = await checkAIEntitlement(userId, corsHeaders);
    if (notEntitled) return notEntitled;

    const raw = await req.text();
    if (raw.length > 20000) return json({ error: "Request too large" }, 400);
    const { athlete, week, diary, readiness, workoutCompletion, language, athlete_id } = JSON.parse(raw);

    if (!athlete?.display_name || !week?.start || !week?.end) {
      return json({ error: "Missing athlete or week" }, 400);
    }

    const lang =
      language === "da" ? "Danish" :
      language === "sv" ? "Swedish" :
      language === "de" ? "German" :
      language === "ar" ? "Arabic" :
      language === "no" ? "Norwegian (Bokmål)" : language === "es" ? "Spanish (Castilian)" :
      "English";

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    

    // The coach names the athlete; the sport always comes from that athlete's club.
    const summaryAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const sportCtx = await resolveAthleteSport(summaryAdmin, await resolveAuthorizedAthleteId(summaryAdmin, userId, athlete_id));

    const diaryArr = Array.isArray(diary) ? diary : [];
    const readinessArr = Array.isArray(readiness) ? readiness : [];
    const workoutArr = Array.isArray(workoutCompletion) ? workoutCompletion : [];

    const diaryText = diaryArr.length === 0 ? "(none)" :
      diaryArr.map((d: any) => {
        const tagList = Array.isArray(d.tags)
          ? d.tags.map((t: unknown) => sanitizePromptText(t, 40)).filter(Boolean).slice(0, 6)
          : [];
        const content = sanitizePromptText(d.content, 240);
        return `- ${sanitizePromptText(d.entry_date, 20)} [${sanitizePromptText(d.entry_type, 20)}] mood ${d.mood != null ? `${Number(d.mood)}/5` : "n/a"}, energy ${d.energy != null ? `${Number(d.energy)}/5` : "n/a"}${tagList.length ? ` (${tagList.join(", ")})` : ""}: ${content}`;
      }).join("\n");

    const readinessText = readinessArr.length === 0 ? "(none)" :
      readinessArr.map((r: any) =>
        `- ${sanitizePromptText(r.date, 20)} mood ${Number(r.mood) || 0}, energy ${r.energy ?? "n/a"}, sleep ${Number(r.sleep_hours) || 0}h${r.notes ? ` — ${sanitizePromptText(r.notes, 240)}` : ""}`
      ).join("\n");

    const workoutText = workoutArr.length === 0 ? "(none)" :
      workoutArr.map((w: any) =>
        `- ${sanitizePromptText(w.date, 20)} ${sanitizePromptText(w.session_type, 40)}: ${Number(w.completed) || 0}/${Number(w.total) || 0} exercises completed`
      ).join("\n");

    const { systemPrompt, userPrompt } = buildWeeklySummaryPrompts(sportCtx, { lang, athlete, week, diaryText, readinessText, workoutText });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return json({ error: "Rate limit exceeded. Please try again in a moment." }, 429);
      if (response.status === 402) return json({ error: "AI credits exhausted." }, 402);
      console.error("generate-weekly-athlete-summary: AI gateway error", { status: response.status });
      return json({ error: "AI service error" }, 500);
    }

    const data = await response.json();
    const summary = (data.choices?.[0]?.message?.content || "").trim();
    return json({ summary });
  } catch (e) {
    console.error("generate-weekly-athlete-summary error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
