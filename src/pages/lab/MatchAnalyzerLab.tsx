import { useEffect, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, Brain, Check, Pencil, Save, FileDown, RefreshCw, Plus, Sparkles, Trash2, Upload, X, Target, Shield, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { compressMatchVideo, formatMB, shouldCompress } from "@/lib/videoCompression";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import runnerIcon from "@/assets/runner-icon.png";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useMatchLabT } from "@/i18n/matchLab";
import { supabase } from "@/integrations/supabase/client";
import { useLanguage } from "@/i18n/LanguageContext";
import { ProCloudCtx, useProCloud, DrawLayer, ShareButton } from "@/components/match/ProCloudTools";

type Corner = "red" | "blue";
type Zone = "body" | "head";
interface Ev { id: string; t: number; corner: Corner; tech: string; zone: Zone; scored: boolean; pts: number; round: number; note?: string; src?: "ai"; conf?: number }
interface Match { id: string; title: string; red: string; blue: string; date: string; weight: string; rounds: number; videoUrl?: string; events: Ev[]; ai: boolean; report?: Report; framesUsed?: number; edited?: boolean; stale?: boolean; savedAt?: number }

const KICKS = [
  { id: "roundhouse", name: "Roundhouse", kr: "Dollyo Chagi", body: 2, head: 3 },
  { id: "back", name: "Back Kick", kr: "Dwi Chagi", body: 4, head: 5 },
  { id: "spinhook", name: "Spin Hook", kr: "Dwi Huryeo", body: 4, head: 5 },
  { id: "axe", name: "Axe Kick", kr: "Naeryeo Chagi", body: 2, head: 3 },
  { id: "side", name: "Side Kick", kr: "Yeop Chagi", body: 2, head: 3 },
  { id: "front", name: "Front Kick", kr: "Ap Chagi", body: 2, head: 3 },
  { id: "crescent", name: "Crescent", kr: "Bandal Chagi", body: 2, head: 3 },
  { id: "tornado", name: "Tornado", kr: "Tornado Chagi", body: 4, head: 5 },
];
const PUNCHES = [{ id: "punch", name: "Punch", kr: "Jireugi", body: 1, head: 1 }];
const ALL = [...KICKS, ...PUNCHES];
const techName = (id: string) => ALL.find((k) => k.id === id)?.name ?? id;

const RED = "hsl(var(--corner-red))";
const BLUE = "hsl(var(--corner-blue))";
const cc = (c: Corner) => (c === "red" ? RED : BLUE);
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const uid = () => Math.random().toString(36).slice(2, 10);

const DEMO_EVENTS: Ev[] = [
  { id: "d1", t: 8, corner: "red", tech: "crescent", zone: "body", scored: true, pts: 2, round: 1 },
  { id: "d2", t: 21, corner: "blue", tech: "roundhouse", zone: "body", scored: true, pts: 2, round: 1 },
  { id: "d3", t: 34, corner: "red", tech: "spinhook", zone: "head", scored: false, pts: 0, round: 1 },
  { id: "d4", t: 47, corner: "red", tech: "roundhouse", zone: "body", scored: true, pts: 2, round: 1 },
  { id: "d5", t: 63, corner: "blue", tech: "axe", zone: "head", scored: false, pts: 0, round: 1 },
  { id: "d6", t: 78, corner: "red", tech: "back", zone: "body", scored: true, pts: 4, round: 2 },
  { id: "d7", t: 92, corner: "blue", tech: "side", zone: "body", scored: true, pts: 2, round: 2 },
  { id: "d8", t: 105, corner: "red", tech: "crescent", zone: "body", scored: false, pts: 0, round: 2 },
  { id: "d9", t: 118, corner: "red", tech: "punch", zone: "body", scored: true, pts: 1, round: 2 },
  { id: "d10", t: 131, corner: "blue", tech: "front", zone: "body", scored: false, pts: 0, round: 3 },
];

const DEMO: Match = { id: "demo", title: "pol", red: "juaan", blue: "Milad", date: "2026-09-30", weight: "Feather (-68kg)", rounds: 3, events: DEMO_EVENTS, ai: false };
const LAB_KEY = "match_lab_matches_v1";

// Videos stay on this device (IndexedDB), keyed by match id.
const VDB = "match-lab-videos";
function vdb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(VDB, 1); r.onupgradeneeded = () => r.result.createObjectStore("v"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function vop<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await vdb();
  return new Promise((res, rej) => { const q = fn(db.transaction("v", mode).objectStore("v")); q.onsuccess = () => res(q.result as T); q.onerror = () => rej(q.error); });
}
const saveVideo = (id: string, b: Blob) => vop<void>("readwrite", (s) => s.put(b, id));
const loadVideo = (id: string) => vop<Blob | undefined>("readonly", (s) => s.get(id));
const removeVideo = (id: string) => vop<void>("readwrite", (s) => s.delete(id)).catch(() => undefined);
const WEIGHTS = ["Fin (-54kg)", "Fly (-58kg)", "Bantam (-63kg)", "Feather (-68kg)", "Light (-74kg)", "Welter (-80kg)", "Middle (-87kg)", "Heavy (+87kg)"];

export default function MatchAnalyzerLab() {
  const { athleteId } = useParams<{ athleteId?: string }>();
  return <CloudAnalyzer athleteParam={athleteId ?? "me"} />;
}

function Shell({ matches, update, onCreate, onDelete, readOnly, cloud }: {
  matches: Match[]; cloud?: { me: string; canEdit: boolean } | null; update: (m: Match) => void;
  onCreate: (m: Match, file: File | null) => void | Promise<void>; onDelete: (id: string) => void; readOnly?: boolean;
}) {
  const t = useMatchLabT();
  const navigate = useNavigate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const open = matches.find((m) => m.id === openId) || null;
  return (
    <ProCloudCtx.Provider value={cloud ?? null}>
    <div className="min-h-screen bg-background text-foreground pt-safe pb-safe">
      <Helmet><title>{t("title")} · Sportstalent</title><meta name="robots" content="noindex" /></Helmet>
      <div className="mx-auto max-w-7xl p-4 md:p-6 space-y-6">
        {open ? (
          <Studio match={open} onBack={() => setOpenId(null)} onChange={readOnly ? () => toast.error(t("readOnly")) : update} />
        ) : (
          <Hub matches={matches} onOpen={setOpenId} onNew={() => (readOnly ? toast.error(t("readOnly")) : matches.length >= MAX_MATCHES_PER_ATHLETE ? toast.error(t("matchLimit")) : setNewOpen(true))} onBack={() => navigate(-1)} onDelete={onDelete} />
        )}
      </div>
      <NewMatchDialog open={newOpen} onOpenChange={setNewOpen} onCreate={async (m, file) => { await onCreate(m, file); setOpenId(m.id); }} />
    </div>
    </ProCloudCtx.Provider>
  );
}

const markStale = (x: Match, m: Match): Match => {
  const stale = m.report && x.events !== m.events && m.report === x.report ? true : m.stale;
  return { ...m, stale };
};

