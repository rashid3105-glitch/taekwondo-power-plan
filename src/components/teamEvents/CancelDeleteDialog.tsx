import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/i18n/LanguageContext";
import { useTeamEventsT, type TeamEventsT } from "@/i18n/teamEvents";
import { cancelTeamEvent, deleteTeamEvent, type TeamEvent, type TeamEventChange, type TeamEventScope } from "@/lib/teamEventsApi";
import { Segments } from "./shared";

/** What happened, in words. Events with attendance are cancelled instead of deleted. */
export function changeMessage(mode: "cancel" | "delete", change: TeamEventChange, tt: TeamEventsT): string {
  if (mode === "cancel") return tt("resCancelled", { n: change.cancelled });
  if (change.deleted === 0 && change.cancelled === 0) return tt("resKept");
  const parts: string[] = [];
  if (change.deleted > 0) parts.push(tt("resDeleted", { n: change.deleted }));
  if (change.cancelled > 0) parts.push(tt("resCancelledInstead", { n: change.cancelled }));
  return parts.join(" ");
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: TeamEvent;
  /** Called when the result message is closed. */
  onDone: (mode: "cancel" | "delete", change: TeamEventChange) => void;
}

export function CancelDeleteDialog({ open, onOpenChange, event, onDone }: Props) {
  const { t } = useLanguage();
  const { tt } = useTeamEventsT();
  const [scope, setScope] = useState<TeamEventScope>("this");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"cancel" | "delete" | null>(null);
  const [result, setResult] = useState<{ mode: "cancel" | "delete"; change: TeamEventChange } | null>(null);

  useEffect(() => { if (open) { setScope("this"); setReason(""); setResult(null); } }, [open]);

  const run = async (mode: "cancel" | "delete") => {
    setBusy(mode);
    try {
      const text = reason.trim() || undefined;
      const change = mode === "cancel" ? await cancelTeamEvent(event.id, scope, text) : await deleteTeamEvent(event.id, scope, text);
      setResult({ mode, change });
    } catch {
      toast.error(tt("saveFailed"));
    } finally {
      setBusy(null);
    }
  };
  const close = () => {
    const done = result;
    onOpenChange(false);
    if (done) onDone(done.mode, done.change);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (busy) return; if (!next) close(); else onOpenChange(true); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto p-4 sm:p-6" data-testid="cancel-delete-dialog">
        <DialogHeader><DialogTitle>{tt("dlgTitle")}</DialogTitle></DialogHeader>
        {result ? (
          <div className="space-y-4">
            <p className="text-sm font-semibold" role="status" data-testid="change-result">{changeMessage(result.mode, result.change, tt)}</p>
            <Button className="h-12 w-full" onClick={close}>{t("close")}</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{tt("dlgHint")}</p>
            {event.series_id && (
              <Segments<TeamEventScope> value={scope} onChange={setScope} options={[{ value: "this", label: tt("scopeThis") }, { value: "following", label: tt("scopeFollowing") }]} />
            )}
            <div className="space-y-1.5">
              <Label htmlFor="te-reason">{tt("reason")}</Label>
              <Input id="te-reason" className="h-11" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="grid gap-2">
              {!event.cancelled_at && (
                <Button variant="outline" className="h-12" disabled={!!busy} onClick={() => run("cancel")} data-testid="do-cancel">
                  {busy === "cancel" && <Loader2 className="h-4 w-4 animate-spin me-2" />}{tt("doCancel")}
                </Button>
              )}
              <Button variant="destructive" className="h-12" disabled={!!busy} onClick={() => run("delete")} data-testid="do-delete">
                {busy === "delete" && <Loader2 className="h-4 w-4 animate-spin me-2" />}{tt("doDelete")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
