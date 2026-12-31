import type { TeamEventsT } from "./teamEvents";
import type { TeamEvent } from "@/lib/teamEventsApi";

// Only the generated FC Pitch fixtures may be translated. Club-authored text stays verbatim.
const EXAMPLE_CLUB = "c0000000-0000-4000-8000-000000000001";
const EXAMPLE_EVENTS = new Set([
  "82c33768-df90-d48b-4222-b2afbf2b27c8",
  "7394dd79-5f06-1fcf-780a-4390ddaf43d7",
  "1d8feeed-2ff8-8369-0336-d1265d27741f",
  "051cc371-e0d0-164c-a586-506a2417436f",
  "10ff6941-ae4f-c0cb-e36d-a86bd31b907e",
  "9bc285c3-8e2e-f865-c583-3988cf181583",
  "a1efd955-f6bf-2849-a7c9-185d656afadf",
  "f7731710-aa33-2aac-cbd9-a0a59e2a80e7",
  "70f3d377-683e-0c32-c52d-1925cdb8aa7b",
  "e86927e9-ab8b-1726-f551-d97e0aec6ed2",
  "59a76d61-c9ac-7f5f-df79-d45cb38286ed",
  "c8687853-4690-ccb2-d13d-69cd338f2a41",
  "b4586b54-19ee-e467-e80a-08e06831e4c3",
  "4c984f07-9a41-8397-4e87-b21d9d6f9f6f",
  "52867c77-e9b9-e384-b512-c41048eca9fc",
  "84021a0f-494c-d2b4-a8dc-8048a6882147",
  "30915516-354e-2644-c700-289e1d2de296",
  "4f17b0cf-5ca6-c649-c665-e55f7fac5aa6",
  "e6e4cffd-29e4-7076-d825-94c8e0002411",
  "91c3df2f-6da9-b8c1-fef7-f63c415d3a26",
  "5db2f0aa-34b6-dce5-854e-fa29997b8768",
  "8f62231e-f892-2b55-0859-28770d66d94f",
  "699fc1ea-b0ee-5fa9-53e2-76a48b5e170a",
  "9d890fe5-9c2b-cb98-dab5-449720bebbba",
  "7bc98d11-e832-8e06-42f9-f4ac0021b618",
  "0f36bbe0-61e5-4b61-aed2-bf31c18c1a52",
  "c387b3d8-b88c-8980-3582-d8e3af7aa210",
  "2b1a57e9-f881-ac12-c2c5-a679baac054b",
  "724ef576-c99e-d379-1dcd-91e74666d596",
  "f53ad41c-4808-9b8c-2145-5274b97ddf21",
  "16190679-32ae-5732-b45e-dc4abc10a2c5",
  "dde764c4-10b5-74d9-d785-16209c82f973",
  "e7533b48-80a1-fe01-31f2-08f7cfebdd05",
  "a93d7f42-e3be-9c29-cbe3-2c09d2b6e67e",
  "ce55528c-0861-9bd3-c8d2-a7fe13f76887",
  "8eecf35d-3ccd-a2df-9dd3-bb32d812d151",
  "6666ef3c-cff5-9415-5888-5d18fa939953",
  "775c5abf-650a-798c-b787-f9db646369d6"
]);
const KEYS: Record<string, string> = {
  "Træning": "kind_training", "Kamp": "kind_match",
  "Kunstgræsbanen": "exampleTurf", "Bane 3": "examplePitch3", "Pitch Park, bane 1": "examplePark",
  "Klubhuset": "exampleClubhouse", "Klubdag": "exampleClubDay", "Sæsonstart og holdfoto": "exampleSeasonPhoto",
  "Banen er lukket på grund af frost": "exampleFrost",
  "Fælles træning, turnering på tværs af holdene og grill bagefter.": "exampleClubNotes",
  "Husk klubtrøjen. Forældre er velkomne.": "examplePhotoNotes",
  "På ferie": "exampleHoliday", "Familiefødselsdag": "exampleBirthday", "Skolearrangement": "exampleSchool",
  "Kommer måske lidt senere": "exampleLate", "Afventer kørsel": "exampleTransport",
};

/** Display only: never send translated example text back as an edit or an answer. */
export function exampleEventText(event: Pick<TeamEvent, "id" | "club_id" | "opponent">, text: string | null, tt: TeamEventsT): string | null {
  if (!text || event.club_id !== EXAMPLE_CLUB || !EXAMPLE_EVENTS.has(event.id)) return text;
  const key = KEYS[text];
  if (key) return tt(key);
  if (event.opponent && text === `${event.opponent}, hjemmebane`) return tt("exampleAwayPlace", { name: event.opponent });
  return text;
}
