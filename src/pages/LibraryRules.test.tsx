import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rulesAccess } from "@/lib/taekwondoRulesAccess";

const state = vi.hoisted(() => ({ slug: "taekwondo", sportLoading: false, clubLoading: false }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) }, from: vi.fn() },
}));
vi.mock("@/hooks/useMySportProfile", () => ({
  useMySportProfile: () => ({ profile: { slug: state.slug }, loading: state.sportLoading }),
}));
vi.mock("@/contexts/ActiveClubContext", () => ({
  useActiveClub: () => ({ activeClubId: "club-1", loading: state.clubLoading }),
}));
vi.mock("@/contexts/RoleContext", () => ({ useRole: () => ({ hasCoachRole: false }) }));
vi.mock("@/i18n/LanguageContext", () => ({
  useLanguage: () => ({ locale: "en", t: (k: string) => k, setLocale: () => {} }),
}));
vi.mock("@/components/AppFooter", () => ({ AppFooter: () => null }));
vi.mock("@/components/Watermark", () => ({ Watermark: () => null }));
// The other library sections are not under test.
vi.mock("@/components/ExerciseLibrary", () => ({ ExerciseLibrary: () => null }));
vi.mock("@/components/MentalLibrary", () => ({ MentalLibrary: () => null }));
vi.mock("@/components/NutritionLibrary", () => ({ NutritionLibrary: () => null }));
vi.mock("@/components/weight/WeightModule", () => ({ WeightModule: () => null }));
vi.mock("@/components/TestLibrary", () => ({ TestLibrary: () => null }));
vi.mock("@/components/HiitLibrary", () => ({ HiitLibrary: () => null }));
vi.mock("@/components/SupplementChecker", () => ({ SupplementChecker: () => null }));
vi.mock("@/components/DrillLibrary", () => ({ DrillLibrary: () => null }));
vi.mock("@/components/RunningLibrary", () => ({ RunningLibrary: () => null }));

import Library from "./Library";
import LibraryChooser from "./LibraryChooser";

afterEach(() => { cleanup(); Object.assign(state, { slug: "taekwondo", sportLoading: false, clubLoading: false }); });

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/library" element={<LibraryChooser />} />
        <Route path="/library/:section" element={<Library />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("rulesAccess", () => {
  it("allows taekwondo only, and never decides while loading", () => {
    expect(rulesAccess("taekwondo", false)).toBe("allowed");
    for (const sport of ["football", "karate", "fitness", "kickboxing", null, undefined]) {
      expect(rulesAccess(sport, false)).toBe("denied");
      expect(rulesAccess(sport, true)).toBe("loading");
    }
    expect(rulesAccess("taekwondo", true)).toBe("loading");
  });
});

describe("Competition rules card in the library", () => {
  it("is shown for taekwondo, right after drills", () => {
    renderAt("/library");
    const labels = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    const drills = labels.findIndex((l) => l.includes("libDrillsDesc"));
    expect(labels[drills + 1]).toContain("libRulesLabel");
  });

  it.each(["football", "karate", "fitness"])("is hidden for %s", (slug) => {
    state.slug = slug;
    renderAt("/library");
    expect(screen.getByText("libDrillsDesc")).toBeInTheDocument();
    expect(screen.queryByText("libRulesLabel")).not.toBeInTheDocument();
  });

  it("is hidden while the sport is still loading", () => {
    state.sportLoading = true;
    renderAt("/library");
    expect(screen.queryByText("libRulesLabel")).not.toBeInTheDocument();
  });
});

describe("/library/rules", () => {
  it("shows both tabs and the points table for taekwondo", () => {
    renderAt("/library/rules");
    expect(screen.getByRole("tab", { name: "Sparring" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Poomsae" })).toBeInTheDocument();
    expect(screen.getByTestId("rules-points")).toHaveTextContent("Turning kick to the head6");
    expect(screen.getByRole("note")).toHaveTextContent("The official document and the tournament invitation always decide.");
    expect(screen.getByText("Last checked 30 December 2026", { exact: false })).toBeInTheDocument();
  });

  it.each(["football", "karate", "fitness"])("redirects %s to the library", (slug) => {
    state.slug = slug;
    renderAt("/library/rules");
    expect(screen.getByText("chooseLibrary")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Sparring" })).not.toBeInTheDocument();
  });

  it.each([
    ["the sport", { sportLoading: true }],
    ["the club", { clubLoading: true }],
  ])("does not redirect while %s is loading, and shows no rules yet", (_what, patch) => {
    Object.assign(state, { slug: "karate" }, patch);
    renderAt("/library/rules");
    expect(screen.queryByText("chooseLibrary")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Sparring" })).not.toBeInTheDocument();
  });
});
