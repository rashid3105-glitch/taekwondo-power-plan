import { useLayoutEffect } from "react";

// Register before BrowserRouter mounts. A router's history listener can
// otherwise unmount the page (and remove its effect) before its guard runs.
const historyGuards = new Set<(event: PopStateEvent) => boolean>();
if (typeof window !== "undefined") {
  window.addEventListener("popstate", (event) => {
    for (const guard of historyGuards) if (guard(event)) break;
  }, true);
}

/**
 * The router used here has no blocking API. Warn before a click that may
 * leave a screen with unsaved changes; clicks on the save controls themselves
 * are exempt. The same warning covers a reload or closing the browser tab.
 * No offline storage or automatic offline sync is added.
 */
export function useTeamEventLeaveWarning(hasUnsaved: () => boolean, message: string) {
  useLayoutEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (hasUnsaved()) e.preventDefault(); };
    const click = (e: MouseEvent) => {
      if (!hasUnsaved() || !(e.target instanceof Element)) return;
      const control = e.target.closest("button, a");
      if (!control || control.closest("[data-team-event-save]")) return;
      if (!window.confirm(message)) { e.preventDefault(); e.stopPropagation(); }
    };
    // BrowserRouter records an index on each history entry. Restore the current
    // entry if the user cancels a browser-back/forward action with unsaved input.
    let index = window.history.state?.idx as number | undefined;
    let restoring = false;
    const pop = (e: PopStateEvent) => {
      const next = e.state?.idx as number | undefined;
      if (restoring) { restoring = false; index = next; return false; }
      if (hasUnsaved() && typeof index === "number" && typeof next === "number" && next !== index && !window.confirm(message)) {
        e.stopImmediatePropagation();
        restoring = true;
        window.history.go(index - next);
        return true;
      }
      index = next;
      return false;
    };
    historyGuards.add(pop);
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", click, true);
    return () => {
      historyGuards.delete(pop);
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", click, true);
    };
  }, [hasUnsaved, message]);
}
