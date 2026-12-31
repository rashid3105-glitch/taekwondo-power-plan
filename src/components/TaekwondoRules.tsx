import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { ExternalLink, Info, MapPin } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useLanguage } from "@/i18n/LanguageContext";
import { markRulesSeen } from "@/lib/taekwondoRulesAccess";
import {
  POOMSAE_FACTS, SPARRING_FACTS, WEIGHT_GROUPS, formatRulesDate, formatScore, rulesText, weightLabels,
  type PoomsaeGroup, type RulesKey, type WeightGroup,
} from "@/data/taekwondoRules";

type Tx = (key: RulesKey, extra?: Record<string, string | number>) => string;

const WEIGHT_GROUP_LABEL: Record<WeightGroup, RulesKey> = {
  seniorMen: "wSeniorMen", seniorWomen: "wSeniorWomen",
  olympicMen: "wOlympicMen", olympicWomen: "wOlympicWomen",
  juniorMen: "wJuniorMen", juniorWomen: "wJuniorWomen",
  cadetBoys: "wCadetBoys", cadetGirls: "wCadetGirls",
};

function Bullets({ tx, keys, ordered }: { tx: Tx; keys: RulesKey[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <List className={`${ordered ? "list-decimal" : "list-disc"} ps-5 space-y-1.5 text-sm leading-relaxed text-muted-foreground`}>
      {keys.map((k) => <li key={k}>{tx(k)}</li>)}
    </List>
  );
}

const Para = ({ children }: { children: ReactNode }) => (
  <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
);

const SubTitle = ({ children }: { children: ReactNode }) => (
  <h4 className="text-sm font-bold text-foreground">{children}</h4>
);

/** Small pill for values that must keep left-to-right order (e.g. "-54"). */
const Chip = ({ children }: { children: ReactNode }) => (
  <span dir="ltr" className="rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold tabular-nums text-foreground">
    {children}
  </span>
);

/** Label on one side, a number on the other. Wraps instead of scrolling. */
function ValueRows({ rows, big }: { rows: { label: string; value: string }[]; big?: boolean }) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border overflow-hidden">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center justify-between gap-3 bg-background px-3 py-2.5">
          <span className={`min-w-0 ${big ? "text-sm font-semibold text-foreground" : "text-sm text-muted-foreground"}`}>{r.label}</span>
          <span
            dir="ltr"
            className={big
              ? "shrink-0 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-base font-extrabold tabular-nums text-primary-foreground"
              : "shrink-0 text-sm font-bold tabular-nums text-foreground"}
          >
            {r.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

function EditionCard({ tx, edition, inForce, note, links }: {
  tx: Tx; edition: string; inForce: string; note?: string; links: { href: string; label: string }[];
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">{tx("basedOn")}</p>
        <p className="text-sm font-bold text-foreground"><bdi>{edition}</bdi></p>
        <p className="text-xs text-muted-foreground">{inForce} · {tx("lastChecked")}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{tx("officialDocs")}</p>
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-primary hover:bg-muted"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{l.label}</span>
          </a>
        ))}
      </div>
      <p role="note" className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/10 p-3 text-sm font-medium text-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{tx("disclaimer")}</span>
      </p>
    </section>
  );
}

function DenmarkBox({ tx, keys }: { tx: Tx; keys: RulesKey[] }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="rules-denmark">
      <div className="flex items-center gap-2">
        <MapPin className="h-4 w-4 shrink-0 text-primary" />
        <div>
          <h3 className="text-sm font-extrabold text-foreground">{tx("dkLabel")}</h3>
          <p className="text-xs text-muted-foreground">{tx("dkSub")}</p>
        </div>
      </div>
      <Bullets tx={tx} keys={keys} />
    </section>
  );
}

