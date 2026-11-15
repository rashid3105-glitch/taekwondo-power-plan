import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

// Each sport maps to its own data source; only taekwondo (TaekwondoData) is supported today.
const SUPPORTED_SPORTS = ["taekwondo"] as const;
const Body = z.object({
  sport: z.string().default("taekwondo"),
  firstname: z.string().trim().max(60).default(""),
  surname: z.string().trim().max(60).default(""),
  nation: z.string().regex(/^(\d{3}|ALLNATIONS)$/).default("ALLNATIONS"),
}).refine((b) => b.firstname.length + b.surname.length >= 2, { message: "name_required" });
// In-app profile: only public competition results (medal count + tournament results).
// Never photos, birth dates, gender, rankings (gendered divisions) or rival names.
const ProfileBody = z.object({
  sport: z.string().default("taekwondo"),
  profile: z.string().regex(/^[a-z0-9-]+\.[a-z0-9]+\.html$/i),
});

const BASE = "https://www.taekwondodata.com/";
const json = (d: unknown, s = 200) =>
  new Response(JSON.stringify(d), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const num = (s: string | undefined) => {
  const n = parseInt(decode(s ?? ""), 10);
  return Number.isFinite(n) ? n : 0;
};
const cellsOf = (row: string) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);

function parseProfile(html: string) {
  const medals: { event: string; gold: number; silver: number; bronze: number; total: number }[] = [];
  const mStart = html.search(/>\s*Medal count\s*<\/h2>/i);
  if (mStart >= 0) {
    const block = html.slice(mStart, html.indexOf("</table>", mStart));
    const body = block.slice(block.search(/<tbody/i));
    for (const row of body.split(/<tr[^>]*>/i).slice(1)) {
      const c = cellsOf(row);
      if (c.length < 6) continue;
      const event = decode(c[0]);
      if (!event) continue;
      medals.push({ event, gold: num(c[1]), silver: num(c[2]), bronze: num(c[3]), total: num(c[5]) });
      if (medals.length >= 30) break;
    }
  }
  const results: { place: number; year: number; tournament: string; city: string; weight: string; category: string }[] = [];
  const rStart = html.search(/>\s*Results\s*<\/h2>/i);
  if (rStart >= 0) {
    const rest = html.slice(rStart + 10);
    const end = rest.search(/<h2[\s>]/i);
    const block = end >= 0 ? rest.slice(0, end) : rest;
    for (const row of block.split(/<tr[^>]*>/i).slice(1)) {
      const c = cellsOf(row.replace(/<!--[\s\S]*?-->/g, ""));
      if (c.length < 7 || !/^\s*\d+\.\s*$/.test(decode(c[1]))) continue;
      const year = num(c[2]);
      if (!year) continue;
      results.push({
        place: num(c[1]), year, tournament: decode(c[3]).slice(0, 120), city: decode(c[4]).slice(0, 60),
        weight: decode(c[5]).slice(0, 20), category: decode(c[6]).slice(0, 20),
      });
      if (results.length >= 300) break;
    }
  }
  results.sort((a, b) => b.year - a.year);
  return { medals, results };
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]+>/g, "").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace("Bearer ", "");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return json({ error: "unauthorized" }, 401);

    const raw = await req.json().catch(() => ({}));
    if (raw && typeof raw === "object" && "profile" in raw) {
      const p = ProfileBody.safeParse(raw);
      if (!p.success) return json({ error: "invalid_input" }, 400);
      if (!(SUPPORTED_SPORTS as readonly string[]).includes(p.data.sport)) return json({ error: "unsupported_sport" }, 400);
      const pres = await fetch(BASE + p.data.profile, { headers: { "User-Agent": "Sportstalent/1.0" } });
      if (!pres.ok) return json({ error: "source_unavailable" }, 502);
      return json(parseProfile(await pres.text()));
    }
    const parsed = Body.safeParse(raw);
    if (!parsed.success) return json({ error: "invalid_input" }, 400);
    const { sport, firstname, surname, nation } = parsed.data;
    if (!(SUPPORTED_SPORTS as readonly string[]).includes(sport)) return json({ error: "unsupported_sport" }, 400);

    const form = new URLSearchParams({ surname, firstname, nation, "find-fighter": "1", submit: "search" });
    const res = await fetch(BASE + "person_searchresult.html", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Sportstalent/1.0" },
      body: form,
    });
    if (!res.ok) return json({ error: "source_unavailable" }, 502);
    const html = await res.text();

    const rows = html.split(/<tr[^>]*>/i).slice(1);
    const results = [];
    for (const row of rows) {
      const link = row.match(/<a href="([a-z0-9-]+\.[a-z0-9]+\.html)">([^<]+)<\/a>\s*\(([^)]+)\)/i);
      if (!link) continue;
      const cells = cellsOf(row);
      results.push({
        name: decode(link[2]),
        role: decode(link[3]),
        country: cells[4] ? decode(cells[4]) : null,
        profileUrl: BASE + link[1],
      });
      if (results.length >= 30) break;
    }
    return json({ results });
  } catch (e) {
    console.error("fighter-search", e);
    return json({ error: "server_error" }, 500);
  }
});
