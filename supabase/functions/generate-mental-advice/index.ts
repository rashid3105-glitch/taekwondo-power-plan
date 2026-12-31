import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkAIEntitlement } from "../_shared/checkEntitlement.ts";
import { sanitizePromptText } from "../_shared/sanitizePrompt.ts";
import { resolveAthleteSport } from "../_shared/athleteSport.ts";
import { buildMentalPrompts } from "./prompts.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // JWT authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userId = userData.user.id;
    const notEntitled = await checkAIEntitlement(userId, corsHeaders);
    if (notEntitled) return notEntitled;

    const body = await req.text();
    if (body.length > 10000) {
      return new Response(JSON.stringify({ error: "Request too large" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const { answers, scores, totalScore, profile, language } = JSON.parse(body);

    // Validate answers structure and length
    if (answers != null) {
      if (typeof answers !== "object" || Array.isArray(answers)) {
        return new Response(JSON.stringify({ error: "Invalid answers format" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (Object.keys(answers).length > 30) {
        return new Response(JSON.stringify({ error: "Too many answers (max 30)" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      for (const val of Object.values(answers)) {
        if (typeof val === "string" && val.length > 200) {
          return new Response(JSON.stringify({ error: "Answer too long (max 200 characters)" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }
    }

    const lang = language === "da" ? "Danish" : language === "sv" ? "Swedish" : language === "de" ? "German" : language === "ar" ? "Arabic" : language === "es" ? "Spanish (Castilian)" : language === "no" ? "Norwegian (Bokmål)" : "English";
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Sport and discipline/position come from the athlete's club, never from the request.
    const sportCtx = await resolveAthleteSport(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), userId);

    

    // Build a safe textual rendering of the answers map rather than dumping JSON.
    const safeAnswersText = answers && typeof answers === "object" && !Array.isArray(answers)
      ? Object.entries(answers as Record<string, unknown>)
          .slice(0, 50)
          .map(([k, v]) => `- ${sanitizePromptText(k, 60)}: ${sanitizePromptText(v, 400)}`)
          .join("\n")
      : "(no detailed answers)";

    const { systemPrompt, userPrompt } = buildMentalPrompts(sportCtx, { lang, profile, scores, totalScore, safeAnswersText });

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      console.error("generate-mental-advice: AI gateway error", { status: response.status });
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    let content = data.choices?.[0]?.message?.content || "";
    content = content.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();

    let advice;
    try {
      advice = JSON.parse(content);
    } catch {
      console.error("generate-mental-advice: could not parse model response", { length: content?.length ?? 0 });
      return new Response(JSON.stringify({ error: "Failed to parse AI response" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, advice }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-mental-advice error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
