import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ArrowLeft, Search, Loader2, Medal, ListOrdered, UserSearch, Trophy, X, Swords } from "lucide-react";

// TaekwondoData nation code (ISO numeric) → ISO alpha-2
const NATIONS: [string, string][] = [
  ["032","AR"],["036","AU"],["040","AT"],["031","AZ"],["056","BE"],["076","BR"],["100","BG"],["124","CA"],["152","CL"],["156","CN"],["170","CO"],["191","HR"],["196","CY"],["203","CZ"],["208","DK"],["818","EG"],["233","EE"],["246","FI"],["250","FR"],["268","GE"],["276","DE"],["300","GR"],["348","HU"],["352","IS"],["356","IN"],["364","IR"],["368","IQ"],["372","IE"],["376","IL"],["380","IT"],["384","CI"],["392","JP"],["400","JO"],["398","KZ"],["410","KR"],["414","KW"],["428","LV"],["422","LB"],["440","LT"],["484","MX"],["504","MA"],["528","NL"],["554","NZ"],["566","NG"],["578","NO"],["586","PK"],["275","PS"],["616","PL"],["620","PT"],["634","QA"],["642","RO"],["643","RU"],["682","SA"],["688","RS"],["703","SK"],["705","SI"],["710","ZA"],["724","ES"],["752","SE"],["756","CH"],["760","SY"],["158","TW"],["764","TH"],["788","TN"],["792","TR"],["804","UA"],["784","AE"],["826","GB"],["840","US"],["860","UZ"],["704","VN"],
];
const flag = (a2: string) => String.fromCodePoint(...[...a2].map((c) => 127397 + c.charCodeAt(0)));

interface Fighter { name: string; role: string; country: string | null; profileUrl: string; }
interface MedalRow { event: string; gold: number; silver: number; bronze: number; total: number; }
interface ResultRow { place: number; year: number; tournament: string; city: string; weight: string; category: string; }
interface FightRow { year: number; tournament: string; round: string; opponent: string; won: boolean; score: string | null; }
interface FighterProfile { medals: MedalRow[]; results: ResultRow[]; fights: FightRow[]; }
const placeMark = (p: number) => (p === 1 ? "🥇" : p === 2 ? "🥈" : p === 3 ? "🥉" : `${p}.`);

