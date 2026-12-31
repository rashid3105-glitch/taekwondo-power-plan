import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useTeamEventLeaveWarning } from "./useTeamEventLeaveWarning";
const go = vi.fn();
function Page({ dirty = true }: { dirty?: boolean }) {
  useTeamEventLeaveWarning(() => dirty, "Unsaved changes. Leave?");
  return <><button onClick={go}>Leave</button><div data-team-event-save><button onClick={go}>Retry</button></div></>;
}
beforeEach(() => { go.mockReset(); vi.spyOn(window, "confirm").mockReturnValue(false); });
describe("unsaved team-event changes", () => {
  it("warns before leaving and keeps the user on the page when they cancel", () => {
    render(<Page />); fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(window.confirm).toHaveBeenCalledWith("Unsaved changes. Leave?"); expect(go).not.toHaveBeenCalled();
  });
  it("restores the current history entry when browser-back is cancelled", () => {
    window.history.replaceState({ idx: 2 }, "");
    const historyGo = vi.spyOn(window.history, "go").mockImplementation(() => {});
    render(<Page />);
    fireEvent(window, new PopStateEvent("popstate", { state: { idx: 1 } }));
    expect(window.confirm).toHaveBeenCalledWith("Unsaved changes. Leave?");
    expect(historyGo).toHaveBeenCalledWith(1);
  });
  it("does not block a retry or another save action", () => {
    render(<Page />); fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(window.confirm).not.toHaveBeenCalled(); expect(go).toHaveBeenCalledOnce();
  });
  it("does not warn when there is nothing unsaved", () => {
    render(<Page dirty={false} />); fireEvent.click(screen.getByRole("button", { name: "Leave" }));
    expect(window.confirm).not.toHaveBeenCalled(); expect(go).toHaveBeenCalledOnce();
  });
});
