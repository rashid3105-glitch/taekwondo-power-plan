import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AdminClubs from "./AdminClubs";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), select: vi.fn(), toast: vi.fn() }));
vi.mock("@/i18n/LanguageContext", () => {
  const language = { locale: "en", t: (key: string) => key === "sportFootball" ? "Football" : key };
  return { useLanguage: () => language };
});
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/components/admin/ClubBrandingSection", () => ({ ClubBrandingSection: () => null }));
vi.mock("@/components/ui/select", async () => {
  const React = await import("react");
  const Value = React.createContext({ value: "", onChange: (_value: string) => {}, disabled: false });
  return {
    Select: ({ value, onValueChange, disabled, children }: any) => <Value.Provider value={{ value, onChange: onValueChange, disabled }}>{children}</Value.Provider>,
    SelectTrigger: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    SelectValue: () => null,
    SelectContent: ({ children }: any) => { const ctx = React.useContext(Value); return <select aria-label="Test sport options" value={ctx.value} disabled={ctx.disabled} onChange={(e) => ctx.onChange(e.target.value)}>{children}</select>; },
    SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: async () => ({ data: { user: { id: "admin" } } }) },
  rpc: async () => ({ data: true }),
  from: (table: string) => {
    const result = table === "clubs" ? { data: [{ id: "club-1", name: "Existing club", sport: "karate", max_athletes: 5, share_coach_notes: false, license_active: true, deleted_at: null }], error: null } : { data: [], error: null };
    const query: any = { ...result, then: (resolve: any) => Promise.resolve(result).then(resolve), order: () => query, eq: () => query, not: () => query };
    return { select: (fields: string) => { mocks.select(table, fields); return query; }, insert: mocks.insert, update: (payload: any) => { mocks.update(payload); return { eq: async () => ({ error: null }) }; } };
  },
} }));

const open = async () => {
  render(<MemoryRouter><AdminClubs /></MemoryRouter>);
  await screen.findByText("Existing club");
  return screen.getAllByRole("combobox", { name: "Test sport options" });
};

beforeEach(() => { vi.clearAllMocks(); mocks.insert.mockResolvedValue({ error: null }); });

describe("club sport management", () => {
  it("loads sport, saves a sport-only change, and clears dirty state", async () => {
    const selects = await open();
    expect(mocks.select).toHaveBeenCalledWith("clubs", expect.stringContaining("sport"));
    expect(selects[0]).toHaveValue("taekwondo");
    expect(selects[2]).toHaveValue("karate");
    expect(screen.getByRole("button", { name: "save" })).toBeDisabled();
    fireEvent.change(selects[2], { target: { value: "football" } });
    expect(screen.getByRole("button", { name: "save" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "save" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ sport: "football", max_athletes: 5, share_coach_notes: false, license_active: true }));
    await waitFor(() => expect(screen.getByRole("button", { name: "save" })).toBeDisabled());
  });
  it("includes selected football when creating and resets the default to taekwondo", async () => {
    const selects = await open();
    fireEvent.change(selects[0], { target: { value: "football" } });
    fireEvent.change(screen.getByPlaceholderText("clubName"), { target: { value: "Football club" } });
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledWith({ name: "Football club", slug: "football-club", max_athletes: 5, sport: "football" }));
    await waitFor(() => expect(selects[0]).toHaveValue("taekwondo"));
  });
});