export default function FighterSearch() {
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { profile: sport, loading: sportLoading } = useMySportProfile();
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [nation, setNation] = useState("ALLNATIONS");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Fighter[] | null>(null);
  const [open, setOpen] = useState<Fighter | null>(null);
  const [profile, setProfile] = useState<FighterProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showAllFights, setShowAllFights] = useState(false);

  async function openProfile(f: Fighter) {
    setOpen(f); setProfile(null); setProfileError(false); setShowAll(false); setShowAllFights(false); setProfileLoading(true);
    const slug = f.profileUrl.split("/").pop() ?? "";
    const { data, error: err } = await supabase.functions.invoke("fighter-search", { body: { sport: sport.slug, profile: slug } });
    setProfileLoading(false);
    if (err || data?.error) { setProfileError(true); return; }
    setProfile({ medals: data.medals ?? [], results: data.results ?? [], fights: data.fights ?? [] });
  }

  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames([locale], { type: "region" }); } catch { /* ignore */ }
  const nations = NATIONS.map(([code, a2]) => ({ code, a2, label: names?.of(a2) ?? a2 }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if ((first + last).trim().length < 2) { setError(t("fsNameRequired")); return; }
    setLoading(true); setError(null); setResults(null);
    const { data, error: err } = await supabase.functions.invoke("fighter-search", { body: { sport: sport.slug, firstname: first, surname: last, nation } });
    setLoading(false);
    if (err || data?.error) { setError(t("fsError")); return; }
    setResults(data.results ?? []);
  }

  const resultsUrl = (name: string) => {
    const [l, f] = name.split(",").map((s) => s.trim());
    return `https://www.google.com/search?q=${encodeURIComponent(`"${f ?? ""} ${l}" taekwondo results`)}`;
  };
  const displayName = (n: string) => { const [l, f] = n.split(",").map((s) => s.trim()); return f ? `${f} ${l}` : n; };

  if (!sportLoading && sport.slug !== "taekwondo") return <Navigate to="/coach/competitions" replace />;
  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="border-b border-border bg-card/50 sticky top-0 z-10 pt-safe">
        <div className="container max-w-3xl mx-auto px-3 py-3 flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={t("back")} title={t("back")}><ArrowLeft className="h-4 w-4" /></Button>
          <UserSearch className="h-5 w-5 text-primary" />
          <span className="font-bold flex-1 truncate">{t("fsTitle")}</span>
        </div>
      </header>

      <main className="container max-w-3xl mx-auto px-3 py-5 space-y-5">
        <Card className="p-4 space-y-4">
          <p className="text-sm text-muted-foreground">{t("fsHint")}</p>
          <form onSubmit={search} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="fs-first">{t("fsFirst")}</Label>
              <Input id="fs-first" value={first} maxLength={60} onChange={(e) => setFirst(e.target.value)} className="h-11" autoComplete="off" /></div>
            <div className="space-y-1.5"><Label htmlFor="fs-last">{t("fsLast")}</Label>
              <Input id="fs-last" value={last} maxLength={60} onChange={(e) => setLast(e.target.value)} className="h-11" autoComplete="off" /></div>
            <div className="space-y-1.5 sm:col-span-2"><Label>{t("fsCountry")}</Label>
              <Select value={nation} onValueChange={setNation}>
                <SelectTrigger className="h-11"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="ALLNATIONS">{t("fsAnyCountry")}</SelectItem>
                  {nations.map((n) => <SelectItem key={n.code} value={n.code}>{flag(n.a2)} {n.label}</SelectItem>)}
                </SelectContent>
              </Select></div>
            <Button type="submit" className="h-11 sm:col-span-2" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Search className="h-4 w-4 mr-2" />}{t("fsSearch")}
            </Button>
          </form>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </Card>

        {results && results.length === 0 && <p className="text-center text-sm text-muted-foreground py-6">{t("fsNone")}</p>}

        {results && results.length > 0 && (
          <div className="space-y-3">
            {results.map((r) => (
              <Card key={r.profileUrl} className="p-4">
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <p className="font-semibold leading-tight break-words">{displayName(r.name)}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1 text-xs text-muted-foreground items-center">
                      {r.country && <Badge variant="secondary">{r.country}</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" className="min-h-11 h-auto whitespace-normal py-2" onClick={() => openProfile(r)}>
                      <Trophy className="h-4 w-4 mr-1.5" />{t("fsOpenInApp")}
                    </Button>
                    <Button asChild size="sm" variant="outline" className="min-h-11 h-auto whitespace-normal py-2">
                      <a href={r.profileUrl} target="_blank" rel="noopener noreferrer"><Medal className="h-4 w-4 mr-1.5" />{t("fsProfile")}</a>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="min-h-11 h-auto whitespace-normal py-2">
                      <a href={resultsUrl(r.name)} target="_blank" rel="noopener noreferrer"><ListOrdered className="h-4 w-4 mr-1.5" />{t("fsResults")}</a>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
        <p className="text-xs text-center text-muted-foreground">{t("fsSource")}</p>
      </main>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent side="bottom" hideClose className="max-h-[90vh] overflow-y-auto rounded-t-2xl p-0 pb-safe">
          {open && (
            <div className="px-4 pt-4 pb-6 space-y-5">
              <SheetHeader className="flex-row items-start gap-2 space-y-0 text-left">
                <div className="flex-1 min-w-0">
                  <SheetTitle className="break-words">{displayName(open.name)}</SheetTitle>
                  {open.country && <SheetDescription>{open.country}</SheetDescription>}
                </div>
                <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => setOpen(null)} aria-label={t("close")} title={t("close")}>
                  <X className="h-5 w-5" />
                </Button>
              </SheetHeader>

              {profileLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
              {profileError && <p className="text-sm text-destructive">{t("fsError")}</p>}

              {profile && profile.medals.length === 0 && profile.results.length === 0 && profile.fights.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-6">{t("fsNoData")}</p>
              )}

              {profile && profile.medals.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5"><Medal className="h-4 w-4 text-primary" />{t("fsMedalCount")}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(["gold", "silver", "bronze"] as const).map((k) => (
                      <Card key={k} className="p-3 text-center">
                        <div className="text-xl">{k === "gold" ? "🥇" : k === "silver" ? "🥈" : "🥉"}</div>
                        <div className="text-2xl font-bold tabular-nums">{profile.medals.reduce((a, m) => a + m[k], 0)}</div>
                      </Card>
                    ))}
                  </div>
                  <Card className="divide-y divide-border">
                    {profile.medals.map((m) => (
                      <div key={m.event} className="flex items-center gap-2 px-3 py-2.5 text-sm">
                        <span className="flex-1 min-w-0 break-words">{m.event}</span>
                        <span className="tabular-nums text-muted-foreground whitespace-nowrap">
                          {m.gold > 0 && <span className="ml-2">🥇{m.gold}</span>}
                          {m.silver > 0 && <span className="ml-2">🥈{m.silver}</span>}
                          {m.bronze > 0 && <span className="ml-2">🥉{m.bronze}</span>}
                        </span>
                        <span className="font-semibold tabular-nums w-8 text-right" title={t("fsTotal")}>{m.total}</span>
                      </div>
                    ))}
                  </Card>
                </section>
              )}

              {profile && profile.results.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5"><ListOrdered className="h-4 w-4 text-primary" />{t("fsResultList")}</h3>
                  <Card className="divide-y divide-border">
                    {(showAll ? profile.results : profile.results.slice(0, 10)).map((r, i) => (
                      <div key={`${r.year}-${r.tournament}-${i}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                        <span className="w-8 text-center text-lg shrink-0">{placeMark(r.place)}</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium break-words leading-tight">{r.tournament}</p>
                          <p className="text-xs text-muted-foreground">{[r.city, r.weight, r.category].filter(Boolean).join(" · ")}</p>
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{r.year}</span>
                      </div>
                    ))}
                  </Card>
                  {!showAll && profile.results.length > 10 && (
                    <Button variant="outline" className="w-full h-11" onClick={() => setShowAll(true)}>
                      {t("fsShowAll")} ({profile.results.length})
                    </Button>
                  )}
                </section>
              )}

              {profile && profile.fights.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold flex items-center gap-1.5"><Swords className="h-4 w-4 text-primary" />{t("fsFights")}</h3>
                  <Card className="divide-y divide-border">
                    {(showAllFights ? profile.fights : profile.fights.slice(0, 10)).map((f, i) => (
                      <div key={`${f.year}-${i}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                        <Badge variant={f.won ? "default" : "secondary"} className="w-8 justify-center shrink-0">{f.won ? t("fsWinShort") : t("fsLossShort")}</Badge>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium break-words leading-tight">{t("fsVs")} {displayName(f.opponent)}</p>
                          <p className="text-xs text-muted-foreground break-words">{[f.round, f.tournament].filter(Boolean).join(" · ")}</p>
                        </div>
                        <div className="text-right shrink-0">
                          {f.score && <p className="font-semibold tabular-nums">{f.score}</p>}
                          <p className="text-xs text-muted-foreground tabular-nums">{f.year}</p>
                        </div>
                      </div>
                    ))}
                  </Card>
                  {!showAllFights && profile.fights.length > 10 && (
                    <Button variant="outline" className="w-full h-11" onClick={() => setShowAllFights(true)}>
                      {t("fsShowAll")} ({profile.fights.length})
                    </Button>
                  )}
                </section>
              )}

              <Button asChild variant="outline" className="w-full min-h-11 h-auto whitespace-normal py-2">
                <a href={open.profileUrl} target="_blank" rel="noopener noreferrer"><Medal className="h-4 w-4 mr-1.5" />{t("fsProfile")}</a>
              </Button>
              <p className="text-xs text-center text-muted-foreground">{t("fsSource")}</p>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