function LocalAnalyzer() {
  const [matches, setMatches] = useState<Match[]>(() => {
    try { const raw = localStorage.getItem(LAB_KEY); if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) return arr; } } catch { /* ignore */ }
    return [DEMO];
  });
  useEffect(() => { try { localStorage.setItem(LAB_KEY, JSON.stringify(matches.map(({ videoUrl: _v, ...m }) => m))); } catch { /* quota */ } }, [matches]);
  const update = (m: Match) => setMatches((ms) => ms.map((x) => (x.id === m.id ? markStale(x, m) : x)));
  useEffect(() => {
    let alive = true;
    matches.filter((m) => !m.videoUrl).forEach(async (m) => {
      try { const b = await loadVideo(m.id); if (b && alive) { const url = URL.createObjectURL(b); setMatches((ms) => ms.map((x) => (x.id === m.id && !x.videoUrl ? { ...x, videoUrl: url } : x))); } } catch { /* ignore */ }
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Shell matches={matches} update={update}
      onCreate={async (m, file) => { if (file) { try { await saveVideo(m.id, file); } catch { /* quota */ } } setMatches((ms) => [m, ...ms]); }}
      onDelete={(id) => setMatches((ms) => { const m = ms.find((x) => x.id === id); if (m?.videoUrl) URL.revokeObjectURL(m.videoUrl); removeVideo(id); return ms.filter((x) => x.id !== id); })} />
  );
}

// Saved online and tied to the athlete (match_videos.pro_analysis). Only coaches can write.
export const MAX_MATCHES_PER_ATHLETE = 5;

function CloudAnalyzer({ athleteParam }: { athleteParam: string }) {
  const t = useMatchLabT();
  const [matches, setMatches] = useState<Match[]>([]);
  const [paths, setPaths] = useState<Record<string, string>>({});
  const [ctx, setCtx] = useState<{ me: string; athlete: string; club: string | null; coach: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }
      const athlete = athleteParam === "me" ? user.id : athleteParam;
      const [{ data: prof }, { data: role }] = await Promise.all([
        supabase.from("profiles").select("club_id").eq("user_id", athlete).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "coach").maybeSingle(),
      ]);
      setCtx({ me: user.id, athlete, club: (prof as any)?.club_id ?? null, coach: !!role });
      const { data: rows } = await supabase.from("match_videos").select("id, storage_path, pro_analysis")
        .eq("athlete_id", athlete).not("pro_analysis", "is", null).order("created_at", { ascending: false });
      const list: Match[] = []; const p: Record<string, string> = {};
      for (const r of (rows || []) as any[]) {
        const m = { ...(r.pro_analysis as Match), id: r.id } as Match;
        p[r.id] = r.storage_path;
        if (r.storage_path) {
          const { data } = await supabase.storage.from("match_videos").createSignedUrl(r.storage_path, 60 * 60 * 6);
          if (data?.signedUrl) m.videoUrl = data.signedUrl;
        }
        list.push(m);
      }
      setPaths(p); setMatches(list); setLoading(false);
    })();
  }, [athleteParam]);

  const persist = (m: Match) => {
    window.clearTimeout(timers.current[m.id]);
    timers.current[m.id] = window.setTimeout(async () => {
      const { videoUrl: _v, id: _i, ...data } = m;
      const { error } = await supabase.from("match_videos").update({ pro_analysis: data as any, title: m.title }).eq("id", m.id);
      if (error) toast.error(t("saveFailed"));
    }, 800);
  };
  const update = (m: Match) => setMatches((ms) => ms.map((x) => { if (x.id !== m.id) return x; const n = markStale(x, m); persist(n); return n; }));

  const onCreate = async (m: Match, file: File | null) => {
    if (!ctx) return;
    const { count } = await supabase.from("match_videos").select("id", { count: "exact", head: true }).eq("athlete_id", ctx.athlete).not("pro_analysis", "is", null);
    if ((count ?? matches.length) >= MAX_MATCHES_PER_ATHLETE) { toast.error(t("matchLimit")); return; }
    let path = "";
    if (file) {
      path = `${ctx.me}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("match_videos").upload(path, file, { upsert: false });
      if (error) { toast.error(t("saveFailed")); return; }
    }
    const { videoUrl, id: _i, ...data } = m;
    const { data: row, error } = await supabase.from("match_videos").insert({
      athlete_id: ctx.athlete, coach_id: ctx.me, club_id: ctx.club, title: m.title, storage_path: path,
      opponent_name: m.blue, match_date: m.date || null, discipline: "sparring", pro_analysis: data as any,
    }).select("id").single();
    if (error || !row) { if (path) await supabase.storage.from("match_videos").remove([path]); toast.error(t("saveFailed")); return; }
    m.id = row.id;
    setPaths((p) => ({ ...p, [row.id]: path }));
    setMatches((ms) => [{ ...m, videoUrl }, ...ms]);
    toast.success(t("savedOnline"));
  };

  const onDelete = async (id: string) => {
    const path = paths[id];
    const { error } = await supabase.from("match_videos").delete().eq("id", id);
    if (error) { toast.error(t("saveFailed")); return; }
    if (path) await supabase.storage.from("match_videos").remove([path]);
    setMatches((ms) => ms.filter((x) => x.id !== id));
  };

  if (loading) return <LogoLoader label={t("loading")} />;
  return <Shell matches={matches} update={update} onCreate={onCreate} onDelete={onDelete} readOnly={!ctx?.coach} cloud={ctx ? { me: ctx.me, canEdit: ctx.coach } : null} />;
}

function LogoLoader({ label }: { label: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background/85 backdrop-blur-sm animate-fade-in" role="status" aria-live="polite">
      <div className="logo-3d-stage relative h-32 w-32 flex items-center justify-center">
        <div className="logo-3d-glow absolute inset-0 rounded-full" />
        <img src={runnerIcon} alt="" className="logo-3d relative h-24 w-auto" />
      </div>
      <p className="text-sm font-semibold text-foreground">{label}</p>
    </div>
  );
}

function score(events: Ev[], c: Corner) {
  return events.filter((e) => e.corner === c && e.scored).reduce((s, e) => s + e.pts, 0);
}

function Hub({ matches, onOpen, onNew, onBack, onDelete }: { matches: Match[]; onOpen: (id: string) => void; onNew: () => void; onBack: () => void; onDelete: (id: string) => void }) {
  const t = useMatchLabT();
  const [delId, setDelId] = useState<string | null>(null);
  const delMatch = matches.find((m) => m.id === delId);
  const total = matches.reduce((s, m) => s + m.events.length, 0);
  const kpis = [
    [t("totalMatches"), matches.length], [t("inProgress"), matches.filter((m) => !!!m.report).length],
    [t("completed"), matches.filter((m) => !!m.report).length], [t("techniquesLogged"), total],
  ] as const;
  return (
    <>
      <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 me-1" />{t("back")}</Button>
      <div className="rounded-xl border bg-card p-6 flex flex-col md:flex-row md:items-center gap-4 justify-between">
        <div>
          <Badge variant="outline" className="mb-2 border-primary text-primary">{t("badge")}</Badge>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight">{t("title")}</h1>
          <p className="text-muted-foreground mt-1">{t("subtitle")}</p>
        </div>
        <div className="flex flex-col items-start md:items-end gap-1">
          <Button className="h-11" onClick={onNew} disabled={matches.length >= MAX_MATCHES_PER_ATHLETE}><Plus className="h-4 w-4 me-1" />{t("newAnalysis")}</Button>
          <span className="text-xs text-muted-foreground">{t("matchesUsed").replace("{n}", String(Math.min(matches.length, MAX_MATCHES_PER_ATHLETE)))}</span>
        </div>
      </div>
      {matches.length >= MAX_MATCHES_PER_ATHLETE && (
        <div role="status" className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">{t("matchLimit")}</div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map(([l, v]) => (
          <Card key={l}><CardContent className="p-4"><div className="text-3xl font-black">{v}</div><div className="text-xs text-muted-foreground uppercase tracking-wide">{l}</div></CardContent></Card>
        ))}
      </div>
      <h2 className="text-lg font-bold">{t("recent")}</h2>
      <div className="grid md:grid-cols-2 gap-3">
        {matches.map((m) => (
          <Card key={m.id} className="hover:border-primary transition-colors">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-bold">{m.title}</div>
                <div className="flex gap-2">
                  {m.id === "demo" && <Badge variant="secondary">{t("demo")}</Badge>}
                  <Badge variant={!!m.report ? "default" : "outline"}>{!!m.report ? t("completed") : t("inProgress")}</Badge>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold" style={{ color: RED }}>{m.red}</span>
                <span className="font-black text-xl">{score(m.events, "red")} – {score(m.events, "blue")}</span>
                <span className="font-semibold" style={{ color: BLUE }}>{m.blue}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{m.date} · {m.weight} · {m.events.length} {t("techniquesLogged").toLowerCase()}</span>
                <div className="flex gap-2 shrink-0"><Button size="icon" variant="ghost" className="h-9 w-9" title={t("delete")} aria-label={t("delete")} onClick={() => setDelId(m.id)}><Trash2 className="h-4 w-4" /></Button><Button size="sm" variant="outline" onClick={() => onOpen(m.id)}>{t("open")}</Button></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <AlertDialog open={!!delId} onOpenChange={(o) => !o && setDelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{delMatch ? `${delMatch.title}: ${delMatch.red} vs ${delMatch.blue}. ` : ""}{t("deleteDesc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (delId) onDelete(delId); setDelId(null); toast.success(t("deleted")); }}>{t("delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function NewMatchDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (o: boolean) => void; onCreate: (m: Match, file: File | null) => Promise<void> | void }) {
  const t = useMatchLabT();
  const [f, setF] = useState({ title: "", red: "", blue: "", date: new Date().toISOString().slice(0, 10), weight: WEIGHTS[3], rounds: 3 });
  const [rawFile, setFile] = useState<File | null>(null);
  const ok = f.title && f.red && f.blue;
  const [loading, setLoading] = useState(false);
  const [compressPct, setCompressPct] = useState<number | null>(null);
  const submit = async () => {
    let videoUrl: string | undefined;
    let file = rawFile;
    if (file && shouldCompress(file.size)) {
      setCompressPct(0);
      const before = file.size;
      file = await compressMatchVideo(file, setCompressPct);
      setCompressPct(null);
      if (file.size < before) toast.success(t("compressedFromTo").replace("{from}", formatMB(before)).replace("{to}", formatMB(file.size)));
    }
    if (file) {
      setLoading(true);
      videoUrl = URL.createObjectURL(file);
      const ok = await new Promise<boolean>((res) => {
        const v = document.createElement("video"); v.preload = "metadata"; v.muted = true;
        v.onloadeddata = () => res(true); v.onerror = () => res(false); v.src = videoUrl!;
        setTimeout(() => res(true), 20000);
      });
      await new Promise((r) => setTimeout(r, 600));
      setLoading(false);
      if (!ok) { URL.revokeObjectURL(videoUrl); toast.error(t("videoError")); return; }
    }
    const id = uid();
    setLoading(true);
    try { await onCreate({ id, ...f, videoUrl, events: [], ai: false }, file); } finally { setLoading(false); }
    onOpenChange(false); setFile(null); setF({ ...f, title: "", red: "", blue: "" });
  };
  return (
    <>
    {compressPct !== null && <LogoLoader label={`${t("compressing")} ${compressPct}%`} />}
    {loading && <LogoLoader label={t("uploading")} />}
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("newAnalysis")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>{t("matchTitle")}</Label><Input className="h-11" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label style={{ color: RED }}>{t("redCorner")}</Label><Input className="h-11" value={f.red} onChange={(e) => setF({ ...f, red: e.target.value })} /></div>
            <div><Label style={{ color: BLUE }}>{t("blueCorner")}</Label><Input className="h-11" value={f.blue} onChange={(e) => setF({ ...f, blue: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>{t("date")}</Label><Input type="date" className="h-11" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></div>
            <div><Label>{t("weightClass")}</Label>
              <select className="h-11 w-full rounded-md border bg-background px-2 text-sm" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })}>
                {WEIGHTS.map((w) => <option key={w}>{w}</option>)}
              </select></div>
            <div><Label>{t("rounds")}</Label>
              <select className="h-11 w-full rounded-md border bg-background px-2 text-sm" value={f.rounds} onChange={(e) => setF({ ...f, rounds: +e.target.value })}>
                {[1, 2, 3, 4, 5].map((r) => <option key={r} value={r}>{r}</option>)}
              </select></div>
          </div>
          <label className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-6 cursor-pointer hover:border-primary">
            <Upload className="h-6 w-6 text-muted-foreground" />
            <span className="text-sm font-medium">{rawFile ? `${rawFile.name} · ${formatMB(rawFile.size)}` : t("video")}</span>
            <span className="text-xs text-muted-foreground text-center">{t("videoHintCompress")}</span>
            <input type="file" accept="video/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button disabled={!ok || loading || compressPct !== null} onClick={submit}>{t("start")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

function Studio({ match, onBack, onChange }: { match: Match; onBack: () => void; onChange: (m: Match) => void }) {
  const t = useMatchLabT();
  const vref = useRef<HTMLVideoElement>(null);
  const cloud = useProCloud();
  const [time, setTime] = useState(0);
  const [round, setRound] = useState(1);
  const [corner, setCorner] = useState<Corner>("red");
  const [zone, setZone] = useState<Zone>("body");
  const [scored, setScored] = useState(true);
  const [cat, setCat] = useState<"kicks" | "punches">("kicks");
  const [note, setNote] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [stage, setStage] = useState<"frames" | "ai">("ai");
  const events = useMemo(() => [...match.events].sort((a, b) => a.t - b.t), [match.events]);
  const red = score(events, "red"), blue = score(events, "blue");

  const now = () => (vref.current ? vref.current.currentTime : time);
  const add = (tech: string) => {
    const k = ALL.find((x) => x.id === tech)!;
    const ev: Ev = { id: uid(), t: Math.round(now()), corner, tech, zone, scored, pts: scored ? k[zone] : 0, round, note: note || undefined };
    onChange({ ...match, events: [...match.events, ev] }); setNote("");
  };
  const adjust = (c: Corner, d: number) => {
    if (d > 0) onChange({ ...match, events: [...match.events, { id: uid(), t: Math.round(now()), corner: c, tech: "punch", zone: "body", scored: true, pts: 1, round }] });
    else {
      const last = [...match.events].reverse().find((e) => e.corner === c && e.scored);
      if (last) onChange({ ...match, events: match.events.filter((e) => e.id !== last.id) });
    }
  };
  const seek = (s: number) => { if (vref.current) vref.current.currentTime = s; setTime(s); };
  const { locale } = useLanguage();
  const runAi = async () => {
    setAnalyzing(true);
    try {
      setStage("frames");
      const frames = match.videoUrl ? await extractFrames(match.videoUrl, 40) : [];
      setStage("ai");
      const { data, error } = await supabase.functions.invoke("match-lab-analyze", {
        body: { frames, events: match.events, weight: match.weight, rounds: match.rounds, language: locale },
      });
      if (error || !data?.report) {
        let code = data?.error || "ai_error";
        try { const body = await (error as { context?: Response })?.context?.json(); if (body?.error) code = body.error; } catch { /* ignore */ }
        throw new Error(code);
      }
      const rep = data.report as Report;
      // Put the AI's detected events straight on the timeline (marked "AI") so the coach can correct them.
      const aiEvents: Ev[] = (rep.detected ?? []).filter((d) => ALL.some((k) => k.id === d.tech)).map((d) => {
        const k = ALL.find((x) => x.id === d.tech)!; const zone: Zone = d.zone === "head" ? "head" : "body";
        return { id: uid(), t: Math.round(d.t || 0), corner: (d.corner === "blue" ? "blue" : "red") as Corner, tech: d.tech, zone, scored: !!d.scored, pts: d.scored ? k[zone] : 0, round: Math.min(match.rounds, Math.floor((d.t || 0) / 120) + 1), src: "ai", conf: n(d.confidence) };
      });
      // Never remove existing events on re-analysis — only add new ones that are not already there (same corner within 2 s).
      const fresh = aiEvents.filter((a) => !match.events.some((e) => e.corner === a.corner && Math.abs(e.t - a.t) <= 2));
      onChange({ ...match, ai: true, events: [...match.events, ...fresh], report: { ...rep, detected: [] }, framesUsed: data.framesUsed, edited: false, stale: false, savedAt: Date.now() });
      if (fresh.length) toast.success(t("aiAdded")); else toast.info(t("aiNoEvents"));
    } catch (e) {
      console.error(e);
      const code = (e as Error)?.message;
      toast.error(code === "ai_blocked" || code === "no_credits" ? t("aiLimit") : code === "rate_limited" ? t("aiBusy") : t("aiError"));
    } finally { setAnalyzing(false); }
  };
  const list = cat === "kicks" ? KICKS : PUNCHES;
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [editing, setEditing] = useState<Ev | null>(null);
  const requestRun = () => (match.edited ? setConfirmOverwrite(true) : runAi());

  return (
    <>
      {analyzing && <LogoLoader label={stage === "frames" ? t("stageFrames") : t("stageAi")} />}
      <AlertDialog open={confirmOverwrite} onOpenChange={setConfirmOverwrite}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{t("overwriteTitle")}</AlertDialogTitle><AlertDialogDescription>{t("overwriteDesc")}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>{t("cancel")}</AlertDialogCancel><AlertDialogAction onClick={() => runAi()}>{t("overwrite")}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <EditEventDialog ev={editing} rounds={match.rounds} onClose={() => setEditing(null)} onSave={(ev) => { onChange({ ...match, events: match.events.map((x) => (x.id === ev.id ? { ...ev, src: undefined, conf: undefined } : x)) }); setEditing(null); }} />
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 me-1" />{t("back")}</Button>
        <div className="min-w-0 flex-1">
          <h1 className="font-black text-xl truncate">{match.title}: {match.red} vs {match.blue}</h1>
          <p className="text-xs text-muted-foreground">{match.date} · {match.weight}</p>
        </div>
        {cloud && <ShareButton videoId={match.id} />}
        {match.report && <Button variant="outline" className="h-11 me-12" onClick={() => exportPdf(match, t)}><FileDown className="h-4 w-4 me-1" />{t("exportPdf")}</Button>}
      </div>
      {match.report && match.stale && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/50 bg-primary/10 p-3">
          <p className="text-sm flex-1 min-w-[200px]">{t("stale")}</p>
          <Button className="h-11" onClick={requestRun} disabled={analyzing}><RefreshCw className="h-4 w-4 me-1" />{t("updateAnalysis")}</Button>
        </div>
      )}
      <div className="grid lg:grid-cols-[1.3fr_1fr_0.8fr] gap-4">
        {/* Video + scoreboard */}
        <div className="space-y-3">
          <div className="relative aspect-video rounded-lg overflow-hidden border bg-muted flex items-center justify-center">
            {match.videoUrl ? (
              <>
              <video ref={vref} src={match.videoUrl} controls playsInline className="w-full h-full" onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} />
              {cloud && <DrawLayer videoId={match.id} videoRef={vref} time={time} />}
              </>
            ) : (
              <div className="text-center text-muted-foreground text-sm p-6"><Play className="h-8 w-8 mx-auto mb-2" />{t("noVideo")}</div>
            )}
          </div>
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
                <div className="flex gap-1">
                  {Array.from({ length: match.rounds }, (_, i) => (
                    <Button key={i} size="sm" variant={round === i + 1 ? "default" : "outline"} className="h-8 px-2" onClick={() => setRound(i + 1)}>{t("round")} {i + 1}</Button>
                  ))}
                </div>
                <span className="text-muted-foreground">{fmt(time)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(["red", "blue"] as Corner[]).map((c) => (
                  <div key={c} className="rounded-lg p-3 text-center border-2" style={{ borderColor: cc(c) }}>
                    <div className="text-xs font-bold uppercase" style={{ color: cc(c) }}>{c === "red" ? match.red : match.blue}</div>
                    <div className="text-5xl font-black my-1">{c === "red" ? red : blue}</div>
                    <div className="flex gap-2 justify-center">
                      <Button size="sm" variant="outline" className="h-11 w-11" onClick={() => adjust(c, -1)}>−</Button>
                      <Button size="sm" className="h-11" onClick={() => adjust(c, 1)}>+1</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="manual" className="min-w-0">
          <TabsList className="grid grid-cols-4 w-full">
            <TabsTrigger value="manual">{t("manual")}</TabsTrigger>
            <TabsTrigger value="ai">{t("ai")}</TabsTrigger>
            <TabsTrigger value="stats">{t("stats")}</TabsTrigger>
            <TabsTrigger value="coach">{t("coaching")}</TabsTrigger>
          </TabsList>
          <TabsContent value="manual" className="space-y-3">
            <Seg options={[["red", t("red")], ["blue", t("blue")]]} value={corner} onChange={(v) => setCorner(v as Corner)} colorFor={(v) => cc(v as Corner)} />
            <Seg options={[["body", t("body")], ["head", t("head")]]} value={zone} onChange={(v) => setZone(v as Zone)} icons={{ body: Shield, head: Target }} />
            <Seg options={[["1", t("scored")], ["0", t("miss")]]} value={scored ? "1" : "0"} onChange={(v) => setScored(v === "1")} icons={{ "1": Check, "0": X }} />
            <Seg options={[["kicks", t("kicks")], ["punches", t("punches")]]} value={cat} onChange={(v) => setCat(v as "kicks" | "punches")} />
            <div className="grid grid-cols-2 gap-2">
              {list.map((k) => (
                <button key={k.id} onClick={() => add(k.id)} className="rounded-lg border p-3 text-start hover:border-primary active:scale-[0.98] transition min-h-11">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{k.name}</span>
                    <Badge variant="secondary">+{k[zone]}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">{k.kr}</div>
                </button>
              ))}
            </div>
            <Input className="h-11" placeholder={t("note")} value={note} onChange={(e) => setNote(e.target.value)} />
          </TabsContent>
          <TabsContent value="ai"><AiPanel match={match} analyzing={analyzing} onRun={requestRun} onPersist={() => onChange({ ...match, savedAt: Date.now() })} onSave={(r) => { const clean = (sd?: Side) => sd && { ...sd, dominant: unlines(lines(sd.dominant)), strengths: unlines(lines(sd.strengths)), improve: unlines(lines(sd.improve)) }; onChange({ ...match, edited: true, report: { ...r, red: clean(r.red), blue: clean(r.blue) } }); }} onApply={() => { const det = (match.report?.detected ?? []).filter((d) => ALL.some((k) => k.id === d.tech)).map((d) => { const k = ALL.find((x) => x.id === d.tech)!; const zone: Zone = d.zone === "head" ? "head" : "body"; return { id: uid(), t: Math.round(d.t || 0), corner: (d.corner === "blue" ? "blue" : "red") as Corner, tech: d.tech, zone, scored: !!d.scored, pts: d.scored ? k[zone] : 0, round: Math.min(match.rounds, Math.floor((d.t || 0) / 120) + 1) }; }); onChange({ ...match, events: [...match.events, ...det], report: match.report ? { ...match.report, detected: [] } : match.report }); toast.success(t("applied")); }} /></TabsContent>
          <TabsContent value="stats"><StatsPanel match={match} events={events} /></TabsContent>
          <TabsContent value="coach"><CoachPanel match={match} /></TabsContent>
        </Tabs>

        {/* Timeline */}
        <Card className="min-w-0">
          <CardHeader className="pb-2"><CardTitle className="text-base">{t("timeline")}</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-[70vh] overflow-y-auto">
            {events.length === 0 && <p className="text-sm text-muted-foreground">{t("noEvents")}</p>}
            {events.map((e) => (
              <div key={e.id} className="flex items-center gap-2 rounded-md border p-2 border-s-4 cursor-pointer hover:bg-muted" style={{ borderInlineStartColor: cc(e.corner) }} onClick={() => seek(e.t)}>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate flex items-center gap-1">{techName(e.tech)}{e.src === "ai" && <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{t("aiTag")}{e.conf ? ` ${e.conf}%` : ""}</Badge>}</div>
                  <div className="text-xs text-muted-foreground">{fmt(e.t)} · {t("round")} {e.round} · {t(e.zone)}</div>
                </div>
                <Badge variant={e.scored ? "default" : "outline"}>{e.scored ? `+${e.pts}` : t("miss")}</Badge>
                <Button size="icon" variant="ghost" className="h-8 w-8" title={t("editEvent")} aria-label={t("editEvent")} onClick={(x) => { x.stopPropagation(); setEditing(e); }}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" className="h-8 w-8" title="✕" onClick={(x) => { x.stopPropagation(); onChange({ ...match, events: match.events.filter((y) => y.id !== e.id) }); }}><Trash2 className="h-4 w-4" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Seg({ options, value, onChange, colorFor, icons }: { options: [string, string][]; value: string; onChange: (v: string) => void; colorFor?: (v: string) => string; icons?: Record<string, React.ComponentType<{ className?: string }>> }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map(([v, l]) => {
        const active = v === value; const Icon = icons?.[v];
        const col = colorFor?.(v);
        return (
          <button key={v} onClick={() => onChange(v)} className={`h-11 rounded-lg border-2 font-bold text-sm flex items-center justify-center gap-1 transition ${active ? "bg-primary/10" : "opacity-60"}`}
            style={{ borderColor: active ? col ?? "hsl(var(--primary))" : undefined, color: col }}>
            {Icon && <Icon className="h-4 w-4" />}{l}
          </button>
        );
      })}
    </div>
  );
}

function Bar({ label, value, max = 100, suffix = "" }: { label: string; value: number; max?: number; suffix?: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs"><span>{label}</span><span className="font-bold">{value}{suffix}</span></div>
      <Progress value={(value / max) * 100} className="h-2" />
    </div>
  );
}

type Side = { style?: string; dominant?: string[]; strengths?: string[]; improve?: string[] };
type CoachSide = { focus?: string[]; technique?: { name?: string; tips?: string[]; drills?: string[] }; strategy?: string[]; physical?: string[]; mental?: string[] };
interface Report {
  winner?: Corner; summary?: string; red?: Side; blue?: Side;
  fightIq?: Record<string, number>; ring?: { centerControlPct?: number; reactionMs?: number; counterRatePct?: number; attacksPerMin?: number };
  momentum?: { t: number; corner: Corner; text: string }[]; mechanics?: Record<string, number>;
  detected?: { t: number; corner: Corner; tech: string; zone: Zone; scored: boolean; confidence?: number }[];
  coaching?: { red?: CoachSide; blue?: CoachSide };
}

/** Grab evenly spaced, downscaled JPEG frames from a local video. */
async function extractFrames(url: string, count: number): Promise<{ t: number; data: string }[]> {
  const v = document.createElement("video");
  v.src = url; v.muted = true; v.playsInline = true; v.preload = "auto";
  await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error("video")); });
  const dur = v.duration || 0; if (!dur || !isFinite(dur)) return [];
  const w = 480, h = Math.round((v.videoHeight / Math.max(1, v.videoWidth)) * w) || 270;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const ctx = c.getContext("2d")!;
  const out: { t: number; data: string }[] = [];
  for (let i = 0; i < count; i++) {
    const t = (dur * (i + 0.5)) / count;
    await new Promise<void>((res) => { v.onseeked = () => res(); v.currentTime = t; });
    ctx.drawImage(v, 0, 0, w, h);
    out.push({ t: Math.round(t), data: c.toDataURL("image/jpeg", 0.6) });
  }
  return out;
}

const n = (x: unknown, d = 0) => (typeof x === "number" && isFinite(x) ? Math.round(x) : d);

function AiPanel({ match, analyzing, onRun, onApply, onSave, onPersist }: { match: Match; analyzing: boolean; onRun: () => void; onApply: () => void; onSave: (r: Report) => void; onPersist: () => void }) {
  const t = useMatchLabT();
  const [draft, setDraft] = useState<Report | null>(null);
  const r = match.report;
  const runBtn = (
    <Button className="h-11" onClick={onRun} disabled={analyzing}><Sparkles className="h-4 w-4 me-1" />{analyzing ? t("analyzing") : t("analyzeAi")}</Button>
  );
  if (!r) return (
    <Card><CardContent className="p-6 text-center space-y-3">
      <Sparkles className="h-8 w-8 mx-auto text-primary" />
      {runBtn}
      <p className="text-xs text-muted-foreground">{match.videoUrl ? t("aiReal") : t("aiNoVideo")}</p>
    </CardContent></Card>
  );
  if (draft) return <ReportEditor match={match} draft={draft} setDraft={setDraft} onCancel={() => setDraft(null)} onSave={() => { onSave(draft); setDraft(null); toast.success(t("saved")); }} />;
  const iq = r.fightIq ?? {}; const ring = r.ring ?? {}; const mech = r.mechanics ?? {};
  return (
    <div className="space-y-3 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{t("framesUsed")}: {match.framesUsed ?? 0}{match.edited && <Badge variant="secondary" className="ms-2">{t("edited")}</Badge>}</p>
        <Button size="sm" variant="outline" onClick={onRun} disabled={analyzing}>{analyzing ? t("analyzing") : t("reanalyze")}</Button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={() => setDraft(JSON.parse(JSON.stringify(r)))}><Pencil className="h-4 w-4 me-1" />{t("edit")}</Button>
        <Button className="h-11" onClick={() => { onPersist(); toast.success(t("saved")); }}><Save className="h-4 w-4 me-1" />{t("saveAnalysis")}</Button>
      </div>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("report")}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {r.summary && <p className="text-sm">{r.summary}</p>}
          {(["red", "blue"] as Corner[]).map((c) => { const sd = r[c] ?? {}; return (
            <div key={c} className="rounded-lg border p-3 space-y-2 border-s-4" style={{ borderInlineStartColor: cc(c) }}>
              <div className="flex items-center justify-between">
                <span className="font-bold" style={{ color: cc(c) }}>{c === "red" ? match.red : match.blue}</span>
                {r.winner === c && <Badge>{t("winner")}</Badge>}
              </div>
              {sd.style && <p className="text-xs text-muted-foreground">{t("style")}: {sd.style}</p>}
              <div className="flex flex-wrap gap-1">{(sd.dominant ?? []).map((x) => <Badge key={x} variant="secondary">{x}</Badge>)}</div>
              <div className="text-xs space-y-1">
                <div className="font-semibold">{t("strengths")}</div>
                {(sd.strengths ?? []).map((k) => <div key={k} className="flex gap-1"><Check className="h-3 w-3 mt-0.5 shrink-0 text-primary" />{k}</div>)}
                <div className="font-semibold pt-1">{t("improve")}</div>
                {(sd.improve ?? []).map((k) => <div key={k} className="flex gap-1"><X className="h-3 w-3 mt-0.5 shrink-0 text-destructive" />{k}</div>)}
              </div>
            </div>
          ); })}
        </CardContent>
      </Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><Brain className="h-4 w-4" />{t("fightIq")} · {n(iq.score)} <span className="text-xs font-normal" style={{ color: RED }}>{match.red}</span></CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {["distance", "timing", "adaptability", "setups", "defense", "pressure"].map((k) => <Bar key={k} label={t(k)} value={n(iq[k])} />)}
        </CardContent>
      </Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("ringControl")}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-center">
          {[[t("center"), `${n(ring.centerControlPct)}%`], [t("reaction"), `${n(ring.reactionMs)} ms`], [t("counterRate"), `${n(ring.counterRatePct)}%`], [t("attacksMin"), String(ring.attacksPerMin ?? 0)]].map(([l, v]) => (
            <div key={l} className="rounded-md border p-2"><div className="text-lg font-black">{v}</div><div className="text-[11px] text-muted-foreground">{l}</div></div>
          ))}
        </CardContent>
      </Card>
      {(r.momentum ?? []).length > 0 && <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("momentum")}</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {(r.momentum ?? []).map((m, i) => (
            <div key={i} className="flex gap-2"><span className="font-mono text-xs w-10 shrink-0" style={{ color: cc(m.corner === "blue" ? "blue" : "red") }}>{fmt(n(m.t))}</span>{m.text}</div>
          ))}
        </CardContent>
      </Card>}
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("mechanics")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {["chamber", "pivot", "balance", "recovery", "hip", "flexibility"].map((k) => <Bar key={k} label={t(k)} value={n(mech[k])} max={10} suffix="/10" />)}
        </CardContent>
      </Card>
      {(r.detected ?? []).length > 0 && <Card><CardHeader className="pb-2 flex-row items-center justify-between"><CardTitle className="text-base">{t("detected")}</CardTitle>
        <Button size="sm" onClick={onApply}><Check className="h-4 w-4 me-1" />{t("applyAll")}</Button></CardHeader>
        <CardContent className="space-y-2">
          {(r.detected ?? []).map((e, i) => (
            <div key={i} className="flex justify-between text-sm border-s-4 ps-2" style={{ borderInlineStartColor: cc(e.corner === "blue" ? "blue" : "red") }}>
              <span>{fmt(n(e.t))} · {techName(e.tech)} · {t(e.zone === "head" ? "head" : "body")}</span><span className="text-muted-foreground">{n(e.confidence)}%</span>
            </div>
          ))}
        </CardContent>
      </Card>}
      <div className="sticky bottom-20 z-20 flex justify-end">
        <Button className="h-11 shadow-lg" onClick={() => setDraft(JSON.parse(JSON.stringify(r)))}><Pencil className="h-4 w-4 me-1" />{t("edit")}</Button>
      </div>
    </div>
  );
}

const lines = (a?: string[]) => (a ?? []).join("\n");
const unlines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const clamp = (v: string, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

function ReportEditor({ match, draft, setDraft, onCancel, onSave }: { match: Match; draft: Report; setDraft: (r: Report) => void; onCancel: () => void; onSave: () => void }) {
  const t = useMatchLabT();
  const set = (patch: Partial<Report>) => setDraft({ ...draft, ...patch });
  const setSide = (c: Corner, patch: Partial<Side>) => set({ [c]: { ...(draft[c] ?? {}), ...patch } } as Partial<Report>);
  const num = (label: string, value: number, max: number, onV: (v: number) => void) => (
    <div key={label} className="space-y-1"><Label className="text-xs">{label}</Label>
      <Input type="number" inputMode="numeric" min={0} max={max} className="h-11" value={value} onChange={(e) => onV(clamp(e.target.value, max))} /></div>
  );
  const iq = draft.fightIq ?? {}; const mech = draft.mechanics ?? {}; const ring = draft.ring ?? {};
  return (
    <div className="space-y-3 pb-24">
      <p className="text-xs text-muted-foreground">{t("editHint")}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={onCancel}>{t("discard")}</Button>
        <Button className="h-11" onClick={onSave}><Save className="h-4 w-4 me-1" />{t("save")}</Button>
      </div>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("report")}</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1"><Label className="text-xs">{t("summary")}</Label>
            <Textarea rows={3} value={draft.summary ?? ""} onChange={(e) => set({ summary: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">{t("winner")}</Label>
            <Seg options={[["red", match.red], ["blue", match.blue]]} value={draft.winner ?? ""} onChange={(v) => set({ winner: v as Corner })} colorFor={(v) => cc(v as Corner)} /></div>
          {(["red", "blue"] as Corner[]).map((c) => { const sd = draft[c] ?? {}; return (
            <div key={c} className="rounded-lg border p-3 space-y-2 border-s-4" style={{ borderInlineStartColor: cc(c) }}>
              <span className="font-bold" style={{ color: cc(c) }}>{c === "red" ? match.red : match.blue}</span>
              <div className="space-y-1"><Label className="text-xs">{t("style")}</Label><Input className="h-11" value={sd.style ?? ""} onChange={(e) => setSide(c, { style: e.target.value })} /></div>
              <div className="space-y-1"><Label className="text-xs">{t("dominant")} · {t("onePerLine")}</Label><Textarea rows={2} value={lines(sd.dominant)} onChange={(e) => setSide(c, { dominant: e.target.value.split("\n") })} /></div>
              <div className="space-y-1"><Label className="text-xs">{t("strengths")} · {t("onePerLine")}</Label><Textarea rows={3} value={lines(sd.strengths)} onChange={(e) => setSide(c, { strengths: e.target.value.split("\n") })} /></div>
              <div className="space-y-1"><Label className="text-xs">{t("improve")} · {t("onePerLine")}</Label><Textarea rows={3} value={lines(sd.improve)} onChange={(e) => setSide(c, { improve: e.target.value.split("\n") })} /></div>
            </div>
          ); })}
        </CardContent>
      </Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("fightIq")} (0–100)</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {["score", "distance", "timing", "adaptability", "setups", "defense", "pressure"].map((k) => num(k === "score" ? t("fightIq") : t(k), n(iq[k]), 100, (v) => set({ fightIq: { ...iq, [k]: v } })))}
        </CardContent>
      </Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("ringControl")}</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {num(`${t("center")} %`, n(ring.centerControlPct), 100, (v) => set({ ring: { ...ring, centerControlPct: v } }))}
          {num(`${t("reaction")} ms`, n(ring.reactionMs), 5000, (v) => set({ ring: { ...ring, reactionMs: v } }))}
          {num(`${t("counterRate")} %`, n(ring.counterRatePct), 100, (v) => set({ ring: { ...ring, counterRatePct: v } }))}
          {num(t("attacksMin"), n(ring.attacksPerMin), 200, (v) => set({ ring: { ...ring, attacksPerMin: v } }))}
        </CardContent>
      </Card>
      {(draft.momentum ?? []).length > 0 && <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("momentum")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(draft.momentum ?? []).map((m, i) => (
            <div key={i} className="flex gap-2 items-start">
              <span className="font-mono text-xs w-10 shrink-0 pt-3" style={{ color: cc(m.corner === "blue" ? "blue" : "red") }}>{fmt(n(m.t))}</span>
              <Textarea rows={2} value={m.text} onChange={(e) => set({ momentum: (draft.momentum ?? []).map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })} />
              <Button size="icon" variant="ghost" className="h-11 w-11 shrink-0" title={t("removeItem")} aria-label={t("removeItem")} onClick={() => set({ momentum: (draft.momentum ?? []).filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </CardContent>
      </Card>}
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("mechanics")} (0–10)</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {["chamber", "pivot", "balance", "recovery", "hip", "flexibility"].map((k) => num(t(k), n(mech[k]), 10, (v) => set({ mechanics: { ...mech, [k]: v } })))}
        </CardContent>
      </Card>
      {(draft.detected ?? []).length > 0 && <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("detected")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(draft.detected ?? []).map((e, i) => (
            <div key={i} className="flex items-center justify-between text-sm border-s-4 ps-2" style={{ borderInlineStartColor: cc(e.corner === "blue" ? "blue" : "red") }}>
              <span>{fmt(n(e.t))} · {techName(e.tech)} · {t(e.zone === "head" ? "head" : "body")}</span>
              <Button size="icon" variant="ghost" className="h-11 w-11" title={t("removeItem")} aria-label={t("removeItem")} onClick={() => set({ detected: (draft.detected ?? []).filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </CardContent>
      </Card>}
      <div className="sticky bottom-20 z-20 flex justify-end gap-2 rounded-lg border bg-card/95 p-2 shadow-lg backdrop-blur">
        <Button variant="outline" className="h-11" onClick={onCancel}>{t("discard")}</Button>
        <Button className="h-11" onClick={onSave}><Save className="h-4 w-4 me-1" />{t("save")}</Button>
      </div>
    </div>
  );
}

function StatsPanel({ match, events }: { match: Match; events: Ev[] }) {
  const t = useMatchLabT();
  const st = (c: Corner) => {
    const e = events.filter((x) => x.corner === c); const h = e.filter((x) => x.scored);
    return { a: e.length, h: h.length, acc: e.length ? Math.round((h.length / e.length) * 100) : 0, p: h.reduce((s, x) => s + x.pts, 0) };
  };
  const r = st("red"), b = st("blue");
  const used = ALL.map((k) => ({ k, r: events.filter((e) => e.tech === k.id && e.corner === "red").length, b: events.filter((e) => e.tech === k.id && e.corner === "blue").length })).filter((x) => x.r + x.b > 0);
  const max = Math.max(1, ...used.map((x) => Math.max(x.r, x.b)));
  return (
    <div className="space-y-3">
      <Card><CardContent className="p-4">
        <table className="w-full text-sm">
          <thead><tr className="text-xs text-muted-foreground"><th className="text-start" /><th style={{ color: RED }}>{match.red}</th><th style={{ color: BLUE }}>{match.blue}</th></tr></thead>
          <tbody className="text-center font-bold">
            {[[t("attempts"), r.a, b.a], [t("hits"), r.h, b.h], [t("accuracy"), `${r.acc}%`, `${b.acc}%`], [t("points"), r.p, b.p]].map(([l, x, y]) => (
              <tr key={l as string} className="border-t"><td className="text-start font-normal py-2">{l}</td><td>{x}</td><td>{y}</td></tr>
            ))}
          </tbody>
        </table>
      </CardContent></Card>
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("usage")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {used.map(({ k, r, b }) => (
            <div key={k.id} className="text-xs space-y-1">
              <div>{k.name}</div>
              <div className="h-2 rounded" style={{ width: `${(r / max) * 100}%`, background: RED, minWidth: r ? 4 : 0 }} />
              <div className="h-2 rounded" style={{ width: `${(b / max) * 100}%`, background: BLUE, minWidth: b ? 4 : 0 }} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function CoachPanel({ match }: { match: Match }) {
  const t = useMatchLabT();
  const [who, setWho] = useState<Corner>("red");
  const cs = match.report?.coaching?.[who];
  if (!cs) return <Card><CardContent className="p-6 text-sm text-muted-foreground text-center">{t("coachEmpty")}</CardContent></Card>;
  const li = (xs?: string[]) => (xs ?? []).map((k) => <div key={k}>• {k}</div>);
  return (
    <div className="space-y-3">
      <Seg options={[["red", match.red], ["blue", match.blue]]} value={who} onChange={(v) => setWho(v as Corner)} colorFor={(v) => cc(v as Corner)} />
      <Card><CardHeader className="pb-2"><CardTitle className="text-base">{t("focus")}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {(cs.focus ?? []).slice(0, 3).map((k, i) => (
            <div key={k} className="flex items-center gap-3 rounded-md border p-2"><span className="font-black text-primary">#{i + 1}</span><span className="text-sm">{k}</span></div>
          ))}
        </CardContent>
      </Card>
      <Tabs defaultValue="technique">
        <TabsList className="grid grid-cols-4 w-full">
          {["technique", "strategy", "physical", "mental"].map((k) => <TabsTrigger key={k} value={k} className="text-xs">{t(k)}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="technique"><Card><CardContent className="p-4 text-sm space-y-2">
          {cs.technique?.name && <div className="font-bold">{cs.technique.name}</div>}
          <div className="font-semibold text-xs uppercase text-muted-foreground">{t("tips")}</div>
          {li(cs.technique?.tips)}
          <div className="font-semibold text-xs uppercase text-muted-foreground pt-2">{t("drills")}</div>
          {li(cs.technique?.drills)}
        </CardContent></Card></TabsContent>
        {(["strategy", "physical", "mental"] as const).map((v) => (
          <TabsContent key={v} value={v}><Card><CardContent className="p-4 text-sm space-y-2">{li(cs[v])}</CardContent></Card></TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function EditEventDialog({ ev, rounds, onClose, onSave }: { ev: Ev | null; rounds: number; onClose: () => void; onSave: (e: Ev) => void }) {
  const t = useMatchLabT();
  const [d, setD] = useState<Ev | null>(ev);
  useEffect(() => setD(ev), [ev]);
  if (!d) return null;
  const k = ALL.find((x) => x.id === d.tech) ?? ALL[0];
  const save = () => onSave({ ...d, pts: d.scored ? k[d.zone] : 0, round: Math.max(1, Math.min(rounds, d.round)) });
  return (
    <Dialog open={!!ev} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("editEvent")}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Seg options={[["red", t("red")], ["blue", t("blue")]]} value={d.corner} onChange={(v) => setD({ ...d, corner: v as Corner })} colorFor={(v) => cc(v as Corner)} />
          <select className="h-11 w-full rounded-md border bg-background px-2 text-sm" value={d.tech} onChange={(e) => setD({ ...d, tech: e.target.value })}>
            {ALL.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.kr}</option>)}
          </select>
          <Seg options={[["body", t("body")], ["head", t("head")]]} value={d.zone} onChange={(v) => setD({ ...d, zone: v as Zone })} />
          <Seg options={[["1", t("scored")], ["0", t("miss")]]} value={d.scored ? "1" : "0"} onChange={(v) => setD({ ...d, scored: v === "1" })} />
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("timeSec")}</Label><Input type="number" min={0} className="h-11" value={d.t} onChange={(e) => setD({ ...d, t: Math.max(0, Math.round(Number(e.target.value) || 0)) })} /></div>
            <div><Label>{t("round")}</Label>
              <select className="h-11 w-full rounded-md border bg-background px-2 text-sm" value={d.round} onChange={(e) => setD({ ...d, round: +e.target.value })}>
                {Array.from({ length: rounds }, (_, i) => i + 1).map((r) => <option key={r} value={r}>{r}</option>)}
              </select></div>
          </div>
          <p className="text-xs text-muted-foreground">{d.scored ? `+${k[d.zone]}` : t("miss")}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" className="h-11" onClick={onClose}>{t("cancel")}</Button>
          <Button className="h-11" onClick={save}>{t("saveEvent")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Build a text PDF of the saved analysis and share it (or download as fallback). */
async function exportPdf(match: Match, t: (k: string) => string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 15; let y = 18;
  const need = (h: number) => { if (y + h > 280) { doc.addPage(); y = 18; } };
  const text = (s: string, size = 10, bold = false, color: [number, number, number] = [30, 30, 30]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size); doc.setTextColor(...color);
    for (const ln of doc.splitTextToSize(s, W - 2 * M) as string[]) { need(size * 0.5); doc.text(ln, M, y); y += size * 0.45; }
    y += 1.5;
  };
  const head = (s: string) => { y += 3; text(s.toUpperCase(), 11, true, [180, 130, 20]); };
  const list = (a?: string[]) => (a ?? []).forEach((x) => text(`•  ${x}`));
  const r = match.report ?? {};
  const red: [number, number, number] = [220, 40, 40], blue: [number, number, number] = [30, 110, 230];
  const evs = [...match.events].sort((a, b) => a.t - b.t);
  const drawGraphics = () => {
    const cw = W - 2 * M;
    const st = (c: Corner) => { const e = evs.filter((x) => x.corner === c); const h = e.filter((x) => x.scored).length; return { a: e.length, h, acc: e.length ? Math.round((h / e.length) * 100) : 0, p: score(evs, c) }; };
    const R = st("red"), B = st("blue");
    // Stats table
    head(t("stats")); need(34);
    doc.setFontSize(9); doc.setFont("helvetica", "bold");
    doc.setTextColor(...red); doc.text(match.red, M + 110, y, { align: "center" });
    doc.setTextColor(...blue); doc.text(match.blue, M + 150, y, { align: "center" }); y += 5;
    ([[t("attempts"), R.a, B.a], [t("hits"), R.h, B.h], [t("accuracy"), `${R.acc}%`, `${B.acc}%`], [t("points"), R.p, B.p]] as [string, unknown, unknown][]).forEach(([l, a, b]) => {
      doc.setDrawColor(220, 220, 220); doc.line(M, y - 3.5, M + cw, y - 3.5);
      doc.setFont("helvetica", "normal"); doc.setTextColor(40, 40, 40); doc.text(l, M, y);
      doc.setFont("helvetica", "bold"); doc.text(String(a), M + 110, y, { align: "center" }); doc.text(String(b), M + 150, y, { align: "center" }); y += 6.5;
    });
    // Technique usage bars
    head(t("usage"));
    const techs = [...new Set(evs.map((e) => e.tech))];
    const maxU = Math.max(1, ...techs.flatMap((k) => (["red", "blue"] as Corner[]).map((c) => evs.filter((e) => e.tech === k && e.corner === c).length)));
    techs.forEach((k) => {
      need(14); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(40, 40, 40); doc.text(techName(k), M, y); y += 2;
      (["red", "blue"] as Corner[]).forEach((c) => {
        const cnt = evs.filter((e) => e.tech === k && e.corner === c).length; if (!cnt) return;
        doc.setFillColor(...(c === "red" ? red : blue)); doc.roundedRect(M, y, Math.max(3, (cw - 12) * (cnt / maxU)), 2.5, 1.2, 1.2, "F");
        doc.setFontSize(7); doc.setTextColor(110, 110, 110); doc.text(String(cnt), M + cw, y + 2.2, { align: "right" }); y += 3.8;
      });
      y += 2.5;
    });
    // Graphical timeline: red above, blue below the time axis
    head(t("timeline")); need(62);
    const end = Math.max(60, ...evs.map((e) => e.t)) * 1.03;
    const x0 = M + 4, x1 = M + cw - 4, ax = y + 26;
    const X = (s: number) => x0 + ((x1 - x0) * s) / end;
    doc.setFillColor(246, 246, 246); doc.rect(M, y, cw, 52, "F");
    doc.setFontSize(7); doc.setTextColor(...red); doc.text(match.red, M + 2, y + 4);
    doc.setTextColor(...blue); doc.text(match.blue, M + 2, y + 50);
    doc.setDrawColor(150, 150, 150); doc.setLineWidth(0.4); doc.line(x0, ax, x1, ax);
    // round markers (every 120 s) + minute ticks
    for (let m = 0; m <= end; m += 60) { doc.setDrawColor(180, 180, 180); doc.line(X(m), ax - 1, X(m), ax + 1); doc.setTextColor(120, 120, 120); doc.text(fmt(m), X(m), ax + 4.5, { align: "center" }); }
    for (let r = 1; r < match.rounds; r++) { const xs = X(r * 120); if (xs > x1) break; doc.setDrawColor(200, 160, 40); doc.setLineDashPattern([1, 1], 0); doc.line(xs, y + 2, xs, y + 50); doc.setLineDashPattern([], 0); doc.setTextColor(180, 130, 20); doc.text(`R${r + 1}`, xs + 1, y + 4); }
    const lanes: Record<Corner, number[]> = { red: [], blue: [] };
    evs.forEach((e) => {
      const col = e.corner === "red" ? red : blue; const dir = e.corner === "red" ? -1 : 1;
      const x = X(e.t); const used = lanes[e.corner]; let lane = 0; while (used[lane] !== undefined && x - used[lane] < 3.2) lane++; used[lane] = x;
      const yy = ax + dir * (6 + (lane % 4) * 4.5);
      doc.setDrawColor(...col); doc.setLineWidth(0.2); doc.line(x, ax, x, yy);
      if (e.scored) { doc.setFillColor(...col); doc.circle(x, yy, 1.6, "F"); doc.setFontSize(6); doc.setTextColor(...col); doc.text(`+${e.pts}`, x, yy + dir * 3.2 + (dir < 0 ? 0 : 1), { align: "center" }); }
      else { doc.setFillColor(255, 255, 255); doc.circle(x, yy, 1.3, "FD"); }
    });
    y += 55;
    doc.setFontSize(7); doc.setTextColor(110, 110, 110);
    doc.setFillColor(80, 80, 80); doc.circle(M + 2, y - 1, 1.3, "F"); doc.text(t("scored"), M + 5, y);
    doc.setDrawColor(80, 80, 80); doc.setFillColor(255, 255, 255); doc.circle(M + 28, y - 1, 1.2, "FD"); doc.text(t("miss"), M + 31, y);
    y += 5;
    // Score progression
    head(`${t("points")} · ${fmt(0)}–${fmt(Math.round(end))}`); need(40);
    const top = y, hgt = 30, maxP = Math.max(1, R.p, B.p);
    doc.setFillColor(246, 246, 246); doc.rect(M, top, cw, hgt + 4, "F");
    (["red", "blue"] as Corner[]).forEach((c) => {
      let p = 0, px = X(0), py = top + hgt; doc.setDrawColor(...(c === "red" ? red : blue)); doc.setLineWidth(0.6);
      evs.filter((e) => e.corner === c && e.scored).forEach((e) => { const nx = X(e.t); doc.line(px, py, nx, py); p += e.pts; const ny = top + hgt - (hgt - 2) * (p / maxP); doc.line(nx, py, nx, ny); px = nx; py = ny; });
      doc.line(px, py, x1, py); doc.setFontSize(8); doc.setTextColor(...(c === "red" ? red : blue)); doc.text(String(p), x1, py - 1, { align: "right" });
    });
    doc.setLineWidth(0.2); y = top + hgt + 8;
  };
  text(t("pdfTitle"), 18, true);
  text(`${match.title}: ${match.red} vs ${match.blue}`, 13, true);
  text(`${match.date} · ${match.weight} · ${match.rounds} ${t("rounds")}`, 9, false, [110, 110, 110]);
  text(`${match.red} ${score(match.events, "red")} – ${score(match.events, "blue")} ${match.blue}${r.winner ? `   ·   ${t("winner")}: ${r.winner === "red" ? match.red : match.blue}` : ""}`, 12, true);
  if (match.edited) text(t("edited"), 9, false, [110, 110, 110]);
  drawGraphics();
  if (r.summary) { head(t("summary")); text(r.summary); }
  (["red", "blue"] as Corner[]).forEach((c) => {
    const sd = r[c]; if (!sd) return;
    head(c === "red" ? match.red : match.blue);
    if (sd.style) text(`${t("style")}: ${sd.style}`, 10, false, c === "red" ? red : blue);
    if (sd.dominant?.length) text(`${t("dominant")}: ${sd.dominant.join(", ")}`);
    if (sd.strengths?.length) { text(t("strengths"), 10, true); list(sd.strengths); }
    if (sd.improve?.length) { text(t("improve"), 10, true); list(sd.improve); }
  });
  const iq = r.fightIq ?? {};
  head(`${t("fightIq")} · ${n(iq.score)} (${match.red})`);
  text(["distance", "timing", "adaptability", "setups", "defense", "pressure"].map((k) => `${t(k)} ${n(iq[k])}`).join("   ·   "));
  const ring = r.ring ?? {};
  head(t("ringControl"));
  text(`${t("center")} ${n(ring.centerControlPct)}%  ·  ${t("reaction")} ${n(ring.reactionMs)} ms  ·  ${t("counterRate")} ${n(ring.counterRatePct)}%  ·  ${t("attacksMin")} ${ring.attacksPerMin ?? 0}`);
  const mech = r.mechanics ?? {};
  head(t("mechanics"));
  text(["chamber", "pivot", "balance", "recovery", "hip", "flexibility"].map((k) => `${t(k)} ${n(mech[k])}/10`).join("   ·   "));
  if (r.momentum?.length) { head(t("momentum")); r.momentum.forEach((m) => text(`${fmt(n(m.t))}  ${m.text}`)); }
  (["red", "blue"] as Corner[]).forEach((c) => {
    const cs = r.coaching?.[c]; if (!cs) return;
    head(`${t("coaching")} · ${c === "red" ? match.red : match.blue}`);
    if (cs.focus?.length) { text(t("focus"), 10, true); cs.focus.forEach((f, i) => text(`#${i + 1}  ${f}`)); }
    if (cs.technique?.name) text(`${t("technique")}: ${cs.technique.name}`, 10, true);
    if (cs.technique?.tips?.length) { text(t("tips"), 10, true); list(cs.technique.tips); }
    if (cs.technique?.drills?.length) { text(t("drills"), 10, true); list(cs.technique.drills); }
    if (cs.strategy?.length) { text(t("strategy"), 10, true); list(cs.strategy); }
    if (cs.physical?.length) { text(t("physical"), 10, true); list(cs.physical); }
    if (cs.mental?.length) { text(t("mental"), 10, true); list(cs.mental); }
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140, 140, 140); doc.text(`${t("pdfFooter")} · ${i}/${pages}`, M, 290); }
  const name = `${match.title || "match"}-${match.date}.pdf`.replace(/[^\w.-]+/g, "_");
  const blob = doc.output("blob");
  const file = new File([blob], name, { type: "application/pdf" });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) { try { await nav.share({ files: [file], title: name }); return; } catch { /* cancelled → download */ } }
  doc.save(name);
}
