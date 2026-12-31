import { beforeEach, describe, expect, it, vi } from "vitest";
import { RUNNING_PROGRAMS } from "@/data/runningPrograms";
import { downloadRunningProgramPdf } from "./runningProgramPdf";

const mocks = vi.hoisted(() => ({ native: false, save: vi.fn(), write: vi.fn(), share: vi.fn() }));
vi.mock("@/lib/platform", () => ({ isNativeApp: () => mocks.native }));
vi.mock("@capacitor/filesystem", () => ({ Directory: { Cache: "CACHE" }, Filesystem: { writeFile: mocks.write } }));
vi.mock("@capacitor/share", () => ({ Share: { share: mocks.share } }));
vi.mock("jspdf", () => ({ jsPDF: class {
  setFont() {} setFontSize() {} text() {} addPage() {} setDrawColor() {} line() {}
  setFillColor() {} rect() {} setTextColor() {} splitTextToSize(text: string) { return [text]; }
  output(type: string) { return type === "blob" ? new Blob(["%PDF-test"], { type: "application/pdf" }) : "data:application/pdf;base64,cGRm"; }
  save = mocks.save;
} }));

describe("running PDF delivery", () => {
  beforeEach(() => {
    vi.clearAllMocks(); mocks.native = false;
    mocks.write.mockResolvedValue({ uri: "file:///cache/5-km.pdf" });
    mocks.share.mockResolvedValue({});
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Object.defineProperty(navigator, "canShare", { configurable: true, value: undefined });
  });
  const download = () => downloadRunningProgramPdf(RUNNING_PROGRAMS[1], { locale: "da", programName: "5 km" });

  it("downloads a PDF in the browser", async () => {
    await download();
    expect(mocks.save).toHaveBeenCalledWith("5-km.pdf");
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it("writes the PDF to native cache and opens the file share sheet", async () => {
    mocks.native = true;
    await download();
    expect(mocks.write).toHaveBeenCalledWith({ path: "5-km.pdf", data: "cGRm", directory: "CACHE" });
    expect(mocks.share).toHaveBeenCalledWith({ title: "5 km", files: ["file:///cache/5-km.pdf"] });
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("does not report success when native file writing fails", async () => {
    mocks.native = true; mocks.write.mockRejectedValueOnce(new Error("disk full"));
    await expect(download()).rejects.toThrow("disk full");
    expect(mocks.share).not.toHaveBeenCalled();
  });
  it("shares the PDF on touch browsers supporting file sharing", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    await download();
    expect(share.mock.calls[0][0].files[0].name).toBe("5-km.pdf");
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("falls back to download if browser file sharing fails", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: vi.fn().mockRejectedValue(new Error("unavailable")) });
    await download();
    expect(mocks.save).toHaveBeenCalledWith("5-km.pdf");
  });
});