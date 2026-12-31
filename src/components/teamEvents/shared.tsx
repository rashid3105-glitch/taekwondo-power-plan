import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, CircleAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SaveState } from "@/lib/saveQueue";
import type { TeamEvent } from "@/lib/teamEventsApi";
import type { TeamEventsT } from "@/i18n/teamEvents";

export function eventDayLabel(event: Pick<TeamEvent, "starts_at">, dateLocale: string): string {
  return new Intl.DateTimeFormat(dateLocale, { weekday: "short", day: "numeric", month: "short" }).format(new Date(event.starts_at));
}
export function clock(iso: string, dateLocale: string): string {
  return new Intl.DateTimeFormat(dateLocale, { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}
export function eventTimeLabel(event: Pick<TeamEvent, "starts_at" | "ends_at">, dateLocale: string): string {
  return `${clock(event.starts_at, dateLocale)}–${clock(event.ends_at, dateLocale)}`;
}
export function dateTimeLabel(iso: string, dateLocale: string): string {
  return new Intl.DateTimeFormat(dateLocale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** Sticky page header with a back button; mirrors itself in right-to-left languages. */
export function TeamEventsHeader({ title, backTo, children }: { title: string; backTo?: string; children?: ReactNode }) {
  const navigate = useNavigate();
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10 pt-safe">
      {/* The app menu button floats at the physical top right in every language. */}
      <div className="container max-w-3xl mx-auto pl-3 pr-14 py-2 flex items-center gap-2 min-w-0">
        {backTo && (
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" onClick={() => navigate(backTo)} aria-label="back" data-testid="te-back">
            <ArrowLeft className="h-5 w-5 rtl:rotate-180" />
          </Button>
        )}
        <h1 className="text-base font-extrabold text-card-foreground truncate min-w-0 flex-1">{title}</h1>
        {children}
      </div>
    </header>
  );
}

/** Saving / saved / not saved, per row. */
export function SaveBadge({ state, tt, className }: { state: SaveState | undefined; tt: TeamEventsT; className?: string }) {
  if (!state) return null;
  const tone = state === "failed" ? "text-destructive" : "text-muted-foreground";
  return (
    <span role="status" data-save-state={state} className={cn("inline-flex items-center gap-1 text-[11px] font-semibold shrink-0", tone, className)}>
      {state === "saving" && <Loader2 className="h-3 w-3 animate-spin" />}
      {state === "saved" && <Check className="h-3 w-3" />}
      {state === "failed" && <CircleAlert className="h-3 w-3" />}
      {tt(state === "saving" ? "rowSaving" : state === "saved" ? "rowSaved" : "rowFailed")}
    </span>
  );
}

/** Large segmented buttons, used for tabs and one-of choices. */
export function Segments<T extends string>({ value, options, onChange, className }: {
  value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; className?: string;
}) {
  return (
    <div role="tablist" className={cn("grid gap-1 rounded-xl bg-muted p-1", className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("min-h-11 rounded-lg px-1 text-xs font-bold leading-tight transition-colors break-words",
            value === o.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Re-render exactly when an event reaches its deadline, start or end. No server polling. */
export function useTeamEventClock(event: Pick<TeamEvent, "starts_at" | "ends_at" | "response_deadline"> | null) {
  const [now, setNow] = useState(() => new Date());
  const start = event?.starts_at;
  const end = event?.ends_at;
  const deadline = event?.response_deadline;
  useEffect(() => {
    const at = Date.now();
    const next = [start, end, deadline].filter(Boolean).map((s) => Date.parse(s!)).filter((n) => n > at).sort((a, b) => a - b)[0];
    if (next == null) return;
    const timer = window.setTimeout(() => setNow(new Date()), Math.min(next - at + 1, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [start, end, deadline, now]);
  return now;
}
