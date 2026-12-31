import { describe, expect, it, vi } from "vitest";
import { SaveQueue, type SaveItem } from "./saveQueue";

type Patch = { status?: string | null; rpe?: number | null };
const deferred = () => { let resolve!: () => void; let reject!: (e: Error) => void; const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; };

describe("SaveQueue", () => {
  it("shows saving, then saved", async () => {
    const d = deferred();
    const q = new SaveQueue<Patch>(() => d.promise);
    const done = q.submit([{ id: "a", patch: { status: "present" } }]);
    expect(q.state("a")).toBe("saving");
    expect(q.hasUnsaved()).toBe(true);
    d.resolve(); await done;
    expect(q.state("a")).toBe("saved");
    expect(q.hasUnsaved()).toBe(false);
  });

  it("keeps a failed change and sends it again on retry", async () => {
    const save = vi.fn<(items: SaveItem<Patch>[]) => Promise<void>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue();
    const q = new SaveQueue<Patch>(save);
    await q.submit([{ id: "a", patch: { status: "late" } }, { id: "b", patch: { status: "absent" } }]);
    expect(q.state("a")).toBe("failed");
    expect(q.failedIds().sort()).toEqual(["a", "b"]);
    expect(q.hasUnsaved()).toBe(true);
    await q.retry();
    expect(save).toHaveBeenLastCalledWith([{ id: "a", patch: { status: "late" } }, { id: "b", patch: { status: "absent" } }]);
    expect(q.failedIds()).toEqual([]);
    expect(q.state("b")).toBe("saved");
  });

  it("merges later edits into a failed change, the newest value winning", async () => {
    const save = vi.fn<(items: SaveItem<Patch>[]) => Promise<void>>().mockRejectedValueOnce(new Error("offline")).mockResolvedValue();
    const q = new SaveQueue<Patch>(save);
    await q.submit([{ id: "a", patch: { status: "late", rpe: 4 } }]);
    await q.submit([{ id: "a", patch: { status: "present" } }]);
    expect(save).toHaveBeenLastCalledWith([{ id: "a", patch: { status: "present", rpe: 4 } }]);
    expect(q.state("a")).toBe("saved");
  });

  it("sends an edit made while the row is being saved afterwards, in order", async () => {
    const first = deferred();
    const calls: SaveItem<Patch>[][] = [];
    const q = new SaveQueue<Patch>((items) => { calls.push(items); return calls.length === 1 ? first.promise : Promise.resolve(); });
    const one = q.submit([{ id: "a", patch: { status: "present" } }]);
    const two = q.submit([{ id: "a", patch: { status: "absent" } }]);
    expect(calls).toHaveLength(1);
    expect(q.state("a")).toBe("saving");
    first.resolve(); await one; await two;
    expect(calls).toEqual([[{ id: "a", patch: { status: "present" } }], [{ id: "a", patch: { status: "absent" } }]]);
    expect(q.state("a")).toBe("saved");
  });

  it("does not lose the newer edit when the save in flight fails", async () => {
    const first = deferred();
    const save = vi.fn<(items: SaveItem<Patch>[]) => Promise<void>>().mockReturnValueOnce(first.promise).mockResolvedValue();
    const q = new SaveQueue<Patch>(save);
    const one = q.submit([{ id: "a", patch: { status: "present", rpe: 3 } }]);
    void q.submit([{ id: "a", patch: { status: "injured" } }]);
    first.reject(new Error("offline")); await one;
    expect(q.state("a")).toBe("failed");
    await q.retry();
    expect(save).toHaveBeenLastCalledWith([{ id: "a", patch: { status: "injured", rpe: 3 } }]);
  });

  it("tells the screen about every change of state", async () => {
    const onChange = vi.fn();
    const q = new SaveQueue<Patch>(async () => {}, onChange);
    await q.submit([{ id: "a", patch: { rpe: 5 } }]);
    expect(onChange.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
