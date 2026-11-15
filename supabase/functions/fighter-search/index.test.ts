import { readFileSync } from "node:fs";
import { transpileModule, ModuleKind, ScriptTarget } from "typescript";
import { z } from "zod";
import { describe, expect, it, vi } from "vitest";

function loadHandler(fetchSource: ReturnType<typeof vi.fn>) {
  let handler: ((request: Request) => Promise<Response>) | undefined;
  const source = readFileSync("supabase/functions/fighter-search/index.ts", "utf8")
    .replace(/^import .*;\s*$/gm, "");
  const compiled = transpileModule(source, {
    compilerOptions: { module: ModuleKind.None, target: ScriptTarget.ES2022 },
  }).outputText;
  new Function("Deno", "createClient", "z", "corsHeaders", "fetch", compiled)(
    { env: { get: () => "test-value" }, serve: (fn: typeof handler) => { handler = fn; } },
    () => ({ auth: { getUser: async () => ({ data: { user: { id: "test-user" } } }) } }),
    z, {}, fetchSource,
  );
  if (!handler) throw new Error("Function handler was not registered");
  return (body: unknown) => handler!(new Request("https://example.test/fighter-search", {
    method: "POST",
    headers: { Authorization: "Bearer test-token", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

describe("fighter-search data minimisation", () => {
  it("returns only name, role, country and profileUrl without fetching images", async () => {
    const html = `<tr><td><img src="cache/img/persons/test.jpg"></td>
      <td><a href="cisse-cheick.a123.html">Cisse, Cheick</a> (competitor)</td>
      <td><img src="male.png"></td><td>unused</td><td>Côte d'Ivoire</td>
      <td>2009-01-01</td></tr>`;
    const fetchSource = vi.fn().mockResolvedValue(new Response(html));
    const response = await loadHandler(fetchSource)({ firstname: "Cheick", surname: "Cisse", nation: "384" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ results: [{
      name: "Cisse, Cheick", role: "competitor", country: "Côte d'Ivoire",
      profileUrl: "https://www.taekwondodata.com/cisse-cheick.a123.html",
    }] });
    expect(fetchSource).toHaveBeenCalledTimes(1);
    expect(fetchSource.mock.calls[0][0]).toBe("https://www.taekwondodata.com/person_searchresult.html");
  });

  it("in-app profile returns medals, results and bouts with opponents, never photos or birth dates", async () => {
    const html = `<img src="cache/img/persons/x.jpg"><p>born 2009-01-01</p>
      <h2 id="ranking">Career Ranking</h2><table><tr><td>senior</td><td>male -68</td><td>51</td></tr></table>
      <h2 class="h" id="erfolge">Medal count</h2><table><thead><tr><th></th></tr></thead><tbody>
      <tr><td>World Championships</td><td><strong>1</strong></td><td><strong></strong></td><td><strong>1</strong></td><td><strong>1</strong></td><td><strong>3</strong></td></tr>
      </tbody></table>
      <h2 class="h" id="erfolge">Results</h2><h3>Results international</h3><table>
      <tr><td><img src="medal_silver.png"></td><td>2.</td><td>2017</td><td>Austrian Open</td><td>Innsbruck</td><td>-48</td><td>youth</td><!--<td></td>--><td><img></td><td>2.50</td><td>0</td></tr>
      <tr><td><img src="medal_gold.png"></td><td>1.</td><td>2026</td><td>Belgian Open</td><td>Lommel</td><td>-68</td><td>senior</td><td><img></td><td>7.00</td><td>0</td></tr>
      </table>
      <h1>CISSE,<br />Cheick</h1>
      <h2 id="gegner">Rivals and results</h2><table><tr><td colspan="10"><h4>2026</h4></td></tr>
      <tr class="invert"><td colspan="9"><div><b>Belgian Open</b>,
      Lommel<br />-68 senior</div></td></tr>
      <tr><td colspan="2">1/01-Finale</td><td><img></td><td><a href="rival.a1.html">RIVAL, Name</a></td><td>2</td><td>:</td><td>1</td><td>CISSE, Cheick</td><td><img></td></tr>
      <tr><td colspan="2">1/02-Finale</td><td><img></td><td>CISSE, Cheick</td><td colspan="3"><i>unknown</i></td><td><a href="o.a2.html">OTHER, Fighter</a></td><td><img></td></tr></table>`;
    const fetchSource = vi.fn().mockResolvedValue(new Response(html));
    const response = await loadHandler(fetchSource)({ profile: "cisse-cheick.a123.html" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      medals: [{ event: "World Championships", gold: 1, silver: 0, bronze: 1, total: 3 }],
      results: [
        { place: 1, year: 2026, tournament: "Belgian Open", city: "Lommel", weight: "-68", category: "senior" },
        { place: 2, year: 2017, tournament: "Austrian Open", city: "Innsbruck", weight: "-48", category: "youth" },
      ],
      fights: [
        { year: 2026, tournament: "Belgian Open, Lommel · -68 senior", round: "1/01-Finale", opponent: "RIVAL, Name", won: false, score: "1:2" },
        { year: 2026, tournament: "Belgian Open, Lommel · -68 senior", round: "1/02-Finale", opponent: "OTHER, Fighter", won: true, score: null },
      ],
    });
    expect(fetchSource.mock.calls[0][0]).toBe("https://www.taekwondodata.com/cisse-cheick.a123.html");
  });

  it("rejects profile paths that are not a TaekwondoData profile file", async () => {
    const fetchSource = vi.fn();
    const response = await loadHandler(fetchSource)({ profile: "../../evil.com/x.html" });
    expect(response.status).toBe(400);
    expect(fetchSource).not.toHaveBeenCalled();
  });
});
