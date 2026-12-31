import { describe, expect, it } from "vitest";
import { exampleEventText } from "./teamEventsExample";
import { teamEventsText } from "./teamEvents";

const event = {
  id: "10ff6941-ae4f-c0cb-e36d-a86bd31b907e",
  club_id: "c0000000-0000-4000-8000-000000000001",
  opponent: "Nordby IF",
};

describe("example event display language", () => {
  it.each(["en", "da", "sv", "de", "ar", "no", "es"])("uses %s for example titles, places and comments", (locale) => {
    const tt = teamEventsText(locale);
    expect(exampleEventText(event, "Træning", tt)).toBe(tt("kind_training"));
    expect(exampleEventText(event, "Kunstgræsbanen", tt)).toBe(tt("exampleTurf"));
    expect(exampleEventText(event, "På ferie", tt)).toBe(tt("exampleHoliday"));
    expect(exampleEventText(event, "Nordby IF, hjemmebane", tt)).toBe(tt("exampleAwayPlace", { name: "Nordby IF" }));
  });
  it("preserves another club's text", () => {
    expect(exampleEventText({ ...event, club_id: "another-club" }, "Træning", teamEventsText("en"))).toBe("Træning");
  });
  it("preserves a coach-created event, even in the example club", () => {
    expect(exampleEventText({ ...event, id: "coach-created-event" }, "Træning", teamEventsText("en"))).toBe("Træning");
  });
  it("preserves edits, proper names and null fields without mutating the event", () => {
    const before = { ...event };
    expect(exampleEventText(event, "Tekniktræning med U15", teamEventsText("en"))).toBe("Tekniktræning med U15");
    expect(exampleEventText(event, "Nordby IF", teamEventsText("ar"))).toBe("Nordby IF");
    expect(exampleEventText(event, null, teamEventsText("en"))).toBeNull();
    expect(event).toEqual(before);
  });
});
