/**
 * Keeps edits safe on a bad connection: every change is remembered until the
 * server has confirmed it. A failed change stays queued (merged with later
 * edits to the same row) and can be retried; nothing is dropped silently.
 */
export type SaveState = "saving" | "saved" | "failed";
export interface SaveItem<P> { id: string; patch: P }

export class SaveQueue<P extends object> {
  private pending = new Map<string, P>();
  private inFlight = new Set<string>();
  private states = new Map<string, SaveState>();

  constructor(
    private readonly save: (items: SaveItem<P>[]) => Promise<void>,
    private readonly onChange: () => void = () => {},
  ) {}

  state(id: string): SaveState | undefined { return this.states.get(id); }
  failedIds(): string[] { return [...this.states].filter(([, s]) => s === "failed").map(([id]) => id); }
  /** True while a change is not yet confirmed by the server. */
  hasUnsaved(): boolean { return this.pending.size > 0 || this.inFlight.size > 0; }

  /** Queue changes and send them. Rows already being saved are sent again afterwards. */
  submit(items: SaveItem<P>[]): Promise<void> {
    for (const { id, patch } of items) {
      this.pending.set(id, { ...(this.pending.get(id) ?? {}), ...patch } as P);
      this.states.set(id, "saving");
    }
    this.onChange();
    return this.flush(items.map((i) => i.id));
  }

  /** Send every change that failed earlier. */
  retry(): Promise<void> { return this.flush(this.failedIds()); }

  private async flush(ids: string[]): Promise<void> {
    const batch = [...new Set(ids)].filter((id) => this.pending.has(id) && !this.inFlight.has(id));
    if (batch.length === 0) return;
    const items = batch.map((id) => ({ id, patch: this.pending.get(id)! }));
    for (const id of batch) { this.pending.delete(id); this.inFlight.add(id); this.states.set(id, "saving"); }
    this.onChange();
    let ok = true;
    try { await this.save(items); } catch { ok = false; }
    for (const { id, patch } of items) {
      this.inFlight.delete(id);
      // Keep the failed change; edits made meanwhile win over it.
      if (!ok) this.pending.set(id, { ...patch, ...(this.pending.get(id) ?? {}) } as P);
    }
    if (!ok) {
      for (const id of batch) this.states.set(id, "failed");
      this.onChange();
      return;
    }
    const again = batch.filter((id) => this.pending.has(id));
    for (const id of batch) if (!this.pending.has(id)) this.states.set(id, "saved");
    this.onChange();
    if (again.length) await this.flush(again);
  }
}