function Sections({ sections, dir }: { sections: { id: string; title: string; body: ReactNode }[]; dir: "ltr" | "rtl" }) {
  return (
    <Accordion dir={dir} type="single" collapsible defaultValue={sections[0].id} className="rounded-xl border border-border bg-card px-4">
      {sections.map((s, i) => (
        <AccordionItem key={s.id} value={s.id} className={i === sections.length - 1 ? "border-b-0" : undefined}>
          <AccordionTrigger className="min-h-11 gap-3 text-start text-sm font-bold text-foreground">{s.title}</AccordionTrigger>
          <AccordionContent className="space-y-3">{s.body}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function groupLabel(tx: Tx, g: PoomsaeGroup): string {
  if (!("n" in g)) return tx(g.kind === "cadet" ? "gCadet" : "gJunior");
  return tx(g.kind === "under" ? "gUnder" : "gOver", { n: g.n });
}

function GroupChips({ tx, groups }: { tx: Tx; groups: readonly PoomsaeGroup[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {groups.map((g) => {
        const label = groupLabel(tx, g);
        return (
          <span key={label} className="rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold text-foreground">
            {label}{g.ages && <span dir="ltr" className="ms-1 font-normal tabular-nums text-muted-foreground">{g.ages[0]}–{g.ages[1]}</span>}
          </span>
        );
      })}
    </div>
  );
}

export function TaekwondoRules() {
  const { locale } = useLanguage();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "poomsae" ? "poomsae" : "sparring";
  const tx: Tx = (key, extra) => rulesText(locale, key, extra);
  const s = SPARRING_FACTS;
  const p = POOMSAE_FACTS;
  const minus = (n: number) => `−${formatScore(n, locale)}`;
  const score = (n: number) => formatScore(n, locale);

  // Radix tabs and accordions default to left-to-right, so pass the page direction on.
  const dir = locale === "ar" ? "rtl" : "ltr";

  useEffect(() => { markRulesSeen(); }, []);

  const sparringSections = [
    { id: "allowed", title: tx("spAllowedTitle"), body: <Bullets tx={tx} keys={["alPunch", "alKick", "alTrunk", "alHead", "alNoHeadPunch"]} /> },
    {
      id: "match", title: tx("spMatchTitle"), body: (
        <>
          <Bullets tx={tx} keys={["mtRounds", "mtShort", "mtBestOf3"]} />
          <Para>{tx("mtTieIntro")}</Para>
          <Bullets tx={tx} ordered keys={["tie1", "tie2", "tie3", "tie4", "tie5"]} />
          <Para>{tx("mtStandard")}</Para>
        </>
      ),
    },
    { id: "gap", title: tx("spGapTitle"), body: <Bullets tx={tx} keys={["gapBo3", "gapStd", "gapExcept"]} /> },
    {
      id: "gamjeom", title: tx("spGjTitle"), body: (
        <>
          <Para>{tx("gjIntro")}</Para>
          <Bullets tx={tx} keys={["gj1", "gj2", "gj3", "gj4", "gj5", "gj6", "gj7", "gj8", "gj9", "gj10", "gj11", "gj12"]} />
          <div className="rounded-lg border border-border bg-background p-3 space-y-1.5 text-sm font-semibold text-foreground">
            <p>{tx("gjLimitRound")}</p>
            <p>{tx("gjLimitMatch")}</p>
          </div>
        </>
      ),
    },
    { id: "knockdown", title: tx("spKdTitle"), body: <Bullets tx={tx} keys={["kdCount", "kdStop", "kdBreak"]} /> },
    { id: "replay", title: tx("spVrTitle"), body: <Bullets tx={tx} keys={["vr1", "vr2", "vr3", "vr4"]} /> },
    { id: "equipment", title: tx("spEqTitle"), body: <Bullets tx={tx} keys={["eq1", "eq2"]} /> },
    {
      id: "weights", title: tx("spWtTitle"), body: (
        <>
          <Bullets tx={tx} keys={["ag1", "ag2", "wtExplain"]} />
          <div className="space-y-3">
            {WEIGHT_GROUPS.map((g) => (
              <div key={g} className="space-y-1.5" data-testid={`weights-${g}`}>
                <SubTitle>{tx(WEIGHT_GROUP_LABEL[g])}</SubTitle>
                <div className="flex flex-wrap gap-1.5">
                  {weightLabels(s.weightClasses[g]).map((w) => <Chip key={w}>{w}</Chip>)}
                </div>
              </div>
            ))}
          </div>
          <Para>{tx("wtOther")}</Para>
        </>
      ),
    },
    { id: "weighin", title: tx("spWiTitle"), body: <Bullets tx={tx} keys={["wi1", "wi2"]} /> },
    { id: "words", title: tx("spWordsTitle"), body: <Bullets tx={tx} keys={["wdGamJeom", "wdKalYeo", "wdKyeSok", "wdMomtong"]} /> },
  ];

  const scopeSuffix = (scope: "all" | "individual" | "pairTeam") =>
    scope === "all" ? "" : ` (${tx(scope === "individual" ? "plIndividual" : "plPairTeam")})`;

  const poomsaeSections = [
    {
      id: "score", title: tx("pmScoreTitle"), body: (
        <>
          <Para>{tx("ps1")}</Para>
          <SubTitle>{tx("psAccTitle")}</SubTitle>
          <ValueRows rows={[
            { label: tx("psSmall"), value: minus(p.accuracyDeductions.small) },
            { label: tx("psBig"), value: minus(p.accuracyDeductions.big) },
            { label: tx("psRestart"), value: minus(p.accuracyDeductions.restart) },
          ]} />
          <SubTitle>{tx("psPresTitle")}</SubTitle>
          <ValueRows rows={[
            { label: tx("prSpeed"), value: score(p.presentationParts.speedPower) },
            { label: tx("prRhythm"), value: score(p.presentationParts.rhythmTempo) },
            { label: tx("prEnergy"), value: score(p.presentationParts.energy) },
          ]} />
          <SubTitle>{tx("psOtherTitle")}</SubTitle>
          <ValueRows rows={[
            { label: tx("odTime"), value: minus(p.otherDeductions.time) },
            { label: tx("odLine"), value: minus(p.otherDeductions.boundary) },
          ]} />
        </>
      ),
    },
    { id: "judges", title: tx("pmJudgesTitle"), body: <Bullets tx={tx} keys={["jd1", "jd2"]} /> },
    { id: "time", title: tx("pmTimeTitle"), body: <Bullets tx={tx} keys={["tm1", "tm2", "tm3"]} /> },
    {
      id: "tie", title: tx("pmTieTitle"), body: (
        <>
          <Para>{tx("ptieIntro")}</Para>
          <Bullets tx={tx} ordered keys={["ptie1", "ptie2", "ptie3"]} />
        </>
      ),
    },
    { id: "freestyle", title: tx("pmFsTitle"), body: <Bullets tx={tx} keys={["fs1", "fs2", "fs3"]} /> },
    {
      id: "lists", title: tx("pmListTitle"), body: (
        <>
          <Para>{tx("pl1")}</Para>
          <SubTitle>{tx("plIndividual")}</SubTitle>
          <GroupChips tx={tx} groups={p.individualGroups} />
          <SubTitle>{tx("plPairTeam")}</SubTitle>
          <GroupChips tx={tx} groups={p.pairTeamGroups} />
          <SubTitle>{tx("plCompulsory")}</SubTitle>
          <div className="space-y-3">
            {p.compulsory.map((c) => {
              const label = `${groupLabel(tx, c.group)}${scopeSuffix(c.scope)}`;
              return (
                <div key={label} className="space-y-1.5" data-testid="poomsae-list">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  {c.list ? (
                    <div className="flex flex-wrap gap-1.5">{c.list.map((name) => <Chip key={name}>{name}</Chip>)}</div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{tx("seeOfficial")}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ),
    },
  ];

  return (
    <Tabs
      dir={dir}
      value={tab}
      onValueChange={(v) => setParams((prev) => {
        const next = new URLSearchParams(prev);
        if (v === "poomsae") next.set("tab", "poomsae"); else next.delete("tab");
        return next;
      }, { replace: true })}
      className="space-y-4 min-w-0"
    >
      <TabsList className="grid h-auto w-full grid-cols-2">
        <TabsTrigger value="sparring" className="min-h-11">{tx("tabSparring")}</TabsTrigger>
        <TabsTrigger value="poomsae" className="min-h-11">{tx("tabPoomsae")}</TabsTrigger>
      </TabsList>

      <TabsContent value="sparring" className="space-y-4">
        <EditionCard
          tx={tx}
          edition={s.edition}
          inForce={tx("inForce", { date: formatRulesDate(s.inForce, locale) })}
          links={[
            { href: s.links.wt, label: tx("spLinkWt") },
            { href: s.links.dtaf, label: tx("spLinkDtaf") },
          ]}
        />
        <section className="rounded-xl border border-border bg-card p-4 space-y-3" data-testid="rules-points">
          <h3 className="text-base font-extrabold text-foreground">{tx("pointsTitle")}</h3>
          <ValueRows big rows={[
            { label: tx("ptPunchTrunk"), value: String(s.points.punchTrunk) },
            { label: tx("ptKickTrunk"), value: String(s.points.kickTrunk) },
            { label: tx("ptKickHead"), value: String(s.points.kickHead) },
            { label: tx("ptTurnTrunk"), value: String(s.points.turningKickTrunk) },
            { label: tx("ptTurnHead"), value: String(s.points.turningKickHead) },
          ]} />
          <Bullets tx={tx} keys={["ptGamJeom", "ptPassive"]} />
        </section>
        <Sections dir={dir} sections={sparringSections} />
        <DenmarkBox tx={tx} keys={["dk1", "dk2", "dk3", "dk4", "dk5", "dk6", "dk7", "dk8", "dk9"]} />
      </TabsContent>

      <TabsContent value="poomsae" className="space-y-4">
        <EditionCard
          tx={tx}
          edition={p.edition}
          inForce={tx("inForce", { date: formatRulesDate(p.inForce, locale) })}
          note={tx("pmEditionNote")}
          links={[
            { href: p.links.wt, label: tx("pmLinkWt") },
            { href: p.links.dtaf, label: tx("pmLinkDtaf") },
          ]}
        />
        <Sections dir={dir} sections={poomsaeSections} />
        <DenmarkBox tx={tx} keys={["pdk1", "pdk2"]} />
      </TabsContent>
    </Tabs>
  );
}
