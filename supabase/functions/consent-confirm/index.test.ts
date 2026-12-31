/**
 * Consent handler regression tests for the project's normal Vitest run.
 * Loads the actual Deno handler with local data and email doubles, following
 * fighter-search/index.test.ts. No secrets, network, accounts or emails.
 * The live Deno flow is retained separately in index.integration.ts.
 */
import { readFileSync } from "node:fs";
import { ModuleKind, ScriptTarget, transpileModule } from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POLICY_VERSION } from "../_shared/age";

type Row = Record<string, any>;
type Handler = (request: Request) => Promise<Response>;
const NOW = new Date("2026-12-31T12:00:00Z");
const TOKEN = "a".repeat(64);
const ATHLETE = "athlete-test";
const PARENT_EMAIL = "guardian@example.test";

/** A tiny query double: updates are applied only to rows matching every filter. */
function localAdmin(tables: Record<string, Row[]>) {
  return {
    from: (table: string) => {
      if (!(table in tables)) throw new Error(`Unexpected table in consent handler: ${table}`);
      const filters: Array<(row: Row) => boolean> = [];
      let mode: "select" | "insert" | "update" = "select";
      let values: Row | Row[] = {};
      let single = false;
      const run = () => {
        let rows: Row[];
        if (mode === "insert") {
          rows = (Array.isArray(values) ? values : [values]).map((v) => ({ ...v }));
          tables[table].push(...rows);
        } else {
          rows = tables[table].filter((r) => filters.every((match) => match(r)));
          if (mode === "update") for (const row of rows) Object.assign(row, values);
        }
        return { data: single ? rows[0] ?? null : rows, error: null };
      };
      const query = {
        select: (_columns?: string) => query,
        eq: (key: string, value: unknown) => { filters.push((r) => r[key] === value); return query; },
        neq: (key: string, value: unknown) => { filters.push((r) => r[key] !== value); return query; },
        insert: (patch: Row | Row[]) => { mode = "insert"; values = patch; return query; },
        update: (patch: Row) => { mode = "update"; values = patch; return query; },
        maybeSingle: () => { single = true; return query; },
        then: (resolve: (result: ReturnType<typeof run>) => unknown) => Promise.resolve(run()).then(resolve),
      };
      return query;
    },
  };
}

function fixture() {
  const tables: Record<string, Row[]> = {
    consent_tokens: [{
      id: "token-test", token: TOKEN, athlete_id: ATHLETE, parent_email: PARENT_EMAIL,
      consent_type: "health_data_processing", expires_at: "2027-01-30T12:00:00Z", confirmed_at: null,
    }],
    consent_records: [{
      id: "consent-test", athlete_id: ATHLETE, consent_type: "health_data_processing", status: "pending",
    }],
    consent_token_events: [{ token_id: "token-test", athlete_id: ATHLETE, event: "sent", meta: { source: "test" } }],
    profiles: [{ user_id: ATHLETE, display_name: "Test Player", default_locale: "da", club_id: "club-test", clubs: { name: "Test Club" } }],
  };
  const admin = localAdmin(tables);
  const createClient = vi.fn(() => admin);
  const sendEmail = vi.fn().mockResolvedValue({ sent: true });
  let handler: Handler | undefined;
  // Only imports are replaced; every handler branch runs from the production source.
  const source = readFileSync("supabase/functions/consent-confirm/index.ts", "utf8")
    .replace(/^import .*;\s*$/gm, "");
  const compiled = transpileModule(source, {
    compilerOptions: { module: ModuleKind.None, target: ScriptTarget.ES2022 },
  }).outputText;
  new Function("Deno", "createClient", "POLICY_VERSION", "sendTemplateEmail", compiled)(
    { env: { get: () => "test-only" }, serve: (fn: Handler) => { handler = fn; } },
    createClient, POLICY_VERSION, sendEmail,
  );
  if (!handler) throw new Error("Consent handler was not registered");
  const request = (body: unknown, method = "POST") => handler!(new Request("https://example.test/consent-confirm", {
    method, headers: { "Content-Type": "application/json" },
    ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
  }));
  const call = async (action: string, token = TOKEN) => {
    const response = await request({ action, token });
    return { status: response.status, body: await response.json() };
  };
  const events = () => tables.consent_token_events.map((r) => r.event as string);
  return { tables, createClient, sendEmail, request, call, events };
}

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("consent-confirm handler", () => {
  it("open → grant → reopen records the original flow and does not double-count a second grant", async () => {
    const f = fixture();
    const opened = await f.call("get");
    expect(opened.status).toBe(200);
    expect(opened.body).toMatchObject({ valid: true, used: false, expired: false, athlete_name: "Test Player", club_name: "Test Club" });

    const granted = await f.call("grant");
    expect(granted).toEqual({ status: 200, body: { ok: true } });
    expect(f.tables.consent_tokens[0].confirmed_at).toBe(NOW.toISOString());
    expect(f.tables.consent_records[0]).toMatchObject({
      status: "granted", granted_at: NOW.toISOString(), granted_by_email: PARENT_EMAIL,
      granted_by_relation: "parent", policy_version: POLICY_VERSION, withdrawn_at: null,
    });

    const reopened = await f.call("get");
    expect(reopened.body).toMatchObject({ valid: false, used: true, can_withdraw: true });
    expect(await f.call("grant")).toEqual({ status: 409, body: { ok: false, error: "already_used" } });
    expect(f.events()).toEqual(["sent", "opened", "confirmed", "opened"]);
    expect(f.sendEmail).toHaveBeenCalledTimes(1);
    expect(f.sendEmail).toHaveBeenCalledWith("consent-receipt", PARENT_EMAIL, expect.objectContaining({
      idempotencyKey: "consent-receipt-token-test", templateData: expect.objectContaining({ athleteName: "Test Player", clubName: "Test Club", policyVersion: POLICY_VERSION }),
    }));
  });

  it('"not my child" logs an event, flags the pending record and burns the token', async () => {
    const f = fixture();
    expect(await f.call("not_my_child")).toEqual({ status: 200, body: { ok: true } });
    expect(f.events()).toEqual(["sent", "not_my_child"]);
    expect(f.tables.consent_records[0]).toMatchObject({ status: "pending", parent_email_missing: true });
    // The burned token expires at the refusal instant; the next request is later.
    vi.setSystemTime(new Date(NOW.getTime() + 1));
    expect(await f.call("grant")).toEqual({ status: 410, body: { ok: false, error: "expired" } });
    expect(f.tables.consent_tokens[0].confirmed_at).toBeNull();
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it("does not grant an expired token or a token that does not exist", async () => {
    const f = fixture();
    f.tables.consent_tokens[0].expires_at = "2026-12-30T12:00:00Z";
    expect(await f.call("grant")).toEqual({ status: 410, body: { ok: false, error: "expired" } });
    expect(await f.call("grant", "b".repeat(64))).toEqual({ status: 200, body: { valid: false, reason: "invalid" } });
    expect(f.tables.consent_records[0].status).toBe("pending");
    expect(f.events()).toEqual(["sent"]);
    expect(f.sendEmail).not.toHaveBeenCalled();
  });

  it("handles preflight and rejects invalid methods and tokens before accessing data", async () => {
    const f = fixture();
    const preflight = await f.request(null, "OPTIONS");
    expect(preflight.status).toBe(200);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect((await f.request(null, "GET")).status).toBe(405);
    for (const token of [null, 123, "short", "a".repeat(201)]) {
      const response = await f.request({ action: "get", token });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid_token" });
    }
    expect(f.createClient).not.toHaveBeenCalled();
  });
});
