import { type ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTeamEventsSubject } from "@/hooks/useTeamEventsSubject";
import { useTeamEventsT } from "@/i18n/teamEvents";
import type { TeamEventSubject } from "@/lib/teamEventsApi";
import { Segments, TeamEventsHeader } from "./shared";
import { myTeamEventPaths } from "./myPaths";

export interface MySubjectContext {
  subject: TeamEventSubject;
  /** A parent's linked players with team events; empty on the player's own screens. */
  kids: TeamEventSubject[];
  parentView: boolean;
  paths: ReturnType<typeof myTeamEventPaths>;
}

/**
 * Finds the player a screen is about and keeps everyone else out: other
 * sports, coaches and parents without a linked football player are sent back
 * to their own start page. The screen remounts when a parent picks another child.
 */
export function MySubjectGate({ parentView, title, children }: { parentView: boolean; title: string; children: (ctx: MySubjectContext) => ReactNode }) {
  const { tt } = useTeamEventsT();
  const [params] = useSearchParams();
  const { status, subject, children: kids, retry } = useTeamEventsSubject(parentView, params.get("child"));
  const home = myTeamEventPaths(parentView).home;
  if (status === "loading") return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (status === "failed") {
    return (
      <div className="min-h-screen bg-background">
        <TeamEventsHeader title={title} backTo={home} />
        <main className="container max-w-3xl mx-auto px-3 py-10 text-center space-y-3">
          <p className="text-sm">{tt("loadFailed")}</p>
          <Button className="h-11" onClick={retry}>{tt("retry")}</Button>
        </main>
      </div>
    );
  }
  if (!subject) return <Navigate to={home} replace />;
  return <div key={subject.user_id}>{children({ subject, kids: parentView ? kids : [], parentView, paths: myTeamEventPaths(parentView, subject.user_id) })}</div>;
}

/** Parent only: choose which child the screen is about. Hidden with one child. */
export function ChildSwitcher({ subject, kids }: { subject: TeamEventSubject; kids: TeamEventSubject[] }) {
  const { tt } = useTeamEventsT();
  const [, setParams] = useSearchParams();
  if (kids.length < 2) return null;
  const choose = (id: string) => setParams((prev) => { const next = new URLSearchParams(prev); next.set("child", id); return next; }, { replace: true });
  const label = (k: TeamEventSubject) => k.display_name || tt("myChild");
  if (kids.length <= 3) {
    return <div data-testid="child-switcher"><Segments value={subject.user_id} onChange={choose} options={kids.map((k) => ({ value: k.user_id, label: label(k) }))} /></div>;
  }
  return (
    <Select value={subject.user_id} onValueChange={choose}>
      <SelectTrigger className="h-11" aria-label={tt("myChild")} data-testid="child-switcher"><SelectValue /></SelectTrigger>
      <SelectContent>{kids.map((k) => <SelectItem key={k.user_id} value={k.user_id}>{label(k)}</SelectItem>)}</SelectContent>
    </Select>
  );
}
